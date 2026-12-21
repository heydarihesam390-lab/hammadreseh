import { useEffect, useState, type ReactNode } from 'react';
import '../styles/admin.css';
import { TopAppBar } from '../components/shell';
import { ClassBrowser } from '../components/ClassBrowser';
import { snackbar } from '../components/overlays';
import { SUBJECTS } from '../data/subjects';
import {
  deleteAttendance,
  deletePoint,
  fetchAttendance,
  fetchGrades,
  fetchPoints,
  fetchStudentList,
  localDay,
  saveAttendance,
  savePoint,
  updateAttendance,
  type GradeRecord,
  type PointRecord,
  type Result,
  type StudentListItem,
} from '../lib/records';
import type { AttendanceRow } from '../lib/studentStatus';
import { useDeputyKind } from '../lib/role';
import { PERIOD_NAMES } from '../data/mock';
import type { Route } from '../lib/router';
import { CtxLi } from '../components/winContext';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

/**
 * Deputy panel.
 *  - Education deputy: reads grades (no writes); reads, adds, edits and deletes attendance records.
 *  - Upbringing deputy: reads and adds, edits and deletes absences (موجه / ناموجه) and school-level discipline points.
 * The database rules decide what is allowed; this screen only shows the tools for each kind.
 */

type Kind = 'education' | 'upbringing';
type Tab = 'grades' | 'attendance' | 'points';

const subjectName = (id: string | null) => (id ? SUBJECTS[id]?.name ?? id : 'مدرسه (بدون درس)');
const today = () => localDay(new Date());
const kindLabel = (k: Kind) => (k === 'education' ? 'معاون آموزشی' : 'معاون پرورشی');

function notify(r: Result, okText: string) {
  snackbar.show(r.ok ? okText : r.message);
  return r.ok;
}

type Section = 'grades' | 'attendance' | 'points';
const SECTION_TITLE: Record<Section, string> = { grades: 'نمره‌دهی', attendance: 'غیبت‌ها', points: 'امتیازدهی' };

/** Each staff card opens one section (grades, absences or points). Without a section, all of them are shown. */
export default function Deputy({ route }: { route: Route }) {
  const kind = useDeputyKind() as Kind | null;
  const only: Section | null = route.name === 'deputy-grades' ? 'grades' : route.name === 'deputy-attendance' ? 'attendance' : route.name === 'deputy-points' ? 'points' : null;
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [selected, setSelected] = useState<StudentListItem | null>(null);

  useEffect(() => {
    fetchStudentList().then((list) => setStudents(list ?? []));
  }, []);

  if (!kind) return <Page title="پنل معاون"><p role="alert">این بخش فقط برای معاونان است.</p></Page>;
  // Grades are for the education deputy, points for the upbringing deputy.
  if ((only === 'grades' && kind !== 'education') || (only === 'points' && kind !== 'upbringing')) {
    return <Page title={SECTION_TITLE[only]}><p role="alert">این بخش برای این نوع معاونت در دسترس نیست.</p></Page>;
  }

  if (selected) {
    return <DeputyStudent student={selected} kind={kind} only={only} onBack={() => setSelected(null)} />;
  }

  return (
    <Page title={only ? SECTION_TITLE[only] : 'پنل معاون'} subtitle={kindLabel(kind)} floating>
      {students === null ? (
        <p>در حال بارگذاری…</p>
      ) : (
        <>
          <ClassBrowser students={students} searchId="deputy-search" onSelect={setSelected} />
        </>
      )}
    </Page>
  );
}

function Page({ title, subtitle, floating, children }: { title: string; subtitle?: string; floating?: boolean; children: ReactNode }) {
  return (
    <div className="screen">
      <TopAppBar back title={title} subtitle={subtitle} />
      <div className={`content narrow admin-page ${floating ? 'float-space' : ''}`}>{children}</div>
    </div>
  );
}

function DeputyStudent({ student, kind, only, onBack }: { student: StudentListItem; kind: Kind; only: Section | null; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>(only ?? (kind === 'education' ? 'grades' : 'attendance'));
  const allTabs: { id: Tab; label: string }[] = [
    ...(kind === 'education' ? [{ id: 'grades' as Tab, label: 'نمرات' }] : []),
    { id: 'attendance', label: kind === 'education' ? 'حضور و غیاب' : 'غیبت‌ها' },
    ...(kind === 'upbringing' ? [{ id: 'points' as Tab, label: 'امتیازها' }] : []),
  ];
  const tabs = only ? allTabs.filter((t) => t.id === only) : allTabs;

  return (
    <Page title={student.fullName} subtitle={kindLabel(kind)}>
      <IosBtn type="button" className="btn btn-sm" onClick={onBack} style={{ marginBottom: 8 }}>
        بازگشت به فهرست
      </IosBtn>
      <div className="admin-tabs" role="tablist" aria-label="بخش‌ها">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`admin-tab ${tab === t.id ? 'on' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'grades' && <GradesView studentId={student.id} />}
      {tab === 'attendance' && <AttendancePanel studentId={student.id} />}
      {tab === 'points' && <PointsPanel studentId={student.id} />}
    </Page>
  );
}

function GradesView({ studentId }: { studentId: string }) {
  const [rows, setRows] = useState<GradeRecord[] | null>(null);
  useEffect(() => {
    fetchGrades(studentId).then((r) => setRows(r ?? []));
  }, [studentId]);
  if (rows === null) return <p>در حال بارگذاری…</p>;
  if (rows.length === 0) return <p className="muted">نمره‌ای ثبت نشده است.</p>;
  return (
    <ul className="admin-list" aria-label="نمره‌ها (فقط مشاهده)">
      {rows.map((r) => (
        <li key={r.id} className="admin-row">
          <span>{subjectName(r.subjectId)}{r.title ? ` • ${r.title}` : ''}</span>
          <span className="muted">{r.score} از {r.max} • {r.givenOn}</span>
        </li>
      ))}
    </ul>
  );
}

type AttKind = 'late' | 'excused' | 'unexcused';
const attKindOf = (r: AttendanceRow): AttKind => (r.kind === 'late' ? 'late' : r.excused ? 'excused' : 'unexcused');
const ATT_LABEL: Record<AttKind, string> = { late: 'تاخیر', excused: 'غیبت موجه', unexcused: 'غیبت ناموجه' };

function AttendancePanel({ studentId }: { studentId: string }) {
  const [rows, setRows] = useState<AttendanceRow[] | null>(null);
  const [draft, setDraft] = useState<{ onDate: string; kind: AttKind; period: number }>({ onDate: today(), kind: 'unexcused', period: 1 });

  const reload = () => fetchAttendance(studentId).then((r) => setRows(r ?? []));
  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const add = async () => {
    const ok = notify(
      await saveAttendance({
        studentId,
        onDate: draft.onDate,
        period: draft.period,
        kind: draft.kind === 'late' ? 'late' : 'absent',
        excused: draft.kind === 'excused',
      }),
      'ثبت شد',
    );
    if (ok) reload();
  };

  const change = async (r: AttendanceRow, next: AttKind) => {
    const ok = notify(
      await updateAttendance(r.id, next === 'late' ? 'late' : 'absent', next === 'excused'),
      'به‌روزرسانی شد',
    );
    if (ok) reload();
  };

  const remove = async (r: AttendanceRow) => {
    if (!window.confirm('این مورد حذف شود؟')) return;
    if (notify(await deleteAttendance(r.id), 'حذف شد')) reload();
  };

  if (rows === null) return <p>در حال بارگذاری…</p>;
  return (
    <>
      <h3 className="admin-subject-title">افزودن</h3>
      <div className="lg-form admin-form">
        <label className="admin-field">
          <span>تاریخ</span>
          <input type="date" className="lg-input" value={draft.onDate} onChange={(e) => setDraft({ ...draft, onDate: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>زنگ</span>
          <IosSelect className="lg-input" value={draft.period} onChange={(e) => setDraft({ ...draft, period: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((p) => (
              <option key={p} value={p}>{PERIOD_NAMES[p]}</option>
            ))}
          </IosSelect>
        </label>
        <label className="admin-field">
          <span>نوع</span>
          <IosSelect className="lg-input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as AttKind })}>
            {(Object.keys(ATT_LABEL) as AttKind[]).map((k) => (
              <option key={k} value={k}>{ATT_LABEL[k]}</option>
            ))}
          </IosSelect>
        </label>
        <IosBtn type="button" className="btn btn-filled ripple" onClick={add}>ثبت</IosBtn>
      </div>

      <h3 className="admin-subject-title">سابقه</h3>
      {rows.length === 0 ? (
        <p className="muted">موردی ثبت نشده است.</p>
      ) : (
        <ul className="admin-list" aria-label="سابقه‌ی حضور و غیاب">
          {rows.map((r) => (
            <CtxLi
              key={r.id}
              className="admin-row"
              entries={() => [
                ...(Object.keys(ATT_LABEL) as AttKind[]).map((k) => ({
                  id: `k-${k}`,
                  label: `تغییر به ${ATT_LABEL[k]}`,
                  disabled: attKindOf(r) === k,
                  onSelect: () => void change(r, k),
                })),
                { id: 'div', kind: 'divider' as const },
                { id: 'del', label: 'حذف', shortcut: 'Delete', onSelect: () => void remove(r) },
              ]}
            >
              <span>{r.onDate} • {PERIOD_NAMES[r.period] ?? ''}</span>
              <IosSelect className="lg-input att-kind" value={attKindOf(r)} aria-label={`نوع ${r.onDate} ${PERIOD_NAMES[r.period] ?? ''}`} onChange={(e) => change(r, e.target.value as AttKind)}>
                {(Object.keys(ATT_LABEL) as AttKind[]).map((k) => (
                  <option key={k} value={k}>{ATT_LABEL[k]}</option>
                ))}
              </IosSelect>
              <IosBtn type="button" className="btn btn-sm" onClick={() => remove(r)}>حذف</IosBtn>
            </CtxLi>
          ))}
        </ul>
      )}
    </>
  );
}

function PointsPanel({ studentId }: { studentId: string }) {
  const [rows, setRows] = useState<PointRecord[] | null>(null);
  const [draft, setDraft] = useState({ delta: '', reason: '', givenOn: today(), subject: '' });

  const reload = () => fetchPoints(studentId).then((r) => setRows(r ?? []));
  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const add = async () => {
    const delta = Number(draft.delta);
    if (!Number.isInteger(delta) || delta === 0) return snackbar.show('امتیاز باید عدد صحیح و غیرصفر باشد.');
    if (!draft.reason.trim()) return snackbar.show('دلیل امتیاز را بنویسید.');
    const ok = notify(
      await savePoint({ studentId, delta, reason: draft.reason.trim(), subjectId: draft.subject || null, givenOn: draft.givenOn }),
      'امتیاز ثبت شد',
    );
    if (ok) {
      setDraft({ delta: '', reason: '', givenOn: today(), subject: '' });
      reload();
    }
  };

  const remove = async (r: PointRecord) => {
    if (!window.confirm('این امتیاز حذف شود؟')) return;
    if (notify(await deletePoint(r.id), 'حذف شد')) reload();
  };

  if (rows === null) return <p>در حال بارگذاری…</p>;
  return (
    <>
      <h3 className="admin-subject-title">افزودن امتیاز مدرسه</h3>
      <div className="lg-form admin-form">
        <label className="admin-field">
          <span>امتیاز (مثبت یا منفی)</span>
          <input type="number" className="lg-input" value={draft.delta} onChange={(e) => setDraft({ ...draft, delta: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>درس</span>
          <IosSelect className="lg-input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}>
            <option value="">مدرسه (انضباطی)</option>
            {Object.values(SUBJECTS).map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.name}</option>
            ))}
          </IosSelect>
        </label>
        <label className="admin-field">
          <span>دلیل</span>
          <input type="text" className="lg-input" value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>تاریخ</span>
          <input type="date" className="lg-input" value={draft.givenOn} onChange={(e) => setDraft({ ...draft, givenOn: e.target.value })} />
        </label>
        <IosBtn type="button" className="btn btn-filled ripple" onClick={add}>ثبت</IosBtn>
      </div>

      <h3 className="admin-subject-title">سابقه</h3>
      {rows.length === 0 ? (
        <p className="muted">امتیازی ثبت نشده است.</p>
      ) : (
        <ul className="admin-list" aria-label="سابقه‌ی امتیازها">
          {rows.map((r) => (
            <li key={r.id} className="admin-row">
              <span>{r.reason}</span>
              <span className="muted">{r.delta > 0 ? `+${r.delta}` : r.delta} • {r.givenOn}</span>
              <IosBtn type="button" className="btn btn-sm" onClick={() => remove(r)}>حذف</IosBtn>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

