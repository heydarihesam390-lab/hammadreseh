import { getClient } from './auth';
import { isOnline, offlineMessage } from './offline';

/*
 * Daily study reports (see supabase/study-reports.sql).
 * A report is "submitted" for a day when its study_days row exists, even with zero hours.
 * Students may write only the open report day (until 08:00 of the next day); staff (admin and education deputy) can read every report.
 */

/** Hours per subject for one day, e.g. { math: 2, social: 3 }. */
export type DayHours = Record<string, number>;

export interface StudyDay {
  submitted: boolean;
  hours: DayHours;
}

/** Shape used by the weekly views: day ISO (YYYY-MM-DD) -> report. */
export type StudyWeek = Record<string, StudyDay>;

export const WEEK_LENGTH = 7; // Saturday .. Friday (study week, settled on Friday)

const TZ = 'Asia/Tehran';

/** Today's date in Tehran as YYYY-MM-DD. */
export function tehranDay(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** A day's report stays open until this hour (Tehran) on the following day. */
export const REPORT_CUTOFF_HOUR = 8;

/**
 * The report day that is open right now. Until 08:00 the previous day is still open:
 * Monday's report can be sent until Tuesday 08:00; after that, Tuesday's report opens.
 */
export function reportDay(now: Date = new Date()): string {
  return tehranDay(new Date(now.getTime() - REPORT_CUTOFF_HOUR * 3600 * 1000));
}

/** Adds days to a YYYY-MM-DD string (calendar arithmetic, no timezone involved). */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d + n);
  return new Date(t).toISOString().slice(0, 10);
}

/** The Saturday that starts the school week containing `iso`. JS getUTCDay: Sun=0 .. Sat=6. */
export function weekStartOf(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const sinceSat = (dow + 1) % 7;
  return addDays(iso, -sinceSat);
}

/** The seven days of the study week that starts at `start` (Saturday .. Friday). */
export function weekDays(start: string): string[] {
  return Array.from({ length: WEEK_LENGTH }, (_, i) => addDays(start, i));
}

/** Short Persian weekday label for a YYYY-MM-DD string. */
export function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('fa-IR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

async function currentUser(): Promise<string | null> {
  const client = getClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

/**
 * Stores today's report for the signed-in student: marks the day submitted and replaces its hours.
 * Only today can be written (enforced again by RLS on the server).
 */
export async function submitStudyDay(day: string, hours: DayHours): Promise<SaveResult> {
  if (!isOnline()) return { ok: false, message: offlineMessage()! } as SaveResult;
  const client = getClient();
  const uid = await currentUser();
  if (!client || !uid) return { ok: false, error: 'برای ثبت گزارش باید وارد حساب شوید.' };
  const payload: Record<string, number> = {};
  for (const [k, h] of Object.entries(hours)) if (h > 0) payload[k] = h;
  // One database call (one transaction): the day's old rows are replaced, or nothing changes.
  const { error } = await client.rpc('submit_study_day', { p_day: day, p_hours: payload });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Reads a student's reports for one school week. Returns null when the backend is unavailable. */
export async function fetchStudyWeek(studentId: string, start: string): Promise<StudyWeek | null> {
  const client = getClient();
  if (!client) return null;
  const end = addDays(start, WEEK_LENGTH - 1);
  const [days, hours] = await Promise.all([
    client.from('study_days').select('day').eq('user_id', studentId).gte('day', start).lte('day', end),
    client.from('study_hours').select('day, subject_id, hours').eq('user_id', studentId).gte('day', start).lte('day', end),
  ]);
  if (days.error || hours.error) return null;
  return buildWeek(start, days.data ?? [], hours.data ?? []);
}

/** Per-student week summary for staff: studentId -> week. */
export async function fetchStudyWeekForAll(start: string): Promise<Record<string, StudyWeek> | null> {
  const client = getClient();
  if (!client) return null;
  const end = addDays(start, WEEK_LENGTH - 1);
  const [days, hours] = await Promise.all([
    client.from('study_days').select('user_id, day').gte('day', start).lte('day', end),
    client.from('study_hours').select('user_id, day, subject_id, hours').gte('day', start).lte('day', end),
  ]);
  if (days.error || hours.error) return null;
  const out: Record<string, StudyWeek> = {};
  const ensure = (uid: string) => (out[uid] ??= emptyWeek(start));
  for (const r of days.data ?? []) {
    const w = ensure(r.user_id);
    w[r.day] = { submitted: true, hours: w[r.day]?.hours ?? {} };
  }
  for (const r of hours.data ?? []) {
    const w = ensure(r.user_id);
    const cur = w[r.day] ?? { submitted: false, hours: {} };
    cur.hours[r.subject_id] = Number(r.hours);
    w[r.day] = cur;
  }
  return out;
}

function emptyWeek(start: string): StudyWeek {
  const w: StudyWeek = {};
  for (const d of weekDays(start)) w[d] = { submitted: false, hours: {} };
  return w;
}

function buildWeek(
  start: string,
  days: { day: string }[],
  hours: { day: string; subject_id: string; hours: number }[],
): StudyWeek {
  const w = emptyWeek(start);
  for (const r of days) if (w[r.day]) w[r.day].submitted = true;
  for (const r of hours) if (w[r.day]) w[r.day].hours[r.subject_id] = Number(r.hours);
  return w;
}

/** Total hours for one day. */
export function totalHours(day: StudyDay | undefined): number {
  return day ? Object.values(day.hours).reduce((a, b) => a + b, 0) : 0;
}

/** Reads the signed-in student's own reports for one school week. */
export async function fetchMyStudyWeek(start: string): Promise<StudyWeek | null> {
  const uid = await currentUser();
  if (!uid) return null;
  return fetchStudyWeek(uid, start);
}

/**
 * Staff read: every student's report for one day (studentId -> report). Students without a
 * submitted report are absent from the map. Null when the backend is unavailable or denied.
 */
export async function fetchStudyDayForAll(day: string): Promise<Record<string, StudyDay> | null> {
  const client = getClient();
  if (!client) return null;
  const [days, hours] = await Promise.all([
    client.from('study_days').select('user_id').eq('day', day),
    client.from('study_hours').select('user_id, subject_id, hours').eq('day', day),
  ]);
  if (days.error || hours.error) return null;
  const out: Record<string, StudyDay> = {};
  for (const r of days.data ?? []) out[r.user_id] = { submitted: true, hours: {} };
  for (const r of hours.data ?? []) {
    const cur = (out[r.user_id] ??= { submitted: false, hours: {} });
    cur.hours[r.subject_id] = Number(r.hours);
  }
  return out;
}
