// یک‌بار (و بی‌خطر برای تکرار): داده‌های قدیمی را به جدول‌های جدید منتقل می‌کند.
// - تکلیف‌های class_content → جدول homework
// - نمره‌ها و امتیازهای student_data → جدول‌های grades و points (برای هر دانش‌آموز: ابتدا ردیف‌های قبلی او حذف و دوباره وارد می‌شود)
// اجرا: set -a; . ./.env.server; set +a; node scripts/migrate-records.mjs
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!U || !K) throw new Error('SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY لازم است');
// حفاظت: این اسکریپت نمره و امتیازهای موجود دانش‌آموزان را حذف و دوباره می‌سازد.
// پیش از اجرا پشتیبان بگیرید، سپس با تأیید صریح اجرا کنید: node scripts/migrate-records.mjs --yes
if (!process.argv.includes('--yes') && process.env.MIGRATE_CONFIRM !== 'yes') {
  console.error('هشدار: این مهاجرت نمره و امتیاز موجود را پاک می‌کند. برای اجرا از پشتیبان مطمئن شوید و با --yes اجرا کنید.');
  process.exit(1);
}
const H = { apikey: K, Authorization: `Bearer ${K}`, 'Content-Type': 'application/json' };
const TZ = '+03:30'; // Asia/Tehran (بدون ساعت تابستانی)
const dayIso = (d) => d.toISOString().slice(0, 10);
const addDays = (base, n) => new Date(base.getTime() + n * 86400000);
const today = new Date(`${dayIso(new Date(Date.now() + 3.5 * 3600000))}T00:00:00${TZ}`);

async function get(path) {
  const r = await fetch(`${U}/rest/v1/${path}`, { headers: H });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.json();
}
async function call(method, path, body) {
  const r = await fetch(`${U}/rest/v1/${path}`, { method, headers: { ...H, Prefer: 'return=minimal' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
}

// 1) تکلیف‌ها
const cc = await get('class_content?select=value&key=eq.homework');
const hw = cc[0]?.value ?? [];
const hwRows = hw.map((h) => {
  const due = addDays(today, h.dueOffset ?? 0);
  const [hh, mm] = String(h.dueTime ?? '23:59').split(':');
  const dueAt = new Date(`${dayIso(due)}T${hh.padStart(2, '0')}:${(mm ?? '00').padStart(2, '0')}:00${TZ}`);
  const assigned = addDays(today, h.assignedOffset ?? 0);
  return {
    id: h.id,
    subject_id: h.subjectId,
    title: h.title,
    description: h.description ?? '',
    priority: h.priority ?? 'medium',
    steps: h.steps ?? [],
    attachment: h.attachment ?? null,
    assigned_at: assigned.toISOString(),
    due_at: dueAt.toISOString(),
  };
});
if (hwRows.length) await call('POST', 'homework?on_conflict=id', hwRows);
console.log('تکلیف‌ها:', hwRows.length);

// 2) نمره و امتیاز هر دانش‌آموز
const rows = await get('student_data?select=user_id,data');
let g = 0, p = 0;
for (const r of rows) {
  const d = r.data ?? {};
  const grades = (d.grades ?? []).flatMap((s) =>
    (s.items ?? []).map((a) => ({ student_id: r.user_id, subject_id: s.subjectId, score: a.score, max: a.max, title: a.title ?? null, given_on: (a.date ?? dayIso(today)).slice(0, 10) })),
  );
  const points = (d.points ?? []).map((x) => ({ student_id: r.user_id, delta: x.delta, reason: x.reason, subject_id: x.subjectId ?? null, given_on: (x.date ?? dayIso(today)).slice(0, 10) }));
  if (grades.length === 0 && points.length === 0) continue;
  await call('DELETE', `grades?student_id=eq.${r.user_id}`);
  await call('DELETE', `points?student_id=eq.${r.user_id}`);
  if (grades.length) await call('POST', 'grades', grades);
  if (points.length) await call('POST', 'points', points);
  g += grades.length;
  p += points.length;
}
console.log('نمره‌ها:', g, 'امتیازها:', p);
