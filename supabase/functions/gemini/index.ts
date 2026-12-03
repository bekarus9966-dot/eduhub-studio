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
//   GEMINI_MODEL          — модель по умолчанию (необязательно, gemini-3.1-flash-lite)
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
const DEF_MODEL = () => Deno.env.get('GEMINI_MODEL') || 'gemini-3.1-flash-lite';
// Запасные модели: если выбранная перегружена (503), снята (404) или упёрлась в квоту (429) — пробуем следующую
// Сначала быстрые и стабильные Flash-Lite, затем более мощные Flash (под нагрузкой они бывают перегружены).
const FALLBACK = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-flash-latest'];
const TRY_MS = 30000, BUDGET_MS = 80000;   // ожидание одной модели и всего запроса (клиент ждёт 90 с)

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
    if (body.action === 'ping') return json({ ok: true, model: DEF_MODEL() });
    const prompt = String(body.prompt || '').trim().slice(0, 20000);
    if (!prompt) return json({ error: 'Пустой запрос' }, 400);
    // Разрешены только текстовые модели Gemini — защита от случайно дорогих запросов
    const asked = /^gemini-[\w.-]+$/.test(String(body.model || '')) && !/image|tts|audio|live|veo|^gemini-2\.5/i.test(body.model) ? body.model : DEF_MODEL();
    const chain = [asked, ...FALLBACK.filter(m => m !== asked)];

    // 2. Суточный лимит (если таблица ai_usage ещё не создана — лимит не применяется)
    const limit = Number(Deno.env.get(teacher ? 'GEMINI_DAILY_LIMIT' : 'GEMINI_STUDENT_LIMIT') || (teacher ? 150 : 30));
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count, error: cErr } = await admin.from('ai_usage').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id).eq('kind', 'gemini').gte('created_at', since);
    if (!cErr && (count || 0) >= limit) return json({ error: `Дневной лимит ИИ платформы исчерпан (${limit} запросов). Подключите свой ключ Gemini или попробуйте завтра.` }, 429);

    // 3. Запрос к Gemini: по цепочке моделей, пока одна не ответит
    const payload = JSON.stringify({
      ...(body.system ? { systemInstruction: { parts: [{ text: String(body.system).slice(0, 4000) }] } } : {}),
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.6, ...(body.json ? { responseMimeType: 'application/json' } : {}) }
    });
    let text = '', model = asked, lastErr = '', lastStatus = 502;
    const t0 = Date.now();
    for (const m of chain) {
      const left = BUDGET_MS - (Date.now() - t0); if (left < 5000) break;
      let r: Response;
      try { r = await fetch(`${API}/models/${encodeURIComponent(m)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: payload, signal: AbortSignal.timeout(Math.min(TRY_MS, left)) }); }
      catch { lastStatus = 503; lastErr = `модель ${m} не ответила вовремя`; continue; }   // долго думает — пробуем следующую
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        const cand = (j.candidates || [])[0];
        text = (cand?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
        if (text) { model = m; break; }
        lastErr = cand?.finishReason === 'SAFETY' ? 'Ответ заблокирован фильтром безопасности' : 'Пустой ответ модели'; lastStatus = 502;
        if (cand?.finishReason === 'SAFETY') break;
        continue;
      }
      lastStatus = r.status; lastErr = j?.error?.message || ('HTTP ' + r.status);
      if (![404, 429, 500, 503].includes(r.status)) break;      // ошибка запроса/ключа — другие модели не помогут
    }
    if (!text) return json({ error: lastStatus === 429 ? 'Квота Gemini платформы временно исчерпана — попробуйте через минуту' : lastStatus === 503 ? 'Модели Gemini сейчас перегружены — попробуйте через минуту' : 'Gemini: ' + lastErr }, lastStatus === 429 ? 429 : 502);
    if (!cErr) await admin.from('ai_usage').insert({ user_id: user.id, kind: 'gemini' });
    return json({ text, model });
  } catch (e) {
    return json({ error: 'Ошибка сервера: ' + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
