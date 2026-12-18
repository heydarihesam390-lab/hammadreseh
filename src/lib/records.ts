import { HOMEWORK, type Homework, type PointEvent, type SubjectGrades, type Assessment } from '../data/mock';
import { getClient } from './auth';
import type { AttendanceRow } from './studentStatus';
import { normalizeClass } from './classes';
import { isGradeKind, type GradeKind } from './gradeKinds';
import { remember } from './offline';
import { isOnline, offlineMessage } from './offline';

/**
 * Grades, points and homework live in their own tables (see supabase/teachers.sql and homework-v2.sql).
 * The database rules decide who may read and write what:
 *  - a student reads only their own grades and points, and all homework;
 *  - a teacher reads and writes only the rows of their own subject;
 *  - the admin reads and writes everything.
 * Functions here only talk to the database; screens decide what to show.
 */

export interface GradeRecord {
  id: string;
  studentId: string;
  subjectId: string;
  score: number;
  max: number;
  title: string | null;
  kind: GradeKind | null; // null only for rows entered before the type became required
  givenOn: string; // YYYY-MM-DD
}

export interface PointRecord {
  id: string;
  studentId: string;
  delta: number;
  reason: string;
  subjectId: string | null;
  givenOn: string;
}

export interface HomeworkRecord {
  id: string;
  subject_id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  steps: string[];
  attachment: Homework['attachment'] | null;
  assigned_at: string;
  due_at: string;
}

export interface HomeworkInput {
  subjectId: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  steps: string[];
  dueDate: string; // YYYY-MM-DD (local)
  dueTime: string; // HH:MM (local)
}

export type Result = { ok: true } | { ok: false; message: string };

const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day of a Date as YYYY-MM-DD. */
export function localDay(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function dayOffset(from: Date, now: Date) {
  return Math.round((startOfLocalDay(from).getTime() - startOfLocalDay(now).getTime()) / DAY);
}

async function currentUserId(): Promise<string | null> {
  const client = getClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

const FAIL: Result = { ok: false, message: 'ارتباط با پایگاه داده برقرار نیست.' };

function failure(error: { message: string }): Result {
  if (/row-level security|permission denied/i.test(error.message)) {
    return { ok: false, message: 'دسترسی این کار را ندارید.' };
  }
  return { ok: false, message: 'انجام نشد. دوباره امتحان کنید.' };
}

/* ---------- grades ---------- */

export async function fetchGrades(studentId: string): Promise<GradeRecord[] | null> {
  const r = await remember<GradeRecord[]>(`grades:${studentId}`, async () => {
    const v = await fetchGrades_live(studentId);
    return v === null ? { ok: false } : { ok: true, value: v };
  });
  return r.ok ? r.value : null;
}

async function fetchGrades_live(studentId: string): Promise<GradeRecord[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('grades')
    .select('id, student_id, subject_id, score, max, title, kind, given_on')
    .eq('student_id', studentId)
    .order('given_on', { ascending: true })
    .order('id', { ascending: true });
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    subjectId: r.subject_id,
    score: Number(r.score),
    max: Number(r.max),
    title: r.title,
    kind: isGradeKind(r.kind) ? r.kind : null,
    givenOn: r.given_on,
  }));
}

export async function fetchPoints(studentId: string): Promise<PointRecord[] | null> {
  const r = await remember<PointRecord[]>(`points:${studentId}`, async () => {
    const v = await fetchPoints_live(studentId);
    return v === null ? { ok: false } : { ok: true, value: v };
  });
  return r.ok ? r.value : null;
}

async function fetchPoints_live(studentId: string): Promise<PointRecord[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('points')
    .select('id, student_id, delta, reason, subject_id, given_on')
    .eq('student_id', studentId)
    .order('given_on', { ascending: false })
    .order('id', { ascending: false });
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    delta: Number(r.delta),
    reason: r.reason,
    subjectId: r.subject_id,
    givenOn: r.given_on,
  }));
}

/** Groups a student's grade rows by subject for the Grades screen. */
export function groupGrades(rows: GradeRecord[]): SubjectGrades[] {
  const map = new Map<string, Assessment[]>();
  for (const r of rows) {
    const item: Assessment = { score: r.score, max: r.max, date: new Date(`${r.givenOn}T00:00:00`), ...(r.title ? { title: r.title } : {}) };
    map.set(r.subjectId, [...(map.get(r.subjectId) ?? []), item]);
  }
  return [...map].map(([subjectId, items]) => ({ subjectId, items }));
}

export function toPointEvents(rows: PointRecord[]): PointEvent[] {
  return rows.map((r) => ({
    id: r.id,
    delta: r.delta,
    reason: r.reason,
    date: new Date(`${r.givenOn}T00:00:00`),
    ...(r.subjectId ? { subjectId: r.subjectId } : {}),
  }));
}

export interface GradeInput {
  studentId: string;
  subjectId: string;
  score: number;
  max: number;
  title: string;
  kind: GradeKind | null;
  givenOn: string;
}

export async function saveGrade(input: GradeInput, id?: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  if (!isGradeKind(input.kind)) return { ok: false, message: 'نوع نمره را انتخاب کنید.' };
  const client = getClient();
  if (!client) return FAIL;
  const row = {
    kind: input.kind,
    student_id: input.studentId,
    subject_id: input.subjectId,
    score: input.score,
    max: input.max,
    title: input.title.trim() || null,
    given_on: input.givenOn,
  };
  const q = id ? client.from('grades').update(row).eq('id', id) : client.from('grades').insert({ ...row, created_by: await currentUserId() });
  const { error } = await q;
  return error ? failure(error) : { ok: true };
}

export async function deleteGrade(id: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return FAIL;
  const { error } = await client.from('grades').delete().eq('id', id);
  return error ? failure(error) : { ok: true };
}

/* ---------- points ---------- */

export interface PointInput {
  studentId: string;
  delta: number;
  reason: string;
  subjectId: string | null; // null = school/staff points (admin only)
  givenOn: string;
}

export async function savePoint(input: PointInput, id?: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return FAIL;
  const row = {
    student_id: input.studentId,
    delta: input.delta,
    reason: input.reason.trim(),
    subject_id: input.subjectId,
    given_on: input.givenOn,
  };
  const q = id ? client.from('points').update(row).eq('id', id) : client.from('points').insert({ ...row, created_by: await currentUserId() });
  const { error } = await q;
  return error ? failure(error) : { ok: true };
}

export async function deletePoint(id: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return FAIL;
  const { error } = await client.from('points').delete().eq('id', id);
  return error ? failure(error) : { ok: true };
}

/* ---------- homework ---------- */

/** Loads all homework rows and fills the HOMEWORK array the student screens read. Returns false on error. */
export async function loadHomework(): Promise<boolean> {
  const r = await remember<HomeworkRecord[]>('homework', async () => {
    const client = getClient();
    if (!client) return { ok: false };
    const { data, error } = await client
      .from('homework')
      .select('id, subject_id, title, description, priority, steps, attachment, assigned_at, due_at')
      .order('due_at', { ascending: true });
    if (error) return { ok: false };
    return { ok: true, value: (data ?? []) as HomeworkRecord[] };
  });
  if (!r.ok) return false;
  // Re-map from the raw rows so day offsets are correct even when the rows came from the cache.
  const now = new Date();
  const items = r.value.map((row) => toHomework(row, now));
  HOMEWORK.splice(0, HOMEWORK.length, ...items);
  return true;
}

export function toHomework(r: HomeworkRecord, now = new Date()): Homework {
  const due = new Date(r.due_at);
  const assigned = new Date(r.assigned_at);
  return {
    id: r.id,
    subjectId: r.subject_id,
    title: r.title,
    description: r.description,
    dueOffset: dayOffset(due, now),
    dueTime: `${pad(due.getHours())}:${pad(due.getMinutes())}`,
    priority: r.priority,
    steps: r.steps ?? [],
    ...(r.attachment ? { attachment: r.attachment } : {}),
    assignedOffset: dayOffset(assigned, now),
  };
}

/** Fetches homework rows directly, for the admin/teacher editor. */
export async function fetchHomeworkRows(): Promise<HomeworkRecord[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('homework')
    .select('id, subject_id, title, description, priority, steps, attachment, assigned_at, due_at')
    .order('due_at', { ascending: false });
  if (error) return null;
  return (data ?? []) as HomeworkRecord[];
}

export async function saveHomework(input: HomeworkInput, id?: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return FAIL;
  const dueAt = new Date(`${input.dueDate}T${input.dueTime || '23:59'}:00`);
  if (Number.isNaN(dueAt.getTime())) return { ok: false, message: 'تاریخ یا ساعت تحویل درست نیست.' };
  const row = {
    subject_id: input.subjectId,
    title: input.title.trim(),
    description: input.description.trim(),
    priority: input.priority,
    steps: input.steps.map((s) => s.trim()).filter(Boolean),
    due_at: dueAt.toISOString(),
  };
  if (id) {
    const { error } = await client.from('homework').update(row).eq('id', id);
    return error ? failure(error) : { ok: true };
  }
  const newId = `hw-${crypto.randomUUID()}`;
  const { error } = await client.from('homework').insert({ ...row, id: newId, assigned_at: new Date().toISOString(), created_by: await currentUserId() });
  return error ? failure(error) : { ok: true };
}

export async function deleteHomework(id: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return FAIL;
  const { error } = await client.from('homework').delete().eq('id', id);
  return error ? failure(error) : { ok: true };
}

/** Local date and time parts for the homework form. */
export function dueParts(dueAt: string) {
  const d = new Date(dueAt);
  return { dueDate: localDay(d), dueTime: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

/* ---------- admin: student status (all students) ---------- */

/** Every grade in the school. The database lets only the admin read all rows. */
export async function fetchAllGrades(): Promise<GradeRecord[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('grades')
    .select('id, student_id, subject_id, score, max, title, kind, given_on')
    .order('given_on', { ascending: true });
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    subjectId: r.subject_id,
    score: Number(r.score),
    max: Number(r.max),
    title: r.title,
    kind: isGradeKind(r.kind) ? r.kind : null,
    givenOn: r.given_on,
  }));
}

/** Every point event in the school (admin only). */
export async function fetchAllPoints(): Promise<PointRecord[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('points')
    .select('id, student_id, delta, reason, subject_id, given_on')
    .order('given_on', { ascending: true });
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    delta: Number(r.delta),
    reason: r.reason,
    subjectId: r.subject_id,
    givenOn: r.given_on,
  }));
}

/** Late and absence records. Pass a student id to limit to one student. */
export async function fetchAttendance(studentId?: string): Promise<AttendanceRow[] | null> {
  const r = await remember<AttendanceRow[]>(`attendance:${studentId ?? 'all'}`, async () => {
    const v = await fetchAttendance_live(studentId);
    return v === null ? { ok: false } : { ok: true, value: v };
  });
  return r.ok ? r.value : null;
}

async function fetchAttendance_live(studentId?: string): Promise<AttendanceRow[] | null> {
  const client = getClient();
  if (!client) return null;
  let q = client.from('attendance').select('id, student_id, on_date, period, kind, excused, note').order('on_date', { ascending: false }).order('period', { ascending: true });
  if (studentId) q = q.eq('student_id', studentId);
  const { data, error } = await q;
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    onDate: r.on_date,
    kind: r.kind as 'late' | 'absent',
    excused: Boolean(r.excused),
    period: Number(r.period),
    note: r.note,
  }));
}

export interface StudentListItem {
  id: string;
  fullName: string;
  className: string | null;
}

/** The student list. Only the full name is shown (never the username). */
/** Student list for staff screens. Staff accounts are left out unless includeStaff is true (used for name lookups). */
export async function fetchStudentList(includeStaff = false): Promise<StudentListItem[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client.from('profiles').select('id, full_name, class_name').order('full_name');
  if (error) return null;
  // Staff accounts are not students: teachers, deputies and the admin (staff_user_ids() returns them to staff only).
  const { data: staffRows } = includeStaff ? { data: [] } : await client.rpc('staff_user_ids');
  const { data: session } = includeStaff ? { data: { session: null } } : await client.auth.getSession();
  const staff = new Set<string>((staffRows ?? []).map((t: unknown) => String(t)));
  const me = session.session?.user.id;
  if (me) staff.add(me);
  return (data ?? [])
    .filter((r) => includeStaff || !staff.has(r.id))
    .map((r) => ({ id: r.id, fullName: r.full_name, className: normalizeClass(r.class_name) }));
}

/* ---------- attendance entry (admin and teachers) ---------- */

export interface AttendanceInput {
  studentId: string;
  onDate: string; // YYYY-MM-DD
  period: number; // زنگ 1..4
  kind: 'late' | 'absent';
  excused: boolean;
}

export async function saveAttendance(input: AttendanceInput): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return { ok: false, message: 'اتصال برقرار نیست.' };
  const { data: sess } = await client.auth.getSession();
  const uid = sess.session?.user.id;
  if (!uid) return { ok: false, message: 'ابتدا وارد شوید.' };
  const { error } = await client.from('attendance').insert({
    student_id: input.studentId,
    on_date: input.onDate,
    period: input.period,
    kind: input.kind,
    excused: input.kind === 'absent' ? input.excused : false,
    created_by: uid,
  });
  return error ? { ok: false, message: 'ثبت انجام نشد. دوباره امتحان کنید.' } : { ok: true };
}

export async function deleteAttendance(id: string): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return { ok: false, message: 'اتصال برقرار نیست.' };
  const { error } = await client.from('attendance').delete().eq('id', id);
  return error ? { ok: false, message: 'حذف انجام نشد.' } : { ok: true };
}

/** Change the type of an existing record (late, excused absence, unexcused absence). */
export async function updateAttendance(id: string, kind: 'late' | 'absent', excused: boolean): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return { ok: false, message: 'اتصال برقرار نیست.' };
  const { error } = await client
    .from('attendance')
    .update({ kind, excused: kind === 'absent' ? excused : false })
    .eq('id', id);
  return error ? { ok: false, message: 'ویرایش انجام نشد.' } : { ok: true };
}

/** Set (or clear) a student's class. Admin only (database rule). */
export async function setStudentClass(studentId: string, code: string | null): Promise<Result> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! };
  const client = getClient();
  if (!client) return { ok: false, message: 'اتصال برقرار نیست.' };
  const { error } = await client.from('profiles').update({ class_name: code }).eq('id', studentId);
  return error ? { ok: false, message: 'تغییر کلاس انجام نشد.' } : { ok: true };
}
