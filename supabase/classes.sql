-- =========================================================
-- EduHub Studio — классы и курсы (личный каталог ЦОР)
-- Запустите в Supabase → SQL Editor ПОСЛЕ schema.sql. Можно запускать повторно.
--
-- Преподаватель создаёт класс, получает код приглашения, добавляет учеников
-- (по почте или ученики входят по коду), наполняет класс материалами из
-- общего каталога или собственными, задаёт сроки и видит прогресс.
-- =========================================================

-- ---------- Таблицы ----------
create table if not exists public.classes (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  color       text not null default '#3550b8',
  code        text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  created_at  timestamptz not null default now()
);

create table if not exists public.class_members (
  class_id  uuid not null references public.classes(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_members_user_idx on public.class_members(user_id);

create table if not exists public.class_items (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes(id) on delete cascade,
  resource_id bigint,                         -- ссылка на ресурс общего каталога (или null для собственного материала)
  data        jsonb not null default '{}',    -- собственный материал: title, desc, url, body; комментарий учителя: note
  due         date,                           -- срок выполнения
  position    int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists class_items_class_idx on public.class_items(class_id);

create table if not exists public.class_progress (
  item_id    uuid not null references public.class_items(id) on delete cascade,
  class_id   uuid not null references public.classes(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  done       boolean not null default true,
  score      text,                            -- результат теста, например «7/8»
  updated_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
create index if not exists class_progress_class_idx on public.class_progress(class_id);

-- ---------- Вспомогательные функции для правил доступа ----------
-- security definer: проверки выполняются без рекурсии политик RLS
create or replace function public.is_class_owner(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes where id = cid and owner = auth.uid());
$$;

create or replace function public.is_class_member(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.class_members where class_id = cid and user_id = auth.uid());
$$;

-- Учитель и ученик одного класса видят профили друг друга (имя, почту)
create or replace function public.shares_class(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.classes c join public.class_members m on m.class_id = c.id
    where (c.owner = auth.uid() and m.user_id = pid) or (m.user_id = auth.uid() and c.owner = pid)
  );
$$;

-- ---------- Правила доступа (RLS) ----------
alter table public.classes        enable row level security;
alter table public.class_members  enable row level security;
alter table public.class_items    enable row level security;
alter table public.class_progress enable row level security;

drop policy if exists "classes: read"   on public.classes;
drop policy if exists "classes: insert" on public.classes;
drop policy if exists "classes: update" on public.classes;
drop policy if exists "classes: delete" on public.classes;
create policy "classes: read"   on public.classes for select to authenticated using (owner = auth.uid() or public.is_class_member(id));
create policy "classes: insert" on public.classes for insert to authenticated with check (owner = auth.uid() and public.is_teacher());
create policy "classes: update" on public.classes for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "classes: delete" on public.classes for delete to authenticated using (owner = auth.uid());

-- Добавление участников — только через функции join_class / add_member_by_email
drop policy if exists "members: read"   on public.class_members;
drop policy if exists "members: delete" on public.class_members;
create policy "members: read"   on public.class_members for select to authenticated using (user_id = auth.uid() or public.is_class_owner(class_id));
create policy "members: delete" on public.class_members for delete to authenticated using (user_id = auth.uid() or public.is_class_owner(class_id));

drop policy if exists "items: read"  on public.class_items;
drop policy if exists "items: write" on public.class_items;
create policy "items: read"  on public.class_items for select to authenticated using (public.is_class_owner(class_id) or public.is_class_member(class_id));
create policy "items: write" on public.class_items for all to authenticated using (public.is_class_owner(class_id)) with check (public.is_class_owner(class_id));

drop policy if exists "progress: read"   on public.class_progress;
drop policy if exists "progress: insert" on public.class_progress;
drop policy if exists "progress: update" on public.class_progress;
drop policy if exists "progress: delete" on public.class_progress;
create policy "progress: read" on public.class_progress for select to authenticated
  using (user_id = auth.uid() or public.is_class_owner(class_id));
create policy "progress: insert" on public.class_progress for insert to authenticated
  with check (user_id = auth.uid() and public.is_class_member(class_id)
              and exists (select 1 from public.class_items i where i.id = item_id and i.class_id = class_progress.class_id));
create policy "progress: update" on public.class_progress for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_class_member(class_id)
              and exists (select 1 from public.class_items i where i.id = item_id and i.class_id = class_progress.class_id));
create policy "progress: delete" on public.class_progress for delete to authenticated using (user_id = auth.uid());

drop policy if exists "profiles: read classmates" on public.profiles;
create policy "profiles: read classmates" on public.profiles for select to authenticated using (public.shares_class(id));

-- ---------- Функции ----------
-- Ученик входит в класс по коду
create or replace function public.join_class(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.classes;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into c from public.classes where code = upper(trim(p_code));
  if c.id is null then raise exception 'class not found'; end if;
  if c.owner = auth.uid() then raise exception 'own class'; end if;
  insert into public.class_members (class_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c.id;
end $$;

-- Учитель добавляет ученика по почте (ученик должен быть зарегистрирован)
create or replace function public.add_member_by_email(p_class uuid, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if not public.is_class_owner(p_class) then raise exception 'not class owner'; end if;
  select * into p from public.profiles where lower(email) = lower(trim(p_email));
  if p.id is null then raise exception 'user not found'; end if;
  if p.id = auth.uid() then raise exception 'own class'; end if;
  insert into public.class_members (class_id, user_id) values (p_class, p.id) on conflict do nothing;
  return jsonb_build_object('id', p.id, 'name', p.name, 'email', p.email);
end $$;

revoke all on function public.join_class(text) from public, anon;
revoke all on function public.add_member_by_email(uuid, text) from public, anon;
grant execute on function public.join_class(text) to authenticated;
grant execute on function public.add_member_by_email(uuid, text) to authenticated;
grant execute on function public.is_class_owner(uuid), public.is_class_member(uuid), public.shares_class(uuid) to authenticated;

-- ---------- Права доступа к таблицам через API ----------
grant select, insert, update, delete on public.classes        to authenticated;
grant select, delete                 on public.class_members  to authenticated;
grant select, insert, update, delete on public.class_items    to authenticated;
grant select, insert, update, delete on public.class_progress to authenticated;
