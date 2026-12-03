-- =========================================================
-- EduHub Studio — обновление платформы v5
-- Запустите в Supabase → SQL Editor ПОСЛЕ schema.sql, classes.sql, storage.sql, video.sql.
-- Можно запускать повторно.
--
-- Что добавляется:
--   1. Роли: администратор; роль преподавателя — только после одобрения администратором.
--   2. Модерация: ресурсы студентов попадают в общий каталог после проверки преподавателем.
--   3. Задания с ответами, оценками и рубриками (class_submissions).
--   4. Аналитика: детали ответов и отметка «открыл материал» в прогрессе.
--   5. Вопросы и комментарии к ресурсам. 6. Оценки и отзывы преподавателей.
--   7. Обновления в реальном времени (Supabase Realtime).
--
-- ПЕРВЫЙ АДМИНИСТРАТОР — выполните один раз, подставив свою почту:
--   update public.profiles set role = 'admin' where email = 'ваша@почта';
-- =========================================================

-- ---------- 1. Роли ----------
alter table public.profiles add column if not exists requested_role text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'teacher', 'admin'));

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
-- Администратор обладает всеми правами преподавателя
create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'admin'));
$$;

-- Новый пользователь всегда получает роль «студент»; выбор «преподаватель» становится заявкой
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role, requested_role, color)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    new.email,
    'student',
    case when new.raw_user_meta_data->>'role' = 'teacher' then 'teacher' else null end,
    coalesce(nullif(new.raw_user_meta_data->>'color', ''), '#3550b8')
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- Менять роль может только администратор (или служебный доступ); заявку пользователь подаёт сам
create or replace function public.protect_role()
returns trigger language plpgsql as $$
declare privileged boolean := coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres', 'supabase_admin') or public.is_admin();
begin
  if new.role is distinct from old.role and not privileged then new.role := old.role; end if;
  if new.requested_role is distinct from old.requested_role and not privileged then
    -- пользователь может только подать заявку на роль преподавателя или отозвать её
    if new.id <> auth.uid() or coalesce(new.requested_role, 'teacher') <> 'teacher' or old.role <> 'student' then new.requested_role := old.requested_role; end if;
  end if;
  if new.role in ('teacher', 'admin') then new.requested_role := null; end if;
  new.email := old.email;
  return new;
end $$;

drop policy if exists "profiles: admin read"   on public.profiles;
drop policy if exists "profiles: admin update" on public.profiles;
create policy "profiles: admin read"   on public.profiles for select to authenticated using (public.is_admin());
create policy "profiles: admin update" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 2. Модерация каталога ----------
-- Статус хранится в data->>'status': published (опубликован) | pending (на проверке) | rejected
create or replace function public.moderate_resource()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres', 'supabase_admin') then return new; end if;
  if public.is_teacher() then
    if new.data->>'status' is null then new.data := jsonb_set(new.data, '{status}', '"published"'); end if;
  else
    new.data := jsonb_set(new.data, '{status}', '"pending"');      -- материал студента — на проверку
  end if;
  return new;
end $$;
drop trigger if exists resources_moderate on public.resources;
create trigger resources_moderate before insert or update on public.resources for each row execute function public.moderate_resource();

drop policy if exists "resources: read all"       on public.resources;
drop policy if exists "resources: read published" on public.resources;
create policy "resources: read published" on public.resources for select
  using (coalesce(data->>'status', 'published') = 'published' or author = auth.uid() or public.is_teacher());

-- ---------- 3. Задания: ответы, оценки, рубрики ----------
create table if not exists public.class_submissions (
  item_id      uuid not null references public.class_items(id) on delete cascade,
  class_id     uuid not null references public.classes(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  answer       text not null default '' check (char_length(answer) <= 20000),
  file_url     text,
  file_name    text,
  submitted_at timestamptz not null default now(),
  grade        text,          -- итоговая отметка, например «5» или «92/100»
  points       numeric,
  rubric       jsonb,         -- баллы по критериям рубрики
  feedback     text,
  graded_at    timestamptz,
  primary key (item_id, user_id)
);
create index if not exists class_submissions_class_idx on public.class_submissions(class_id);
alter table public.class_submissions enable row level security;

-- Ученик не может поставить себе оценку; учитель не может изменить ответ ученика
create or replace function public.protect_submission()
returns trigger language plpgsql as $$
begin
  if public.is_class_owner(new.class_id) then
    if tg_op = 'UPDATE' then new.answer := old.answer; new.file_url := old.file_url; new.file_name := old.file_name; new.submitted_at := old.submitted_at; new.user_id := old.user_id; end if;
  else
    if tg_op = 'INSERT' then new.grade := null; new.points := null; new.rubric := null; new.feedback := null; new.graded_at := null;
    else new.grade := old.grade; new.points := old.points; new.rubric := old.rubric; new.feedback := old.feedback; new.graded_at := old.graded_at; end if;
  end if;
  return new;
end $$;
drop trigger if exists class_submissions_protect on public.class_submissions;
create trigger class_submissions_protect before insert or update on public.class_submissions for each row execute function public.protect_submission();

drop policy if exists "subm: read"   on public.class_submissions;
drop policy if exists "subm: insert" on public.class_submissions;
drop policy if exists "subm: update" on public.class_submissions;
drop policy if exists "subm: delete" on public.class_submissions;
create policy "subm: read" on public.class_submissions for select to authenticated
  using (user_id = auth.uid() or public.is_class_owner(class_id));
create policy "subm: insert" on public.class_submissions for insert to authenticated
  with check (user_id = auth.uid() and public.is_class_member(class_id)
              and exists (select 1 from public.class_items i where i.id = item_id and i.class_id = class_submissions.class_id));
create policy "subm: update" on public.class_submissions for update to authenticated
  using (user_id = auth.uid() or public.is_class_owner(class_id))
  with check (user_id = auth.uid() or public.is_class_owner(class_id));
create policy "subm: delete" on public.class_submissions for delete to authenticated
  using (user_id = auth.uid() and graded_at is null);

-- ---------- 4. Аналитика ----------
alter table public.class_progress add column if not exists detail jsonb;          -- ответы на вопросы теста
alter table public.class_progress add column if not exists opened_at timestamptz; -- когда ученик открыл материал

-- ---------- 5. Вопросы и комментарии к ресурсам ----------
create table if not exists public.resource_comments (
  id          uuid primary key default gen_random_uuid(),
  resource_id bigint not null,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null default '',
  author_role text not null default 'student',
  text        text not null check (char_length(text) between 1 and 2000),
  parent      uuid references public.resource_comments(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists resource_comments_res_idx on public.resource_comments(resource_id, created_at);
alter table public.resource_comments enable row level security;

-- Имя и роль автора берутся из профиля — подделать их нельзя
create or replace function public.stamp_author()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = new.user_id;
  new.author_name := coalesce(p.name, '—');
  if tg_table_name = 'resource_comments' then new.author_role := case when p.role in ('teacher', 'admin') then 'teacher' else 'student' end; end if;
  return new;
end $$;
drop trigger if exists resource_comments_stamp on public.resource_comments;
create trigger resource_comments_stamp before insert on public.resource_comments for each row execute function public.stamp_author();

drop policy if exists "comments: read"   on public.resource_comments;
drop policy if exists "comments: insert" on public.resource_comments;
drop policy if exists "comments: delete" on public.resource_comments;
create policy "comments: read"   on public.resource_comments for select to authenticated using (true);
create policy "comments: insert" on public.resource_comments for insert to authenticated with check (user_id = auth.uid());
create policy "comments: delete" on public.resource_comments for delete to authenticated using (user_id = auth.uid() or public.is_teacher());

-- ---------- 6. Оценки и отзывы преподавателей ----------
create table if not exists public.resource_ratings (
  resource_id bigint not null,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stars       int not null check (stars between 1 and 5),
  review      text not null default '' check (char_length(review) <= 1000),
  author_name text not null default '',
  updated_at  timestamptz not null default now(),
  primary key (resource_id, user_id)
);
alter table public.resource_ratings enable row level security;
drop trigger if exists resource_ratings_stamp on public.resource_ratings;
create trigger resource_ratings_stamp before insert or update on public.resource_ratings for each row execute function public.stamp_author();

drop policy if exists "ratings: read"   on public.resource_ratings;
drop policy if exists "ratings: insert" on public.resource_ratings;
drop policy if exists "ratings: update" on public.resource_ratings;
drop policy if exists "ratings: delete" on public.resource_ratings;
create policy "ratings: read"   on public.resource_ratings for select using (true);
create policy "ratings: insert" on public.resource_ratings for insert to authenticated with check (user_id = auth.uid() and public.is_teacher());
create policy "ratings: update" on public.resource_ratings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_teacher());
create policy "ratings: delete" on public.resource_ratings for delete to authenticated using (user_id = auth.uid());

-- ---------- 8. Учёт использования ИИ (лимиты текстовых черновиков) ----------
-- Пишет только серверная функция generate-video служебным ключом.
create table if not exists public.ai_usage (
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_idx on public.ai_usage(user_id, kind, created_at);
alter table public.ai_usage enable row level security;
drop policy if exists "ai_usage: read own" on public.ai_usage;
create policy "ai_usage: read own" on public.ai_usage for select to authenticated using (user_id = auth.uid());
grant select on public.ai_usage to authenticated;

-- ---------- Права доступа через API ----------
grant execute on function public.is_admin() to anon, authenticated;
grant select, insert, update, delete on public.class_submissions to authenticated;
grant select, insert, delete         on public.resource_comments to authenticated;
grant select                         on public.resource_ratings  to anon;
grant select, insert, update, delete on public.resource_ratings  to authenticated;

-- ---------- 7. Обновления в реальном времени ----------
do $$
declare t text;
begin
  foreach t in array array['resources', 'class_items', 'class_progress', 'class_members', 'class_submissions', 'resource_comments'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when others then null;   -- таблица уже добавлена или Realtime недоступен
    end;
  end loop;
end $$;
