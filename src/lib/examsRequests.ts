import { getClient } from './auth';
import { remember } from './offline';
import { isOnline } from './offline';

/* ---------- exam schedules (برنامه امتحانی) ---------- */

export type ExamKind = 'monthly' | 'term1' | 'term2' | 'quiz' | 'other';

export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  monthly: 'امتحان ماهانه',
  term1: 'امتحان ترم اول',
  term2: 'امتحان ترم دوم',
  quiz: 'امتحان تستی',
  other: 'سایر',
};

export interface ExamItem {
  examDate: string; // YYYY-MM-DD
  book: string;
  lessonFrom: number;
  lessonTo: number;
}

export interface ExamSchedule {
  id: string;
  kind: ExamKind;
  kindLabel: string;
  classes: string[]; // empty = every class
  notes: string;
  createdAt: string;
  items: ExamItem[];
}

export function examTitle(s: Pick<ExamSchedule, 'kind' | 'kindLabel'>): string {
  return s.kind === 'other' ? s.kindLabel || EXAM_KIND_LABEL.other : EXAM_KIND_LABEL[s.kind];
}

export async function fetchExamSchedules(): Promise<ExamSchedule[] | null> {
  const r = await remember<ExamSchedule[]>('exams', async () => {
    const v = await fetchExamSchedules_live();
    return v === null ? { ok: false } : { ok: true, value: v };
  });
  return r.ok ? r.value : null;
}

async function fetchExamSchedules_live(): Promise<ExamSchedule[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('exam_schedules')
    .select('id, kind, kind_label, classes, notes, created_at, exam_items(exam_date, book, lesson_from, lesson_to, position)')
    .order('created_at', { ascending: false });
  if (error || !data) return null;
  return (data as any[]).map((r) => ({
    id: r.id,
    kind: r.kind as ExamKind,
    kindLabel: r.kind_label ?? '',
    classes: r.classes ?? [],
    notes: r.notes ?? '',
    createdAt: r.created_at,
    items: ((r.exam_items ?? []) as any[])
      .sort((a, b) => a.position - b.position || String(a.exam_date).localeCompare(String(b.exam_date)))
      .map((i) => ({ examDate: i.exam_date, book: i.book, lessonFrom: i.lesson_from, lessonTo: i.lesson_to })),
  }));
}

export interface ExamInput {
  kind: ExamKind;
  kindLabel: string;
  classes: string[];
  notes: string;
  items: ExamItem[];
}

/** Creates one schedule and its rows. Returns an error message, or null on success. */
export async function saveExamSchedule(input: ExamInput): Promise<string | null> {
  if (!isOnline()) return null;
  const client = getClient();
  if (!client) return 'اتصال به سامانه برقرار نیست.';
  const { data, error } = await client
    .from('exam_schedules')
    .insert({ kind: input.kind, kind_label: input.kindLabel, classes: input.classes, notes: input.notes })
    .select('id')
    .single();
  if (error || !data) return 'ذخیرهٔ برنامه انجام نشد.';
  const rows = input.items.map((i, idx) => ({
    schedule_id: (data as any).id,
    exam_date: i.examDate,
    book: i.book,
    lesson_from: i.lessonFrom,
    lesson_to: i.lessonTo,
    position: idx,
  }));
  const { error: itemsError } = await client.from('exam_items').insert(rows);
  if (itemsError) {
    await client.from('exam_schedules').delete().eq('id', (data as any).id);
    return 'ردیف‌های برنامه ذخیره نشد؛ دوباره امتحان کنید.';
  }
  return null;
}

/** Replaces a schedule's details and rows. Rows are rewritten as a set; on failure the message says so. */
export async function updateExamSchedule(id: string, input: ExamInput): Promise<string | null> {
  if (!isOnline()) return null;
  const client = getClient();
  if (!client) return 'اتصال به سامانه برقرار نیست.';
  const { error } = await client
    .from('exam_schedules')
    .update({ kind: input.kind, kind_label: input.kindLabel, classes: input.classes, notes: input.notes })
    .eq('id', id);
  if (error) return 'به‌روزرسانی انجام نشد.';
  const { error: delError } = await client.from('exam_items').delete().eq('schedule_id', id);
  if (delError) return 'ردیف‌های قبلی حذف نشد؛ دوباره امتحان کنید.';
  const rows = input.items.map((i, idx) => ({
    schedule_id: id,
    exam_date: i.examDate,
    book: i.book,
    lesson_from: i.lessonFrom,
    lesson_to: i.lessonTo,
    position: idx,
  }));
  const { error: insError } = await client.from('exam_items').insert(rows);
  if (insError) return 'ردیف‌های جدید ذخیره نشد. برنامه را دوباره ویرایش کنید.';
  return null;
}

export async function deleteExamSchedule(id: string): Promise<boolean> {
  if (!isOnline()) return false;
  const client = getClient();
  if (!client) return false;
  const { error } = await client.from('exam_schedules').delete().eq('id', id);
  return !error;
}

/* ---------- support requests (درخواست‌های دانش‌آموزان) ---------- */

export type RequestCategory = 'education' | 'discipline' | 'facilities' | 'health' | 'other';
export type RequestStatus = 'new' | 'in_progress' | 'answered' | 'closed';

export const CATEGORY_LABEL: Record<RequestCategory, string> = {
  education: 'آموزشی',
  discipline: 'انضباطی',
  facilities: 'امکانات',
  health: 'سلامت',
  other: 'سایر',
};

export const STATUS_LABEL: Record<RequestStatus, string> = {
  new: 'ثبت‌شده',
  in_progress: 'در حال بررسی',
  answered: 'پاسخ داده شد',
  closed: 'بسته شد',
};

export interface SupportRequest {
  id: string;
  studentId: string;
  category: RequestCategory;
  body: string;
  status: RequestStatus;
  staffReply: string;
  createdAt: string;
  updatedAt: string;
}

function mapRequest(r: any): SupportRequest {
  return {
    id: r.id,
    studentId: r.student_id,
    category: r.category,
    body: r.body,
    status: r.status,
    staffReply: r.staff_reply ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Students get their own requests; admin and deputies get all (enforced by database policies). */
export async function fetchRequests(): Promise<SupportRequest[] | null> {
  const r = await remember<SupportRequest[]>('requests', async () => {
    const v = await fetchRequests_live();
    return v === null ? { ok: false } : { ok: true, value: v };
  });
  return r.ok ? r.value : null;
}

async function fetchRequests_live(): Promise<SupportRequest[] | null> {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client
    .from('support_requests')
    .select('id, student_id, category, body, status, staff_reply, created_at, updated_at')
    .order('created_at', { ascending: false });
  if (error || !data) return null;
  return (data as any[]).map(mapRequest);
}

export async function createRequest(category: RequestCategory, body: string): Promise<boolean> {
  if (!isOnline()) return false;
  const client = getClient();
  if (!client) return false;
  const { error } = await client.from('support_requests').insert({ category, body: body.trim() });
  return !error;
}

export async function updateRequest(id: string, status: RequestStatus, staffReply: string): Promise<boolean> {
  if (!isOnline()) return false;
  const client = getClient();
  if (!client) return false;
  const { error } = await client
    .from('support_requests')
    .update({ status, staff_reply: staffReply.trim(), updated_at: new Date().toISOString() })
    .eq('id', id);
  return !error;
}
