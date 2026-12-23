import { IosBtn } from '../components/ui';
import { faNum } from '../lib/format';
import '../styles/study-report-ios.css';
import { IosSelect } from '../components/IosSelect';

/* iPhone study-report form, laid out as an iOS grouped list (Apple HIG).
   Each row is label + value + chevron. The value is a native <select>, so iOS opens its own picker.
   Liquid Glass is only used on the control layer (the submit button); lists stay standard. */

export const STEP = 0.5;
export const MAX = 12;
/** Whole and half hours from 0.5 to 12. */
export const HOUR_OPTIONS = Array.from({ length: Math.round(MAX / STEP) }, (_, i) => (i + 1) * STEP);

export const hourLabel = (n: number) => (n % 1 === 0 ? `${faNum(n)} ساعت` : `${faNum(Math.floor(n))} و نیم ساعت`);

export interface Row {
  key: number;
  subject: string; // subject id, '' = not chosen yet
  hours: string;   // '' = not chosen yet, otherwise a HOUR_OPTIONS value
}

let rowSeq = 0;
export const newRow = (subject = '', hours = ''): Row => ({ key: ++rowSeq, subject, hours });

export interface SubjectOption {
  id: string;
  name: string;
}

interface FormProps {
  subjects: SubjectOption[];
  rows: Row[];
  onRowsChange: (update: (rows: Row[]) => Row[]) => void;
  noStudy: boolean;
  onToggleNoStudy: () => void;
  onAddSubject: () => void;
  busy: boolean;
  submitted: boolean;
  onSubmit: () => void;
}

function Chevron() {
  return (
    <svg className="ios-chevron" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IosStudyForm({
  subjects, rows, onRowsChange, noStudy, onToggleNoStudy, onAddSubject, busy, submitted, onSubmit,
}: FormProps) {
  const patch = (key: number, p: Partial<Row>) =>
    onRowsChange((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const remove = (key: number) =>
    onRowsChange((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [newRow()]));

  return (
    <div className="ios-study">
      {!noStudy && rows.map((r, i) => {
        const taken = rows.filter((x) => x.key !== r.key).map((x) => x.subject);
        return (
          <section key={r.key} className="ios-block" aria-label={`ردیف ${faNum(i + 1)}`}>
            {i === 0 && <p className="ios-header">دروس امروز</p>}
            <div className="ios-group" role="list">
              <div className="ios-row" role="listitem">
                <span className="ios-row-label">درس</span>
                <label className="ios-value">
                  <IosSelect
                    aria-label={`درس ${faNum(i + 1)}`}
                    value={r.subject}
                    disabled={busy}
                    onChange={(e) => patch(r.key, { subject: e.target.value })}
                  >
                    <option value="">انتخاب کنید</option>
                    {subjects
                      .filter((s) => !taken.includes(s.id) || s.id === r.subject)
                      .map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                  </IosSelect>
                  <Chevron />
                </label>
              </div>
              <div className="ios-row" role="listitem">
                <span className="ios-row-label">ساعت مطالعه</span>
                <label className="ios-value">
                  <IosSelect
                    aria-label={`ساعت مطالعهٔ ${faNum(i + 1)}`}
                    value={r.hours}
                    disabled={busy || !r.subject}
                    onChange={(e) => patch(r.key, { hours: e.target.value })}
                  >
                    <option value="">انتخاب کنید</option>
                    {HOUR_OPTIONS.map((h) => (
                      <option key={h} value={String(h)}>{hourLabel(h)}</option>
                    ))}
                  </IosSelect>
                  <Chevron />
                </label>
              </div>
              {rows.length > 1 && (
                <button type="button" className="ios-row ios-row-destructive" onClick={() => remove(r.key)} disabled={busy}>
                  حذف این درس
                </button>
              )}
            </div>
          </section>
        );
      })}

      {!noStudy && (
        <div className="ios-group">
          <button type="button" className="ios-row ios-row-action" onClick={onAddSubject} disabled={busy}>
            افزودن درس دیگر
          </button>
        </div>
      )}

      <IosBtn
        type="button"
        className="ios-link ios-link-toggle btn btn-text"
        aria-pressed={noStudy}
        onClick={onToggleNoStudy}
        disabled={busy}
      >
        {noStudy ? '✓ امروز مطالعه‌ای نداشتم' : 'اصلاً مطالعه‌ای نداشتم'}
      </IosBtn>

      <p className="ios-footer">
        ارسال گزارش ملاک است؛ حتی روز بدون مطالعه باید ارسال شود. مهلت هر روز تا ساعت ۸ صبح روز بعد است.
      </p>

      <IosBtn type="button" className="ios-submit btn btn-filled btn-block" onClick={onSubmit} disabled={busy}>
        {submitted ? 'به‌روزرسانی گزارش' : 'ارسال گزارش'}
      </IosBtn>
    </div>
  );
}

export interface IosWeekItem {
  day: string;
  status: string;
  hours: string;
  state: '' | 'ok' | 'miss';
}

/** iPhone week list: one grouped list, one row per day. */
export function IosStudyWeek({ items, footnote }: { items: IosWeekItem[]; footnote: string }) {
  return (
    <div className="ios-study">
      <p className="ios-header">این هفته</p>
      <div className="ios-group" role="list">
        {items.map((it) => (
          <div key={it.day} className={`ios-week-row ${it.state}`} role="listitem">
            <span className="ios-week-day">{it.day}</span>
            <span className="ios-week-status">{it.status}</span>
            <span className="ios-week-hours">{it.hours}</span>
          </div>
        ))}
      </div>
      <p className="ios-footer">{footnote}</p>
    </div>
  );
}

/** Confirmation after a successful submit (iPhone). Blue check, short message, two actions. */
export function IosStudyConfirmation({ onDone, onEdit }: { onDone: () => void; onEdit: () => void }) {
  return (
    <div className="ios-study ios-confirm">
      <div className="ios-confirm-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h2 className="ios-confirm-title">گزارش امروز ثبت شد</h2>
      <p className="ios-confirm-text">می‌توانید تا ساعت ۸ صبح فردا گزارش را ویرایش کنید.</p>
      <div className="ios-confirm-actions">
        <IosBtn type="button" className="ios-submit btn btn-filled" onClick={onDone}>بازگشت</IosBtn>
        <IosBtn type="button" className="ios-link btn btn-text" onClick={onEdit}>ویرایش گزارش</IosBtn>
      </div>
    </div>
  );
}
