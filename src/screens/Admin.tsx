import { ClassBrowser } from '../components/ClassBrowser';
import { normalizeClass } from '../lib/classes';
import { useCallback, useEffect, useState } from 'react';
import { GlassInput } from '../components/GlassField';
import '../styles/admin.css';
import { TopAppBar } from '../components/shell';
import { snackbar } from '../components/overlays';
import { useWinContextMenu } from '../components/winContext';
import { SUBJECTS } from '../data/subjects';
import { getClient } from '../lib/auth';
import { deleteGrade, deletePoint, fetchGrades, fetchPoints, saveGrade, savePoint, type GradeRecord, type PointRecord, type Result } from '../lib/records';
import { GradeKindPicker } from '../components/GradeKindPicker';
import { GRADE_KIND_LABEL, isGradeKind, type GradeKind } from '../lib/gradeKinds';
import { useFullAccess, useRole, useTeacherSubject } from '../lib/role';
import type { Route } from '../lib/router';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

/**
 * Staff panel. The admin sees every student and every subject. A teacher sees every student but can only
 * read and write grades and points of their own subject; the database rules enforce this too.
 * Tabs: نمره‌دهی (grades) and امتیازدهی (points). Each row can be edited or deleted.
 */

interface StudentRow {
  id: string;
  fullName: string;
  className: string | null;
}

const subjectList = Object.values(SUBJECTS);
const todayIso = () => new Date().toISOString().slice(0, 10);
const subjectName = (id: string | null) => (id ? SUBJECTS[id]?.name ?? id : 'مدرسه (بدون درس)');

/** Two-part switch inside a panel: entry form first, recorded items second. */
function SubTabs<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="admin-tabs admin-subtabs" role="tablist" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className={`admin-tab ${value === id ? 'on' : ''}`} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function notify(r: Result, okText: string) {
  snackbar.show(r.ok ? okText : r.message);
  return r.ok;
}

/** The grades and points cards open their own page; the staff home links to them by route. */
export type AdminSection = 'grades' | 'points';

export default function Admin({ route }: { route: Route }) {
  const role = useRole();
  const full = useFullAccess();
  const only: AdminSection | null = route.name === 'admin-grades' ? 'grades' : route.name === 'admin-points' ? 'points' : null;
  const teacherSubject = useTeacherSubject();
  const [state, setState] = useState<'checking' | 'denied' | 'ready' | 'error'>('checking');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selected, setSelected] = useState<StudentRow | null>(null);

  useEffect(() => {
    const client = getClient();
    if (!client) return setState('error');
    if (role === 'student') return setState('denied');
    (async () => {
      const [profiles, teachers] = await Promise.all([
        client.from('profiles').select('id, full_name, username, class_name').order('full_name'),
        client.rpc('staff_user_ids'),
      ]);
      if (profiles.error) return setState('error');
      // Teachers and the admin account are not students, so they are left out of the list.
      const staff = new Set((teachers.data ?? []).map((t: unknown) => String(t)));
      setStudents(
        (profiles.data ?? [])
          .filter((p) => !staff.has(p.id) && p.username !== 'modir')
          .map((p) => ({ id: p.id, fullName: p.full_name, className: normalizeClass(p.class_name) })),
      );
      setState('ready');
    })();
  }, [role]);

  if (selected) {
    return <StudentEditor student={selected} isAdmin={full} teacherSubject={teacherSubject} only={only} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="screen admin">
      <TopAppBar
        back
        title={only === 'grades' ? 'نمره‌دهی' : only === 'points' ? 'امتیازدهی' : full ? 'پنل مدیر' : 'پنل معلم'}
        subtitle={only ? (full ? 'انتخاب دانش‌آموز' : subjectName(teacherSubject)) : full ? 'نمره، امتیاز و تکالیف' : subjectName(teacherSubject)}
      />
      <div className="content narrow admin-page float-space">
        {state === 'checking' && <p className="muted">در حال بررسی دسترسی…</p>}
        {state === 'denied' && <p role="alert">این بخش فقط برای مدیر و معلمان است.</p>}
        {state === 'error' && <p role="alert">بارگذاری انجام نشد. اتصال یا تنظیمات حساب را بررسی کنید.</p>}
        {state === 'ready' && (
          <>
            <ClassBrowser students={students} searchId="admin-search" onSelect={setSelected} />
          </>
        )}
      </div>
    </div>
  );
}

function StudentEditor({ student, isAdmin, teacherSubject, only, onBack }: { student: StudentRow; isAdmin: boolean; teacherSubject: string | null; only: AdminSection | null; onBack: () => void }) {
  const [tab, setTab] = useState<AdminSection>(only ?? 'grades');
  // The subjects this account may write: all for the admin, the teacher's own subject otherwise.
  const allowed = isAdmin ? subjectList.map((s) => s.id) : teacherSubject ? [teacherSubject] : [];

  return (
    <div className="screen admin-student">
      <TopAppBar back title={student.fullName} subtitle={isAdmin ? undefined : subjectName(teacherSubject)} />
      <div className="content narrow admin-page">
        {!only && (
          <div className="admin-tabs" role="tablist" aria-label="بخش‌ها">
            <button type="button" role="tab" aria-selected={tab === 'grades'} className={`admin-tab ${tab === 'grades' ? 'on' : ''}`} onClick={() => setTab('grades')}>
              نمره‌دهی
            </button>
            <button type="button" role="tab" aria-selected={tab === 'points'} className={`admin-tab ${tab === 'points' ? 'on' : ''}`} onClick={() => setTab('points')}>
              امتیازدهی
            </button>
          </div>
        )}
        {tab === 'grades' && <GradesPanel studentId={student.id} isAdmin={isAdmin} allowed={allowed} />}
        {tab === 'points' && <PointsPanel studentId={student.id} isAdmin={isAdmin} allowed={allowed} />}
        <div className="admin-footer">
          <IosBtn type="button" className="btn btn-text" onClick={onBack}>بازگشت به فهرست</IosBtn>
        </div>
      </div>
    </div>
  );
}

function SubjectField({ id, value, options, onChange, allowEmpty }: { id: string; value: string; options: string[]; onChange: (v: string) => void; allowEmpty?: boolean }) {
  if (options.length === 1 && !allowEmpty) {
    return <span className="admin-subject-fixed">{subjectName(options[0])}</span>;
  }
  return (
    <>
      <label className="sr-only" htmlFor={id}>درس</label>
      <IosSelect id={id} className="lg-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {allowEmpty && <option value="">مدرسه (بدون درس)</option>}
        {options.map((o) => (
          <option key={o} value={o}>{subjectName(o)}</option>
        ))}
      </IosSelect>
    </>
  );
}

/* ---------- grades ---------- */

function GradesPanel({ studentId, isAdmin, allowed }: { studentId: string; isAdmin: boolean; allowed: string[] }) {
  const [rows, setRows] = useState<GradeRecord[] | null>(null);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState<{ subjectId: string; score: string; max: string; title: string; kind: GradeKind | null; givenOn: string }>({ subjectId: allowed[0] ?? '', score: '', max: '20', title: '', kind: null, givenOn: todayIso() });
  const [kindTried, setKindTried] = useState(false);
  const [view, setView] = useState<'entry' | 'list'>('entry');

  const reload = useCallback(async () => {
    const r = await fetchGrades(studentId);
    if (r) setRows(r);
    else setError(true);
  }, [studentId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const add = async () => {
    if (!isGradeKind(draft.kind)) {
      setKindTried(true);
      return snackbar.show('نوع نمره را انتخاب کنید.');
    }
    const score = Number(draft.score);
    const max = Number(draft.max);
    if (!draft.subjectId || draft.score === '' || !Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || score < 0 || score > max || !draft.givenOn) {
      return snackbar.show('نمره یا سقف نمره درست نیست.');
    }
    const ok = notify(await saveGrade({ studentId, subjectId: draft.subjectId, score, max, title: draft.title, kind: draft.kind, givenOn: draft.givenOn }), 'نمره ثبت شد');
    if (ok) {
      setDraft((d) => ({ ...d, score: '', title: '' }));
      reload();
    }
  };

  if (error) return <p role="alert">نمره‌ها بارگذاری نشد.</p>;
  if (!rows) return <p className="muted">در حال بارگذاری…</p>;

  return (
    <section className="admin-section" aria-label="نمره‌دهی">
      <SubTabs label="بخش نمره‌ها" value={view} onChange={setView} options={[['entry', 'ثبت نمره'], ['list', 'نمره‌های ثبت‌شده']]} />
      {view === 'list' && (
        <>
          {rows.length === 0 && <p className="muted">هنوز نمره‌ای ثبت نشده.</p>}
          {rows.map((r) => (
            <GradeRowItem key={r.id} row={r} isAdmin={isAdmin} allowed={allowed} onChanged={reload} />
          ))}
        </>
      )}

      {view === 'entry' && (
      <>
      <h3 className="admin-subject-title">افزودن نمره</h3>
      <div className="lg-form admin-form">
        <div className="admin-pair admin-pair-top">
          <GradeKindPicker idPrefix="ng-kind" value={draft.kind} invalid={kindTried && !draft.kind} onChange={(k) => { setKindTried(false); setDraft({ ...draft, kind: k }); }} />
          <div className="admin-field-slot">
            <SubjectField id="ng-subject" value={draft.subjectId} options={allowed} onChange={(v) => setDraft({ ...draft, subjectId: v })} />
          </div>
        </div>
        <div className="admin-pair">
          <GlassInput id="ng-score" aria-label="نمره" className="lg-input" type="number" min={0} placeholder="نمره" value={draft.score} onChange={(e) => setDraft({ ...draft, score: e.target.value })} />
          <span className="admin-of">از</span>
          <GlassInput id="ng-max" aria-label="سقف نمره" className="lg-input" type="number" min={1} value={draft.max} onChange={(e) => setDraft({ ...draft, max: e.target.value })} />
        </div>
        <div className="admin-row">
          <label className="sr-only" htmlFor="ng-title">عنوان</label>
          <GlassInput id="ng-title" className="lg-input" type="text" placeholder="عنوان (اختیاری)" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <label className="sr-only" htmlFor="ng-date">تاریخ</label>
          <GlassInput id="ng-date" className="lg-input" type="date" dir="ltr" value={draft.givenOn} onChange={(e) => setDraft({ ...draft, givenOn: e.target.value })} />
        </div>
        <div className="admin-row">
          <IosBtn type="button" className="btn btn-filled ripple admin-add-wide" onClick={add}>افزودن</IosBtn>
        </div>
      </div>
      </>
      )}
    </section>
  );
}

function GradeRowItem({ row, isAdmin, allowed, onChanged }: { row: GradeRecord; isAdmin: boolean; allowed: string[]; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState<{ subjectId: string; score: string; max: string; title: string; kind: GradeKind | null; givenOn: string }>({ subjectId: row.subjectId, score: String(row.score), max: String(row.max), title: row.title ?? '', kind: row.kind, givenOn: row.givenOn });
  const [kindTried, setKindTried] = useState(false);

  const save = async () => {
    if (!isGradeKind(v.kind)) {
      setKindTried(true);
      return snackbar.show('نوع نمره را انتخاب کنید.');
    }
    const score = Number(v.score);
    const max = Number(v.max);
    if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || score < 0 || score > max || !v.givenOn) {
      return snackbar.show('نمره یا سقف نمره درست نیست.');
    }
    setBusy(true);
    const ok = notify(await saveGrade({ studentId: row.studentId, subjectId: v.subjectId, score, max, title: v.title, kind: v.kind, givenOn: v.givenOn }, row.id), 'نمره اصلاح شد');
    setBusy(false);
    if (ok) {
      setEditing(false);
      onChanged();
    }
  };

  const remove = async () => {
    if (!window.confirm('این نمره حذف شود؟')) return;
    setBusy(true);
    const ok = notify(await deleteGrade(row.id), 'نمره حذف شد');
    setBusy(false);
    if (ok) onChanged();
  };

  // Windows 11 context menu for a grade row: edit, copy, delete (Shift+F10 or the Menu key also opens it).
  const cm = useWinContextMenu(() => [
    { id: 'edit', label: 'ویرایش نمره', onSelect: () => setEditing(true) },
    { id: 'copy', label: 'کپی نمره', shortcut: 'Ctrl+C', onSelect: () => { void navigator.clipboard?.writeText(`${row.score} از ${row.max}`); snackbar.show('نمره کپی شد'); } },
    { id: 'div', kind: 'divider' },
    { id: 'del', label: 'حذف نمره', shortcut: 'Delete', disabled: busy, onSelect: () => void remove() },
  ]);
  if (!editing) {
    return (
      <>
      <div className="admin-row admin-point" {...cm.bind}>
        <span className="admin-reason">{subjectName(row.subjectId)} • {row.kind ? GRADE_KIND_LABEL[row.kind] : 'بدون نوع'}{row.title ? ` • ${row.title}` : ''}</span>
        <span className="admin-delta" dir="ltr">{row.score} / {row.max}</span>
        <span className="admin-date" dir="ltr">{row.givenOn}</span>
        <IosBtn type="button" className="btn btn-text" disabled={busy} onClick={() => setEditing(true)}>ویرایش</IosBtn>
        <button type="button" className="admin-remove" disabled={busy} onClick={remove}>حذف</button>
      </div>
      {cm.menu}
      </>
    );
  }

  return (
    <div className="lg-form admin-form admin-edit">
      <div className="admin-pair admin-pair-top">
        <GradeKindPicker idPrefix={`eg-kind-${row.id}`} value={v.kind} invalid={kindTried && !v.kind} onChange={(k) => { setKindTried(false); setV({ ...v, kind: k }); }} />
        <div className="admin-field-slot">
          <SubjectField id={`eg-subject-${row.id}`} value={v.subjectId} options={isAdmin ? allowed : [row.subjectId]} onChange={(s) => setV({ ...v, subjectId: s })} />
        </div>
      </div>
      <div className="admin-pair">
        <GlassInput className="lg-input" type="number" min={0} aria-label="نمره" value={v.score} onChange={(e) => setV({ ...v, score: e.target.value })} />
        <span className="admin-of">از</span>
        <GlassInput className="lg-input" type="number" min={1} aria-label="سقف نمره" value={v.max} onChange={(e) => setV({ ...v, max: e.target.value })} />
      </div>
      <div className="admin-row">
        <GlassInput className="lg-input" type="text" aria-label="عنوان" placeholder="عنوان (اختیاری)" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        <GlassInput className="lg-input" type="date" dir="ltr" aria-label="تاریخ" value={v.givenOn} onChange={(e) => setV({ ...v, givenOn: e.target.value })} />
      </div>
      <div className="admin-row">
        <IosBtn type="button" className="btn btn-filled ripple admin-add-wide" disabled={busy} onClick={save}>ذخیره</IosBtn>
        <IosBtn type="button" className="btn btn-text" disabled={busy} onClick={() => setEditing(false)}>انصراف</IosBtn>
      </div>
    </div>
  );
}

/* ---------- points ---------- */

function PointsPanel({ studentId, isAdmin, allowed }: { studentId: string; isAdmin: boolean; allowed: string[] }) {
  const [rows, setRows] = useState<PointRecord[] | null>(null);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState({ delta: '', reason: '', subjectId: isAdmin ? '' : (allowed[0] ?? ''), givenOn: todayIso() });
  const [view, setView] = useState<'entry' | 'list'>('entry');

  const reload = useCallback(async () => {
    const r = await fetchPoints(studentId);
    if (r) setRows(r);
    else setError(true);
  }, [studentId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const add = async () => {
    const delta = Number(draft.delta);
    if (!Number.isInteger(delta) || delta === 0 || !draft.reason.trim() || !draft.givenOn) {
      return snackbar.show('امتیاز (عدد غیرصفر) و دلیل را وارد کنید.');
    }
    const ok = notify(
      await savePoint({ studentId, delta, reason: draft.reason, subjectId: draft.subjectId || null, givenOn: draft.givenOn }),
      'امتیاز ثبت شد',
    );
    if (ok) {
      setDraft((d) => ({ ...d, delta: '', reason: '' }));
      reload();
    }
  };

  if (error) return <p role="alert">امتیازها بارگذاری نشد.</p>;
  if (!rows) return <p className="muted">در حال بارگذاری…</p>;

  return (
    <section className="admin-section" aria-label="امتیازدهی">
      <SubTabs label="بخش امتیازها" value={view} onChange={setView} options={[['entry', 'ثبت امتیاز'], ['list', 'امتیازهای ثبت‌شده']]} />
      {view === 'list' && (
        <>
          {rows.length === 0 && <p className="muted">هنوز امتیازی ثبت نشده.</p>}
          {rows.map((p) => (
            <PointRowItem key={p.id} row={p} isAdmin={isAdmin} allowed={allowed} onChanged={reload} />
          ))}
        </>
      )}

      {view === 'entry' && (
      <>
      <h3 className="admin-subject-title">افزودن امتیاز</h3>
      <div className="lg-form admin-form">
        <div className="admin-row">
          <label className="sr-only" htmlFor="np-subject">درس یا مدرسه</label>
          {isAdmin ? (
            <SubjectField id="np-subject" value={draft.subjectId} options={allowed} allowEmpty onChange={(v) => setDraft({ ...draft, subjectId: v })} />
          ) : (
            <SubjectField id="np-subject" value={draft.subjectId} options={allowed} onChange={(v) => setDraft({ ...draft, subjectId: v })} />
          )}
          <label className="sr-only" htmlFor="np-delta">مقدار امتیاز</label>
          <GlassInput id="np-delta" className="lg-input" type="number" placeholder="مثلاً ۲ یا -۱" value={draft.delta} onChange={(e) => setDraft({ ...draft, delta: e.target.value })} />
        </div>
        <div className="admin-row">
          <label className="sr-only" htmlFor="np-reason">دلیل</label>
          <GlassInput id="np-reason" className="lg-input" type="text" placeholder="دلیل" value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
          <label className="sr-only" htmlFor="np-date">تاریخ</label>
          <GlassInput id="np-date" className="lg-input" type="date" dir="ltr" value={draft.givenOn} onChange={(e) => setDraft({ ...draft, givenOn: e.target.value })} />
          <button type="button" className="admin-add" onClick={add}>افزودن</button>
        </div>
      </div>
      </>
      )}
    </section>
  );
}

function PointRowItem({ row, isAdmin, allowed, onChanged }: { row: PointRecord; isAdmin: boolean; allowed: string[]; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState({ delta: String(row.delta), reason: row.reason, subjectId: row.subjectId ?? '', givenOn: row.givenOn });

  const save = async () => {
    const delta = Number(v.delta);
    if (!Number.isInteger(delta) || delta === 0 || !v.reason.trim() || !v.givenOn) {
      return snackbar.show('امتیاز (عدد غیرصفر) و دلیل را وارد کنید.');
    }
    setBusy(true);
    const ok = notify(await savePoint({ studentId: row.studentId, delta, reason: v.reason, subjectId: v.subjectId || null, givenOn: v.givenOn }, row.id), 'امتیاز اصلاح شد');
    setBusy(false);
    if (ok) {
      setEditing(false);
      onChanged();
    }
  };

  const remove = async () => {
    if (!window.confirm('این امتیاز حذف شود؟')) return;
    setBusy(true);
    const ok = notify(await deletePoint(row.id), 'امتیاز حذف شد');
    setBusy(false);
    if (ok) onChanged();
  };

  // Windows 11 context menu for a point row: edit, copy, delete.
  const cm = useWinContextMenu(() => [
    { id: 'edit', label: 'ویرایش امتیاز', onSelect: () => setEditing(true) },
    { id: 'copy', label: 'کپی دلیل امتیاز', onSelect: () => { void navigator.clipboard?.writeText(row.reason); snackbar.show('دلیل کپی شد'); } },
    { id: 'div', kind: 'divider' },
    { id: 'del', label: 'حذف امتیاز', shortcut: 'Delete', disabled: busy, onSelect: () => void remove() },
  ]);
  if (!editing) {
    return (
      <>
      <div className="admin-row admin-point" {...cm.bind}>
        <span className="admin-delta">{row.delta > 0 ? `+${row.delta}` : row.delta}</span>
        <span className="admin-reason">{row.reason}{row.subjectId ? ` • ${subjectName(row.subjectId)}` : ''}</span>
        <span className="admin-date" dir="ltr">{row.givenOn}</span>
        <IosBtn type="button" className="btn btn-text" disabled={busy} onClick={() => setEditing(true)}>ویرایش</IosBtn>
        <button type="button" className="admin-remove" disabled={busy} onClick={remove}>حذف</button>
      </div>
      {cm.menu}
      </>
    );
  }

  return (
    <div className="lg-form admin-form admin-edit">
      <div className="admin-row">
        <SubjectField
          id={`ep-subject-${row.id}`}
          value={v.subjectId}
          options={isAdmin ? allowed : [row.subjectId ?? allowed[0] ?? '']}
          allowEmpty={isAdmin}
          onChange={(s) => setV({ ...v, subjectId: s })}
        />
        <GlassInput className="lg-input" type="number" aria-label="مقدار امتیاز" value={v.delta} onChange={(e) => setV({ ...v, delta: e.target.value })} />
      </div>
      <div className="admin-row">
        <GlassInput className="lg-input" type="text" aria-label="دلیل" value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} />
        <GlassInput className="lg-input" type="date" dir="ltr" aria-label="تاریخ" value={v.givenOn} onChange={(e) => setV({ ...v, givenOn: e.target.value })} />
        <button type="button" className="admin-add" disabled={busy} onClick={save}>ذخیره</button>
        <IosBtn type="button" className="btn btn-text" disabled={busy} onClick={() => setEditing(false)}>انصراف</IosBtn>
      </div>
    </div>
  );
}
