import { addDays, jParts, startOfDay, schoolDayIndex } from '../lib/format';

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

export const STUDENT = {
  firstName: 'دانش‌آموز',
  fullName: 'دانش‌آموز نمونه',
  initials: 'د‌ن',
  studentId: 'DEMO-0001',
  grade: 'پایهٔ نهم',
  stage: 'متوسطهٔ اول',
  className: 'کلاس نمونه',
  school: 'مدرسهٔ نمونه',
  district: '—',
  year: '۱۴۰۵–۱۴۰۶',
  principal: 'مدیر نمونه',
  deputy: 'معاون نمونه',
};

/* ------------------------------------------------------------------ */
/* Bell schedule                                                       */
/* ------------------------------------------------------------------ */

export interface Slot {
  kind: 'lesson' | 'break';
  period?: number;
  /** 1 or 2 when a period is split into two half-periods (نیم‌زنگ). */
  half?: 1 | 2;
  label?: string;
  start: string;
  end: string;
}

const BREAK = 'زنگ تفریح';

/** Saturday: four 85-minute periods, school ends at 14:00. */
const BELLS_SAT: Slot[] = [
  { kind: 'lesson', period: 1, start: '07:30', end: '08:55' },
  { kind: 'break', label: BREAK, start: '08:55', end: '09:10' },
  { kind: 'lesson', period: 2, start: '09:10', end: '10:35' },
  { kind: 'break', label: BREAK, start: '10:35', end: '10:55' },
  { kind: 'lesson', period: 3, start: '10:55', end: '12:20' },
  { kind: 'break', label: BREAK, start: '12:20', end: '12:35' },
  { kind: 'lesson', period: 4, start: '12:35', end: '14:00' },
];

/** Monday: three 120-minute periods (each half-period is 60 minutes), school ends at 14:00. */
const BELLS_MON: Slot[] = [
  { kind: 'lesson', period: 1, start: '07:30', end: '09:30' },
  { kind: 'break', label: BREAK, start: '09:30', end: '09:45' },
  { kind: 'lesson', period: 2, start: '09:45', end: '11:45' },
  { kind: 'break', label: BREAK, start: '11:45', end: '12:00' },
  { kind: 'lesson', period: 3, start: '12:00', end: '14:00' },
];

/** Sunday, Tuesday, Wednesday: three 90-minute periods, school ends at 12:30. */
const BELLS_SHORT: Slot[] = [
  { kind: 'lesson', period: 1, start: '07:30', end: '09:00' },
  { kind: 'break', label: BREAK, start: '09:00', end: '09:20' },
  { kind: 'lesson', period: 2, start: '09:20', end: '10:50' },
  { kind: 'break', label: BREAK, start: '10:50', end: '11:00' },
  { kind: 'lesson', period: 3, start: '11:00', end: '12:30' },
];

/** Bell schedule per school day. Index 0 = Saturday … 4 = Wednesday. */
export const DAY_BELLS: Slot[][] = [BELLS_SAT, BELLS_SHORT, BELLS_MON, BELLS_SHORT, BELLS_SHORT];

export const PERIOD_NAMES = ['', 'زنگ اول', 'زنگ دوم', 'زنگ سوم', 'زنگ چهارم'];
export const HALF_NAMES = ['', 'نیم‌زنگ اول', 'نیم‌زنگ دوم'];

export interface Lesson {
  subjectId: string;
  topic: string;
  note?: string;
  /** Teacher of this class (e.g. «دبیر نمونه»). Missing = the subject's default teacher; '' = not known. */
  teacher?: string;
}

/** A full period, or a period split into two half-periods. */
export type Period = Lesson | { split: [Lesson, Lesson] };

/** Index 0 = Saturday … 4 = Wednesday. Days have three or four periods. */
export const TIMETABLE: Period[][] = [
  // شنبه
  [
    { subjectId: 'farsi', topic: 'درس دوم • عجایب صُنع حق تعالی' },
    { subjectId: 'math', topic: 'فصل ۱ • مجموعه‌ها و نمایش آن‌ها' },
    { subjectId: 'farsi', topic: 'حکایت و روان‌خوانی', note: 'حکایت درس را برای خوانش در کلاس آماده کنید.' },
    { subjectId: 'math', topic: 'تمرین کلاسی • اجتماع و اشتراک مجموعه‌ها', note: 'ماشین‌حساب لازم نیست.' },
  ],
  // یکشنبه
  [
    { subjectId: 'quran', topic: 'روخوانی، ترجمه و تدبر • درس دوم' },
    { subjectId: 'defense', topic: 'درس دوم • امنیت و تهدید' },
    { subjectId: 'religion', topic: 'گفت‌وگو و پرسش‌وپاسخ' },
  ],
  // دوشنبه
  [
    { subjectId: 'math', topic: 'احتمال و پیشامدهای تصادفی' },
    {
      split: [
        { subjectId: 'science', topic: 'فصل ۱ • مواد و نقش آن‌ها در زندگی' },
        { subjectId: 'writing', topic: 'نوشتهٔ توصیفی • پیش‌نویس' },
      ],
    },
    {
      split: [
        { subjectId: 'science', topic: 'آزمایش • ویژگی فلزها و نافلزها', note: 'برای آزمایش، هر گروه یک تکه سیم مسی بیاورد.' },
        { subjectId: 'social', topic: 'پرسش و گفت‌وگوی کلاسی' },
      ],
    },
  ],
  // سه‌شنبه
  [
    { subjectId: 'english', topic: 'Lesson 1 • Personality' },
    { subjectId: 'social', topic: 'درس تازه • خواندن و خلاصه‌نویسی' },
    { subjectId: 'art', topic: 'طراحی از طبیعت', note: 'مداد طراحی و دفتر هنر همراه داشته باشید.' },
  ],
  // چهارشنبه
  [
    { subjectId: 'pe', topic: 'فوتسال • تمرین پاس‌کاری', note: 'لباس ورزشی فراموش نشود.' },
    { subjectId: 'tech', topic: 'پودمان اول • معرفی پروژه' },
    { subjectId: 'arabic', topic: 'درس اول • مرور درس‌های پایهٔ هفتم و هشتم' },
  ],
];

export const SCHOOL_DAYS = 5;

/* ------------------------------------------------------------------ */
/* Homework                                                            */
/* ------------------------------------------------------------------ */

export type Priority = 'high' | 'medium' | 'low';

export interface Attachment {
  name: string;
  kind: 'pdf' | 'image' | 'doc';
  size: string;
  pages?: number;
  /** Worksheet lines for the simulated preview: [text before, formula, text after]. */
  sheet?: [string, string, string][];
}

export interface Homework {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  dueOffset: number; // days relative to today
  dueTime: string;
  priority: Priority;
  steps: string[];
  attachment?: Attachment;
  doneByDefault?: boolean;
  assignedOffset: number;
}

export const HOMEWORK: Homework[] = [
  {
    id: 'hw-math-sets',
    subjectId: 'math',
    title: 'تمرین‌های صفحهٔ ۸ و ۹ • مجموعه‌ها',
    description:
      'همهٔ تمرین‌های صفحهٔ ۸ و ۹ را در دفتر حل کنید و برگهٔ تمرین را ضمیمهٔ دفتر کنید. برای هر پرسش، مجموعه را هم با عضوها و هم با نمودار ون نشان دهید.',
    dueOffset: 0,
    dueTime: '22:00',
    priority: 'high',
    steps: ['حل تمرین‌های صفحهٔ ۸', 'حل تمرین‌های صفحهٔ ۹', 'حل برگهٔ تمرین'],
    attachment: {
      name: 'برگهٔ تمرین مجموعه‌ها.pdf',
      kind: 'pdf',
      size: '۳۶۰ کیلوبایت',
      pages: 1,
      sheet: [
        ['برای ', 'A = {1, 2, 3, 4} , B = {3, 4, 5}', ' اجتماع و اشتراک دو مجموعه را بنویسید.'],
        ['مجموعهٔ ', '{x ∈ ℕ | x < 6}', ' را با نوشتن عضوها نمایش دهید.'],
        ['همهٔ زیرمجموعه‌های ', '{a, b, c}', ' را بنویسید. این مجموعه چند زیرمجموعه دارد؟'],
        ['احتمال آمدن عدد زوج در پرتاب تاس را با ', 'P(A) = n(A) / n(S)', ' محاسبه کنید.'],
      ],
    },
    assignedOffset: -2,
  },
  {
    id: 'hw-quran-2',
    subjectId: 'quran',
    title: 'روخوانی و ترجمهٔ آیات درس دوم',
    description: 'آیات درس دوم را با رعایت وقف و ابتدا دست‌کم سه بار روخوانی کنید و ترجمهٔ کلمه‌های تازه را در دفتر بنویسید.',
    dueOffset: 1,
    dueTime: '07:30',
    priority: 'medium',
    steps: ['روخوانی آیات', 'نوشتن ترجمهٔ کلمه‌های تازه'],
    assignedOffset: -6,
  },
  {
    id: 'hw-sci-atom',
    subjectId: 'science',
    title: 'رسم مدل اتمی و پاسخ به «فکر کنید»',
    description:
      'مدل اتمی بور را برای اتم‌های کربن و اکسیژن در دفتر رسم کنید و تعداد الکترون‌های هر لایه را بنویسید. به پرسش‌های بخش «فکر کنید» فصل اول هم پاسخ دهید.',
    dueOffset: 2,
    dueTime: '09:45',
    priority: 'high',
    steps: ['رسم مدل اتم کربن', 'رسم مدل اتم اکسیژن', 'پاسخ به «فکر کنید»'],
    attachment: { name: 'نمونهٔ مدل اتمی.jpg', kind: 'image', size: '۸۴۰ کیلوبایت' },
    assignedOffset: -5,
  },
  {
    id: 'hw-writing-sea',
    subjectId: 'writing',
    title: 'نوشتهٔ توصیفی: «ساحل در پاییز»',
    description: 'یک متن توصیفی در حدود ۱۵۰ کلمه بنویسید. دست‌کم از سه حس (دیدن، شنیدن، بوییدن) در توصیف استفاده کنید.',
    dueOffset: 2,
    dueTime: '10:45',
    priority: 'low',
    steps: ['نوشتن پیش‌نویس', 'بازخوانی و پاک‌نویس'],
    assignedOffset: -5,
  },
  {
    id: 'hw-eng-wb',
    subjectId: 'english',
    title: 'Workbook • Lesson 1 • صفحه‌های ۱۰ تا ۱۲',
    description: 'تمرین‌های کتاب کار درس اول را کامل کنید و پنج جمله دربارهٔ ویژگی‌های اخلاقی یکی از دوستانتان بنویسید.',
    dueOffset: 3,
    dueTime: '07:30',
    priority: 'low',
    steps: ['Workbook • صفحهٔ ۱۰', 'Workbook • صفحه‌های ۱۱ و ۱۲', 'Writing • پنج جمله'],
    assignedOffset: -4,
  },
  {
    id: 'hw-arabic-1',
    subjectId: 'arabic',
    title: 'ترجمهٔ متن درس اول',
    description: 'متن درس اول را به فارسی روان ترجمه کنید و فعل‌های ماضی و مضارع را در متن مشخص کنید.',
    dueOffset: 4,
    dueTime: '11:00',
    priority: 'medium',
    steps: ['ترجمهٔ بند اول و دوم', 'ترجمهٔ بند سوم', 'مشخص‌کردن فعل‌ها'],
    assignedOffset: -3,
  },
  {
    id: 'hw-farsi-poem',
    subjectId: 'farsi',
    title: 'حفظ شعر ستایش',
    description: 'شعر ستایش ابتدای کتاب را حفظ کنید و معنی بیت‌ها را در دفتر بنویسید.',
    dueOffset: 0,
    dueTime: '07:30',
    priority: 'medium',
    steps: ['حفظ بیت‌ها', 'نوشتن معنی بیت‌ها'],
    doneByDefault: true,
    assignedOffset: -7,
  },
  {
    id: 'hw-social-map',
    subjectId: 'social',
    title: 'نقشهٔ استان مازندران',
    description: 'روی نقشهٔ خام، شهرستان‌های استان مازندران و رودهای اصلی را مشخص کنید.',
    dueOffset: -2,
    dueTime: '09:20',
    priority: 'low',
    steps: ['علامت‌گذاری شهرستان‌ها', 'رسم رودها'],
    doneByDefault: true,
    assignedOffset: -9,
  },
];

/* ------------------------------------------------------------------ */
/* Classmates (for points and the class roster) */
/* ------------------------------------------------------------------ */

/** Synthetic demo classmates (34 entries, roster order). With the demo profile and subject teacher every channel has 36 members. */
export const CLASSMATES: string[] = [
  'دانش‌آموز 01',   'دانش‌آموز 02',   'دانش‌آموز 03',   'دانش‌آموز 04',
  'دانش‌آموز 05',   'دانش‌آموز 06',   'دانش‌آموز 07',   'دانش‌آموز 08',
  'دانش‌آموز 09',   'دانش‌آموز 10',   'دانش‌آموز 11',   'دانش‌آموز 12',
  'دانش‌آموز 13',   'دانش‌آموز 14',   'دانش‌آموز 15',   'دانش‌آموز 16',
  'دانش‌آموز 17',   'دانش‌آموز 18',   'دانش‌آموز 19',   'دانش‌آموز 20',
  'دانش‌آموز 21',   'دانش‌آموز 22',   'دانش‌آموز 23',   'دانش‌آموز 24',
  'دانش‌آموز 25',   'دانش‌آموز 26',   'دانش‌آموز 27',   'دانش‌آموز 28',
  'دانش‌آموز 29',   'دانش‌آموز 30',   'دانش‌آموز 31',   'دانش‌آموز 32',
  'دانش‌آموز 33',   'دانش‌آموز 34'
];


/* ------------------------------------------------------------------ */
/* Announcements                                                       */
/* ------------------------------------------------------------------ */

export interface Announcement {
  id: string;
  title: string;
  summary: string;
  body: string[];
  tag: string;
  tone: 'primary' | 'tertiary' | 'warning' | 'neutral';
  daysAgo: number;
  author: string;
  pinned?: boolean;
  /** Class codes (A1 … C2) this announcement is for. Missing or empty: every class. */
  classes?: string[];
  unreadByDefault: boolean;
  eventOffset?: number;
  /** Absolute event date (takes precedence over eventOffset). */
  eventDate?: Date;
}

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'trip',
    title: 'اردوی آموزشی',
    summary: 'اردوی آموزشی پایهٔ نهم در هفتهٔ آینده برگزار می‌شود. فرم رضایت والدین را تا پایان هفته تحویل دهید.',
    body: [
      'اردوی آموزشی پایهٔ نهم برگزار می‌شود. زمان حرکت و بازگشت در اطلاعیهٔ مدرسه اعلام خواهد شد.',
      'فرم رضایت‌نامهٔ والدین را از دفتر مدرسه دریافت و در مهلت اعلام‌شده تحویل دهید. همراه داشتن وسایل ضروری اعلام‌شده الزامی است.',
      'کلاس‌های آن روز در هفتهٔ بعد جبرانی برگزار می‌شود.',
    ],
    tag: 'اردو',
    tone: 'tertiary',
    daysAgo: 0,
    author: `${STUDENT.deputy} • معاون پرورشی`,
    pinned: true,
    unreadByDefault: true,
    eventOffset: 11,
  },
  {
    id: 'olympiad',
    title: 'المپیاد ورزشی',
    summary: 'روز المپیاد ورزشی کیف و کتاب نیاورید و فقط با لباس ورزشی به مدرسه بیایید.',
    body: [
      'المپیاد ورزشی مدرسه در تاریخ اعلام‌شده برگزار می‌شود.',
      'در این روز کیف و کتاب همراه نیاورید و فقط با لباس ورزشی به مدرسه بیایید.',
    ],
    tag: 'ورزشی',
    tone: 'tertiary',
    daysAgo: 0,
    author: `${STUDENT.deputy} (معاون پرورشی) و دبیر ادبی`,
    unreadByDefault: true,
    eventOffset: 7,
  },
  {
    id: 'exams',
    title: 'برنامهٔ آزمون‌های مستمر مهر',
    summary: 'آزمون‌های مستمر نیم‌سال اول از هفتهٔ آینده آغاز می‌شود.',
    body: [
      'آزمون‌های مستمر مهرماه در ساعت کلاس هر درس برگزار می‌شوند. زمان هر آزمون حداکثر ۲۰ دقیقه است.',
      'ریاضیات: شنبه • علوم تجربی: دوشنبه • زبان انگلیسی: سه‌شنبه • زبان عربی: چهارشنبه.',
      'نتایج آزمون‌ها حداکثر یک هفته پس از برگزاری در بخش کارنامه نمایش داده می‌شود.',
    ],
    tag: 'آموزشی',
    tone: 'primary',
    daysAgo: 0,
    author: 'معاونت آموزشی',
    unreadByDefault: true,
  },
  {
    id: 'parents',
    title: 'جلسهٔ انجمن اولیا و مربیان',
    summary: 'نخستین جلسهٔ سال تحصیلی، پنجشنبه ساعت ۱۰ در سالن اجتماعات.',
    body: [
      'از اولیای محترم دعوت می‌شود در نخستین جلسهٔ انجمن اولیا و مربیان شرکت کنند. در این جلسه برنامهٔ آموزشی سال و طرح‌های فوق‌برنامه معرفی می‌شود.',
      'حضور یکی از والدین کافی است.',
    ],
    tag: 'اولیا',
    tone: 'neutral',
    daysAgo: 2,
    author: `${STUDENT.principal} • مدیر مدرسه`,
    unreadByDefault: false,
  },
  {
    id: 'clubs',
    title: 'ثبت‌نام کلاس‌های فوق‌برنامه',
    summary: 'رباتیک، نجوم و باشگاه کتاب‌خوانی — ظرفیت محدود.',
    body: [
      'ثبت‌نام کلاس‌های فوق‌برنامهٔ نیم‌سال اول آغاز شد: رباتیک (شنبه‌ها)، نجوم رصدی (دوشنبه‌ها) و باشگاه کتاب‌خوانی (چهارشنبه‌ها).',
      'برای ثبت‌نام به دفتر معاونت پرورشی مراجعه کنید. ظرفیت هر کلاس ۱۵ نفر است.',
    ],
    tag: 'فوق‌برنامه',
    tone: 'primary',
    daysAgo: 4,
    author: `${STUDENT.deputy} • معاون پرورشی`,
    unreadByDefault: false,
  },
];

/* ------------------------------------------------------------------ */
/* Grades — continuous assessment, first semester                      */
/* ------------------------------------------------------------------ */

export interface Assessment {
  score: number;
  max: number;
  /** Title and date are shown only when the school has provided them. */
  title?: string;
  date?: Date;
}

export interface SubjectGrades {
  subjectId: string;
  items: Assessment[];
}

/** Synthetic demo scores. The term report card has not been issued yet. */
export const GRADES: SubjectGrades[] = [
  { subjectId: 'art', items: [{ score: 18, max: 20 }, { score: 19, max: 20 }] },
  { subjectId: 'arabic', items: [{ score: 17, max: 20 }, { score: 18, max: 20 }] },
];

/** The official report card (کارنامه) has not been issued yet. */
export const REPORT_CARD_ISSUED = false;

export function avg(items: Assessment[]) {
  return items.reduce((s, a) => s + (a.score / a.max) * 20, 0) / items.length;
}

export function overallAverage() {
  const subj = GRADES.map((g) => avg(g.items));
  return subj.reduce((a, b) => a + b, 0) / subj.length;
}

/* ------------------------------------------------------------------ */
/* Attendance — derived from the calendar                         */
/* ------------------------------------------------------------------ */

export type AttendanceState = 'present' | 'absent' | 'late' | 'excused' | 'holiday' | 'future' | 'none';

export interface AttendanceDay {
  date: Date;
  jDay: number;
  state: AttendanceState;
  note?: string;
  /** Absent for part of the day only (e.g. one half-period). */
  partial?: boolean;
}

/** Attendance records keyed by Jalali «year-month-day». Filled from the database (see lib/attendanceData.ts). */
export type AttendanceEvents = Record<string, { state: AttendanceState; note: string; partial?: boolean }>;


/** First day of the current school year (1 Mehr). */
export function schoolYearStart(today: Date): Date {
  let d = startOfDay(today);
  for (let i = 0; i < 400; i++) {
    const p = jParts(d);
    if (p.month === 7 && p.day === 1) return d;
    d = addDays(d, -1);
  }
  return startOfDay(today);
}

export function isSchoolDay(d: Date) {
  return schoolDayIndex(d) < SCHOOL_DAYS;
}

/** All school days from 1 Mehr until today (inclusive), newest first, with states. */
export function attendanceHistory(today: Date, events: AttendanceEvents = {}): AttendanceDay[] {
  const start = schoolYearStart(today);
  const out: AttendanceDay[] = [];
  let d = startOfDay(today);
  while (d >= start) {
    if (isSchoolDay(d)) {
      const j = jParts(d);
      const ev = events[`${j.year}-${j.month}-${j.day}`];
      out.push({ date: d, jDay: j.day, state: ev?.state ?? 'present', note: ev?.note, partial: ev?.partial });
    }
    d = addDays(d, -1);
  }
  return out;
}

/** Calendar cells for the Jalali month that contains `today`. */
export function monthCalendar(today: Date, events: AttendanceEvents = {}) {
  const hist = new Map(attendanceHistory(today, events).map((a) => [a.date.getTime(), a]));
  let first = startOfDay(today);
  while (jParts(first).day !== 1) first = addDays(first, -1);
  const { month, year } = jParts(first);
  const cells: AttendanceDay[] = [];
  let d = first;
  while (jParts(d).month === month) {
    const rec = hist.get(d.getTime());
    let state: AttendanceState;
    if (rec) state = rec.state;
    else if (!isSchoolDay(d)) state = 'holiday';
    else if (d > today) state = 'future';
    else state = 'none';
    cells.push({ date: d, jDay: jParts(d).day, state, note: rec?.note, partial: rec?.partial });
    d = addDays(d, 1);
  }
  return { month, year, leading: schoolDayIndex(first), cells };
}

/* ------------------------------------------------------------------ */
/* Study — no seed data: the student plans and logs everything         */
/* ------------------------------------------------------------------ */

export const STUDY_QUICK_MINUTES = [15, 30, 45, 60, 90];
export const GOAL_QUICK_MINUTES = [30, 60, 90, 120, 180];

/* ------------------------------------------------------------------ */
/* Points (امتیازات) — synthetic demo fixtures                         */
/* ------------------------------------------------------------------ */

export interface PointEvent {
  id: string;
  /** Positive or negative points. */
  delta: number;
  reason: string;
  /** Subject the points were given in; absent for school/staff points. */
  subjectId?: string;
  /** Who gave the points, for staff points. */
  by?: string;
  date: Date;
}

/** Synthetic demo point history. */
export const MY_POINTS: PointEvent[] = [
  { id: 'pt-demo-1', delta: 1, reason: 'مشارکت در فعالیت کلاسی', subjectId: 'pe', date: new Date(2026, 8, 30) },
  { id: 'pt-demo-2', delta: 2, reason: 'انجام فعالیت پژوهشی', date: new Date(2026, 9, 14) },
];

const MINUS_ONE = new Set(['دانش‌آموز 01', 'دانش‌آموز 02', 'دانش‌آموز 03', 'دانش‌آموز 04', 'دانش‌آموز 05']);

/** Total points of each classmate, in CLASSMATES order (everyone else is on zero). */
export const CLASSMATE_POINTS: number[] = CLASSMATES.map((n) => (MINUS_ONE.has(n) ? -1 : 0));
