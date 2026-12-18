// افزودن دانش‌آموز توسط مدیر و معاون (Edge Function).
// - فقط کاربر واردشدهٔ مدیر یا معاون (is_admin یا deputy_kind) می‌تواند دانش‌آموز بسازد.
// - نام کاربری ورود = کد ملی. رمز اولیه به‌صورت تصادفی ساخته می‌شود و فقط یک‌بار در پاسخ به همان کاربر برمی‌گردد.
// - رمز هرگز در لاگ یا دیتابیس ذخیره نمی‌شود. پس از اولین ورود، دانش‌آموز پیشنهاد تغییر رمز می‌بیند (اجباری نیست).
// - کلید سرویس فقط در محیط Edge Function است و به مرورگر نمی‌رسد.
// - اگر مرحلهٔ بعدی شکست بخورد، حساب ساخته‌شده حذف می‌شود تا دانش‌آموز نیمه‌کاره نماند.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const INTERNAL_DOMAIN = Deno.env.get('INTERNAL_DOMAIN') ?? 'students.hammadreseh.internal';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// ارقام فارسی و عربی به لاتین تبدیل می‌شوند.
function toAsciiDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = toAsciiDigits(v.trim());
  if (!t) return null;
  return t.slice(0, max);
}

function nationalCode(v: unknown): string | null {
  const t = text(v, 10);
  return t && /^[0-9]{10}$/.test(t) ? t : null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

// رمز تصادفی بدون حروف مشتبه (I, l, O, 0, 1).
function temporaryPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // ۱) کاربر واردشده و نقش او (مدیر یا معاون)
  const auth = req.headers.get('Authorization') ?? '';
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: auth } } });
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) return json({ error: 'unauthorized' }, 401);

  const { data: isAdmin } = await caller.rpc('is_admin');
  const { data: kind } = await caller.rpc('deputy_kind');
  if (!isAdmin && !kind) return json({ error: 'forbidden' }, 403);

  // ۲) ورودی و اعتبارسنجی
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'invalid_body' }, 400);

  const input = {
    full_name: text(body.full_name, 80),
    national_code: nationalCode(body.national_code),
    grade: text(body.grade, 40),
    class_name: text(body.class_name, 40),
    birth_date: text(body.birth_date, 10),
    gender: body.gender === 'boy' || body.gender === 'girl' ? body.gender : null,
    home_address: text(body.home_address, 500),
    home_phone: text(body.home_phone, 20),
    student_phone: text(body.student_phone, 20),
    father_name: text(body.father_name, 80),
    father_national_code: nationalCode(body.father_national_code),
    father_job: text(body.father_job, 80),
    father_mobile: text(body.father_mobile, 20),
    father_work_phone: text(body.father_work_phone, 20),
    mother_name: text(body.mother_name, 80),
    mother_national_code: nationalCode(body.mother_national_code),
    mother_job: text(body.mother_job, 80),
    mother_mobile: text(body.mother_mobile, 20),
    mother_work_phone: text(body.mother_work_phone, 20),
    staff_note: text(body.staff_note, 2000),
  };

  // الزامی: نام، کد ملی، پایه، کلاس و تلفن دانش‌آموز
  const missing = (['full_name', 'national_code', 'grade', 'class_name', 'student_phone'] as const).filter(
    (k) => !input[k],
  );
  if (missing.length) return json({ error: 'missing_fields', fields: missing }, 400);
  if (input.birth_date && !/^\d{4}-\d{2}-\d{2}$/.test(input.birth_date)) {
    return json({ error: 'invalid_birth_date' }, 400);
  }
  if (typeof body.national_code === 'string' && body.national_code.trim() && !input.national_code) {
    return json({ error: 'invalid_national_code' }, 400);
  }

  const admin: SupabaseClient = createClient(url, serviceKey, { auth: { persistSession: false } });

  // ۳) کد ملی تکراری (قید یکتایی هم هست، اما پیام روشن‌تر است)
  const { data: dup } = await admin.from('student_identity').select('user_id').eq('national_code', input.national_code!).maybeSingle();
  if (dup) return json({ error: 'duplicate_national_code' }, 409);

  // ۴) ساخت حساب ورود
  const username = input.national_code!;
  const email = `${username}@${INTERNAL_DOMAIN}`;
  const password = temporaryPassword();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      username,
      full_name: input.full_name,
      // پیشنهاد تغییر رمز پس از اولین ورود (اجباری نیست)
      password_change_suggested: true,
    },
  });
  if (createError || !created.user) {
    const msg = createError?.message ?? '';
    if (/already|registered|exists/i.test(msg)) return json({ error: 'duplicate_username' }, 409);
    return json({ error: 'create_user_failed' }, 500);
  }
  const userId = created.user.id;

  // اگر یکی از مراحل بعدی شکست بخورد، حساب را پاک می‌کنیم.
  const rollback = async () => {
    await admin.auth.admin.deleteUser(userId);
  };

  // ۵) پروفایل، کد ملی و مشخصات تماس
  const { error: profileError } = await admin.from('profiles').upsert({
    id: userId,
    username,
    full_name: input.full_name,
    class_name: input.class_name,
    grade: input.grade,
  });
  if (profileError) {
    await rollback();
    return json({ error: 'profile_failed' }, 500);
  }

  const { error: identityError } = await admin.from('student_identity').insert({
    user_id: userId,
    national_code: input.national_code,
  });
  if (identityError) {
    await rollback();
    if (identityError.code === '23505') return json({ error: 'duplicate_national_code' }, 409);
    return json({ error: 'identity_failed' }, 500);
  }

  const { error: contactsError } = await admin.from('student_contacts').insert({
    user_id: userId,
    birth_date: input.birth_date,
    gender: input.gender,
    home_address: input.home_address,
    home_phone: input.home_phone,
    student_phone: input.student_phone,
    father_name: input.father_name,
    father_national_code: input.father_national_code,
    father_job: input.father_job,
    father_mobile: input.father_mobile,
    father_work_phone: input.father_work_phone,
    mother_name: input.mother_name,
    mother_national_code: input.mother_national_code,
    mother_job: input.mother_job,
    mother_mobile: input.mother_mobile,
    mother_work_phone: input.mother_work_phone,
    staff_note: input.staff_note,
  });
  if (contactsError) {
    await rollback();
    return json({ error: 'contacts_failed' }, 500);
  }

  // ۶) رمز اولیه فقط یک‌بار به کاربر کادر برمی‌گردد.
  return json({ ok: true, username, temporary_password: password, user_id: userId }, 201);
});
