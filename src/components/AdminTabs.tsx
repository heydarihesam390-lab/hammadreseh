import type { ReactNode } from 'react';
import { Glass, SegmentedControl } from 'glisse';
import { useDsMeta } from '../ds';

/**
 * Section switch inside a staff panel (admin, deputy, teacher). On iPhone it is a Glisse SegmentedControl;
 * other designs keep the original `.admin-tabs` markup.
 */
export function AdminTabs<T extends string>({ label, value, options, onChange, className = '' }: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  className?: string;
}) {
  const { family } = useDsMeta();
  if (family === 'apple') {
    return (
      <div className={`ios-admin-tabs ${className}`.trim()}>
        <SegmentedControl
          aria-label={label}
          // Glisse lays items out physically left to right; reverse them so the first option sits on the right (RTL), as in ui.tsx.
          items={[...options].reverse().map(([id, text]) => ({ value: id, label: text }))}
          value={value}
          onValueChange={(v) => onChange(v as T)}
        />
      </div>
    );
  }
  return (
    <div className={`admin-tabs ${className}`.trim()} role="tablist" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className={`admin-tab ${value === id ? 'on' : ''}`} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/**
 * A staff list (classes, students) on iPhone sits on a Glisse glass surface, like the student's cards.
 * Other designs keep the plain `.admin-list`.
 */
export function StaffList({ label, className = '', children }: { label?: string; className?: string; children: ReactNode }) {
  const { family } = useDsMeta();
  if (family === 'apple') {
    return (
      <Glass className="ios-staff-list-glass">
        <ul className={`admin-list ios-staff-list ${className}`.trim()} aria-label={label}>{children}</ul>
      </Glass>
    );
  }
  return <ul className={`admin-list ${className}`.trim()} aria-label={label}>{children}</ul>;
}
