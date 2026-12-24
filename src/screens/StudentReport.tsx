import { useEffect, useMemo, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { PERIOD_NAMES } from '../data/mock';
import { SUBJECTS } from '../data/subjects';
import { classLabel } from '../lib/classes';
import { fa, faDateFull } from '../lib/format';
import {
  fetchAllGrades,
  fetchAllPoints,
  fetchAttendance,
  fetchStudentList,
  type GradeRecord,
  type PointRecord,
} from '../lib/records';
import type { Route } from '../lib/router';
import {
  attendanceSummary,
  disciplineSummary,
  overallAverage,
  subjectAverage,
  subjectExtremes,
  subjectRank,
  type AttendanceRow,
} from '../lib/studentStatus';
import '../styles/class-report.css';
import { IosBtn } from '../components/ui';

/**
 * Printable full status report of one student (admin and deputies, same access as the status page).
 * Everything is shown as tables on an A4 sheet. "چاپ" uses the browser's print dialog.
 */

const f1 = (n: number) => fa(n.toFixed(1));
const dateFa = (iso: string) => new Date(`${iso}T12:00:00+03:30`).toLocaleDateString('fa-IR');

export default function StudentReport({ route }: { route: Route }) {
  const id = route.name === 'student-report' ? route.params.id : '';
  const [name, setName] = useState<string | null>(null);
  const [className, setClassName] = useState<string | null>(null);
  const [allGrades, setAllGrades] = useState<GradeRecord[] | null>(null);
  const [points, setPoints] = useState<PointRecord[] | null>(null);
  const [att, setAtt] = useState<AttendanceRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([fetchStudentList(true), fetchAllGrades(), fetchAllPoints(), fetchAttendance(id)]).then(([list, g, p, a]) => {
      if (!list || !g || !p || !a) return setError(true);
      const me = list.find((s) => s.id === id);
      setName(me?.fullName ?? '');
      setClassName(me?.className ?? null);
      setAllGrades(g);
      setPoints(p.filter((x) => x.studentId === id).sort((a, b) => (a.givenOn < b.givenOn ? 1 : -1)));
      setAtt(a.sort((x, y) => (x.onDate < y.onDate ? 1 : -1)));
    });
  }, [id]);

  const myGrades = useMemo(() => (allGrades ? allGrades.filter((g) => g.studentId === id) : []), [allGrades, id]);
  const subjects = useMemo(() => [...new Set(myGrades.map((g) => g.subjectId))], [myGrades]);
  const discipline = useMemo(() => (points ? disciplineSummary(points) : null), [points]);
  const attSum = useMemo(() => (att ? attendanceSummary(att) : null), [att]);
  const overall = overallAverage(myGrades);
  const loading = !error && (!allGrades || !points || !att || name === null);

  const pts = points ?? [];
  const attRows = att ?? [];

  if (error) return <div className="screen"><TopAppBar back title="گزارش دانش‌آموز" /><div className="content narrow"><p className="muted">اطلاعات بارگذاری نشد.</p></div></div>;

  return (
    <div className="screen">
      <TopAppBar back title="گزارش دانش‌آموز" subtitle={name ?? ''} />
      <div className="content narrow admin-page class-report-page">
        {loading && <p>در حال بارگذاری…</p>}
        {!loading && discipline && attSum && (
          <>
            <div className="class-report-bar no-print">
              <span className="muted">پیش‌نمایش گزارش</span>
              <IosBtn type="button" className="btn btn-filled" onClick={() => window.print()}>چاپ گزارش</IosBtn>
            </div>
            <article className="print-sheet" aria-label="گزارش وضعیت دانش‌آموز برای چاپ">
              <header className="print-head">
                <h1>گزارش وضعیت دانش‌آموز</h1>
                <p>نام: {name} • کلاس: {className ? classLabel(className) : 'بدون کلاس'}</p>
                <p>تاریخ چاپ: {faDateFull(new Date())}</p>
                <p className="print-note">معدل‌ها از میانگین نمره‌ها در مقیاس ۲۰ محاسبه شده‌اند.</p>
              </header>

              <h2 className="t-title-s" style={{ marginTop: 16 }}>خلاصه</h2>
              <table className="print-table">
                <tbody>
                  <tr><th>امتیاز کل</th><td>{fa(discipline.total)}</td><th>معدل کل (از ۲۰)</th><td>{overall === null ? '—' : f1(overall)}</td></tr>
                  <tr><th>امتیاز مثبت</th><td>{fa(discipline.positive)}</td><th>تعداد نمره‌ها</th><td>{fa(myGrades.length)}</td></tr>
                  <tr><th>امتیاز منفی</th><td>{fa(discipline.negative)}</td><th>تعداد درس‌ها</th><td>{fa(subjects.length)}</td></tr>
                  <tr><th>تاخیر</th><td>{fa(attSum.late)}</td><th>غیبت موجه</th><td>{fa(attSum.excusedAbsent)}</td></tr>
                  <tr><th>غیبت ناموجه</th><td>{fa(attSum.unexcusedAbsent)}</td><th>تعداد ثبت‌های انضباطی</th><td>{fa(pts.length)}</td></tr>
                </tbody>
              </table>

              <h2 className="t-title-s" style={{ marginTop: 16 }}>وضعیت درسی</h2>
              {subjects.length === 0 ? (
                <p>هنوز نمره‌ای ثبت نشده است.</p>
              ) : (
                <table className="print-table">
                  <thead>
                    <tr>
                      <th>درس</th>
                      <th>تعداد نمره</th>
                      <th>معدل (از ۲۰)</th>
                      <th>بالاترین نمره (از ۲۰)</th>
                      <th>پایین‌ترین نمره (از ۲۰)</th>
                      <th>رتبه در درس</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjects.map((sid) => {
                      const avg = subjectAverage(myGrades, sid);
                      const ext = subjectExtremes(myGrades, sid);
                      const rank = allGrades ? subjectRank(allGrades, sid, id) : null;
                      return (
                        <tr key={sid}>
                          <td>{SUBJECTS[sid]?.name ?? sid}</td>
                          <td>{fa(myGrades.filter((g) => g.subjectId === sid).length)}</td>
                          <td>{avg === null ? '—' : f1(avg)}</td>
                          <td>{ext ? f1(ext.highest) : '—'}</td>
                          <td>{ext ? f1(ext.lowest) : '—'}</td>
                          <td>{rank ? `${fa(rank.rank)} از ${fa(rank.of)}` : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              <h2 className="t-title-s" style={{ marginTop: 16 }}>امتیازات انضباطی</h2>
              {pts.length === 0 ? (
                <p>امتیازی ثبت نشده است.</p>
              ) : (
                <table className="print-table">
                  <thead>
                    <tr><th>تاریخ</th><th>درس</th><th>شرح</th><th>امتیاز</th></tr>
                  </thead>
                  <tbody>
                    {pts.map((p) => (
                      <tr key={p.id}>
                        <td>{dateFa(p.givenOn)}</td>
                        <td>{p.subjectId ? (SUBJECTS[p.subjectId]?.name ?? p.subjectId) : 'مدرسه'}</td>
                        <td>{p.reason}</td>
                        <td>{p.delta > 0 ? `+${fa(p.delta)}` : fa(p.delta)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <h2 className="t-title-s" style={{ marginTop: 16 }}>تاخیر و غیبت</h2>
              {attRows.length === 0 ? (
                <p>تاخیر یا غیبتی ثبت نشده است.</p>
              ) : (
                <table className="print-table">
                  <thead>
                    <tr><th>تاریخ</th><th>زنگ</th><th>نوع</th><th>یادداشت</th></tr>
                  </thead>
                  <tbody>
                    {attRows.map((r) => (
                      <tr key={r.id}>
                        <td>{dateFa(r.onDate)}</td>
                        <td>{r.period ? (PERIOD_NAMES[r.period] ?? `زنگ ${fa(r.period)}`) : '—'}</td>
                        <td>{r.kind === 'late' ? 'تاخیر' : r.excused ? 'غیبت موجه' : 'غیبت ناموجه'}</td>
                        <td>{r.note ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </article>
          </>
        )}
      </div>
    </div>
  );
}
