import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { TopAppBar } from '../components/shell';
import { GlassInput } from '../components/GlassField';
import { snackbar } from '../components/overlays';
import { CtxLi } from '../components/winContext';
import { ClassPicker, NO_CLASS, countByClass } from '../components/ClassPicker';
import { SelectionBar, hasModifier, useSelection } from '../components/selection';
import { useDesignSystem } from '../ds';
import '../styles/admin.css';
import { PERIOD_NAMES } from '../data/mock';
import { CLASS_GROUPS, classLabel, normalizeClass } from '../lib/classes';
import {
  deleteAttendance,
  fetchAttendance,
  fetchStudentList,
  saveAttendance,
  setStudentClass,
  updateAttendance,
  type StudentListItem,
} from '../lib/records';
import { useFullAccess } from '../lib/role';
import type { Route } from '../lib/router';
import type { AttendanceRow } from '../lib/studentStatus';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

/**
 * Attendance for staff. Every screen starts with the class list, then the students of that class.
 *  - «ثبت حضور» (admin and teachers): choose the class, the date and the period (زنگ). Each student is
 *    حاضر or غایب for that period. Only changes are written.
 *  - «مدیریت» (admin only): choose the class, then a student; change the type of each record
 *    (late, excused or unexcused absence), delete it, add a new one with its period, and set the class.
 * Database rules decide who may change what.
 */

const todayIso = () => new Date(Date.now() + 3.5 * 3600000).toISOString().slice(0, 10);
const dateFa = (iso: string) => new Date(`${iso}T12:00:00+03:30`).toLocaleDateString('fa-IR');
const classKey = (s: StudentListItem) => normalizeClass(s.className) ?? NO_CLASS;
const PERIODS = [1, 2, 3, 4];
type Status = 'present' | 'absent';

export default function StaffAttendance(_: { route: Route }) {
  const isAdmin = useFullAccess();
  const [tab, setTab] = useState<'take' | 'manage'>('take');
  return (
    <div className="screen">
      <TopAppBar back title="حضور و غیاب" subtitle={isAdmin ? 'ثبت و مدیریت کلاس‌ها' : 'ثبت حضور'} />
      <div className="content narrow admin-page">
        {isAdmin && (
          <div role="tablist" aria-label="بخش‌های حضور و غیاب" className="status-tabs">
            <button role="tab" type="button" aria-selected={tab === 'take'} className={`status-tab ${tab === 'take' ? 'on' : ''}`} onClick={() => setTab('take')}>ثبت حضور</button>
            <button role="tab" type="button" aria-selected={tab === 'manage'} className={`status-tab ${tab === 'manage' ? 'on' : ''}`} onClick={() => setTab('manage')}>مدیریت</button>
          </div>
        )}
        {tab === 'take' || !isAdmin ? <TakeAttendance /> : <ManageAttendance />}
      </div>
    </div>
  );
}

/* ---------- ثبت حضور ---------- */

function TakeAttendance() {
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [rows, setRows] = useState<AttendanceRow[] | null>(null);
  const [cls, setCls] = useState<string | null>(null);
  const [onDate, setOnDate] = useState(todayIso());
  const [period, setPeriod] = useState(1);
  const [draft, setDraft] = useState<Record<string, Status>>({});
  const [initial, setInitial] = useState<Record<string, Status>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    const [s, r] = await Promise.all([fetchStudentList(), fetchAttendance()]);
    if (!s || !r) return setError(true);
    setStudents(s);
    setRows(r);
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const classStudents = useMemo(() => (students ?? []).filter((s) => classKey(s) === cls), [students, cls]);

  // Each student's status for the chosen day and period. A late arrival counts as present.
  useEffect(() => {
    if (!students || !rows) return;
    const onSlot = new Map(rows.filter((r) => r.onDate === onDate && r.period === period).map((r) => [r.studentId, r]));
    const st: Record<string, Status> = {};
    for (const s of students) st[s.id] = onSlot.get(s.id)?.kind === 'absent' ? 'absent' : 'present';
    setInitial(st);
    setDraft(st);
  }, [students, rows, onDate, period]);

  const changed = useMemo(() => Object.keys(draft).filter((id) => draft[id] !== initial[id]), [draft, initial]);

  async function save() {
    if (!rows || changed.length === 0) return;
    setBusy(true);
    let failed = 0;
    for (const id of changed) {
      const existing = rows.find((r) => r.studentId === id && r.onDate === onDate && r.period === period);
      if (draft[id] === 'absent') {
        const res = existing
          ? await updateAttendance(existing.id, 'absent', false)
          : await saveAttendance({ studentId: id, onDate, period, kind: 'absent', excused: false });
        if (!res.ok) failed += 1;
      } else if (existing) {
        const res = await deleteAttendance(existing.id);
        if (!res.ok) failed += 1;
      }
    }
    setBusy(false);
    snackbar.show(failed ? `${failed} مورد ذخیره نشد.` : 'حضور و غیاب ذخیره شد.');
    reload();
  }

  // Multi-selection (Ctrl/Shift click, Ctrl+A, Escape). See components/selection.tsx.
  const selIds = useMemo(() => classStudents.map((st) => st.id), [classStudents]);
  const win11 = useDesignSystem() === 'windows-11'; // multi-select is a Windows 11 desktop behaviour
  const sel = useSelection(selIds, win11);
  const setSelectedStatus = (v: Status) => {
    setDraft((d) => {
      const next = { ...d };
      sel.selected.forEach((id) => {
        next[id] = v;
      });
      return next;
    });
    sel.clear();
  };

  if (error) return <p className="muted">اطلاعات بارگذاری نشد.</p>;
  if (!students) return <p className="muted">در حال بارگذاری…</p>;

  if (!cls) {
    return (
      <>
        <p className="study-note">ابتدا کلاس را انتخاب کنید.</p>
        <ClassPicker counts={countByClass(students, normalizeClass)} onPick={(code) => setCls(code)} />
      </>
    );
  }

  return (
    <>
      <div className="admin-class-head">
        <IosBtn type="button" className="btn btn-text" onClick={() => setCls(null)}>همهٔ کلاس‌ها</IosBtn>
        <h3 className="admin-subject-title">{cls === NO_CLASS ? 'بدون کلاس' : classLabel(cls)}</h3>
      </div>
      <div className="lg-form admin-form" style={{ marginBottom: 12 }}>
        <label className="admin-field">
          <span>تاریخ</span>
          <GlassInput type="date" dir="ltr" value={onDate} onChange={(e) => setOnDate(e.target.value)} />
        </label>
        <label className="admin-field">
          <span>زنگ</span>
          <IosSelect className="lg-input" value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            {PERIODS.map((p) => (
              <option key={p} value={p}>{PERIOD_NAMES[p]}</option>
            ))}
          </IosSelect>
        </label>
      </div>
      {classStudents.length === 0 && <p className="muted">هنوز دانش‌آموزی در این کلاس ثبت نشده است.</p>}
      {win11 && <SelectionBar
        count={sel.count}
        label="{n} دانش‌آموز انتخاب شده"
        actions={[
          { id: 'present', label: 'علامت حاضر', onRun: () => setSelectedStatus('present') },
          { id: 'absent', label: 'علامت غایب', onRun: () => setSelectedStatus('absent') },
        ]}
        onClear={sel.clear}
      />}
      <ul
        className="att-list"
        aria-label="فهرست دانش‌آموزان"
        onKeyDown={(e) => {
          if (!win11) return;
          if (e.key === 'Escape' && sel.count) sel.clear();
          else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
            e.preventDefault();
            sel.selectAll();
          }
        }}
      >
        {classStudents.map((s) => (
          <CtxLi
            key={s.id}
            className={`card att-row ${sel.has(s.id) ? 'is-selected' : ''}`}
            onClick={(e) => {
              if (win11 && hasModifier(e)) sel.click(s.id, e);
            }}
            entries={() => [
              { id: 'present', label: 'علامت حاضر', disabled: draft[s.id] === 'present', onSelect: () => setDraft((d) => ({ ...d, [s.id]: 'present' as Status })) },
              { id: 'absent', label: 'علامت غایب', disabled: draft[s.id] === 'absent', onSelect: () => setDraft((d) => ({ ...d, [s.id]: 'absent' as Status })) },
            ]}
          >
            <span className="att-name">{s.fullName}</span>
            <span className="att-toggle" role="group" aria-label={`وضعیت ${s.fullName}`}>
              {(['present', 'absent'] as Status[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={draft[s.id] === v}
                  className={`att-chip ${draft[s.id] === v ? (v === 'present' ? 'on-ok' : 'on-bad') : ''}`}
                  onClick={() => setDraft((d) => ({ ...d, [s.id]: v }))}
                >
                  {v === 'present' ? 'حاضر' : 'غایب'}
                </button>
              ))}
            </span>
          </CtxLi>
        ))}
      </ul>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <IosBtn type="button" className="btn btn-text" disabled={changed.length === 0 || busy} onClick={() => setDraft(initial)}>
          لغو تغییرات
        </IosBtn>
        <IosBtn type="button" className="btn btn-filled ripple" disabled={changed.length === 0 || busy} onClick={save}>
          ذخیرهٔ حضور و غیاب
        </IosBtn>
      </div>
    </>
  );
}

/* ---------- مدیریت (مدیر) ---------- */

type Kind = 'late' | 'excused' | 'unexcused';
const KIND_LABEL: Record<Kind, string> = { late: 'تاخیر', excused: 'غیبت موجه', unexcused: 'غیبت ناموجه' };
const kindOf = (r: AttendanceRow): Kind => (r.kind === 'late' ? 'late' : r.excused ? 'excused' : 'unexcused');
const KINDS = Object.keys(KIND_LABEL) as Kind[];

function ManageAttendance() {
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [rows, setRows] = useState<AttendanceRow[] | null>(null);
  const [cls, setCls] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(todayIso());
  const [newPeriod, setNewPeriod] = useState(1);
  const [newKind, setNewKind] = useState<Kind>('late');
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    const [s, r] = await Promise.all([fetchStudentList(), fetchAttendance()]);
    if (!s || !r) return setError(true);
    setStudents(s);
    setRows(r);
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const inClass = useMemo(() => (students ?? []).filter((s) => classKey(s) === cls), [students, cls]);
  const student = students?.find((s) => s.id === studentId) ?? null;
  const records = useMemo(
    () =>
      (rows ?? [])
        .filter((r) => r.studentId === studentId)
        .sort((a, b) => (a.onDate !== b.onDate ? (a.onDate < b.onDate ? 1 : -1) : a.period - b.period)),
    [rows, studentId],
  );

  async function changeKind(r: AttendanceRow, k: Kind) {
    const res = await updateAttendance(r.id, k === 'late' ? 'late' : 'absent', k === 'excused');
    snackbar.show(res.ok ? 'ویرایش شد.' : res.message);
    if (res.ok) reload();
  }
  async function remove(r: AttendanceRow) {
    const res = await deleteAttendance(r.id);
    snackbar.show(res.ok ? 'حذف شد.' : res.message);
    if (res.ok) reload();
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!studentId) return;
    const res = await saveAttendance({
      studentId,
      onDate: newDate,
      period: newPeriod,
      kind: newKind === 'late' ? 'late' : 'absent',
      excused: newKind === 'excused',
    });
    snackbar.show(res.ok ? 'ثبت شد.' : res.message);
    if (res.ok) reload();
  }
  async function moveClass(code: string) {
    if (!student) return;
    const res = await setStudentClass(student.id, code || null);
    snackbar.show(res.ok ? 'کلاس تغییر کرد.' : res.message);
    if (res.ok) reload();
  }

  if (error) return <p className="muted">اطلاعات بارگذاری نشد.</p>;
  if (!students || !rows) return <p className="muted">در حال بارگذاری…</p>;

  if (!cls) {
    return (
      <>
        <p className="study-note">ابتدا کلاس را انتخاب کنید.</p>
        <ClassPicker counts={countByClass(students, normalizeClass)} onPick={(code) => { setCls(code); setStudentId(null); }} />
      </>
    );
  }

  return (
    <>
      <div className="admin-class-head">
        <IosBtn type="button" className="btn btn-text" onClick={() => { setCls(null); setStudentId(null); }}>همهٔ کلاس‌ها</IosBtn>
        <h3 className="admin-subject-title">{cls === NO_CLASS ? 'بدون کلاس' : classLabel(cls)}</h3>
      </div>

      <ul className="att-list" aria-label="دانش‌آموزان کلاس">
        {inClass.length === 0 && <li className="muted">دانش‌آموزی در این کلاس نیست.</li>}
        {inClass.map((s) => (
          <li key={s.id}>
            <button type="button" className={`card att-row att-pick ${s.id === studentId ? 'on' : ''}`} onClick={() => setStudentId(s.id)} aria-pressed={s.id === studentId}>
              <span className="att-name">{s.fullName}</span>
            </button>
          </li>
        ))}
      </ul>

      {student && (
        <section className="card status-card" style={{ marginTop: 16 }} aria-label={`موارد ${student.fullName}`}>
          <h2 className="t-title-m">{student.fullName}</h2>
          <label className="admin-field">
            <span>کلاس</span>
            <IosSelect className="lg-input" value={normalizeClass(student.className) ?? ''} onChange={(e) => moveClass(e.target.value)}>
              {CLASS_GROUPS.flatMap((g) => g.codes.map((c) => (
                <option key={c} value={c}>{classLabel(c)}</option>
              )))}
              <option value="">بدون کلاس</option>
            </IosSelect>
          </label>

          {records.length === 0 && <p className="muted">موردی ثبت نشده است.</p>}
          <ul className="att-list" aria-label="ثبت‌های این دانش‌آموز">
            {records.map((r) => (
              <li key={r.id} className="att-record">
                <span>{dateFa(r.onDate)} • {PERIOD_NAMES[r.period] ?? ''}</span>
                <IosSelect className="lg-input att-kind" value={kindOf(r)} aria-label={`نوع ${dateFa(r.onDate)} ${PERIOD_NAMES[r.period] ?? ''}`} onChange={(e) => changeKind(r, e.target.value as Kind)}>
                  {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </IosSelect>
                <IosBtn type="button" className="btn btn-text" onClick={() => remove(r)} aria-label={`حذف ${dateFa(r.onDate)} ${PERIOD_NAMES[r.period] ?? ''}`}>حذف</IosBtn>
              </li>
            ))}
          </ul>

          <form onSubmit={add} className="att-add" aria-label="افزودن مورد جدید">
            <GlassInput type="date" dir="ltr" value={newDate} onChange={(e) => setNewDate(e.target.value)} aria-label="تاریخ" />
            <IosSelect className="lg-input att-kind" value={newPeriod} onChange={(e) => setNewPeriod(Number(e.target.value))} aria-label="زنگ">
              {PERIODS.map((p) => <option key={p} value={p}>{PERIOD_NAMES[p]}</option>)}
            </IosSelect>
            <IosSelect className="lg-input att-kind" value={newKind} onChange={(e) => setNewKind(e.target.value as Kind)} aria-label="نوع">
              {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </IosSelect>
            <IosBtn type="submit" className="btn btn-filled ripple">افزودن</IosBtn>
          </form>
        </section>
      )}
    </>
  );
}
