import { describe, expect, it } from 'vitest';
import {
  HOMEWORK_ID_MIN,
  HOMEWORK_ID_SPAN,
  homeworkNotificationId,
  homeworkReminderTime,
  inQuietHours,
  newAnnouncementIds,
  planHomeworkReminders,
} from '../notifyPlan';

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min, 0, 0);

describe('quiet hours', () => {
  it('covers 22:00 to 07:00 and nothing in the day', () => {
    expect(inQuietHours(at(2026, 10, 31, 22))).toBe(true);
    expect(inQuietHours(at(2026, 10, 31, 23, 59))).toBe(true);
    expect(inQuietHours(at(2026, 10, 31, 6, 59))).toBe(true);
    expect(inQuietHours(at(2026, 10, 31, 7))).toBe(false);
    expect(inQuietHours(at(2026, 10, 31, 16))).toBe(false);
  });
});

describe('homework reminder time', () => {
  it('is 16:00 on the day before the due date', () => {
    const due = at(2026, 11, 3, 22, 0);
    const r = homeworkReminderTime(due);
    expect(r.getFullYear()).toBe(2026);
    expect(r.getMonth()).toBe(10);
    expect(r.getDate()).toBe(2);
    expect(r.getHours()).toBe(16);
    expect(r.getMinutes()).toBe(0);
  });
});

describe('homework notification id', () => {
  it('is stable and inside the homework range', () => {
    const a = homeworkNotificationId('hw-math-sets');
    expect(a).toBe(homeworkNotificationId('hw-math-sets'));
    expect(a).toBeGreaterThanOrEqual(HOMEWORK_ID_MIN);
    expect(a).toBeLessThan(HOMEWORK_ID_MIN + HOMEWORK_ID_SPAN);
  });
});

describe('planHomeworkReminders', () => {
  const now = at(2026, 10, 31, 10);
  it('skips reminders that are already in the past', () => {
    const plan = planHomeworkReminders(
      [{ id: 'old', title: 't', subject: 's', due: at(2026, 11, 1, 9) }], // reminder 31 Oct 16:00 is still future
      now,
      false,
    );
    expect(plan.length).toBe(1);
    const past = planHomeworkReminders([{ id: 'x', title: 't', subject: 's', due: at(2026, 10, 31, 12) }], now, false);
    expect(past.length).toBe(0); // reminder would be 30 Oct 16:00: in the past
  });

  it('keeps the 16:00 reminder when quiet hours are on (16:00 is never quiet)', () => {
    // reminder = day before due at 16:00, never quiet; so force quiet by testing the rule directly
    const plan = planHomeworkReminders([{ id: 'a', title: 't', subject: 's', due: at(2026, 11, 5, 8) }], now, true);
    expect(plan.length).toBe(1);
    expect(plan[0].at.getHours()).toBe(16);
  });

  it('sorts by time and caps the number of pending alarms', () => {
    const items = Array.from({ length: 80 }, (_, i) => ({
      id: `hw-${i}`,
      title: `t${i}`,
      subject: 's',
      due: at(2026, 11, 1 + (i % 25), 9),
    }));
    const plan = planHomeworkReminders(items, now, false);
    expect(plan.length).toBeLessThanOrEqual(60);
    for (let i = 1; i < plan.length; i++) expect(plan[i].at >= plan[i - 1].at).toBe(true);
  });
});

describe('newAnnouncementIds', () => {
  it('treats the first run as seen, so nothing is announced', () => {
    expect(newAnnouncementIds(null, [{ id: 'a' }, { id: 'b' }])).toEqual([]);
  });
  it('returns only ids not seen before', () => {
    expect(newAnnouncementIds(['a'], [{ id: 'a' }, { id: 'b' }, { id: 'c' }])).toEqual(['b', 'c']);
  });
});
