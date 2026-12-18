/** School classes. The code (A1, B2, …) is stored in profiles.class_name. */
export const CLASS_GROUPS = [
  { grade: 'هفتم', codes: ['A1', 'A2'] },
  { grade: 'هشتم', codes: ['B1', 'B2'] },
  { grade: 'نهم', codes: ['C1', 'C2'] },
] as const;

export const CLASS_CODES: string[] = CLASS_GROUPS.flatMap((g) => [...g.codes]);

export function classLabel(value: string | null | undefined): string {
  const code = normalizeClass(value);
  if (!code) return 'بدون کلاس';
  const g = CLASS_GROUPS.find((x) => (x.codes as readonly string[]).includes(code));
  return g ? `${g.grade} ${code}` : code;
}

/** Accepts the stored code ("C1") and the older display form ("کلاس C1"); returns the code or null. */
export function normalizeClass(v: string | null | undefined): string | null {
  const code = (v ?? '').replace(/^\s*کلاس\s*/, '').trim();
  return code || null;
}
