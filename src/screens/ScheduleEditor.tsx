import { GlassInput } from '../components/GlassField';
import { StaffList } from '../components/AdminTabs';
import { useState } from 'react';
import { TopAppBar } from '../components/shell';
import { SUBJECTS } from '../data/subjects';
import { SCHOOL_DAYS, type Lesson, type Period } from '../data/mock';
import { CLASS_GROUPS, classLabel } from '../lib/classes';
import { getClassTimetable, saveClassTimetable } from '../lib/classContent';
import { WEEKDAYS } from '../lib/format';
import { useDeputyKind, useRole } from '../lib/role';
import type { Route } from '../lib/router';
import '../styles/admin.css';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

/**
 * Weekly schedule editor (admin and education deputy). Each class has its own timetable: the user
 * first picks the class, then edits that class only. For each school day: periods (subject, topic,
 * teacher, note). The database rules decide who may write; this screen only shows the flow.
 * Split periods (two half-periods) are kept as they are and can be removed here.
 */
type Day = Period[];

const isSplit = (p: Period): p is { split: [Lesson, Lesson] } => 'split' in p;

function emptyLesson(): Lesson {
  return { subjectId: Object.keys(SUBJECTS)[0] ?? '', topic: '' };
}

function copyDays(src: Period[][]): Day[] {
  const days: Day[] = [];
  for (let d = 0; d < SCHOOL_DAYS; d++) {
    days.push((src[d] ?? []).map((p) => (isSplit(p) ? { split: [{ ...p.split[0] }, { ...p.split[1] }] } : { ...p })));
  }
  return days;
}

export default function ScheduleEditorPage(_: { route: Route }) {
  const role = useRole();
  const kind = useDeputyKind();
  const allowed = role === 'admin' || (role === 'deputy' && kind === 'education');

  const [classCode, setClassCode] = useState<string | null>(null);
  const [draft, setDraft] = useState<Day[]>([]);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'invalid'>('idle');
  const [dirty, setDirty] = useState(false);

  if (!allowed) {
    return (
      <div className="screen">
        <TopAppBar back title="برنامهٔ هفتگی" />
        <div className="content narrow" style={{ padding: 24 }}>
          <p>این بخش فقط برای مدیر و معاون آموزشی است.</p>
        </div>
      </div>
    );
  }

  const pickClass = (code: string) => {
    setClassCode(code);
    setDraft(copyDays(getClassTimetable(code)));
    setDirty(false);
    setStatus('idle');
  };

  const leaveClass = () => {
    setClassCode(null);
    setDraft([]);
    setDirty(false);
    setStatus('idle');
  };

  if (classCode === null) {
    return (
      <div className="screen">
        <TopAppBar back title="برنامهٔ هفتگی" />
        <div className="content narrow admin-page float-space schedule-editor">
          <p className="muted">ابتدا کلاس را انتخاب کنید. برنامهٔ هر کلاس جداگانه ویرایش می‌شود.</p>
          {CLASS_GROUPS.map((g) => (
            <section key={g.grade} aria-label={`پایهٔ ${g.grade}`}>
              <h3 className="admin-subject-title">پایهٔ {g.grade}</h3>
              <StaffList>
                {g.codes.map((code) => (
                  <li key={code}>
                    <button type="button" className="admin-list-item ripple" onClick={() => pickClass(code)}>
                      <span>کلاس {code}</span>
                    </button>
                  </li>
                ))}
              </StaffList>
            </section>
          ))}
        </div>
      </div>
    );
  }

  const update = (fn: (days: Day[]) => Day[]) => {
    setDraft((prev) => fn(prev.map((d) => [...d])));
    setDirty(true);
    setStatus('idle');
  };
  const setLesson = (d: number, i: number, patch: Partial<Lesson>) =>
    update((days) => {
      const cur = days[d][i];
      if (!cur || isSplit(cur)) return days;
      days[d][i] = { ...cur, ...patch };
      return days;
    });
  const removeAt = (d: number, i: number) => update((days) => { days[d].splice(i, 1); return days; });
  const addAt = (d: number) => update((days) => { days[d].push(emptyLesson()); return days; });

  const save = async () => {
    setStatus('saving');
    const cleaned: Day[] = draft.map((day) =>
      day.map((p) =>
        isSplit(p)
          ? p
          : {
              ...p,
              topic: p.topic.trim(),
              note: p.note?.trim() || undefined,
              teacher: p.teacher === undefined ? undefined : p.teacher.trim(),
            },
      ),
    );
    const ok = await saveClassTimetable(classCode, cleaned);
    if (ok) {
      setDraft(copyDays(cleaned));
      setDirty(false);
      setStatus('saved');
    } else {
      setStatus('error');
    }
  };

  const subjectIds = Object.keys(SUBJECTS);

  return (
    <div className="screen">
      <TopAppBar back title={`ویرایش برنامهٔ ${classLabel(classCode)}`} />
      <div className="content narrow admin-page float-space schedule-editor">
        <IosBtn type="button" className="btn btn-sm" onClick={leaveClass}>
          تغییر کلاس
        </IosBtn>
        {draft.map((day, d) => (
          <section key={d} aria-label={WEEKDAYS[d]} className="schedule-edit-day">
            <h3 className="admin-subject-title">{WEEKDAYS[d]}</h3>
            {day.length === 0 && <p className="muted">برای این روز زنگی ثبت نشده است.</p>}
            <div className="schedule-edit-list">
              {day.map((p, i) => (
                <div key={i} className="schedule-edit-row">
                  {isSplit(p) ? (
                    <div className="schedule-edit-fields">
                      <span className="muted">دو نیم‌زنگ: {SUBJECTS[p.split[0].subjectId]?.name ?? p.split[0].subjectId} و {SUBJECTS[p.split[1].subjectId]?.name ?? p.split[1].subjectId} (در این ویرایشگر تغییر نمی‌کند)</span>
                    </div>
                  ) : (
                    <div className="schedule-edit-fields">
                      <IosSelect
                        className="lg-input"
                        aria-label="درس"
                        value={p.subjectId}
                        onChange={(e) => setLesson(d, i, { subjectId: e.target.value })}
                      >
                        {subjectIds.map((id) => (
                          <option key={id} value={id}>{SUBJECTS[id].name}</option>
                        ))}
                      </IosSelect>
                      <GlassInput
                        className="lg-input"
                        aria-label="موضوع"
                        placeholder="موضوع درس (اختیاری)"
                        value={p.topic}
                        onChange={(e) => setLesson(d, i, { topic: e.target.value })}
                      />
                      <GlassInput
                        className="lg-input"
                        aria-label="دبیر"
                        placeholder="دبیر این کلاس (مثلاً دبیر حاج‌بابایی)"
                        value={p.teacher ?? ''}
                        onChange={(e) => setLesson(d, i, { teacher: e.target.value })}
                      />
                      <GlassInput
                        className="lg-input"
                        aria-label="یادداشت"
                        placeholder="یادداشت (اختیاری)"
                        value={p.note ?? ''}
                        onChange={(e) => setLesson(d, i, { note: e.target.value })}
                      />
                    </div>
                  )}
                  <IosBtn type="button" className="btn btn-text" onClick={() => removeAt(d, i)}>
                    حذف زنگ
                  </IosBtn>
                </div>
              ))}
            </div>
            <IosBtn type="button" className="btn btn-sm" onClick={() => addAt(d)}>
              افزودن زنگ
            </IosBtn>
          </section>
        ))}

        <div className="schedule-edit-save">
          <IosBtn type="button" className="btn btn-filled" onClick={save} disabled={!dirty || status === 'saving'}>
            {status === 'saving' ? 'در حال ذخیره…' : 'ذخیرهٔ برنامه'}
          </IosBtn>
          {status === 'saved' && <p className="muted" role="status">برنامه ذخیره شد.</p>}
          {status === 'error' && <p role="alert">برنامه ذخیره نشد. اتصال یا دسترسی را بررسی کنید.</p>}
        </div>
      </div>
    </div>
  );
}
