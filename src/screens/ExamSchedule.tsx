import { useEffect, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { snackbar } from '../components/overlays';
import { CLASS_GROUPS, classLabel } from '../lib/classes';
import { fa, faDateFull } from '../lib/format';
import {
  EXAM_KIND_LABEL,
  deleteExamSchedule,
  examTitle,
  fetchExamSchedules,
  saveExamSchedule,
  updateExamSchedule,
  type ExamItem,
  type ExamKind,
  type ExamSchedule,
} from '../lib/examsRequests';
import type { Route } from '../lib/router';
import '../styles/admin.css';
import '../styles/staff-forms.css';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';
import { IosCheckbox } from '../components/IosCheckbox';

const WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];

/** Weekday name for a YYYY-MM-DD date (noon avoids timezone shifts). */
function weekdayOf(date: string): string {
  if (!date) return '';
  const d = new Date(`${date}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : WEEKDAYS[d.getDay()] ?? '';
}

const prettyDate = (date: string) => `${weekdayOf(date)}، ${faDateFull(new Date(`${date}T12:00:00`))}`;
const scopeLabel = (s: ExamSchedule) => (s.classes.length ? s.classes.map((c) => classLabel(c)).join('، ') : 'همهٔ کلاس‌ها');

function ScheduleItem({ s, onEdit, onDelete }: { s: ExamSchedule; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <li className="staff-item">
      <strong>{examTitle(s)}</strong>
      <span className="staff-meta">{scopeLabel(s)}</span>
      <ol className="staff-items">
        {s.items.map((i, idx) => (
          <li key={idx}>
            {prettyDate(i.examDate)} — {i.book} — درس {fa(i.lessonFrom)} تا {fa(i.lessonTo)}
          </li>
        ))}
      </ol>
      {s.notes && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>نکات: {s.notes}</p>}
      {(onEdit || onDelete) && (
        <div className="staff-actions">
          {onEdit && <IosBtn type="button" className="btn btn-sm" onClick={onEdit}>ویرایش</IosBtn>}
          {onDelete && <IosBtn type="button" className="btn btn-sm" onClick={onDelete}>حذف</IosBtn>}
        </div>
      )}
    </li>
  );
}

/** Student tab: the schedules this student can read (own class or every class). */
export function StudentExams(_: { route: Route }) {
  const [list, setList] = useState<ExamSchedule[] | null>(null);
  useEffect(() => {
    fetchExamSchedules().then((l) => setList(l ?? []));
  }, []);
  return (
    <div className="screen">
      <TopAppBar back title="برنامه امتحانی" />
      <div className="content narrow admin-page">
        {list === null && <p className="staff-empty">در حال بارگذاری…</p>}
        {list && list.length === 0 && <p className="staff-empty">هنوز برنامهٔ امتحانی ثبت نشده است.</p>}
        {list && list.length > 0 && <ul className="staff-list" aria-label="برنامه‌های امتحانی">{list.map((s) => <ScheduleItem key={s.id} s={s} />)}</ul>}
      </div>
    </div>
  );
}

type Row = { examDate: string; book: string; lessonFrom: string; lessonTo: string };
const emptyRow = (): Row => ({ examDate: '', book: '', lessonFrom: '', lessonTo: '' });

/** Admin and both deputies. Two sections: new schedule, and the recorded schedules (edit or delete). */
export default function ExamsStaff(_: { route: Route }) {
  const [tab, setTab] = useState<'new' | 'list'>('new');
  const [list, setList] = useState<ExamSchedule[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<ExamKind>('monthly');
  const [kindLabel, setKindLabel] = useState('');
  const [classes, setClasses] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [busy, setBusy] = useState(false);

  const load = () => fetchExamSchedules().then((l) => setList(l ?? []));
  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setKind('monthly');
    setKindLabel('');
    setClasses([]);
    setNotes('');
    setRows([emptyRow()]);
  };

  const startEdit = (s: ExamSchedule) => {
    setEditingId(s.id);
    setKind(s.kind);
    setKindLabel(s.kindLabel);
    setClasses(s.classes);
    setNotes(s.notes);
    setRows(s.items.map((i) => ({ examDate: i.examDate, book: i.book, lessonFrom: String(i.lessonFrom), lessonTo: String(i.lessonTo) })));
    setTab('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setRow = (idx: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const toggleClass = (code: string) => setClasses((cs) => (cs.includes(code) ? cs.filter((c) => c !== code) : [...cs, code]));

  const save = async () => {
    if (kind === 'other' && !kindLabel.trim()) return snackbar.show('نوع برنامه را بنویسید.');
    const items: ExamItem[] = [];
    for (const r of rows) {
      const from = Number(r.lessonFrom);
      const to = Number(r.lessonTo);
      if (!r.examDate || !r.book.trim()) return snackbar.show('تاریخ و کتاب هر روز را کامل کنید.');
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) {
        return snackbar.show('شمارهٔ درس‌ها را درست وارد کنید (از ۱ و بزرگ‌تر یا برابر «از»).');
      }
      items.push({ examDate: r.examDate, book: r.book.trim(), lessonFrom: from, lessonTo: to });
    }
    setBusy(true);
    const input = { kind, kindLabel: kindLabel.trim(), classes, notes: notes.trim(), items };
    const err = editingId ? await updateExamSchedule(editingId, input) : await saveExamSchedule(input);
    setBusy(false);
    if (err) return snackbar.show(err);
    snackbar.show(editingId ? 'تغییرات ذخیره شد' : 'برنامهٔ امتحانی ثبت شد');
    resetForm();
    load();
    setTab('list');
  };

  const remove = async (s: ExamSchedule) => {
    if (!window.confirm(`«${examTitle(s)}» حذف شود؟`)) return;
    const ok = await deleteExamSchedule(s.id);
    if (!ok) return snackbar.show('حذف انجام نشد.');
    snackbar.show('برنامه حذف شد');
    load();
  };

  return (
    <div className="screen">
      <TopAppBar back title="برنامه امتحانی" subtitle="ثبت و مشاهدهٔ برنامه" />
      <div className="content narrow admin-page">
        <div className="staff-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'new'} className={`staff-tab${tab === 'new' ? ' on' : ''}`} onClick={() => setTab('new')}>
            {editingId ? 'ویرایش برنامه' : 'ثبت برنامه جدید'}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'list'} className={`staff-tab${tab === 'list' ? ' on' : ''}`} onClick={() => setTab('list')}>
            برنامه‌های ثبت‌شده
          </button>
        </div>

        {tab === 'new' && (
          <section className="staff-card" aria-label="فرم برنامهٔ امتحانی">
            <h2 className="staff-title">{editingId ? 'ویرایش برنامهٔ امتحانی' : 'برنامهٔ امتحانی جدید'}</h2>

            <div className="staff-grid2">
              <label className="staff-field">
                <span>نوع برنامه</span>
                <IosSelect className="lg-input" value={kind} onChange={(e) => setKind(e.target.value as ExamKind)}>
                  {(Object.keys(EXAM_KIND_LABEL) as ExamKind[]).map((k) => (
                    <option key={k} value={k}>{EXAM_KIND_LABEL[k]}</option>
                  ))}
                </IosSelect>
              </label>
              {kind === 'other' && (
                <label className="staff-field">
                  <span>عنوان دلخواه</span>
                  <input className="lg-input" value={kindLabel} maxLength={60} onChange={(e) => setKindLabel(e.target.value)} />
                </label>
              )}
            </div>

            <fieldset className="staff-fieldset">
              <legend className="staff-field"><span>کلاس‌ها (بدون انتخاب، برای همهٔ کلاس‌هاست)</span></legend>
              {CLASS_GROUPS.map((g) => (
                <div key={g.grade} className="staff-chips">
                  <span className="staff-group-label">پایهٔ {g.grade}</span>
                  {g.codes.map((c) => (
                    <label key={c} className="staff-chip">
                      <IosCheckbox checked={classes.includes(c)} onChange={() => toggleClass(c)} />
                      {classLabel(c)}
                    </label>
                  ))}
                </div>
              ))}
            </fieldset>

            <fieldset className="staff-fieldset">
              <legend className="staff-field"><span>روزهای امتحان</span></legend>
              {rows.map((r, idx) => (
                <div key={idx} className="staff-day">
                  <label className="staff-field">
                    <span>تاریخ</span>
                    <input className="lg-input" type="date" value={r.examDate} onChange={(e) => setRow(idx, { examDate: e.target.value })} />
                  </label>
                  <div className="staff-weekday">{r.examDate ? weekdayOf(r.examDate) : 'روز هفته'}</div>
                  <label className="staff-field wide">
                    <span>کتاب / درس</span>
                    <input className="lg-input" value={r.book} maxLength={200} onChange={(e) => setRow(idx, { book: e.target.value })} />
                  </label>
                  <label className="staff-field">
                    <span>از درس</span>
                    <input className="lg-input" type="text" inputMode="numeric" value={r.lessonFrom} onChange={(e) => setRow(idx, { lessonFrom: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  <label className="staff-field">
                    <span>تا درس</span>
                    <input className="lg-input" type="text" inputMode="numeric" value={r.lessonTo} onChange={(e) => setRow(idx, { lessonTo: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  {rows.length > 1 && (
                    <div className="wide">
                      <IosBtn type="button" className="btn btn-sm staff-remove" onClick={() => setRows((rs) => rs.filter((_, i) => i !== idx))}>حذف این روز</IosBtn>
                    </div>
                  )}
                </div>
              ))}
              <div>
                <IosBtn type="button" className="btn btn-sm" onClick={() => setRows((rs) => [...rs, emptyRow()])}>افزودن روز</IosBtn>
              </div>
            </fieldset>

            <label className="staff-field">
              <span>نکات</span>
              <textarea className="lg-input" rows={3} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
            </label>

            <div className="staff-actions">
              <IosBtn type="button" className="btn btn-filled" disabled={busy} onClick={save}>{editingId ? 'ذخیرهٔ تغییرات' : 'ثبت برنامه'}</IosBtn>
              {editingId && <IosBtn type="button" className="btn" disabled={busy} onClick={resetForm}>انصراف</IosBtn>}
            </div>
          </section>
        )}

        {tab === 'list' && (
          <section aria-label="برنامه‌های ثبت‌شده">
            {list === null && <p className="staff-empty">در حال بارگذاری…</p>}
            {list && list.length === 0 && <p className="staff-empty">هنوز برنامه‌ای ثبت نشده است.</p>}
            {list && list.length > 0 && (
              <ul className="staff-list" aria-label="فهرست برنامه‌های امتحانی">
                {list.map((s) => <ScheduleItem key={s.id} s={s} onEdit={() => startEdit(s)} onDelete={() => remove(s)} />)}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
