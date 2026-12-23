import { StaffList } from './AdminTabs';
import '../styles/admin.css';
import { CLASS_GROUPS } from '../lib/classes';
import { fa } from '../lib/format';

/** Key used in the counts map for students who have no class yet. */
export const NO_CLASS = '__none__';

/**
 * Class chooser used before any staff list (grades, attendance, study reports).
 * counts: class code (A1 … C2) or NO_CLASS -> number of students. Classes without students stay in the list.
 */
export function ClassPicker({ counts, onPick }: { counts: Record<string, number>; onPick: (code: string) => void }) {
  const unassigned = counts[NO_CLASS] ?? 0;
  return (
    <>
      {CLASS_GROUPS.map((g) => (
        <section key={g.grade} aria-label={`پایهٔ ${g.grade}`}>
          <h3 className="admin-subject-title">پایهٔ {g.grade}</h3>
          <StaffList>
            {g.codes.map((code) => (
              <li key={code}>
                <button type="button" className="admin-list-item ripple" onClick={() => onPick(code)}>
                  <span>کلاس {code}</span>
                  <span className="muted"> — {fa(counts[code] ?? 0)} دانش‌آموز</span>
                </button>
              </li>
            ))}
          </StaffList>
        </section>
      ))}
      {unassigned > 0 && (
        <section aria-label="بدون کلاس">
          <h3 className="admin-subject-title">بدون کلاس</h3>
          <StaffList>
            <li>
              <button type="button" className="admin-list-item ripple" onClick={() => onPick(NO_CLASS)}>
                <span>بدون کلاس</span>
                <span className="muted"> — {fa(unassigned)} دانش‌آموز</span>
              </button>
            </li>
          </StaffList>
        </section>
      )}
    </>
  );
}

/** Counts students per class code (NO_CLASS for students without one). */
export function countByClass(students: { className: string | null }[], normalize: (v: string | null) => string | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of students) {
    const code = normalize(s.className) ?? NO_CLASS;
    out[code] = (out[code] ?? 0) + 1;
  }
  return out;
}
