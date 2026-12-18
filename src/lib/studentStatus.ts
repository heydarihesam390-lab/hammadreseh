import type { GradeRecord, PointRecord } from './records';

/**
 * Pure calculations for the student-status pages (admin only).
 * Every grade is normalised to a 20-point scale before averaging, so subjects with different maxima compare fairly.
 */

export interface DisciplineSummary {
  positive: number; // sum of positive points
  negative: number; // sum of negative points (as a positive number)
  total: number; // positive − negative
}

export function disciplineSummary(points: PointRecord[]): DisciplineSummary {
  let positive = 0;
  let negative = 0;
  for (const p of points) {
    if (p.delta > 0) positive += p.delta;
    else negative += -p.delta;
  }
  return { positive, negative, total: positive - negative };
}

export interface AttendanceRow {
  id: string;
  studentId: string;
  onDate: string; // YYYY-MM-DD
  kind: 'late' | 'absent';
  excused: boolean;
  /** School period (زنگ) 1..4 in which the late arrival or absence was recorded. */
  period: number;
  note: string | null;
}

export interface AttendanceSummary {
  late: number;
  excusedAbsent: number;
  unexcusedAbsent: number;
}

export function attendanceSummary(rows: AttendanceRow[]): AttendanceSummary {
  let late = 0;
  let excusedAbsent = 0;
  let unexcusedAbsent = 0;
  for (const r of rows) {
    if (r.kind === 'late') late += 1;
    else if (r.excused) excusedAbsent += 1;
    else unexcusedAbsent += 1;
  }
  return { late, excusedAbsent, unexcusedAbsent };
}

const to20 = (g: Pick<GradeRecord, 'score' | 'max'>) => (g.max > 0 ? (g.score / g.max) * 20 : 0);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Average of one student's grades in one subject (20-point scale), or null when there are none. */
export function subjectAverage(grades: GradeRecord[], subjectId: string): number | null {
  return mean(grades.filter((g) => g.subjectId === subjectId).map(to20));
}

/** Overall average of every grade the student has (20-point scale). */
export function overallAverage(grades: GradeRecord[]): number | null {
  return mean(grades.map(to20));
}

export interface SubjectRank {
  rank: number; // 1 = best; students with the same average share a rank
  of: number; // how many students have a grade in this subject
}

/**
 * Rank of `studentId` in `subjectId` among every student who has a grade in that subject.
 * `allGrades` must contain the grades of all students (the admin's view).
 */
export function subjectRank(allGrades: GradeRecord[], subjectId: string, studentId: string): SubjectRank | null {
  const byStudent = new Map<string, number[]>();
  for (const g of allGrades) {
    if (g.subjectId !== subjectId) continue;
    const list = byStudent.get(g.studentId) ?? [];
    list.push(to20(g));
    byStudent.set(g.studentId, list);
  }
  const averages = [...byStudent.entries()].map(([id, xs]) => ({ id, avg: mean(xs) ?? 0 }));
  const mine = averages.find((a) => a.id === studentId);
  if (!mine) return null;
  const rank = 1 + averages.filter((a) => a.avg > mine.avg + 1e-9).length;
  return { rank, of: averages.length };
}

/** Highest and lowest grade of one subject, both on the 20-point scale. Null when there are no grades. */
export function subjectExtremes(grades: GradeRecord[], subjectId: string): { highest: number; lowest: number } | null {
  const xs = grades.filter((g) => g.subjectId === subjectId && g.max > 0).map(to20);
  if (xs.length === 0) return null;
  return { highest: Math.max(...xs), lowest: Math.min(...xs) };
}
