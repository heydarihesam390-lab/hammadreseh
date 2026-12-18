// ابزار مدیر: ساخت حساب معلمان. هر معلم یک درس دارد و فقط به همان درس دسترسی نوشتن دارد.
// فرمت CSV (با سرستون): username,full_name,subject_id,password
// شناسهٔ درس‌ها: farsi, math, quran, defense, religion, science, writing, social, english, art, pe, tech, arabic
// اجرا (روی رایانهٔ مدیر، نه در مرورگر):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-teachers.mjs teachers.csv
import { readFileSync } from 'node:fs';

const SUBJECT_IDS = new Set(['farsi', 'math', 'quran', 'defense', 'religion', 'science', 'writing', 'social', 'english', 'art', 'pe', 'tech', 'arabic']);
const [, , file] = process.argv;
const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!file || !base || !key) {
  console.error('usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-teachers.mjs teachers.csv');
  process.exit(1);
}
const INTERNAL_DOMAIN = 'students.hammadreseh.internal';
const USERNAME_RE = /^[a-z0-9_]{3,32}$/;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim());
const [head, ...rows] = lines;
const cols = head.split(',').map((c) => c.trim());

async function createUser(row) {
  const email = `${row.username}@${INTERNAL_DOMAIN}`;
  const res = await fetch(`${base}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password: row.password, email_confirm: true, user_metadata: { username: row.username, full_name: row.full_name } }),
  });
  const body = await res.json();
  if (res.ok) return body.id;
  if (/already|registered|exists/i.test(body.msg ?? body.message ?? '')) {
    const list = await (await fetch(`${base}/auth/v1/admin/users?per_page=1000`, { headers })).json();
    const found = (list.users ?? []).find((u) => u.email === email);
    if (found) return found.id;
  }
  throw new Error(body.msg ?? body.message ?? `HTTP ${res.status}`);
}

async function upsert(table, onConflict, data) {
  const res = await fetch(`${base}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([data]),
  });
  if (!res.ok) throw new Error(`${table}: ${await res.text()}`);
}

const seen = new Set();
let ok = 0;
for (const [i, line] of rows.entries()) {
  const cells = line.split(',').map((c) => c.trim());
  const row = Object.fromEntries(cols.map((c, j) => [c, cells[j] ?? '']));
  const where = `خط ${i + 2} (${row.username})`;
  const problems = [];
  if (!USERNAME_RE.test(row.username)) problems.push('نام کاربری نامعتبر است');
  if (seen.has(row.username)) problems.push('نام کاربری تکراری در فایل');
  if (!SUBJECT_IDS.has(row.subject_id)) problems.push(`شناسهٔ درس نامعتبر: ${row.subject_id}`);
  if (row.full_name.length < 2) problems.push('نام کامل کوتاه است');
  if (row.password.length < 8) problems.push('رمز باید دست‌کم ۸ نویسه باشد');
  if (problems.length) {
    console.error(`${where}: ${problems.join('؛ ')}`);
    continue;
  }
  seen.add(row.username);
  try {
    const id = await createUser(row);
    await upsert('profiles', 'id', { id, username: row.username, full_name: row.full_name });
    await upsert('teachers', 'user_id', { user_id: id, full_name: row.full_name, subject_id: row.subject_id });
    ok += 1;
    console.log(`ساخته شد: ${row.username} (${row.subject_id})`);
  } catch (e) {
    console.error(`${where}: ${e.message}`);
  }
}
console.log(`${ok} از ${rows.length} معلم ساخته شد.`);
