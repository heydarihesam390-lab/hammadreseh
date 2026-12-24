import type { ReactNode } from 'react';
import { GlassInput, GlassTextarea } from './GlassField';
import { CLASS_CODES, classLabel } from '../lib/classes';
import { GRADES } from '../lib/staffStudents';
import '../styles/staff-forms.css';
import { IosSelect } from './IosSelect';
import { GlisseSegments } from './ui';
import { useDsMeta } from '../ds';

/**
 * The student form fields, shared by «افزودن دانش‌آموز» and the edit mode of the profile.
 * Which fields are shown in which form is decided by the field lists below.
 */

export type Values = Record<string, string>;

export interface FieldDef {
  key: string;
  label: string;
  kind?: 'text' | 'tel' | 'textarea' | 'date' | 'gender' | 'grade' | 'class';
  required?: boolean;
  maxLength?: number;
  digits?: 10;
}

export const ADD_SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'دانش‌آموز',
    fields: [
      { key: 'full_name', label: 'نام و نام خانوادگی', required: true, maxLength: 80 },
      { key: 'national_code', label: 'کد ملی (کد دانش‌آموزی)', required: true, digits: 10 },
      { key: 'grade', label: 'پایه', kind: 'grade', required: true },
      { key: 'class_name', label: 'کلاس', kind: 'class', required: true },
      { key: 'birth_date', label: 'تاریخ تولد (میلادی)', kind: 'date' },
      { key: 'gender', label: 'جنسیت', kind: 'gender' },
      { key: 'home_address', label: 'آدرس منزل', kind: 'textarea', maxLength: 500 },
      { key: 'home_phone', label: 'تلفن ثابت منزل', kind: 'tel', maxLength: 20 },
      { key: 'student_phone', label: 'تلفن دانش‌آموز', kind: 'tel', required: true, maxLength: 20 },
    ],
  },
  {
    title: 'پدر',
    fields: [
      { key: 'father_name', label: 'نام پدر', maxLength: 80 },
      { key: 'father_national_code', label: 'کد ملی پدر', digits: 10 },
      { key: 'father_job', label: 'شغل پدر', maxLength: 80 },
      { key: 'father_mobile', label: 'تلفن همراه پدر', kind: 'tel', maxLength: 20 },
      { key: 'father_work_phone', label: 'تلفن محل کار پدر', kind: 'tel', maxLength: 20 },
    ],
  },
  {
    title: 'مادر',
    fields: [
      { key: 'mother_name', label: 'نام مادر', maxLength: 80 },
      { key: 'mother_national_code', label: 'کد ملی مادر', digits: 10 },
      { key: 'mother_job', label: 'شغل مادر', maxLength: 80 },
      { key: 'mother_mobile', label: 'تلفن همراه مادر', kind: 'tel', maxLength: 20 },
      { key: 'mother_work_phone', label: 'تلفن محل کار مادر', kind: 'tel', maxLength: 20 },
    ],
  },
  {
    title: 'یادداشت',
    fields: [{ key: 'staff_note', label: 'یادداشت کادر', kind: 'textarea', maxLength: 2000 }],
  },
];

/** Shown only in the profile's «اطلاعات بیشتر» (hidden until the arrow is opened). */
export const HIDDEN_SECTION: { title: string; fields: FieldDef[] } = {
  title: 'اطلاعات بیشتر',
  fields: [
    { key: 'insurance', label: 'بیمه', maxLength: 200 },
    { key: 'chronic_condition', label: 'بیماری خاص', kind: 'textarea', maxLength: 500 },
  ],
};

export function emptyValues(sections: { fields: FieldDef[] }[]): Values {
  const out: Values = {};
  for (const s of sections) for (const f of s.fields) out[f.key] = '';
  return out;
}

const toAscii = (s: string) =>
  s
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim();

/** Returns the first problem as a Persian message, or null when the values can be saved. */
export function validate(values: Values, sections: { fields: FieldDef[] }[]): string | null {
  for (const s of sections) {
    for (const f of s.fields) {
      const v = toAscii(values[f.key] ?? '');
      if (f.required && !v) return `«${f.label}» را وارد کنید.`;
      if (f.digits && v && !new RegExp(`^[0-9]{${f.digits}}$`).test(v)) return `«${f.label}» باید ${f.digits} رقم باشد.`;
      if (f.kind === 'tel' && v && !/^[0-9+\-() ]{6,20}$/.test(v)) return `«${f.label}» معتبر نیست.`;
      if (f.kind === 'date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return `«${f.label}» را به شکل 2011-07-03 وارد کنید.`;
    }
  }
  return null;
}

/** Converts the form values to the request body: digits in ASCII, empty values left out. */
export function toPayload(values: Values): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, raw] of Object.entries(values)) {
    const v = toAscii(raw);
    if (!v) continue;
    out[k] = v;
  }
  return out;
}

export function StudentFields({
  sections,
  values,
  onChange,
  disabled,
}: {
  sections: { title: string; fields: FieldDef[] }[];
  values: Values;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
}) {
  return (
    <>
      {sections.map((s) => (
        <section className="staff-card staff-student-card" key={s.title}>
          <h2 className="staff-title">{s.title}</h2>
          {s.fields.map((f) => (
            <Field key={f.key} def={f} value={values[f.key] ?? ''} onChange={(v) => onChange(f.key, v)} disabled={disabled} />
          ))}
        </section>
      ))}
    </>
  );
}

function Field({ def, value, onChange, disabled }: { def: FieldDef; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const { family } = useDsMeta();
  const id = `sf-${def.key}`;
  const label: ReactNode = (
    <span>
      {def.label}
      {def.required && <span className="staff-req" aria-hidden="true"> *</span>}
    </span>
  );
  const common = { id, disabled, value, maxLength: def.maxLength };
  let control: ReactNode;
  if (def.kind === 'textarea') {
    control = <GlassTextarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} />;
  } else if (def.kind === 'gender' && family === 'apple') {
    // iPhone: shared Glisse segments (GlisseSegments reverses the items for RTL). Listed boy-first so پسر is on the right, as before.
    control = (
      <div className={disabled ? 'ios-disabled' : undefined} aria-disabled={disabled || undefined}>
        <GlisseSegments
          label={def.label}
          items={[{ value: 'boy', label: 'پسر' }, { value: 'girl', label: 'دختر' }]}
          value={value === 'boy' || value === 'girl' ? value : ''}
          onChange={(v) => onChange(value === v ? '' : v)}
          wrapClass=""
        />
      </div>
    );
  } else if (def.kind === 'gender') {
    control = (
      <div className="staff-segment" role="radiogroup" aria-label={def.label}>
        {(['boy', 'girl'] as const).map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={value === g}
            disabled={disabled}
            className={`staff-seg ${value === g ? 'on' : ''}`}
            onClick={() => onChange(value === g ? '' : g)}
          >
            {g === 'boy' ? 'پسر' : 'دختر'}
          </button>
        ))}
      </div>
    );
  } else if (def.kind === 'grade') {
    control = (
      <IosSelect {...common} className="lg-input" onChange={(e) => onChange(e.target.value)}>
        <option value="">انتخاب کنید</option>
        {GRADES.map((g) => (
          <option key={g} value={g}>{g}</option>
        ))}
      </IosSelect>
    );
  } else if (def.kind === 'class') {
    control = (
      <IosSelect {...common} className="lg-input" onChange={(e) => onChange(e.target.value)}>
        <option value="">انتخاب کنید</option>
        {CLASS_CODES.map((c) => (
          <option key={c} value={c}>{classLabel(c)}</option>
        ))}
      </IosSelect>
    );
  } else {
    control = (
      <GlassInput
        {...common}
        inputMode={def.kind === 'tel' || def.digits ? 'tel' : undefined}
        dir={def.kind === 'tel' || def.digits || def.kind === 'date' ? 'ltr' : undefined}
        placeholder={def.kind === 'date' ? 'YYYY-MM-DD' : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <div className="staff-field">
      <label htmlFor={def.kind === 'gender' ? undefined : id}>{label}</label>
      {control}
    </div>
  );
}
