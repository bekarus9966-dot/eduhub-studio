// =========================================================
// EduHub Studio — серверная функция генерации видео нейросетью
// Supabase Edge Function «generate-video» (Deno).
// Действия: create / status — видео (Wan, Kling, Veo); text — текстовый черновик (GPT-4.1 mini).
// Секрет TEXT_DAILY_LIMIT — лимит текстовых черновиков в сутки (по умолчанию 50).
//
// Зачем сервер: ключ Replicate (платный) нельзя хранить в браузере —
// любой посетитель мог бы его скопировать и тратить ваши деньги.
// Функция:
//   1) проверяет, что пользователь вошёл и он преподаватель;
//   2) ограничивает число генераций в сутки (секрет VIDEO_DAILY_LIMIT, по умолчанию 10);
//   3) отправляет задание в Replicate и сохраняет его в таблицу video_jobs;
//   4) когда видео готово — копирует его в хранилище media
//      (ссылки Replicate живут около часа) и возвращает постоянную ссылку.
//
// Секреты (Supabase → Edge Functions → Secrets):
//   REPLICATE_API_TOKEN — токен с replicate.com/account/api-tokens (обязательно)
//   VIDEO_DAILY_LIMIT   — сколько видео в сутки может создать один преподаватель (необязательно)
// SUPABASE_URL, SUPABASE_ANON_KEY и SUPABASE_SERVICE_ROLE_KEY Supabase передаёт сам.
// =========================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

// Разрешённые модели и перевод общих настроек в параметры конкретной модели.
// Другие модели вызвать нельзя — это защищает от случайно дорогих запросов.
const MODELS = {
  'wan-video/wan-2.5-t2v-fast': (p) => ({
    prompt: p.prompt, negative_prompt: p.negative || '',
    size: p.aspect === '9:16' ? '720*1280' : '1280*720',
    duration: p.duration >= 10 ? 10 : 5
  }),
  'kwaivgi/kling-v2.5-turbo-pro': (p) => ({
    prompt: p.prompt, negative_prompt: p.negative || '',
    aspect_ratio: ['16:9', '9:16', '1:1'].includes(p.aspect) ? p.aspect : '16:9',
    duration: p.duration >= 10 ? 10 : 5
  }),
  'google/veo-3.1-fast': (p) => ({
    prompt: p.prompt, ...(p.negative ? { negative_prompt: p.negative } : {}),
    aspect_ratio: p.aspect === '9:16' ? '9:16' : '16:9',
    duration: p.duration >= 8 ? 8 : p.duration >= 6 ? 6 : 4,
    resolution: '720p', generate_audio: !!p.audio
  })
};

// Языковая модель для черновиков (вопросы, конспекты, текст диктора)
const TEXT_MODEL = 'openai/gpt-4.1-mini';
const TEXT_SYSTEM = 'Ты — опытный методист цифровой педагогики. Пиши по-русски, точно и просто, без воды и вступлений. ' +
  'Соблюдай запрошенный формат строго, ничего не добавляй до и после. Если факт сомнителен — не выдумывай его. Это черновик: преподаватель проверит и доработает текст.';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const REPLICATE = 'https://api.replicate.com/v1';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Метод не поддерживается' }, 405);
  try {
    const token = Deno.env.get('REPLICATE_API_TOKEN');
    if (!token) return json({ error: 'На сервере не задан секрет REPLICATE_API_TOKEN (Supabase → Edge Functions → Secrets)' }, 500);
    const url = Deno.env.get('SUPABASE_URL'), anon = Deno.env.get('SUPABASE_ANON_KEY'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    // 1. Кто вызывает функцию: проверяем токен входа пользователя
    const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Войдите в аккаунт, чтобы генерировать видео' }, 401);
    const admin = createClient(url, service);           // служебный доступ: обходит RLS, только на сервере
    const { data: prof } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (!prof || !['teacher', 'admin'].includes(prof.role)) return json({ error: 'Генерация доступна только преподавателям' }, 403);

    const body = await req.json().catch(() => ({}));

    // 2. Новое задание
    if (body.action === 'create') {
      const build = MODELS[body.model];
      if (!build) return json({ error: 'Эта модель не разрешена' }, 400);
      const prompt = String(body.prompt || '').trim().slice(0, 2000);
      if (prompt.length < 10) return json({ error: 'Опишите сцену подробнее (не меньше 10 символов)' }, 400);
      const limit = Number(Deno.env.get('VIDEO_DAILY_LIMIT') || 10);
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { count } = await admin.from('video_jobs').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
      if ((count || 0) >= limit) return json({ error: `Достигнут лимит: ${limit} видео за 24 часа` }, 429);

      const r = await fetch(`${REPLICATE}/models/${body.model}/predictions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: build({ ...body, prompt }) })
      });
      const p = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: replicateError(r.status, p) }, r.status === 401 ? 500 : r.status);
      const job = { id: p.id, user_id: user.id, model: body.model, prompt, params: { aspect: body.aspect || '16:9', duration: body.duration || 5, audio: !!body.audio, block: body.block || null }, status: p.status || 'starting' };
      const ins = await admin.from('video_jobs').insert(job);
      if (ins.error) return json({ error: 'Не удалось сохранить задание: ' + ins.error.message + '. Выполните supabase/video.sql' }, 500);
      return json(job);
    }

    // 3. Проверка готовности
    if (body.action === 'status') {
      const { data: job } = await admin.from('video_jobs').select('*').eq('id', String(body.id || '')).eq('user_id', user.id).maybeSingle();
      if (!job) return json({ error: 'Задание не найдено' }, 404);
      if (['succeeded', 'failed', 'canceled'].includes(job.status)) return json(job);   // уже завершено

      const r = await fetch(`${REPLICATE}/predictions/${job.id}`, { headers: { Authorization: `Bearer ${token}` } });
      const p = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: replicateError(r.status, p) }, 502);
      const patch = { status: p.status, error: p.error ? String(p.error).slice(0, 500) : null };
      if (p.status === 'succeeded') {
        const out = Array.isArray(p.output) ? p.output[0] : p.output;
        patch.url = out;
        // Копируем видео в своё хранилище, чтобы ссылка не устарела
        try {
          const v = await fetch(out);
          if (v.ok) {
            const buf = new Uint8Array(await v.arrayBuffer());
            const path = `${user.id}/ai-${job.id}.mp4`;
            const up = await admin.storage.from('media').upload(path, buf, { contentType: 'video/mp4', upsert: true });
            if (!up.error) patch.url = admin.storage.from('media').getPublicUrl(path).data.publicUrl;
          }
        } catch (_) { /* оставим ссылку Replicate — она временная, но рабочая */ }
        patch.predict_time = p.metrics && p.metrics.predict_time ? p.metrics.predict_time : null;
      }
      await admin.from('video_jobs').update(patch).eq('id', job.id);
      return json({ ...job, ...patch });
    }

    // 4. Черновик текста (вопросы теста, конспект, текст диктора) — языковая модель GPT-4.1 mini
    if (body.action === 'text') {
      const prompt = String(body.prompt || '').trim().slice(0, 6000);
      if (prompt.length < 10) return json({ error: 'Слишком короткий запрос' }, 400);
      const limit = Number(Deno.env.get('TEXT_DAILY_LIMIT') || 50);
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { count } = await admin.from('ai_usage').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id).eq('kind', 'text').gte('created_at', since);
      if ((count || 0) >= limit) return json({ error: `Достигнут лимит: ${limit} текстовых черновиков за 24 часа` }, 429);
      const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const r = await fetch(`${REPLICATE}/models/${TEXT_MODEL}/predictions`, {
        method: 'POST', headers: { ...H, Prefer: 'wait=50' },
        body: JSON.stringify({ input: { system_prompt: TEXT_SYSTEM, prompt, max_completion_tokens: 2500, temperature: 0.4 } })
      });
      let p = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: replicateError(r.status, p) }, r.status === 401 ? 500 : r.status);
      // если ответ не успел за время ожидания — дожидаемся ещё до ~50 секунд
      for (let i = 0; i < 25 && !['succeeded', 'failed', 'canceled'].includes(p.status); i++) {
        await new Promise((ok) => setTimeout(ok, 2000));
        p = await (await fetch(`${REPLICATE}/predictions/${p.id}`, { headers: H })).json().catch(() => p);
      }
      if (p.status !== 'succeeded') return json({ error: p.error ? 'Модель вернула ошибку: ' + p.error : 'Модель не ответила вовремя — попробуйте ещё раз' }, 504);
      await admin.from('ai_usage').insert({ user_id: user.id, kind: 'text' });
      return json({ text: Array.isArray(p.output) ? p.output.join('') : String(p.output || '') });
    }

    return json({ error: 'Неизвестное действие' }, 400);
  } catch (e) {
    return json({ error: 'Ошибка сервера: ' + (e && e.message ? e.message : String(e)) }, 500);
  }
});

// Понятные сообщения вместо технических ошибок Replicate
function replicateError(status, p) {
  if (status === 401) return 'Неверный REPLICATE_API_TOKEN — проверьте секрет функции';
  if (status === 402) return 'На счёте Replicate нет средств: пополните баланс на replicate.com/account/billing';
  if (status === 404) return 'Модель не найдена на Replicate';
  if (status === 422) return 'Модель не приняла параметры: ' + (p.detail || 'проверьте промпт');
  if (status === 429) return 'Replicate временно ограничил запросы — попробуйте через минуту';
  return 'Ошибка Replicate: ' + (p.detail || p.title || status);
}
