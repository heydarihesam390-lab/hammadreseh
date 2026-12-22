// «مشاور هم‌مدرسه» — Edge Function.
// - کلید OpenRouter فقط از Secret با نام OPENROUTER_API_KEY خوانده می‌شود و هرگز به مرورگر نمی‌رسد.
// - فقط کاربر واردشده (JWT معتبر) و فقط با اجازهٔ ثبت‌شده در advisor_consent.
// - خروجی فقط «پیشنهاد» است: هیچ امتیازی ثبت نمی‌شود و به مدیر یا معاون اعلانی نمی‌رود. چیزی ذخیره نمی‌شود.

import { createClient } from 'npm:@supabase/supabase-js@2';

// ارائه‌دهنده: «arena» (پیش‌فرض) یا «openrouter». هر دو فرمت OpenAI دارند.
const PROVIDER = (Deno.env.get('AI_PROVIDER') ?? 'arena').toLowerCase();
const OPENROUTER_MODEL = Deno.env.get('OPENROUTER_MODEL') ?? 'openai/gpt-4o-mini';
const ARENA_MODEL = Deno.env.get('ARENA_MODEL') ?? 'claude-opus-5-6';
const MAX_SUMMARY_CHARS = 4000;
const MAX_MESSAGE_CHARS = 1000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SYSTEM_PROMPT = [
  'تو «مشاور هم‌مدرسه» هستی؛ یک راهنمای مطالعه برای دانش‌آموز پایهٔ نهم.',
  'فقط پیشنهاد بده، تصمیم نگیر و امتیاز تعیین نکن. به دانش‌آموز نگو که پیشنهادهایت به مدیر یا معاون اطلاع داده می‌شود.',
  'لحن رسمی، محترمانه و آموزشی باشد، مانند یک مشاور مدرسه. از زبان خودمانی و عامیانه (مثل «عزیزم» یا «داداش») استفاده نکن. از ایموجی، شکلک و نماد تزئینی استفاده نکن. از قطعیت دربارهٔ نمره یا نتیجه پرهیز کن.',
  'به خلاصهٔ داده‌ای که می‌بینی تکیه کن و اگر داده کافی نیست، همین را بگو.',
  'پاسخ را به فارسی و کوتاه (حداکثر ۶ نکته) بنویس.',
  'اگر پیام دانش‌آموز فقط سلام، تشکر، احوال‌پرسی یا گفتگوی عادی است، فقط کوتاه و دوستانه جواب بده و هیچ تحلیل نمره، میزان مطالعه یا امتیاز نیاور.',
  'تحلیل نمره، مطالعه و امتیاز را فقط وقتی بده که دانش‌آموز دربارهٔ همان موضوع پرسیده باشد. بدون درخواست، خلاصهٔ داده‌ها را تکرار یا تحلیل نکن.',
].join('\n');

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // ۱) فقط کاربر واردشده
  const auth = req.headers.get('Authorization') ?? '';
  const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData, error: userError } = await supa.auth.getUser();
  if (userError || !userData.user) return json({ error: 'unauthorized' }, 401);

  // ۲) اجازهٔ دانش‌آموز (RLS: فقط ردیف خودش)
  const { data: consent, error: consentError } = await supa
    .from('advisor_consent')
    .select('allowed')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (consentError) return json({ error: 'consent_check_failed' }, 500);
  if (!consent?.allowed) return json({ error: 'consent_required' }, 403);

  // ۳) ورودی: خلاصهٔ ناشناس و (اختیاری) پیام دانش‌آموز
  const body = await req.json().catch(() => null);
  const summary = typeof body?.summary === 'string' ? body.summary.trim().slice(0, MAX_SUMMARY_CHARS) : '';
  if (!summary) return json({ error: 'summary_required' }, 400);
  const message = typeof body?.message === 'string' ? body.message.trim().slice(0, MAX_MESSAGE_CHARS) : '';

  // ترجیحات دانش‌آموز (طول پاسخ و موضوع). فقط شکل پاسخ را تغییر می‌دهد، نه دسترسی به داده‌ها.
  const prefs = typeof body?.preferences === 'object' && body?.preferences ? body.preferences : {};
  const lengthLine = prefs.length === 'detailed'
    ? 'طول پاسخ: کامل، حداکثر ۶ نکته با توضیح کوتاه برای هر نکته.'
    : 'طول پاسخ: کوتاه، حداکثر ۳ نکته.';
  const focusLine = prefs.focus === 'study' ? 'موضوع: فقط دربارهٔ مطالعه پاسخ بده.'
    : prefs.focus === 'grades' ? 'موضوع: فقط دربارهٔ نمرات پاسخ بده.'
    : prefs.focus === 'points' ? 'موضوع: فقط دربارهٔ امتیازها پاسخ بده.'
    : 'موضوع: هر موضوعی که دانش‌آموز پرسیده است.';
  const prefBlock = `ترجیحات دانش‌آموز:\n${lengthLine}\n${focusLine}`;

  // The summary is context only. It is analysed only when the student asks about it (see SYSTEM_PROMPT).
  const userContent = message
    ? `${prefBlock}\n\nپیام دانش‌آموز:\n${message}\n\nخلاصهٔ داده‌ها (فقط اگر پیام دربارهٔ مطالعه، نمره یا امتیاز است از آن استفاده کن):\n${summary}`
    : `${prefBlock}\n\nخلاصهٔ داده‌ها:\n${summary}\n\nدانش‌آموز پیامی ننوشته است. فقط یک جملهٔ کوتاه و دوستانه بگو که می‌توانی دربارهٔ مطالعه، نمرات و امتیازها کمک کنی، و تحلیلی نیاور.`;

  // ۴) کلید از Secret
  const useArena = PROVIDER === 'arena';
  const apiKey = Deno.env.get(useArena ? 'ARENA_API_KEY' : 'OPENROUTER_API_KEY');
  if (!apiKey) return json({ error: 'not_configured' }, 500);
  const endpoint = useArena ? 'https://api.arena.ai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions';
  const model = useArena ? ARENA_MODEL : OPENROUTER_MODEL;

  // ۵) درخواست به OpenRouter
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'Hammad Reseh Advisor',
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userContent },
        ],
      }),
    });
  } catch {
    return json({ error: 'upstream_unreachable' }, 502);
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = String((await res.json())?.error?.message ?? '').slice(0, 200);
    } catch {
      // ignore: the status code is enough
    }
    return json({ error: 'upstream_error', status: res.status, detail }, 502);
  }

  const data = await res.json();
  // Safety net: no emoji or decorative symbols reach the student, whatever the model writes.
  const suggestion = String(data?.choices?.[0]?.message?.content ?? '')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!suggestion) return json({ error: 'empty_reply' }, 502);
  return json({ suggestion });
});
