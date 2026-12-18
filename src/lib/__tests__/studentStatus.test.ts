import { describe, expect, it } from 'vitest';
import { subjectExtremes, overallAverage, disciplineSummary } from '../studentStatus';
import type { GradeRecord, PointRecord } from '../records';

const g = (subjectId: string, score: number, max: number): GradeRecord => ({
  id: `${subjectId}-${score}-${max}`,
  studentId: 's1',
  subjectId,
  score,
  max,
  title: null,
  kind: 'exam',
  givenOn: '2026-01-01',
});

describe('subjectExtremes', () => {
  it('compares grades on the 20-point scale', () => {
    const rows = [g('math', 15, 20), g('math', 8, 10), g('farsi', 19, 20)];
    expect(subjectExtremes(rows, 'math')).toEqual({ highest: 16, lowest: 15 });
  });

  it('returns null when the subject has no grades', () => {
    expect(subjectExtremes([g('math', 10, 20)], 'farsi')).toBeNull();
  });
});

describe('report totals', () => {
  it('overall average uses the 20-point scale', () => {
    expect(overallAverage([g('math', 10, 20), g('farsi', 9, 10)])).toBe(14);
  });

  it('discipline totals split positive and negative points', () => {
    const p = (delta: number): PointRecord => ({ id: String(delta), studentId: 's1', delta, reason: '', subjectId: null, givenOn: '2026-01-01' });
    expect(disciplineSummary([p(3), p(-1), p(2)])).toEqual({ positive: 5, negative: 1, total: 4 });
  });
});
