-- =========================================================
-- EduHub Studio — схема базы данных Supabase
-- Запустите целиком в Supabase → SQL Editor → New query → Run.
-- Скрипт можно запускать повторно: он ничего не дублирует.
-- =========================================================

-- ---------- 1. Профили пользователей ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null default '',
  email      text not null default '',
  role       text not null default 'student' check (role in ('teacher', 'student')),
  org        text not null default '',
  color      text not null default '#3550b8',
  created_at timestamptz not null default now(),
  last_login timestamptz
);
alter table public.profiles enable row level security;

drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: read own"   on public.profiles for select using (auth.uid() = id);
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Профиль создаётся автоматически при регистрации из данных формы (имя, роль).
-- ВАЖНО: роль «преподаватель» даёт право редактировать весь каталог.
-- Сейчас её можно выбрать при регистрации. Чтобы назначать преподавателей только вручную,
-- замените строку с role ниже на:  'student',
-- и выдавайте роль в Table Editor → profiles → role = teacher.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role, color)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    new.email,
    case when new.raw_user_meta_data->>'role' = 'teacher' then 'teacher' else 'student' end,
    coalesce(nullif(new.raw_user_meta_data->>'color', ''), '#3550b8')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Пользователь не может сам повысить себе роль (менять её может только администратор в панели Supabase).
create or replace function public.protect_role()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    new.role := old.role;
  end if;
  new.email := old.email;
  return new;
end $$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- Вспомогательная функция для политик: является ли текущий пользователь преподавателем
create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher');
$$;

-- ---------- 2. Личные данные (избранное, инфографики, сценарий, журнал AR, история) ----------
create table if not exists public.user_data (
  user_id    uuid not null references auth.users(id) on delete cascade,
  key        text not null,
  value      jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.user_data enable row level security;

drop policy if exists "user_data: own rows" on public.user_data;
create policy "user_data: own rows" on public.user_data for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- 3. Общий каталог ЦОР ----------
create table if not exists public.resources (
  id         bigint primary key,
  data       jsonb not null,
  author     uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.resources enable row level security;

drop policy if exists "resources: read all"       on public.resources;
drop policy if exists "resources: insert"         on public.resources;
drop policy if exists "resources: update"         on public.resources;
drop policy if exists "resources: delete"         on public.resources;
-- Каталог видят все, включая гостей
create policy "resources: read all" on public.resources for select using (true);
-- Добавлять может любой вошедший пользователь (только от своего имени)
create policy "resources: insert" on public.resources for insert to authenticated
  with check (author = auth.uid() or (author is null and public.is_teacher()));
-- Изменять и удалять — автор или преподаватель
create policy "resources: update" on public.resources for update to authenticated
  using (author = auth.uid() or public.is_teacher());
create policy "resources: delete" on public.resources for delete to authenticated
  using (author = auth.uid() or public.is_teacher());

-- ---------- 4. Удаление собственного аккаунта ----------
create or replace function public.delete_me()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- ---------- 5. Права доступа к таблицам через API ----------
-- В новых проектах Supabase таблицы не открываются для API автоматически.
-- Права ниже только «открывают дверь»; что именно можно делать с данными, решают правила RLS выше.
grant usage on schema public to anon, authenticated;
grant select on public.resources to anon, authenticated;
grant insert, update, delete on public.resources to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;
grant execute on function public.is_teacher() to anon, authenticated;
