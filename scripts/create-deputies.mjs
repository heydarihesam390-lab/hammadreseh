// ابزار مدیر: ساخت حساب معاونان. هر معاون یک نوع دارد:
//   education  = معاون آموزشی (مشاهده‌ی نمرات و حضور و غیاب، ثبت حضور و غیاب)
//   upbringing = معاون پرورشی (مشاهده و ثبت غیبت‌ها و امتیازهای انضباطی مدرسه)
// رمزها تصادفی ساخته می‌شوند و در فایل خصوصی CSV ذخیره می‌شوند (چاپ نمی‌شوند).
// اجرا (روی رایانهٔ مدیر):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-deputies.mjs <خروجی.csv>
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const [, , outFile] = process.argv;
const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!outFile || !base || !key) {
  console.error('usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-deputies.mjs <out.csv>');
  process.exit(1);
}

const INTERNAL_DOMAIN = 'students.hammadreseh.internal';
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

const DEPUTIES = [
  { username: 'm_rashidi', full_name: 'دبیر رشیدی', kind: 'education' },
  { username: 'm_farajollahi', full_name: 'دبیر فرج‌الهی', kind: 'education' },
  { username: 'm_mahdizadeh', full_name: 'دبیر مهدی‌زاده', kind: 'upbringing' },
];

function makePassword() {
  return randomBytes(12).toString('base64url');
}

async function createUser(row, password) {
  const email = `${row.username}@${INTERNAL_DOMAIN}`;
  const res = await fetch(`${base}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { username: row.username, full_name: row.full_name } }),
  });
  const body = await res.json();
  if (res.ok) return body.id;
  if (/already|registered|exists/i.test(body.msg ?? body.message ?? '')) {
    const list = await (await fetch(`${base}/auth/v1/admin/users?per_page=1000`, { headers })).json();
    const found = (list.users ?? []).find((u) => u.email === email);
    if (found) {
      // حساب از اجرای قبلی است: رمز تازه تنظیم می‌شود تا در فایل خصوصی معتبر بماند.
      const upd = await fetch(`${base}/auth/v1/admin/users/${found.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ password }),
      });
      if (!upd.ok) throw new Error(`تنظیم رمز ناموفق: HTTP ${upd.status}`);
      return found.id;
    }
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

const out = ['username,full_name,kind,password'];
let ok = 0;
for (const row of DEPUTIES) {
  const password = makePassword();
  try {
    const id = await createUser(row, password);
    await upsert('profiles', 'id', { id, username: row.username, full_name: row.full_name });
    await upsert('deputies', 'user_id', { user_id: id, full_name: row.full_name, kind: row.kind });
    out.push(`${row.username},${row.full_name},${row.kind},${password}`);
    ok += 1;
    console.log(`ساخته شد: ${row.username} (${row.kind})`);
  } catch (e) {
    console.error(`${row.username}: ${e.message}`);
  }
}
writeFileSync(outFile, out.join('\n') + '\n', { mode: 0o600 });
console.log(`${ok} از ${DEPUTIES.length} معاون ساخته شد. رمزها در ${outFile} است (چاپ نشد).`);
