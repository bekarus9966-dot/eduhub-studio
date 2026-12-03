-- =========================================================
-- EduHub Studio — хранилище файлов (видеолекции, презентации, PDF)
-- Запустите в Supabase → SQL Editor. Можно запускать повторно.
--
-- Бакет «media» публичный на чтение: ссылку на файл можно открыть без входа
-- (иначе видео не воспроизведётся у учеников и гостей каталога).
-- Загружать может только вошедший пользователь и только в свою папку <id пользователя>/…
-- Лимит бесплатного тарифа Supabase — 50 МБ на файл.
-- =========================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array[
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
  'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/mp4',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'
])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: read"       on storage.objects;
drop policy if exists "media: upload own" on storage.objects;
drop policy if exists "media: update own" on storage.objects;
drop policy if exists "media: delete own" on storage.objects;

create policy "media: read" on storage.objects for select
  using (bucket_id = 'media');
create policy "media: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: update own" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
