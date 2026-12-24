import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StudentFields, ADD_SECTIONS, HIDDEN_SECTION, toPayload, validate, type FieldDef, type Values } from '../components/StudentFields';
import { snackbar } from '../components/overlays';
import { ChevronDown } from '../ds/icons';
import { fa } from '../lib/format';
import { classLabel } from '../lib/classes';
import {
  describeChange,
  fetchStudentDetail,
  saveContacts,
  saveGradeAndClass,
  saveNationalCode,
  type Contacts,
  type StudentDetail,
} from '../lib/staffStudents';
import '../styles/staff-students.css';
import { IosBtn } from '../components/ui';

/**
 * The full profile of one student, for the admin and the deputies. Shown as a tab of the student's page.
 * View mode lists everything; «ویرایش» opens the same fields as the add form (plus the hidden section).
 */

const EDIT_SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'دانش‌آموز',
    fields: ADD_SECTIONS[0].fields.filter((f) => f.key !== 'full_name'),
  },
  ADD_SECTIONS[1],
  ADD_SECTIONS[2],
  ADD_SECTIONS[3],
  HIDDEN_SECTION,
];

const CONTACT_FIELD_KEYS: (keyof Contacts)[] = [
  'birth_date', 'gender', 'home_address', 'home_phone', 'student_phone',
  'father_name', 'father_national_code', 'father_job', 'father_mobile', 'father_work_phone',
  'mother_name', 'mother_national_code', 'mother_job', 'mother_mobile', 'mother_work_phone',
  'insurance', 'chronic_condition', 'staff_note',
];

const PHONE_KEYS = new Set<string>([
  'home_phone', 'student_phone', 'father_mobile', 'father_work_phone', 'mother_mobile', 'mother_work_phone',
]);

const GENDER_LABEL: Record<string, string> = { boy: 'پسر', girl: 'دختر' };

function toValues(d: StudentDetail): Values {
  const v: Values = {
    national_code: d.nationalCode ?? '',
    grade: d.grade ?? '',
    class_name: d.className ?? '',
  };
  for (const k of CONTACT_FIELD_KEYS) v[k] = (d.contacts[k] as string | null) ?? '';
  return v;
}

export function StaffStudentProfile({ studentId }: { studentId: string }) {
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    const d = await fetchStudentDetail(studentId);
    if (!d) return setState('error');
    setDetail(d);
    setValues(toValues(d));
    setState('ready');
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === 'loading') return <p className="muted">در حال بارگذاری مشخصات…</p>;
  if (state === 'error' || !detail) {
    return (
      <p role="alert" className="staff-error">
        مشخصات دانش‌آموز بارگذاری نشد.{' '}
        <IosBtn type="button" className="btn btn-text" onClick={() => void load()}>دوباره</IosBtn>
      </p>
    );
  }

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validate(values, EDIT_SECTIONS);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);

    // Digits become ASCII and empty values are left out, the same way as for new students.
    const clean = toPayload(values);
    const nc = clean.national_code ?? '';
    const grade = clean.grade ?? null;
    const cls = clean.class_name ?? null;
    const contacts = {} as Contacts;
    for (const k of CONTACT_FIELD_KEYS) (contacts as unknown as Record<string, unknown>)[k] = clean[k] ?? null;

    const steps: Promise<{ ok: true } | { ok: false; message: string }>[] = [];
    if (nc && nc !== (detail.nationalCode ?? '')) steps.push(saveNationalCode(studentId, nc));
    if (grade !== detail.grade || cls !== detail.className) steps.push(saveGradeAndClass(studentId, grade, cls));
    steps.push(saveContacts(studentId, contacts));

    const results = [];
    for (const s of steps) results.push(await s);
    setBusy(false);
    const failed = results.find((r) => !r.ok);
    if (failed && !failed.ok) return setError(failed.message);

    snackbar.show('اطلاعات ذخیره شد.');
    setEditing(false);
    await load();
  };

  if (editing) {
    return (
      <form className="staff-form" onSubmit={save} noValidate>
        <p className="muted staff-hint">{detail.fullName} • فیلدهای ستاره‌دار الزامی‌اند.</p>
        <StudentFields sections={EDIT_SECTIONS} values={values} onChange={set} disabled={busy} />
        {error && <p role="alert" className="staff-error">{error}</p>}
        <div className="staff-actions">
          <IosBtn type="button" className="btn btn-text" disabled={busy} onClick={() => { setEditing(false); setError(null); setValues(toValues(detail)); }}>
            انصراف
          </IosBtn>
          <IosBtn type="submit" className="btn btn-filled" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیره'}</IosBtn>
        </div>
      </form>
    );
  }

  return <ProfileView detail={detail} onEdit={() => setEditing(true)} />;
}

function ProfileView({ detail, onEdit }: { detail: StudentDetail; onEdit: () => void }) {
  const c = detail.contacts;
  const [more, setMore] = useState(false);
  const row = (label: string, value: string | null, key?: string) => (
    <div className="list-item stacked staff-row" key={label}>
      <span className="li-text">
        <span className="li-supporting">{label}</span>
        <span className="li-headline" dir={key && (PHONE_KEYS.has(key) || key.endsWith('national_code')) ? 'ltr' : undefined}>
          {value ? (key && PHONE_KEYS.has(key) ? <a href={`tel:${value}`} className="staff-tel">{fa(value)}</a> : fa(value)) : '—'}
        </span>
      </span>
    </div>
  );

  return (
    <div className="staff-profile">
      <section className="staff-card staff-hero">
        <div className="staff-hero-main">
          <h2 className="staff-name">{detail.fullName}</h2>
          <div className="staff-chips">
            {detail.grade && <span className="tag tag-primary">{detail.grade}</span>}
            {detail.className && <span className="tag">{classLabel(detail.className)}</span>}
          </div>
          <p className="muted staff-code-line">کد ملی: <span dir="ltr">{detail.nationalCode ? fa(detail.nationalCode) : 'ثبت نشده'}</span></p>
        </div>
        <IosBtn type="button" className="btn btn-filled" onClick={onEdit}>ویرایش</IosBtn>
      </section>

      <h3 className="staff-section-title">دانش‌آموز و تماس</h3>
      <div className="list-group">
        {row('تاریخ تولد', c.birth_date)}
        {row('جنسیت', c.gender ? GENDER_LABEL[c.gender] : null)}
        {row('آدرس منزل', c.home_address)}
        {row('تلفن ثابت منزل', c.home_phone, 'home_phone')}
        {row('تلفن دانش‌آموز', c.student_phone, 'student_phone')}
      </div>

      <h3 className="staff-section-title">پدر</h3>
      <div className="list-group">
        {row('نام پدر', c.father_name)}
        {row('کد ملی پدر', c.father_national_code, 'father_national_code')}
        {row('شغل پدر', c.father_job)}
        {row('تلفن همراه پدر', c.father_mobile, 'father_mobile')}
        {row('تلفن محل کار پدر', c.father_work_phone, 'father_work_phone')}
      </div>

      <h3 className="staff-section-title">مادر</h3>
      <div className="list-group">
        {row('نام مادر', c.mother_name)}
        {row('کد ملی مادر', c.mother_national_code, 'mother_national_code')}
        {row('شغل مادر', c.mother_job)}
        {row('تلفن همراه مادر', c.mother_mobile, 'mother_mobile')}
        {row('تلفن محل کار مادر', c.mother_work_phone, 'mother_work_phone')}
      </div>

      <div className="staff-more">
        <button type="button" className="staff-more-toggle" aria-expanded={more} onClick={() => setMore((v) => !v)}>
          <span>اطلاعات بیشتر</span>
          <ChevronDown aria-hidden className={more ? 'staff-chevron open' : 'staff-chevron'} />
        </button>
        {more && (
          <div className="list-group">
            {row('بیمه', c.insurance)}
            {row('بیماری خاص', c.chronic_condition)}
          </div>
        )}
      </div>

      <h3 className="staff-section-title">یادداشت کادر</h3>
      <div className="list-group">{row('یادداشت', c.staff_note)}</div>

      <h3 className="staff-section-title">تاریخچهٔ ویرایش</h3>
      <HistoryList detail={detail} />
    </div>
  );
}

function HistoryList({ detail }: { detail: StudentDetail }) {
  if (detail.changes.length === 0) return <p className="muted">هنوز تغییری ثبت نشده است.</p>;
  return (
    <ol className="staff-history">
      {detail.changes.map((h) => (
        <li key={h.id} className="staff-history-item">
          <span className="staff-history-text">{describeChange(h)}</span>
          <time className="muted" dateTime={h.changed_at}>
            {fa(new Date(h.changed_at).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }))}
          </time>
        </li>
      ))}
    </ol>
  );
}
