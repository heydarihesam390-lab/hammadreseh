import { useEffect, useMemo, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { ClassPicker, countByClass, NO_CLASS } from '../components/ClassPicker';
import { fetchAllGrades, fetchStudentList, type GradeRecord, type StudentListItem } from '../lib/records';
import { classLabel, normalizeClass } from '../lib/classes';
import { fa, faDateFull } from '../lib/format';
import type { Route } from '../lib/router';
import '../styles/class-report.css';
import { IosBtn } from '../components/ui';

/** Average on a 20-point scale: each grade is scaled to 20, then averaged over all grades of the student. */
export function averageOf(grades: GradeRecord[]): number | null {
  const valid = grades.filter((g) => g.max > 0);
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, g) => acc + (g.score / g.max) * 20, 0);
  return sum / valid.length;
}

const fmtAvg = (n: number | null) => (n === null ? '—' : fa(n.toFixed(2)));

/**
 * Printable class report (admin). Pick a class, students are listed by average from highest to lowest.
 * "چاپ" uses the browser's print dialog; the print stylesheet keeps only the A4 sheet.
 */
export default function ClassReport(_: { route: Route }) {
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [grades, setGrades] = useState<GradeRecord[] | null>(null);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    fetchStudentList().then((list) => setStudents(list ?? []));
    fetchAllGrades().then((g) => setGrades(g ?? []));
  }, []);

  const counts = useMemo(() => countByClass(students ?? [], normalizeClass), [students]);

  const rows = useMemo(() => {
    if (!students || !grades || !code) return [];
    const byStudent = new Map<string, GradeRecord[]>();
    for (const g of grades) {
      const list = byStudent.get(g.studentId) ?? [];
      list.push(g);
      byStudent.set(g.studentId, list);
    }
    const inClass = students.filter((s) => (normalizeClass(s.className) ?? NO_CLASS) === code);
    return inClass
      .map((s) => ({ student: s, avg: averageOf(byStudent.get(s.id) ?? []) }))
      .sort((a, b) => {
        if (a.avg === null && b.avg === null) return a.student.fullName.localeCompare(b.student.fullName, 'fa');
        if (a.avg === null) return 1;
        if (b.avg === null) return -1;
        return b.avg - a.avg;
      });
  }, [students, grades, code]);

  const loading = students === null || grades === null;

  return (
    <div className="screen">
      <TopAppBar back title="گزارش کلاس" subtitle="معدل دانش‌آموزان" />
      <div className="content narrow admin-page class-report-page">
        {loading && <p>در حال بارگذاری…</p>}
        {!loading && !code && <ClassPicker counts={counts} onPick={setCode} />}
        {!loading && code && (
          <>
            <div className="class-report-bar no-print">
              <IosBtn type="button" className="btn btn-sm" onClick={() => setCode(null)}>تغییر کلاس</IosBtn>
              <IosBtn type="button" className="btn btn-filled" onClick={() => window.print()} disabled={rows.length === 0}>
                چاپ گزارش
              </IosBtn>
            </div>
            <article className="print-sheet" aria-label="گزارش کلاس برای چاپ">
              <header className="print-head">
                <h1>گزارش معدل کلاس {classLabel(code)}</h1>
                <p>تاریخ: {faDateFull(new Date())} • تعداد دانش‌آموزان: {fa(rows.length)}</p>
                <p className="print-note">معدل از میانگین نمره‌ها در مقیاس ۲۰ محاسبه شده است.</p>
              </header>
              {rows.length === 0 ? (
                <p>دانش‌آموزی در این کلاس ثبت نشده است.</p>
              ) : (
                <table className="print-table">
                  <thead>
                    <tr>
                      <th>رتبه</th>
                      <th>نام و نام خانوادگی</th>
                      <th>معدل</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.student.id}>
                        <td>{fa(i + 1)}</td>
                        <td>{r.student.fullName}</td>
                        <td>{fmtAvg(r.avg)}</td>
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
