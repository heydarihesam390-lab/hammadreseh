/**
 * Grade types ("نوع نمره"). Required for every grade. The database stores the key (e.g. 'exam').
 * Groups only decide how the picker is laid out; the stored value is the key.
 */
export const GRADE_KIND_GROUPS = [
  {
    label: 'کلاسی',
    kinds: [
      ['class_score', 'نمره کلاسی'],
      ['class_activity', 'فعالیت کلاسی'],
      ['question', 'پرسش'],
    ],
  },
  {
    label: 'امتحانی',
    kinds: [
      ['exam', 'امتحان'],
      ['monthly_test', 'آزمون ماهانه'],
      ['midterm_test', 'آزمون میان ترم'],
      ['term1_test', 'آزمون ترم اول'],
      ['term2_test', 'آزمون ترم دوم'],
    ],
  },
] as const;

export type GradeKind = (typeof GRADE_KIND_GROUPS)[number]['kinds'][number][0];

export const GRADE_KIND_LABEL: Record<GradeKind, string> = Object.fromEntries(
  GRADE_KIND_GROUPS.flatMap((g) => g.kinds.map(([k, label]) => [k, label])),
) as Record<GradeKind, string>;

export const GRADE_KINDS = Object.keys(GRADE_KIND_LABEL) as GradeKind[];

export function isGradeKind(value: unknown): value is GradeKind {
  return typeof value === 'string' && (GRADE_KINDS as string[]).includes(value);
}
