import { getClient, type AuthUser } from './auth';
import { snackbar } from '../components/overlays';
import { GRADES, MY_POINTS, STUDENT } from '../data/mock';
import { fetchGrades, fetchPoints, groupGrades, toPointEvents } from './records';
import { defaultData, replaceData, setDataSaver, type AppData } from './store';
import { clearClassContent, loadClassContent, setAnnouncementViewer } from './classContent';
import { normalizeClass } from './classes';
import { remember, clearOfflineCache } from './offline';
import { clearNotifications, notifyNewAnnouncements, refreshNotifications } from './notifications';

/**
 * Loads and saves the signed-in student's own data.
 * - Name and username come from `profiles` (written by the school's account tool).
 * - Everything else lives in `student_data.data` as one JSON document: the app's AppData keys plus
 *   `grades`, `points` and `studentId`. The database rules make sure a student only reads and writes their own row.
 * The screens read STUDENT, GRADES and MY_POINTS, so this module fills those in place.
 */

const APP_KEYS = Object.keys(defaultData) as (keyof AppData)[];

type Remote = Partial<AppData> & {
  studentId?: string;
};

let activeUserId: string | null = null;

/** Whether the signed-in account is the school admin (checked on the server through is_admin()). */
let adminFlag = false;
/** The subject a teacher account teaches (from the `teachers` table), or null. */
let teacherSubjectId: string | null = null;
/** The deputy kind ('education' or 'upbringing') of a deputy account, or null (from the `deputies` table). */
let deputyKindId: string | null = null;
const roleListeners = new Set<() => void>();
export function isAdminNow() {
  return adminFlag;
}
export function teacherSubjectNow() {
  return teacherSubjectId;
}
export function deputyKindNow() {
  return deputyKindId;
}
/** 'admin' | 'teacher' | 'deputy' | 'student'. */
export function roleNow(): 'admin' | 'teacher' | 'deputy' | 'student' {
  return adminFlag ? 'admin' : teacherSubjectId ? 'teacher' : deputyKindId ? 'deputy' : 'student';
}
export function subscribeRole(l: () => void) {
  roleListeners.add(l);
  return () => roleListeners.delete(l);
}
function setRole(admin: boolean, teacherSubject: string | null, deputyKind: string | null = null) {
  adminFlag = admin;
  teacherSubjectId = teacherSubject;
  deputyKindId = deputyKind;
  roleListeners.forEach((l) => l());
}

function applyStudent(fullName: string, className: string | null, studentId: string) {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  STUDENT.fullName = fullName;
  STUDENT.firstName = words[0] ?? fullName;
  STUDENT.initials = words.map((w) => w[0]).join('\u200c');
  STUDENT.studentId = studentId;
  const code = normalizeClass(className);
  STUDENT.className = code ? `کلاس ${code}` : '';
}

/** Fills the mock-backed screens with one student's data (or clears them when there is none). */
function applyRemote(raw: Remote) {
  const app: Partial<AppData> = {};
  for (const k of APP_KEYS) if (k in raw) (app as Record<string, unknown>)[k] = raw[k];
  replaceData({ ...defaultData, ...app });
}

async function save(app: AppData) {
  const uid = activeUserId;
  const client = getClient();
  if (!uid || !client) return;
  const payload: Remote = { ...app, studentId: STUDENT.studentId };
  const { error } = await client
    .from('student_data')
    .update({ data: payload, updated_at: new Date().toISOString() })
    .eq('user_id', uid);
  if (error) {
    console.warn('ذخیرهٔ اطلاعات دانش‌آموز انجام نشد:', error.message);
    snackbar.show('ذخیرهٔ تغییرات در سرور انجام نشد. اتصال را بررسی کنید؛ تغییر ممکن است در ورود بعدی از بین برود.', undefined, 7000);
  }
}

/** Loads the signed-in student's profile and data. Returns 'error' when the account is not set up. */
export async function loadStudent(user: AuthUser): Promise<'ok' | 'error'> {
  const client = getClient();
  if (!client) return 'error';
  setDataSaver(null);
  const [profile, row, grades, points] = await Promise.all([
    remember<{ full_name: string; class_name: string | null }>(`profile:${user.id}`, async () => {
      const res = await client.from('profiles').select('full_name, class_name').eq('id', user.id).maybeSingle();
      if (res.error || !res.data) return { ok: false };
      return { ok: true, value: res.data };
    }),
    remember<{ data: unknown }>(`student-data:${user.id}`, async () => {
      const res = await client.from('student_data').select('data').eq('user_id', user.id).maybeSingle();
      if (res.error) return { ok: false };
      return { ok: true, value: { data: res.data?.data ?? {} } };
    }),
    fetchGrades(user.id),
    fetchPoints(user.id),
  ]);
  if (!profile.ok || !row.ok || !grades || !points) return 'error';
  const raw = (row.value.data ?? {}) as Remote;
  applyStudent(profile.value.full_name, profile.value.class_name, raw.studentId ?? '');
  applyRemote(raw);
  GRADES.splice(0, GRADES.length, ...groupGrades(grades));
  MY_POINTS.splice(0, MY_POINTS.length, ...toPointEvents(points));
  const contentOk = await loadClassContent();
  const roles = await remember<{ admin: boolean; subject: string | null; kind: string | null }>(`roles:${user.id}`, async () => {
    const [admin, teacher, deputy] = await Promise.all([
      client.rpc('is_admin'),
      client.from('teachers').select('subject_id').eq('user_id', user.id).maybeSingle(),
      client.from('deputies').select('kind').eq('user_id', user.id).maybeSingle(),
    ]);
    if (admin.error || teacher.error || deputy.error) return { ok: false };
    return { ok: true, value: { admin: admin.data === true, subject: teacher.data?.subject_id ?? null, kind: deputy.data?.kind ?? null } };
  });
  const r = roles.ok ? roles.value : { admin: false, subject: null, kind: null };
  setRole(r.admin, r.subject, r.kind);
  setAnnouncementViewer(normalizeClass(profile.value.class_name), r.admin || !!r.subject || !!r.kind);
  activeUserId = user.id;
  setDataSaver(save);
  // Reminders only exist for students; staff accounts never get them.
  studentFlag = !(r.admin || !!r.subject || !!r.kind);
  void refreshNotifications(studentFlag);
  void notifyNewAnnouncements(studentFlag);
  startForegroundRefresh();
  return contentOk ? 'ok' : 'error';
}

/** Clears everything personal when nobody is signed in. */
export function clearStudent() {
  activeUserId = null;
  studentFlag = false;
  clearOfflineCache();
  void clearNotifications();
  setDataSaver(null);
  applyStudent('مهمان', null, '');
  applyRemote({});
  clearClassContent();
  GRADES.splice(0, GRADES.length);
  MY_POINTS.splice(0, MY_POINTS.length);
  setRole(false, null, null);
}

/** True when the signed-in account is a student (not admin, teacher or deputy). */
let studentFlag = false;
export function isStudentNow(): boolean {
  return studentFlag;
}

/**
 * When the app comes back to the foreground (or the tab becomes visible), reload class content and
 * homework, then rebuild reminders. This is how a new announcement is noticed without a restart.
 * Only one listener is installed; it does nothing while signed out.
 */
let foregroundInstalled = false;
function startForegroundRefresh() {
  if (foregroundInstalled || typeof document === 'undefined') return;
  foregroundInstalled = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !activeUserId) return;
    void (async () => {
      const ok = await loadClassContent();
      if (!ok) return;
      await notifyNewAnnouncements(studentFlag);
      await refreshNotifications(studentFlag);
    })();
  });
}
