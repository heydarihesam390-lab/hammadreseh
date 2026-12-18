/**
 * Pure rules for notifications: when a reminder fires, what is skipped, and which
 * announcements are new. No native or DOM calls here, so these rules are unit-tested.
 */

export const QUIET_START_HOUR = 22;
export const QUIET_END_HOUR = 7;
/** Android allows a limited number of pending alarms per app; keep well under it. */
export const MAX_PENDING = 60;
/** Homework reminders fire at this local hour on the day before the due date. */
export const HOMEWORK_REMINDER_HOUR = 16;

/** Reminder ids live in their own range so cancelling never touches other notifications. */
export const HOMEWORK_ID_MIN = 100000;
export const HOMEWORK_ID_SPAN = 900000;

export function inQuietHours(d: Date): boolean {
  const h = d.getHours();
  return h >= QUIET_START_HOUR || h < QUIET_END_HOUR;
}

/** 16:00 on the day before `due`. */
export function homeworkReminderTime(due: Date): Date {
  const at = new Date(due);
  at.setDate(at.getDate() - 1);
  at.setHours(HOMEWORK_REMINDER_HOUR, 0, 0, 0);
  return at;
}

/** Stable positive id for a homework item, inside the homework range. */
export function homeworkNotificationId(homeworkId: string): number {
  let h = 0;
  for (let i = 0; i < homeworkId.length; i++) h = (h * 31 + homeworkId.charCodeAt(i)) | 0;
  return HOMEWORK_ID_MIN + (Math.abs(h) % HOMEWORK_ID_SPAN);
}

export interface HomeworkItem {
  id: string;
  title: string;
  subject: string;
  due: Date;
}

export interface PlannedReminder {
  id: number;
  at: Date;
  title: string;
  body: string;
  route: string;
}

/**
 * Returns the reminders to schedule now: only future ones, never in quiet hours
 * when quiet hours are on, earliest first, at most MAX_PENDING.
 */
export function planHomeworkReminders(items: HomeworkItem[], now: Date, quietHours: boolean): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const it of items) {
    const at = homeworkReminderTime(it.due);
    if (at.getTime() <= now.getTime() + 60_000) continue;
    if (quietHours && inQuietHours(at)) continue;
    out.push({
      id: homeworkNotificationId(it.id),
      at,
      title: `مهلت تکلیف: ${it.subject}`,
      body: it.title,
      route: '/homework',
    });
  }
  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  return out.slice(0, MAX_PENDING);
}

/**
 * Announcement ids that were not seen before.
 * `seen === null` means this is the first run on this device: everything is treated as seen,
 * so a fresh install does not get a burst of old announcements.
 */
export function newAnnouncementIds(seen: string[] | null, current: { id: string }[]): string[] {
  if (seen === null) return [];
  const known = new Set(seen);
  return current.map((a) => a.id).filter((id) => !known.has(id));
}
