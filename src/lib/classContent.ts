import { ANNOUNCEMENTS, HOMEWORK, TIMETABLE, type Announcement, type Period } from '../data/mock';
import { getClient } from './auth';
import { loadHomework } from './records';
import { remember } from './offline';
import { isOnline } from './offline';

/**
 * Class-wide content (timetable, announcements) lives in `class_content`; homework lives in its own table (records.ts). Every signed-in student reads it;
 * only the admin can write it (database rules). The screens read HOMEWORK, TIMETABLE and ANNOUNCEMENTS, so this
 * module fills those arrays in place.
 */

type Row = { key: string; value: unknown };

function reviveAnnouncement(a: Announcement): Announcement {
  return a.eventDate ? { ...a, eventDate: new Date(a.eventDate) } : a;
}

/** Every announcement stored for the school (staff see all of them). */
let allAnnouncements: Announcement[] = [];
/** The signed-in viewer: a student's class code, and whether the account is staff. */
let viewerClass: string | null = null;
let viewerIsStaff = false;
/** Weekly timetable of every class, keyed by class code (C1, C2, …). */
let allTimetables: Record<string, Period[][]> = {};

const TIMETABLE_PREFIX = 'timetable:';

/** The screens show only the viewer's own class timetable (staff have none here; they use the editor). */
function publishTimetable() {
  const days = viewerClass ? allTimetables[viewerClass] ?? [] : [];
  TIMETABLE.splice(0, TIMETABLE.length, ...days);
}

/** Timetable of one class, as stored (empty when none). Used by the schedule editor. */
export function getClassTimetable(classCode: string): Period[][] {
  return allTimetables[classCode] ?? [];
}

function publishAnnouncements() {
  const visible = allAnnouncements.filter((a) => viewerIsStaff || !a.classes?.length || (viewerClass !== null && a.classes.includes(viewerClass)));
  ANNOUNCEMENTS.splice(0, ANNOUNCEMENTS.length, ...visible);
}

/** All stored announcements, including those hidden from this viewer. Use it when saving the full list. */
export function getAllAnnouncements(): Announcement[] {
  return allAnnouncements;
}

/** Sets who is looking. Students only see announcements for their class (or for every class). */
export function setAnnouncementViewer(classCode: string | null, staff: boolean) {
  viewerClass = classCode;
  viewerIsStaff = staff;
  publishAnnouncements();
  publishTimetable();
}

export function applyClassContent(rows: Row[]) {
  const by = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, unknown>;
  allTimetables = {};
  for (const r of rows) {
    if (r.key.startsWith(TIMETABLE_PREFIX)) allTimetables[r.key.slice(TIMETABLE_PREFIX.length)] = (r.value as Period[][]) ?? [];
  }
  publishTimetable();
  allAnnouncements = ((by.announcements as Announcement[] | undefined) ?? []).map(reviveAnnouncement);
  publishAnnouncements();
}

export function clearClassContent() {
  applyClassContent([]);
  HOMEWORK.splice(0, HOMEWORK.length);
}

/** Loads all class content. Returns false when it cannot be read. */
export async function loadClassContent(): Promise<boolean> {
  const [r, homeworkOk] = await Promise.all([
    remember<Row[]>('class_content', async () => {
      const client = getClient();
      if (!client) return { ok: false };
      const { data, error } = await client.from('class_content').select('key, value');
      if (error) return { ok: false };
      return { ok: true, value: (data ?? []) as Row[] };
    }),
    loadHomework(),
  ]);
  if (!r.ok) return false;
  applyClassContent(r.value);
  return homeworkOk;
}

/** Admin, or education deputy for a timetable: replaces one section of the class content (database rules decide). */
export async function saveClassContent(key: 'homework' | 'announcements' | `timetable:${string}`, value: unknown): Promise<boolean> {
  if (!isOnline()) return false;
  const client = getClient();
  if (!client) return false;
  // RLS can block an update without an error (0 rows). Ask for the row back and count it.
  const { data, error } = await client
    .from('class_content')
    .update({ value, updated_at: new Date().toISOString() })
    .eq('key', key)
    .select('key');
  return !error && (data?.length ?? 0) > 0;
}

/** Saves one class's weekly timetable (key 'timetable:<code>'). Updates the local copy on success. */
export async function saveClassTimetable(classCode: string, days: Period[][]): Promise<boolean> {
  const ok = await saveClassContent(`timetable:${classCode}`, days);
  if (ok) {
    allTimetables[classCode] = days;
    publishTimetable();
  }
  return ok;
}
