import { GRADE_KIND_GROUPS, type GradeKind } from '../lib/gradeKinds';
import { IosSelect } from './IosSelect';

/**
 * Grade type picker. Same control as the subject selector: a native select, so the device shows its own list.
 * Options are grouped (کلاسی / امتحانی) with <optgroup>.
 */
export function GradeKindPicker({ value, onChange, invalid = false, idPrefix = 'gk' }: { value: GradeKind | null; onChange: (k: GradeKind) => void; invalid?: boolean; idPrefix?: string }) {
  return (
    <div className="kind-field">
      <label className="sr-only" htmlFor={`${idPrefix}-select`}>نوع نمره</label>
      <IosSelect
        id={`${idPrefix}-select`}
        className={`lg-input kind-select ${invalid ? 'invalid' : ''}`}
        aria-invalid={invalid || undefined}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value as GradeKind)}
      >
        <option value="" disabled>نوع نمره</option>
        {GRADE_KIND_GROUPS.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.kinds.map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </optgroup>
        ))}
      </IosSelect>
    </div>
  );
}
