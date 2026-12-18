import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { getState } from './store';
import { ANNOUNCEMENTS, HOMEWORK, type Homework } from '../data/mock';
import { SUBJECTS } from '../data/subjects';
import {
  HOMEWORK_ID_MIN,
  HOMEWORK_ID_SPAN,
  newAnnouncementIds,
  planHomeworkReminders,
  inQuietHours,
  type HomeworkItem,
} from './notifyPlan';

/**
 * Native notifications (Android APK).
 *
 * Reminders are scheduled on the device with AlarmManager through @capacitor/local-notifications,
 * so they fire even when the app is closed. They are rebuilt from the data the app already has
 * (homework and announcements) each time the student session loads or the settings change.
 * Web browsers get nothing from this module: it returns early.
 *
 * Not included yet: instant push for announcements posted while the app is closed. That needs a
 * Firebase project and a server sender, which are separate set-up steps.
 */

const CHANNEL_HOMEWORK = 'homework';
const CHANNEL_ANNOUNCEMENTS = 'announcements';
const SEEN_KEY = 'hm-seen-announcements';
const ANNOUNCE_ID_MIN = 50000;
const ANNOUNCE_ID_SPAN = 49000;

export const isNativeApp = () => Capacitor.isNativePlatform();

let navigateTo: ((path: string) => void) | null = null;
let listening = false;

/** The router registers its navigate function here so a tapped notification opens the right screen. */
export function setNotificationNavigator(fn: (path: string) => void) {
  navigateTo = fn;
}

/** Creates the Android channels and listens for taps. Safe to call more than once. */
export async function installNotifications() {
  if (!isNativeApp() || listening) return;
  listening = true;
  await LocalNotifications.createChannel({
    id: CHANNEL_HOMEWORK,
    name: 'تکلیف و مهلت',
    description: 'یادآوری مهلت تکلیف‌ها',
    importance: 4,
    visibility: 1,
    vibration: true,
  });
  await LocalNotifications.createChannel({
    id: CHANNEL_ANNOUNCEMENTS,
    name: 'اطلاعیه‌های مدرسه',
    description: 'اطلاعیه‌های تازهٔ مدرسه',
    importance: 4,
    visibility: 1,
    vibration: true,
  });
  await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const route = event.notification.extra?.route;
    if (typeof route === 'string' && navigateTo) navigateTo(route);
  });
}

/** Asks Android for permission (once; later calls just report the state). */
export async function requestNotificationAccess(): Promise<boolean> {
  if (!isNativeApp()) return false;
  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') return true;
  const asked = await LocalNotifications.requestPermissions();
  return asked.display === 'granted';
}

async function notificationsAllowed(): Promise<boolean> {
  if (!isNativeApp()) return false;
  const status = await LocalNotifications.checkPermissions();
  return status.display === 'granted';
}

/** Removes only the reminders this module created. */
async function cancelOwnReminders() {
  const pending = await LocalNotifications.getPending();
  const ids = pending.notifications
    .map((n) => n.id)
    .filter((id) => id >= HOMEWORK_ID_MIN && id < HOMEWORK_ID_MIN + HOMEWORK_ID_SPAN);
  if (ids.length) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
}

/** The absolute due time of a homework item. HOMEWORK stores a day offset and a clock time. */
function dueOf(h: Homework, now: Date): Date {
  const [hh, mm] = h.dueTime.split(':').map(Number);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + h.dueOffset, hh, mm, 0, 0);
  return d;
}

function subjectName(id: string): string {
  return SUBJECTS[id]?.name ?? '';
}

/**
 * Rebuilds every scheduled reminder from the current data and settings.
 * Call after the student session loads, after homework or announcements change, and when a setting changes.
 * Staff accounts pass isStudent = false and get no reminders.
 */
export async function refreshNotifications(isStudent: boolean): Promise<void> {
  if (!isNativeApp()) return;
  await cancelOwnReminders();
  if (!isStudent || !(await notificationsAllowed())) return;

  const { prefs } = getState();
  const now = new Date();

  if (prefs.notify.homework) {
    const items: HomeworkItem[] = HOMEWORK.map((h) => ({
      id: h.id,
      title: h.title,
      subject: subjectName(h.subjectId),
      due: dueOf(h, now),
    }));
    const plan = planHomeworkReminders(items, now, prefs.quietHours);
    if (plan.length) {
      const notifications: LocalNotificationSchema[] = plan.map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        schedule: { at: r.at, allowWhileIdle: true },
        channelId: CHANNEL_HOMEWORK,
        smallIcon: 'ic_stat_hammadreseh',
        extra: { route: r.route },
      }));
      await LocalNotifications.schedule({ notifications });
    }
  }
}

/**
 * Shows a notification for announcements that appeared since the last check.
 * The first run on a device only records what is there, so old announcements do not flood the tray.
 */
export async function notifyNewAnnouncements(isStudent: boolean): Promise<void> {
  if (!isNativeApp() || !isStudent) return;
  const { prefs } = getState();
  const raw = localStorage.getItem(SEEN_KEY);
  const seen = raw ? (JSON.parse(raw) as string[]) : null;
  const fresh = newAnnouncementIds(seen, ANNOUNCEMENTS);
  localStorage.setItem(SEEN_KEY, JSON.stringify(ANNOUNCEMENTS.map((a) => a.id)));
  if (!fresh.length || !prefs.notify.announcements || !(await notificationsAllowed())) return;
  // Announcements stay in the app either way; in quiet hours we do not interrupt.
  if (prefs.quietHours && inQuietHours(new Date())) return;

  const at = new Date(Date.now() + 1000);
  const notifications: LocalNotificationSchema[] = fresh.slice(0, 10).map((id) => {
    const a = ANNOUNCEMENTS.find((x) => x.id === id);
    return {
      id: ANNOUNCE_ID_MIN + (hashId(id) % ANNOUNCE_ID_SPAN),
      title: 'اطلاعیهٔ تازه',
      body: a?.title ?? 'اطلاعیهٔ جدید مدرسه',
      schedule: { at, allowWhileIdle: true },
      channelId: CHANNEL_ANNOUNCEMENTS,
      smallIcon: 'ic_stat_hammadreseh',
      extra: { route: '/announcements' },
    };
  });
  await LocalNotifications.schedule({ notifications });
}

function hashId(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Called on sign-out: no reminders for the next account. */
export async function clearNotifications(): Promise<void> {
  if (!isNativeApp()) return;
  await cancelOwnReminders();
  localStorage.removeItem(SEEN_KEY);
}
