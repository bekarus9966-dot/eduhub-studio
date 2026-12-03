-- =========================================================
-- EduHub Studio — журнал генераций видео нейросетью
-- Запустите в Supabase → SQL Editor. Можно запускать повторно.
-- Записи создаёт и обновляет только серверная функция generate-video
-- (служебным ключом); преподаватель видит только свои задания.
-- =========================================================
create table if not exists public.video_jobs (
  id           text primary key,                 -- id задания на Replicate
  user_id      uuid not null references auth.users(id) on delete cascade,
  model        text not null,
  prompt       text not null,
  params       jsonb not null default '{}',
  status       text,                             -- starting | processing | succeeded | failed | canceled
  url          text,                             -- ссылка на готовое видео (в хранилище media)
  error        text,
  predict_time numeric,                          -- секунды работы модели (для оценки расходов)
  created_at   timestamptz not null default now()
);
create index if not exists video_jobs_user_idx on public.video_jobs(user_id, created_at desc);

alter table public.video_jobs enable row level security;
drop policy if exists "video_jobs: read own" on public.video_jobs;
create policy "video_jobs: read own" on public.video_jobs for select to authenticated using (user_id = auth.uid());

grant select on public.video_jobs to authenticated;
