import { getClient } from './auth';
import type { Result } from './records';

/**
 * Full student details for the admin and the deputies. The database rules (student-details.sql) decide who may
 * read or write; the screens only hide what the account is not allowed to use. Teachers and students get
 * no rows from these tables.
 */

export const GRADES = ['هفتم', 'هشتم', 'نهم'] as const;

export interface Contacts {
  birth_date: string | null;
  gender: 'boy' | 'girl' | null;
  home_address: string | null;
  home_phone: string | null;
  student_phone: string | null;
  father_name: string | null;
  father_national_code: string | null;
  father_job: string | null;
  father_mobile: string | null;
  father_work_phone: string | null;
  mother_name: string | null;
  mother_national_code: string | null;
  mother_job: string | null;
  mother_mobile: string | null;
  mother_work_phone: string | null;
  insurance: string | null;
  chronic_condition: string | null;
  staff_note: string | null;
}

export interface ChangeEntry {
  id: string;
  table_name: string;
  action: 'insert' | 'update';
  changed_fields: string[];
  changed_by: string | null;
  changed_at: string;
}

export interface StudentDetail {
  id: string;
  fullName: string;
  grade: string | null;
  className: string | null;
  nationalCode: string | null;
  contacts: Contacts;
  changes: ChangeEntry[];
}

export interface NewStudentInput {
  full_name: string;
  national_code: string;
  grade: string;
  class_name: string;
  birth_date?: string;
  gender?: 'boy' | 'girl';
  home_address?: string;
  home_phone?: string;
  student_phone: string;
  father_name?: string;
  father_national_code?: string;
  father_job?: string;
  father_mobile?: string;
  father_work_phone?: string;
  mother_name?: string;
  mother_national_code?: string;
  mother_job?: string;
  mother_mobile?: string;
  mother_work_phone?: string;
  staff_note?: string;
}

export interface CreatedStudent {
  username: string;
  temporaryPassword: string;
}

/** Field labels in Persian, used by the forms and by the change history. */
export const FIELD_LABELS: Record<string, string> = {
  birth_date: 'تاریخ تولد',
  gender: 'جنسیت',
  home_address: 'آدرس منزل',
  home_phone: 'تلفن ثابت منزل',
  student_phone: 'تلفن دانش‌آموز',
  father_name: 'نام پدر',
  father_national_code: 'کد ملی پدر',
  father_job: 'شغل پدر',
  father_mobile: 'تلفن همراه پدر',
  father_work_phone: 'تلفن محل کار پدر',
  mother_name: 'نام مادر',
  mother_national_code: 'کد ملی مادر',
  mother_job: 'شغل مادر',
  mother_mobile: 'تلفن همراه مادر',
  mother_work_phone: 'تلفن محل کار مادر',
  insurance: 'بیمه',
  chronic_condition: 'بیماری خاص',
  staff_note: 'یادداشت',
  national_code: 'کد ملی',
  grade: 'پایه',
  class_name: 'کلاس',
};

const EMPTY_CONTACTS: Contacts = {
  birth_date: null,
  gender: null,
  home_address: null,
  home_phone: null,
  student_phone: null,
  father_name: null,
  father_national_code: null,
  father_job: null,
  father_mobile: null,
  father_work_phone: null,
  mother_name: null,
  mother_national_code: null,
  mother_job: null,
  mother_mobile: null,
  mother_work_phone: null,
  insurance: null,
  chronic_condition: null,
  staff_note: null,
};

const CONTACT_KEYS = Object.keys(EMPTY_CONTACTS) as (keyof Contacts)[];

function failure(message: string): Result {
  return { ok: false, message };
}

export async function fetchStudentDetail(studentId: string): Promise<StudentDetail | null> {
  const client = getClient();
  if (!client) return null;
  const [profile, identity, contacts, changes] = await Promise.all([
    client.from('profiles').select('id, full_name, grade, class_name').eq('id', studentId).maybeSingle(),
    client.from('student_identity').select('national_code').eq('user_id', studentId).maybeSingle(),
    client.from('student_contacts').select(CONTACT_KEYS.join(', ')).eq('user_id', studentId).maybeSingle(),
    client
      .from('student_change_log')
      .select('id, table_name, action, changed_fields, changed_by, changed_at')
      .eq('student_id', studentId)
      .order('changed_at', { ascending: false })
      .limit(40),
  ]);
  if (profile.error || !profile.data || identity.error || contacts.error || changes.error) return null;

  const row = (contacts.data ?? {}) as unknown as Partial<Contacts>;
  const merged = { ...EMPTY_CONTACTS };
  for (const k of CONTACT_KEYS) merged[k] = (row[k] ?? null) as never;

  return {
    id: profile.data.id,
    fullName: profile.data.full_name,
    grade: profile.data.grade ?? null,
    className: profile.data.class_name ?? null,
    nationalCode: identity.data?.national_code ?? null,
    contacts: merged,
    changes: (changes.data ?? []) as ChangeEntry[],
  };
}

/** Saves the contact details. Empty strings are stored as null. */
export async function saveContacts(studentId: string, values: Contacts): Promise<Result> {
  const client = getClient();
  if (!client) return failure('اتصال برقرار نیست.');
  const row: Record<string, unknown> = { user_id: studentId };
  for (const k of CONTACT_KEYS) {
    const v = values[k];
    row[k] = typeof v === 'string' && v.trim() === '' ? null : v;
  }
  const { error } = await client.from('student_contacts').upsert(row, { onConflict: 'user_id' });
  return error ? failure(error.code === '23514' ? 'یکی از مقادیر معتبر نیست.' : 'ذخیرهٔ اطلاعات انجام نشد.') : { ok: true };
}

/** Saves the national code (unique across students). */
export async function saveNationalCode(studentId: string, nationalCode: string): Promise<Result> {
  const client = getClient();
  if (!client) return failure('اتصال برقرار نیست.');
  const { error } = await client.from('student_identity').upsert({ user_id: studentId, national_code: nationalCode }, { onConflict: 'user_id' });
  if (!error) return { ok: true };
  if (error.code === '23505') return failure('این کد ملی قبلاً برای دانش‌آموز دیگری ثبت شده است.');
  return failure('ذخیرهٔ کد ملی انجام نشد.');
}

/** Saves grade and class through the database function (admin and deputies). */
export async function saveGradeAndClass(studentId: string, grade: string | null, className: string | null): Promise<Result> {
  const client = getClient();
  if (!client) return failure('اتصال برقرار نیست.');
  const { error } = await client.rpc('staff_update_student', { p_student: studentId, p_grade: grade, p_class: className });
  return error ? failure('ذخیرهٔ پایه و کلاس انجام نشد.') : { ok: true };
}

/** Creates a student account, the profile and the details. Returns the one-time temporary password. */
export async function createStudent(input: NewStudentInput): Promise<{ ok: true; student: CreatedStudent } | { ok: false; message: string }> {
  const client = getClient();
  if (!client) return { ok: false, message: 'اتصال برقرار نیست.' };
  const { data, error } = await client.functions.invoke('create-student', { body: input });
  if (error) {
    // The function returns its error code in the response body.
    const ctx = (error as unknown as { context?: Response }).context;
    let code = '';
    try {
      code = ((await ctx?.json()) as { error?: string } | undefined)?.error ?? '';
    } catch {
      code = '';
    }
    return { ok: false, message: CREATE_MESSAGES[code] ?? 'ثبت دانش‌آموز انجام نشد. دوباره امتحان کنید.' };
  }
  const res = data as { ok?: boolean; username?: string; temporary_password?: string } | null;
  if (!res?.ok || !res.username || !res.temporary_password) return { ok: false, message: 'پاسخ سرور نامعتبر بود.' };
  return { ok: true, student: { username: res.username, temporaryPassword: res.temporary_password } };
}

const CREATE_MESSAGES: Record<string, string> = {
  duplicate_national_code: 'این کد ملی قبلاً ثبت شده است.',
  duplicate_username: 'این کد ملی قبلاً ثبت شده است.',
  missing_fields: 'فیلدهای الزامی را کامل کنید.',
  invalid_national_code: 'کد ملی باید ۱۰ رقم باشد.',
  invalid_birth_date: 'تاریخ تولد معتبر نیست.',
  forbidden: 'این کار فقط برای مدیر و معاون است.',
  unauthorized: 'ورود دوباره لازم است.',
};

/** Human-readable label for a change-log row: the changed fields joined. */
export function describeChange(entry: ChangeEntry): string {
  if (entry.action === 'insert') return 'ثبت اولیه';
  const names = entry.changed_fields.map((f) => FIELD_LABELS[f] ?? f);
  return names.length ? `ویرایش: ${names.join('، ')}` : 'ویرایش';
}
