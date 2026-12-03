// =========================================================
// EduHub Studio — серверная функция «gemini» (Supabase Edge Function, Deno)
// Основной ИИ-движок платформы: запросы к Google Gemini с КЛЮЧОМ ПЛАТФОРМЫ.
//
// Зачем сервер: ключ платформы нельзя хранить в коде сайта — сайт и репозиторий
// публичные, любой посетитель скопировал бы ключ и тратил вашу квоту.
// Здесь ключ лежит в секретах Supabase и в браузер не попадает.
//
// Функция:
//   1) пускает только вошедших пользователей (токен входа проверяет Supabase);
//   2) ограничивает число запросов в сутки (таблица ai_usage, если она создана);
//   3) пересылает запрос в Gemini и возвращает текст ответа.
//
// Секреты (Supabase → Edge Functions → Secrets):
//   GEMINI_API_KEY        — ключ Gemini платформы (обязательно)
//   GEMINI_MODEL          — модель по умолчанию (необязательно, gemini-2.5-flash)
//   GEMINI_DAILY_LIMIT    — запросов в сутки для преподавателя (необязательно, 150)
//   GEMINI_STUDENT_LIMIT  — запросов в сутки для студента (необязательно, 30)
// SUPABASE_URL, SUPABASE_ANON_KEY и SUPABASE_SERVICE_ROLE_KEY Supabase передаёт сам.
// =========================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const API = 'https://generativelanguage.googleapis.com/v1beta';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Метод не поддерживается' }, 405);
  try {
    const key = Deno.env.get('GEMINI_API_KEY');
    if (!key) return json({ error: 'На сервере не задан ключ платформы GEMINI_API_KEY' }, 503);
    const url = Deno.env.get('SUPABASE_URL')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // 1. Кто вызывает: только вошедшие пользователи
    const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Войдите в аккаунт, чтобы пользоваться ИИ платформы' }, 401);
    const admin = createClient(url, service);           // служебный доступ: только на сервере
    const { data: prof } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    const teacher = !!prof && ['teacher', 'admin'].includes(prof.role);

    const body = await req.json().catch(() => ({}));
    if (body.action === 'ping') return json({ ok: true, model: Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash' });
    const prompt = String(body.prompt || '').trim().slice(0, 20000);
    if (!prompt) return json({ error: 'Пустой запрос' }, 400);
    // Разрешены только текстовые модели Gemini — защита от случайно дорогих запросов
    const model = /^gemini-[\w.-]+$/.test(String(body.model || '')) && !/image|tts|audio|live|veo/i.test(body.model) ? body.model : (Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash');

    // 2. Суточный лимит (если таблица ai_usage ещё не создана — лимит не применяется)
    const limit = Number(Deno.env.get(teacher ? 'GEMINI_DAILY_LIMIT' : 'GEMINI_STUDENT_LIMIT') || (teacher ? 150 : 30));
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count, error: cErr } = await admin.from('ai_usage').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id).eq('kind', 'gemini').gte('created_at', since);
    if (!cErr && (count || 0) >= limit) return json({ error: `Дневной лимит ИИ платформы исчерпан (${limit} запросов). Подключите свой ключ Gemini или попробуйте завтра.` }, 429);

    // 3. Запрос к Gemini
    const r = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        ...(body.system ? { systemInstruction: { parts: [{ text: String(body.system).slice(0, 4000) }] } } : {}),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, ...(body.json ? { responseMimeType: 'application/json' } : {}) }
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = j?.error?.message || ('HTTP ' + r.status);
      return json({ error: r.status === 429 ? 'Квота Gemini платформы временно исчерпана — попробуйте через минуту' : r.status === 404 ? `Модель «${model}» недоступна` : 'Gemini: ' + m }, r.status === 429 ? 429 : 502);
    }
    const cand = (j.candidates || [])[0];
    const text = (cand?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
    if (!text) return json({ error: cand?.finishReason === 'SAFETY' ? 'Ответ заблокирован фильтром безопасности' : 'Пустой ответ модели' }, 502);
    if (!cErr) await admin.from('ai_usage').insert({ user_id: user.id, kind: 'gemini' });
    return json({ text, model });
  } catch (e) {
    return json({ error: 'Ошибка сервера: ' + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
