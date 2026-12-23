import { useDeputyKind } from '../lib/role';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GlassInput, GlassTextarea } from '../components/GlassField';
import '../styles/admin.css';
import { TopAppBar } from '../components/shell';
import { snackbar } from '../components/overlays';
import { SUBJECTS } from '../data/subjects';
import { deleteHomework, dueParts, fetchHomeworkRows, saveHomework, type HomeworkInput, type HomeworkRecord } from '../lib/records';
import { useRole, useTeacherSubject } from '../lib/role';
import type { Route } from '../lib/router';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

/**
 * Homework editor for staff. The admin can post, edit and delete homework in every subject.
 * A teacher can do the same, but only for their own subject. The database rules enforce this too.
 */

const subjectList = Object.values(SUBJECTS);
const PRIORITY_LABEL = { high: 'مهم', medium: 'معمولی', low: 'کم‌اهمیت' } as const;

function emptyForm(subjectId: string): HomeworkInput {
  const now = new Date(Date.now() + 86400000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    subjectId,
    title: '',
    description: '',
    priority: 'medium',
    steps: [],
    dueDate: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    dueTime: '23:59',
  };
}

export default function AdminHomework(_: { route: Route }) {
  const role = useRole();
  const teacherSubject = useTeacherSubject();
  const isAdmin = role === 'admin';
  const upbringing = useDeputyKind() === 'upbringing';
  const allowed = useMemo(
    () => (isAdmin || upbringing ? subjectList.map((s) => s.id) : teacherSubject ? [teacherSubject] : []),
    [isAdmin, upbringing, teacherSubject],
  );

  const [rows, setRows] = useState<HomeworkRecord[] | null>(null);
  const [error, setError] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<HomeworkInput>(() => emptyForm(allowed[0] ?? ''));
  const [stepsText, setStepsText] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const r = await fetchHomeworkRows();
    if (r) setRows(r);
    else setError(true);
  }, []);
  useEffect(() => {
    if (role === 'student') return;
    reload();
  }, [role, reload]);

  // Keep the default subject in step with the account once it is known.
  useEffect(() => {
    if (!editingId && allowed.length && !allowed.includes(form.subjectId)) setForm((f) => ({ ...f, subjectId: allowed[0] }));
  }, [allowed, editingId, form.subjectId]);

  const startEdit = (r: HomeworkRecord) => {
    const parts = dueParts(r.due_at);
    setEditingId(r.id);
    setForm({ subjectId: r.subject_id, title: r.title, description: r.description, priority: r.priority, steps: r.steps ?? [], ...parts });
    setStepsText((r.steps ?? []).join('\n'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm(allowed[0] ?? ''));
    setStepsText('');
  };

  const submit = async () => {
    const steps = stepsText.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    if (!form.subjectId || !form.title.trim() || !form.dueDate) return snackbar.show('درس، عنوان و تاریخ تحویل را وارد کنید.');
    setBusy(true);
    const r = await saveHomework({ ...form, steps }, editingId ?? undefined);
    setBusy(false);
    if (!r.ok) return snackbar.show(r.message);
    snackbar.show(editingId ? 'تکلیف ویرایش شد' : 'تکلیف ثبت شد');
    reset();
    reload();
  };

  const remove = async (r: HomeworkRecord) => {
    if (!window.confirm(`تکلیف «${r.title}» حذف شود؟`)) return;
    const res = await deleteHomework(r.id);
    if (!res.ok) return snackbar.show(res.message);
    if (editingId === r.id) reset();
    snackbar.show('تکلیف حذف شد');
    reload();
  };

  const canEdit = (r: HomeworkRecord) => isAdmin || r.subject_id === teacherSubject;
  const visible = useMemo(() => (rows ?? []).filter((r) => isAdmin || r.subject_id === teacherSubject), [rows, isAdmin, teacherSubject]);

  if (role === 'student') return <div className="screen"><div className="content narrow" style={{ padding: 24 }}><p>این بخش فقط برای مدیر و معلمان است.</p></div></div>;

  return (
    <div className="screen admin">
      <TopAppBar back title="مدیریت تکالیف" subtitle={isAdmin ? 'همهٔ درس‌ها' : SUBJECTS[teacherSubject ?? '']?.name} />
      <div className="content narrow admin-page">
        <section className="admin-section" aria-label={editingId ? 'ویرایش تکلیف' : 'ثبت تکلیف'}>
          <h3 className="admin-subject-title">{editingId ? 'ویرایش تکلیف' : 'ثبت تکلیف جدید'}</h3>
          <div className="lg-form admin-form">
            <div>
              <label htmlFor="hw-subject">درس</label>
              {allowed.length > 1 ? (
                <IosSelect id="hw-subject" className="lg-input" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                  {allowed.map((id) => (
                    <option key={id} value={id}>{SUBJECTS[id]?.name ?? id}</option>
                  ))}
                </IosSelect>
              ) : (
                <span className="admin-subject-fixed">{SUBJECTS[allowed[0] ?? '']?.name ?? '—'}</span>
              )}
            </div>
            <div>
              <label htmlFor="hw-title">عنوان</label>
              <GlassInput id="hw-title" className="lg-input" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label htmlFor="hw-desc">توضیح</label>
              <GlassTextarea id="hw-desc" className="lg-input" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label htmlFor="hw-steps">مراحل (هر خط یک مرحله)</label>
              <GlassTextarea id="hw-steps" className="lg-input" rows={3} value={stepsText} onChange={(e) => setStepsText(e.target.value)} />
            </div>
            <div className="admin-row">
              <div>
                <label htmlFor="hw-date">تاریخ تحویل</label>
                <GlassInput id="hw-date" className="lg-input" type="date" dir="ltr" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              </div>
              <div>
                <label htmlFor="hw-time">ساعت</label>
                <GlassInput id="hw-time" className="lg-input" type="time" dir="ltr" value={form.dueTime} onChange={(e) => setForm({ ...form, dueTime: e.target.value })} />
              </div>
              <div>
                <label htmlFor="hw-priority">اولویت</label>
                <IosSelect id="hw-priority" className="lg-input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as HomeworkInput['priority'] })}>
                  <option value="high">مهم</option>
                  <option value="medium">معمولی</option>
                  <option value="low">کم‌اهمیت</option>
                </IosSelect>
              </div>
            </div>
            <div className="admin-row">
              <IosBtn type="button" className="btn btn-filled ripple admin-save" disabled={busy} onClick={submit}>
                {busy ? 'در حال ذخیره…' : editingId ? 'ذخیرهٔ تغییرات' : 'ثبت تکلیف'}
              </IosBtn>
              {editingId && <IosBtn type="button" className="btn btn-text" onClick={reset}>انصراف</IosBtn>}
            </div>
          </div>
        </section>

        <section className="admin-section" aria-label="فهرست تکالیف">
          <h3 className="admin-subject-title">تکالیف ثبت‌شده</h3>
          {error && <p role="alert">تکالیف بارگذاری نشد.</p>}
          {!error && !rows && <p className="muted">در حال بارگذاری…</p>}
          {rows && visible.length === 0 && <p className="muted">هنوز تکلیفی ثبت نشده.</p>}
          {visible.map((r) => {
            const parts = dueParts(r.due_at);
            return (
              <div key={r.id} className="admin-row admin-point">
                <span className="admin-reason">
                  {SUBJECTS[r.subject_id]?.name ?? r.subject_id} • {r.title}
                </span>
                <span className="admin-date" dir="ltr">{parts.dueDate} {parts.dueTime}</span>
                <span className="admin-date">{PRIORITY_LABEL[r.priority]}</span>
                {canEdit(r) && (
                  <>
                    <IosBtn type="button" className="btn btn-text" onClick={() => startEdit(r)}>ویرایش</IosBtn>
                    <IosBtn type="button" className="admin-remove btn btn-text-danger" onClick={() => remove(r)}>حذف</IosBtn>
                  </>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
