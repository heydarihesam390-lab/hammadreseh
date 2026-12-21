import { PERIOD_NAMES } from '../data/mock';
import { useEffect, useMemo, useState } from 'react';
import { FloatingSearch } from '../components/FloatingSearch';
import { ClassPicker, countByClass, NO_CLASS } from '../components/ClassPicker';
import { classLabel, normalizeClass } from '../lib/classes';
import '../styles/staff-forms.css';
import { TopAppBar } from '../components/shell';
import '../styles/admin.css';
import '../styles/class-report.css';
import { SUBJECTS } from '../data/subjects';
import { fa } from '../lib/format';
import {
  fetchAllGrades,
  fetchAllPoints,
  fetchAttendance,
  fetchStudentList,
  type GradeRecord,
  type PointRecord,
  type StudentListItem,
} from '../lib/records';
import { useRouter } from '../lib/router';
import { useRole } from '../lib/role';
import { ChevronDown } from '../ds/icons';
import { GRADE_KIND_LABEL } from '../lib/gradeKinds';
import type { Route } from '../lib/router';
import {
  attendanceSummary,
  disciplineSummary,
  overallAverage,
  subjectAverage,
  subjectRank,
  type AttendanceRow,
} from '../lib/studentStatus';
import { IosBtn } from '../components/ui';

/**
 * Admin only. /admin/students lists every student (full name only).
 * /admin/students/:id opens two tabs: discipline (points, lateness, absences) and academic (averages and ranks).
 */

const fmt = (n: number) => fa(n.toFixed(1));
const dateFa = (iso: string) => new Date(`${iso}T12:00:00+03:30`).toLocaleDateString('fa-IR');

export default function StudentStatus({ route }: { route: Route }) {
  const studentId = route.name === 'student-status-detail' ? route.params.id : null;
  return studentId ? <StudentDetail id={studentId} /> : <StudentListScreen />;
}

function StudentListScreen() {
  const { navigate } = useRouter();
  const [list, setList] = useState<StudentListItem[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    fetchStudentList().then((r) => (r ? setList(r) : setError(true)));
  }, []);
  const counts = useMemo(() => countByClass(list ?? [], normalizeClass), [list]);
  const shown = useMemo(() => {
    const q = query.trim();
    const inClass = list ? list.filter((s) => (normalizeClass(s.className) ?? NO_CLASS) === code) : [];
    return q ? inClass.filter((s) => s.fullName.includes(q)) : inClass;
  }, [list, query, code]);
  return (
    <div className="screen admin">
      <TopAppBar back title="وضعیت دانش‌آموزان" />
      <div className="content narrow admin-page float-space">
        {error && <p className="muted">فهرست دانش‌آموزان بارگذاری نشد.</p>}
        {!error && !list && <p className="muted">در حال بارگذاری…</p>}
        {list && !code && <ClassPicker counts={counts} onPick={setCode} />}
        {list && code && (
          <>
            <div className="staff-actions" style={{ margin: '8px 0 12px' }}>
              <strong>{classLabel(code)}</strong>
              <IosBtn type="button" className="btn btn-sm" onClick={() => { setCode(null); setQuery(''); }}>تغییر کلاس</IosBtn>
            </div>
            <ul className="admin-list" aria-label="فهرست دانش‌آموزان">
              {shown.map((s) => (
                <li key={s.id}>
                  <button type="button" className="admin-list-item ripple" onClick={() => navigate(`/admin/students/${s.id}`)}>
                    {s.fullName}
                  </button>
                </li>
              ))}
              {shown.length === 0 && <li className="muted admin-empty">دانش‌آموزی پیدا نشد.</li>}
            </ul>
            <FloatingSearch id="status-search" placeholder="جستجوی نام" value={query} onChange={setQuery} />
          </>
        )}
      </div>
    </div>
  );
}

/** One subject on the academic tab: the average, and a toggle that lists every grade of that subject. */
function SubjectGradesCard({ subjectId, grades: rows, avg, rank, showRank }: { subjectId: string; grades: GradeRecord[]; avg: number | null; rank: { rank: number; of: number } | null; showRank: boolean }) {
  const [open, setOpen] = useState(false);
  const sorted = useMemo(() => [...rows].sort((a, b) => (a.givenOn < b.givenOn ? 1 : a.givenOn > b.givenOn ? -1 : 0)), [rows]);
  const panelId = `grades-${subjectId}`;
  return (
    <section className="card status-card">
      <button type="button" className="status-subject-btn" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <span className="status-subject-title">
          <span className="t-title-s">{SUBJECTS[subjectId]?.name ?? subjectId}</span>
          {showRank && <span className="muted">{rank ? `رتبه ${fa(rank.rank)} از ${fa(rank.of)}` : 'رتبه‌بندی ممکن نیست'}</span>}
        </span>
        <span className="status-subject-end">
          <span className="status-avg">{avg === null ? '—' : fmt(avg)}</span>
          <ChevronDown aria-hidden className={`status-chevron ${open ? 'open' : ''}`} />
        </span>
      </button>
      {open && (
        <ul id={panelId} className="grade-list" aria-label={`نمره‌های ${SUBJECTS[subjectId]?.name ?? subjectId}`}>
          {sorted.length === 0 && <li className="muted">نمره‌ای ثبت نشده است.</li>}
          {sorted.map((g) => (
            <li key={g.id}>
              <span>
                {g.kind ? GRADE_KIND_LABEL[g.kind] : 'بدون نوع'}{g.title ? ` • ${g.title}` : ''} <span className="muted">— {dateFa(g.givenOn)}</span>
              </span>
              <span>
                <strong>{fa(g.score)}</strong> از {fa(g.max)}
                {g.max > 0 && g.max !== 20 && <span className="muted"> ({f1(to20(g))} از ۲۰)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const f1 = (n: number) => fa(n.toFixed(1));
const to20 = (g: Pick<GradeRecord, 'score' | 'max'>) => (g.max > 0 ? (g.score / g.max) * 20 : 0);

export function StudentDetail({ id, showRank = true, selfView = false }: { id: string; showRank?: boolean; selfView?: boolean }) {
  const [tab, setTab] = useState<'discipline' | 'academic'>('discipline');
  // Grades: admin and deputies (upbringing: read-only, by database policy).
  const role = useRole();
  // selfView: the student's own page. Grades are RLS-limited to their own rows and ranks are hidden there.
  const academic = selfView || role === 'admin' || role === 'deputy';
  const [name, setName] = useState('');
  const [grades, setGrades] = useState<GradeRecord[] | null>(null);
  const [allGrades, setAllGrades] = useState<GradeRecord[] | null>(null);
  const [points, setPoints] = useState<PointRecord[] | null>(null);
  const [att, setAtt] = useState<AttendanceRow[] | null>(null);
  const [error, setError] = useState(false);
  const { navigate } = useRouter();

  useEffect(() => {
    Promise.all([fetchStudentList(true), fetchAllGrades(), fetchAllPoints(), fetchAttendance(id)]).then(([list, g, p, a]) => {
      if (!list || !g || !p || !a) return setError(true);
      setName(list.find((s) => s.id === id)?.fullName ?? '');
      setAllGrades(g);
      setGrades(g.filter((x) => x.studentId === id));
      setPoints(p.filter((x) => x.studentId === id));
      setAtt(a);
    });
  }, [id]);

  const discipline = useMemo(() => (points ? disciplineSummary(points) : null), [points]);
  const attSum = useMemo(() => (att ? attendanceSummary(att) : null), [att]);
  const overall = useMemo(() => (grades ? overallAverage(grades) : null), [grades]);
  const subjects = useMemo(() => (grades ? [...new Set(grades.map((g) => g.subjectId))] : []), [grades]);

  return (
    <div className="screen">
      <TopAppBar back title={name || 'دانش‌آموز'} />
      <div className="content narrow">
        {error && <p className="muted">اطلاعات بارگذاری نشد.</p>}
        {!error && !grades && <p className="muted">در حال بارگذاری…</p>}
        {grades && (
          <>
            {!selfView && (
              <div className="class-report-bar no-print">
                <span className="muted">وضعیت کامل دانش‌آموز</span>
                <IosBtn type="button" className="btn btn-sm" onClick={() => navigate(`/admin/students/${id}/report`)}>گزارش چاپی</IosBtn>
              </div>
            )}
            <div role="tablist" aria-label="بخش‌های وضعیت" className="status-tabs">
              <button role="tab" type="button" aria-selected={tab === 'discipline'} className={`status-tab ${tab === 'discipline' ? 'on' : ''}`} onClick={() => setTab('discipline')}>
                انضباطی
              </button>
              {academic && (
              <button role="tab" type="button" aria-selected={tab === 'academic'} className={`status-tab ${tab === 'academic' ? 'on' : ''}`} onClick={() => setTab('academic')}>
                  تحصیلی
                </button>
              )}
            </div>

            {tab === 'discipline' && discipline && attSum && (
              <div className="status-panel" role="tabpanel">
                <section className="card status-card">
                  <h2 className="t-title-m">امتیازات</h2>
                  <dl className="status-grid">
                    <div><dt>مثبت</dt><dd>{fa(discipline.positive)}</dd></div>
                    <div><dt>منفی</dt><dd>{fa(discipline.negative)}</dd></div>
                    <div><dt>امتیاز کل</dt><dd className="status-total">{fa(discipline.total)}</dd></div>
                  </dl>
                </section>
                <section className="card status-card">
                  <h2 className="t-title-m">تاخیرها</h2>
                  <p className="status-big">{fa(attSum.late)}</p>
                </section>
                <section className="card status-card">
                  <h2 className="t-title-m">غیبت‌ها</h2>
                  <dl className="status-grid">
                    <div><dt>موجه</dt><dd>{fa(attSum.excusedAbsent)}</dd></div>
                    <div><dt>ناموجه</dt><dd>{fa(attSum.unexcusedAbsent)}</dd></div>
                  </dl>
                </section>
                {att && att.length > 0 && (
                  <section className="card status-card">
                    <h2 className="t-title-m">ریز تاخیر و غیبت</h2>
                    <ul className="status-list">
                      {att.map((r) => (
                        <li key={r.id}>
                          {dateFa(r.onDate)}{r.period ? ` — ${PERIOD_NAMES[r.period] ?? `زنگ ${r.period}`}` : ''} — {r.kind === 'late' ? 'تاخیر' : r.excused ? 'غیبت موجه' : 'غیبت ناموجه'}
                          {r.note ? ` (${r.note})` : ''}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            {tab === 'academic' && allGrades && (
              <div className="status-panel" role="tabpanel">
                <section className="card status-card">
                  <h2 className="t-title-m">معدل کل</h2>
                  <p className="status-big">{overall === null ? '—' : fmt(overall)}<span className="status-of"> از ۲۰</span></p>
                </section>
                {subjects.length === 0 && <p className="muted">هنوز نمره‌ای ثبت نشده است.</p>}
                {subjects.map((sid) => (
                  <SubjectGradesCard
                    key={sid}
                    subjectId={sid}
                    grades={grades.filter((g) => g.subjectId === sid)}
                    avg={subjectAverage(grades, sid)}
                    rank={showRank ? subjectRank(allGrades, sid, id) : null}
                    showRank={showRank}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
