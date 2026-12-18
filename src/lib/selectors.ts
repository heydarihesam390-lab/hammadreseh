import { useMemo } from 'react';
import {
  ANNOUNCEMENTS, DAY_BELLS, CLASSMATES, CLASSMATE_POINTS, MY_POINTS, STUDENT, HALF_NAMES, HOMEWORK, PERIOD_NAMES, SCHOOL_DAYS, TIMETABLE,
  type Homework, type Lesson, type Slot,
} from '../data/mock';
import { addDays, fa, minutesOf, schoolDayIndex, startOfDay, dayDiff } from './format';
import { useData, useStore, type AppData, type StudyPlanItem } from './store';
import { useNow } from './clock';

/* ---------------- Timetable ---------------- */

export interface DaySlot extends Slot {
  /** Stable id within a day: "2" for a full period, "2a"/"2b" for half-periods, "b2" for the break before period 2. */
  id: string;
  lesson?: Lesson;
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * Slots of one school day. Days end after their last period (no trailing break),
 * and split periods become two half-period lesson slots.
 */
export function daySlots(dayIdx: number): DaySlot[] {
  const periods = TIMETABLE[dayIdx];
  if (!periods) return [];
  const out: DaySlot[] = [];
  let pendingBreak: Slot | null = null;
  for (const b of DAY_BELLS[dayIdx] ?? []) {
    if (b.kind === 'break') {
      pendingBreak = b;
      continue;
    }
    const p = periods[b.period! - 1];
    if (!p) break;
    if (pendingBreak) {
      out.push({ ...pendingBreak, id: `b${b.period}` });
      pendingBreak = null;
    }
    if ('split' in p) {
      const mid = hhmm(minutesOf(b.start) + Math.ceil((minutesOf(b.end) - minutesOf(b.start)) / 2));
      out.push({ ...b, id: `${b.period}a`, half: 1, end: mid, lesson: p.split[0] });
      out.push({ ...b, id: `${b.period}b`, half: 2, start: mid, lesson: p.split[1] });
    } else {
      out.push({ ...b, id: String(b.period), lesson: p });
    }
  }
  return out;
}

export const lessonSlots = (dayIdx: number) => daySlots(dayIdx).filter((s) => s.kind === 'lesson');

/** «زنگ دوم» or «زنگ دوم • نیم‌زنگ اول». */
export function slotLabel(s: Slot): string {
  const base = PERIOD_NAMES[s.period ?? 0] ?? '';
  return s.half ? `${base} • ${HALF_NAMES[s.half]}` : base;
}

export function maxPeriods(): number {
  return Math.max(...TIMETABLE.map((d) => d.length));
}

export type DayPhase = 'before' | 'lesson' | 'break' | 'after' | 'weekend';

export interface DayStatus {
  phase: DayPhase;
  dayIdx: number;
  current?: DaySlot;
  next?: DaySlot;
  progress: number; // 0..1 within current slot
  remaining: number; // minutes left in current slot
  untilNext: number; // minutes until next lesson starts
  nextSchoolDay: number; // day index to preview when today is over
}

export function nextSchoolDayIdx(fromIdx: number): number {
  for (let i = 1; i <= 7; i++) {
    const d = (fromIdx + i) % 7;
    if (d < SCHOOL_DAYS) return d;
  }
  return 0;
}

export function dayStatus(now: Date): DayStatus {
  const dayIdx = schoolDayIndex(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const base = { dayIdx, progress: 0, remaining: 0, untilNext: 0, nextSchoolDay: nextSchoolDayIdx(dayIdx) };
  if (dayIdx >= SCHOOL_DAYS) return { ...base, phase: 'weekend' };
  const slots = daySlots(dayIdx);
  // No timetable for this day: nothing to track (guards against undefined slots).
  if (!slots.length) return { ...base, phase: 'weekend' };
  const first = slots[0];
  const last = slots[slots.length - 1];
  if (mins < minutesOf(first.start)) {
    return { ...base, phase: 'before', next: first, untilNext: minutesOf(first.start) - mins };
  }
  if (mins >= minutesOf(last.end)) return { ...base, phase: 'after' };
  let i = slots.findIndex((s) => mins >= minutesOf(s.start) && mins < minutesOf(s.end));
  // Between two slots (gap in the timetable): treat the slot that just ended as current.
  if (i < 0) {
    i = -1;
    for (let k = slots.length - 1; k >= 0; k--) {
      if (mins >= minutesOf(slots[k].end)) { i = k; break; }
    }
    if (i < 0) i = 0;
  }
  const cur = slots[i];
  const next = slots.slice(i + 1).find((s) => s.kind === 'lesson');
  const len = minutesOf(cur.end) - minutesOf(cur.start);
  const elapsed = mins - minutesOf(cur.start);
  return {
    ...base,
    phase: cur.kind === 'lesson' ? 'lesson' : 'break',
    current: cur,
    next,
    progress: elapsed / len,
    remaining: len - elapsed,
    untilNext: next ? minutesOf(next.start) - mins : 0,
  };
}

/** The calendar date for a school-day index within the current week (Sat-based). */
export function dateForDayIdx(now: Date, idx: number): Date {
  const today = schoolDayIndex(now);
  let delta = idx - today;
  if (today >= SCHOOL_DAYS) delta += 7; // Thursday/Friday → show next week
  return addDays(startOfDay(now), delta);
}

/* ---------------- Homework ---------------- */

export interface HomeworkView extends Homework {
  done: boolean;
  due: Date;
  personal?: boolean;
  stepsDone: number[];
}

export function buildHomework(data: AppData, now: Date): HomeworkView[] {
  const today = startOfDay(now);
  const official = HOMEWORK.map<HomeworkView>((h) => {
    const due = addDays(today, h.dueOffset);
    const [hh, mm] = h.dueTime.split(':').map(Number);
    due.setHours(hh, mm);
    return {
      ...h,
      due,
      done: data.homeworkDone[h.id] ?? !!h.doneByDefault,
      stepsDone: data.homeworkSteps[h.id] ?? (h.doneByDefault ? h.steps.map((_, i) => i) : []),
    };
  });
  const personal = data.personalTasks.map<HomeworkView>((t) => {
    const due = addDays(startOfDay(new Date(t.createdAt)), t.dueOffset);
    due.setHours(22, 0);
    return {
      id: t.id,
      subjectId: t.subjectId,
      title: t.title,
      description: 'یادآور شخصی که خودتان روی این دستگاه ساخته‌اید. این مورد برای معلم ارسال نمی‌شود.',
      dueOffset: dayDiff(due, today),
      dueTime: '22:00',
      priority: 'medium',
      steps: [],
      assignedOffset: dayDiff(new Date(t.createdAt), today),
      due,
      personal: true,
      done: data.homeworkDone[t.id] ?? false,
      stepsDone: [],
    };
  });
  return [...official, ...personal].sort((a, b) => a.due.getTime() - b.due.getTime());
}

export function useHomework() {
  const data = useData();
  const now = useNow();
  const dayKey = startOfDay(now).getTime();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildHomework(data, now), [data.homeworkDone, data.homeworkSteps, data.personalTasks, dayKey]);
}

/* ---------------- People and days ---------------- */

/** Given name without the «سید» title and without the surname (last word). */
export const firstName = (full: string) => {
  const parts = full.split(' ').filter(Boolean);
  const given = parts[0] === 'سید' ? parts.slice(1) : parts;
  return given.length > 1 ? given.slice(0, -1).join(' ') : given[0] ?? full;
};

/** Two-letter avatar initials: first letter of the given name and of the surname (ignores «سید»). */
export const personInitials = (name: string) => {
  const parts = name.split(' ').filter((w) => w && w !== 'سید');
  return parts.length > 1 ? `${parts[0][0]}\u200c${parts[parts.length - 1][0]}` : name.slice(0, 2);
};
const NAME_COLORS = ['blue', 'violet', 'teal', 'green', 'rose', 'amber', 'orange', 'cyan'];
export const personColor = (i: number) => NAME_COLORS[i % NAME_COLORS.length];

/** End time of a school day («14:00» on Saturday and Monday, «12:30» otherwise). */
export const dayEnd = (dayIdx: number) => {
  const b = DAY_BELLS[dayIdx];
  return b ? b[b.length - 1].end : '';
};

/* ---------------- Announcements ---------------- */

export function announcementUnread(id: string, data: AppData) {
  const a = ANNOUNCEMENTS.find((x) => x.id === id);
  const r = data.announcementRead[id];
  return r === undefined ? !!a?.unreadByDefault : !r;
}

export function useUnreadAnnouncements() {
  const data = useData();
  return useMemo(() => ANNOUNCEMENTS.filter((a) => announcementUnread(a.id, data)).length, [data.announcementRead]);
}

/* ---------------- Study ---------------- */

export interface StudyRecord {
  id: string;
  date: Date;
  subjectId: string;
  minutes: number;
  planId?: string;
}

/** Every study session the student logged on this device (there is no seed data). */
export function useStudy(): StudyRecord[] {
  const study = useStore((s) => s.data.study);
  return useMemo(
    () => study.map((s) => ({ id: s.id, date: new Date(s.date), subjectId: s.subjectId, minutes: s.minutes, planId: s.planId })),
    [study],
  );
}

export const useStudyGoal = () => useStore((s) => s.data.studyGoal);
export const useStudyPlan = () => useStore((s) => s.data.studyPlan);

/** Planned sessions for a weekday (0 = Saturday … 6 = Friday), sorted by start time. */
export function planForDay(plan: StudyPlanItem[], dayIdx: number): StudyPlanItem[] {
  return plan.filter((p) => p.days.includes(dayIdx)).sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
}

/** Id of the log entry created when a planned session is ticked for a date. */
export const planEntryId = (planId: string, date: Date) => `p-${planId}-${startOfDay(date).getTime()}`;

/** Dates Saturday … Friday of the week that contains `now`. */
export function weekDates(now: Date): Date[] {
  const sat = addDays(startOfDay(now), -schoolDayIndex(now));
  return Array.from({ length: 7 }, (_, i) => addDays(sat, i));
}

/* ---------------- Points ---------------- */

export interface RankRow {
  name: string;
  score: number;
  /** Competition ranking: equal scores share a rank (1, 2, 2, 4 …). */
  rank: number;
  me: boolean;
  /** Index in CLASSMATES, or -1 for Hesam. */
  idx: number;
}

export const myPointsTotal = () => MY_POINTS.reduce((a, p) => a + p.delta, 0);

/** Position in the class roster (by surname); Hesam sits between سید محمد حسینی and محمد هادی حیدری. */
const rosterPos = (r: { idx: number }) => (r.idx === -1 ? CLASSMATES.indexOf('سید محمد حسینی') + 0.5 : r.idx);

/** Whole class (Hesam included) ordered from the highest score to the lowest, negatives last. */
export function classRanking(): RankRow[] {
  const rows = [
    ...CLASSMATES.map((name, idx) => ({ name, score: CLASSMATE_POINTS[idx] ?? 0, me: false, idx })),
    { name: STUDENT.fullName, score: myPointsTotal(), me: true, idx: -1 },
  ].sort((a, b) => b.score - a.score || rosterPos(a) - rosterPos(b));
  return rows.map((r, i) => ({ ...r, rank: rows.findIndex((x) => x.score === r.score) + 1 || i + 1 }));
}

/** «+۳» / «−۲» / «۰» with a real minus sign. */
export const faSigned = (n: number) => (n > 0 ? `+${fa(n)}` : n < 0 ? `−${fa(-n)}` : fa(0));
