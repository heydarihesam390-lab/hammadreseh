import { describe, expect, it } from 'vitest';
import { GRADE_KINDS, GRADE_KIND_LABEL, isGradeKind } from '../gradeKinds';

describe('grade kinds', () => {
  it('has the eight agreed types with Persian labels', () => {
    expect(GRADE_KINDS).toHaveLength(8);
    expect(GRADE_KIND_LABEL.exam).toBe('امتحان');
    expect(GRADE_KIND_LABEL.midterm_test).toBe('آزمون میان ترم');
  });

  it('rejects missing or unknown values', () => {
    expect(isGradeKind(null)).toBe(false);
    expect(isGradeKind('')).toBe(false);
    expect(isGradeKind('quiz')).toBe(false);
    expect(isGradeKind('exam')).toBe(true);
  });
});
