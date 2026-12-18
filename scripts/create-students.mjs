// ابزار مدیر: ساخت حساب دانش‌آموزان از فایل CSV.
// فرمت CSV (با سرستون): username,full_name,class_name,password
// اجرا (روی سرور یا رایانهٔ مدیر، نه در مرورگر):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-students.mjs students.csv
// کلید سرویس را هرگز در کد برنامه یا در گفتگو نگذارید.
import { readFileSync } from 'node:fs';

const [, , file] = process.argv;
const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!file || !base || !key) {
  console.error('usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-students.mjs students.csv');
  process.exit(1);
}

// نام کاربری به یک نشانی داخلی تبدیل می‌شود. این نشانی هیچ‌گاه ارسال یا نمایش داده نمی‌شود.
const INTERNAL_DOMAIN = process.env.INTERNAL_DOMAIN ?? 'students.hammadreseh.internal';
const USERNAME_RE = /^[a-z0-9_]{3,32}$/;

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const [head, ...rows] = lines;
  const cols = head.split(',').map((c) => c.trim());
  return rows.map((line, i) => {
    const cells = line.split(',').map((c) => c.trim());
    const row = Object.fromEntries(cols.map((c, j) => [c, cells[j] ?? '']));
    return { line: i + 2, ...row };
  });
}

const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

async function createUser(row) {
  const email = `${row.username}@${INTERNAL_DOMAIN}`;
  const res = await fetch(`${base}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email,
      password: row.password,
      email_confirm: true,
      user_metadata: { username: row.username, full_name: row.full_name },
    }),
  });
  const body = await res.json();
  if (res.ok) return body.id;
  // حساب از اجرای قبلی وجود دارد: شناسه‌اش را پیدا می‌کنیم و ادامه می‌دهیم.
  if (/already|registered|exists/i.test(body.msg ?? body.message ?? '')) return findUserId(email);
  throw new Error(body.msg ?? body.message ?? `HTTP ${res.status}`);
}

async function findUserId(email) {
  const res = await fetch(`${base}/auth/v1/admin/users?per_page=1000`, { headers });
  const body = await res.json();
  const found = (body.users ?? []).find((u) => u.email === email);
  if (!found) throw new Error(`حساب ${email} پیدا نشد`);
  return found.id;
}

async function upsertRows(table, rows) {
  const res = await fetch(`${base}/rest/v1/${table}?on_conflict=${table === 'profiles' ? 'id' : 'user_id'}`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`${table}: ${await res.text()}`);
}

async function insertRows(table, rows) {
  const res = await fetch(`${base}/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`${table}: ${await res.text()}`);
}

const rows = parseCsv(readFileSync(file, 'utf8'));
const seen = new Set();
let ok = 0;
for (const row of rows) {
  const problems = [];
  if (!USERNAME_RE.test(row.username)) problems.push('نام کاربری باید ۳ تا ۳۲ نویسه از حروف کوچک انگلیسی، عدد و _ باشد');
  if (seen.has(row.username)) problems.push('نام کاربری تکراری در فایل');
  if (row.full_name.length < 2) problems.push('نام کامل کوتاه است');
  if (row.password.length < 8) problems.push('رمز باید دست‌کم ۸ نویسه باشد');
  if (problems.length) {
    console.error(`خط ${row.line} (${row.username}): ${problems.join('؛ ')}`);
    continue;
  }
  seen.add(row.username);
  try {
    const id = await createUser(row);
    await upsertRows('profiles', [{ id, username: row.username, full_name: row.full_name, class_name: row.class_name || null }]);
    await upsertRows('student_data', [{ user_id: id, data: {} }]);
    ok += 1;
    console.log(`ساخته شد: ${row.username}`);
  } catch (e) {
    console.error(`خط ${row.line} (${row.username}): ${e.message}`);
  }
}
console.log(`${ok} از ${rows.length} حساب ساخته شد.`);
