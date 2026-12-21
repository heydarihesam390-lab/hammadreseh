import { IosRange } from '../ds/IosRange';
import { AdvisorTopButton } from '../components/AdvisorTopButton';
import { GlassTile } from '../components/ui';
import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Plus, Trash2, Target, CalendarPlus, Repeat, ChevronLeft } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { BottomSheet, snackbar } from '../components/overlays';
import { CompleteCheck, EmptyState, FilterChip, IconButton, SubjectTile, useScrollingDown } from '../components/ui';
import { SUBJECTS, subject, subjectVars } from '../data/subjects';
import { GOAL_QUICK_MINUTES, STUDY_QUICK_MINUTES } from '../data/mock';
import {
  planEntryId, planForDay, useStudy, useStudyGoal, useStudyPlan, weekDates,
} from '../lib/selectors';
import { useNow } from '../lib/clock';
import {
  WEEKDAYS, WEEKDAYS_SHORT, fa, faDateShort, faDuration, faTime, jParts, minutesOf, schoolDayIndex, startOfDay,
} from '../lib/format';
import { getState, haptic, setData, type StudyPlanItem } from '../lib/store';
import type { Route } from '../lib/router';
import { useDesignSystem, useDsMeta } from '../ds';
import { useMotionProfile } from '../ds/motion';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

type Tab = 'plan' | 'log';

const STUDY_SUBJECTS = () => Object.values(SUBJECTS).filter((s) => s.id !== 'pe');
const endOf = (start: string, minutes: number) => {
  const t = minutesOf(start) + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

export default function Study(_: { route: Route }) {
  const now = useNow();
  const goal = useStudyGoal();
  const todayIdx = schoolDayIndex(now);
  const [tab] = useState<Tab>('plan');
  const [planDay, setPlanDay] = useState(todayIdx);
  const [goalSheet, setGoalSheet] = useState(false);
  const [planSheet, setPlanSheet] = useState<{ open: boolean; edit?: StudyPlanItem; key: number }>({ open: false, key: 0 });
  const collapsed = useScrollingDown();
  const ios = useDsMeta().family === 'apple';
  // Windows 11: the create action is a Fluent accent button in the command bar; no floating action button.
  const win11 = useDesignSystem() === 'windows-11';

  const openPlan = (edit?: StudyPlanItem) => setPlanSheet((p) => ({ open: true, edit, key: p.key + 1 }));

  return (
    <div className="screen reports">
      <TopAppBar
        back
        variant="medium"
        title="مطالعه"
        subtitle={goal ? `هدف روزانه: ${faDuration(goal)}` : 'برنامه و هدف مطالعه را خودتان تعیین کنید'}
        actions={
          <>
            <AdvisorTopButton />
            <IconButton icon={Target} label="هدف روزانه" onClick={() => setGoalSheet(true)} />
            {win11 && (
              <IosBtn
                type="button"
                className="btn btn-filled win-command-create"
                aria-label={tab === 'plan' ? 'افزودن جلسهٔ مطالعه به برنامه' : 'گزارش مطالعهٔ امروز'}
                onClick={() => (tab === 'plan' ? openPlan() : document.getElementById('st-math')?.focus())}
              >
                <Plus aria-hidden />
                <span>{tab === 'plan' ? 'جلسهٔ تازه' : 'گزارش امروز'}</span>
              </IosBtn>
            )}
          </>
        }
        /* iPhone: the add action lives in the navigation bar (no floating action button on iOS). */
        primary={
          ios && (
            <IconButton
              icon={Plus}
              label={tab === 'plan' ? 'افزودن جلسهٔ مطالعه به برنامه' : 'ثبت مطالعهٔ امروز'}
              onClick={() => (tab === 'plan' ? openPlan() : document.getElementById('st-math')?.focus())}
            />
          )
        }
      />
      <div className="content narrow">
        {goal === null && (
          <div className="goal-banner">
            <Target aria-hidden size={20} />
            <p className="t-body-m">هنوز هدف روزانه‌ای تعیین نکرده‌اید. مقدارش کاملاً به انتخاب خودتان است.</p>
            <IosBtn type="button" className="btn btn-tonal btn-sm ripple" onClick={() => setGoalSheet(true)}>تعیین هدف</IosBtn>
          </div>
        )}
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            <PlanView now={now} day={planDay} setDay={setPlanDay} onEdit={openPlan} />
          </m.div>
        </AnimatePresence>
      </div>

      {!ios && !win11 && (
        <button
          type="button"
          className={`fab ripple ${collapsed ? 'collapsed' : ''}`}
          onClick={() => (tab === 'plan' ? openPlan() : document.getElementById('st-math')?.focus())}
          aria-label={tab === 'plan' ? 'افزودن جلسهٔ مطالعه به برنامه' : 'گزارش مطالعهٔ امروز'}
        >
          <Plus aria-hidden />
          <span className="fab-label">{tab === 'plan' ? 'جلسهٔ تازه' : 'گزارش امروز'}</span>
        </button>
      )}

      <PlanSheet key={planSheet.key} open={planSheet.open} edit={planSheet.edit} defaultDay={planDay} onClose={() => setPlanSheet((p) => ({ ...p, open: false }))} />
      <GoalSheet key={`g${String(goalSheet)}`} open={goalSheet} goal={goal} onClose={() => setGoalSheet(false)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Weekly plan                                                         */
/* ------------------------------------------------------------------ */

function PlanView({ now, day, setDay, onEdit }: { now: Date; day: number; setDay: (d: number) => void; onEdit: (p: StudyPlanItem) => void }) {
  const mp = useMotionProfile();
  const plan = useStudyPlan();
  const study = useStudy();
  const dates = weekDates(now);
  const today = startOfDay(now);
  const todayIdx = schoolDayIndex(now);
  const date = dates[day];
  const canTick = date.getTime() <= today.getTime();
  const items = planForDay(plan, day);
  const doneIds = new Set(study.map((r) => r.id));
  const planned = items.reduce((a, p) => a + p.minutes, 0);
  const doneCount = items.filter((p) => doneIds.has(planEntryId(p.id, date))).length;

  const toggle = (p: StudyPlanItem, v: boolean) => {
    const id = planEntryId(p.id, date);
    setData((d) => ({
      study: v
        ? [...d.study.filter((x) => x.id !== id), { id, date: date.getTime(), subjectId: p.subjectId, minutes: p.minutes, planId: p.id }]
        : d.study.filter((x) => x.id !== id),
    }));
    haptic(v ? 12 : 6);
    if (v) snackbar.show(`${fa(p.minutes)} دقیقه ${subject(p.subjectId).short} در گزارش ثبت شد.`);
  };

  return (
    <>
      <div className="plan-days" role="tablist" aria-label="روزهای هفته">
        {dates.map((d, i) => {
          const selected = i === day;
          const count = planForDay(plan, i).length;
          return (
            <GlassTile
              key={i}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={`${WEEKDAYS[i]} ${faDateShort(d)}${i === todayIdx ? '، امروز' : ''}، ${fa(count)} جلسه`}
              className={`dp-day ${selected ? 'selected' : ''}`}
              onClick={() => {
                setDay(i);
                haptic(5);
              }}
            >
              {selected && <m.span layoutId="plan-ind" className="dp-ind" transition={mp.spring(600, 38)} />}
              <span className="dp-name">{WEEKDAYS_SHORT[i]}</span>
              <span className="dp-date num">{fa(jParts(d).day)}</span>
              <span className="plan-dots" aria-hidden>
                {Array.from({ length: Math.min(count, 3) }, (_, k) => <span key={k} />)}
              </span>
              {i === todayIdx && <span className="plan-today t-label-s">امروز</span>}
            </GlassTile>
          );
        })}
      </div>

      <div className="section-head">
        <h2>{WEEKDAYS[day]} {faDateShort(date)}</h2>
        {items.length > 0 && (
          <span className="t-label-l muted num">
            {fa(items.length)} جلسه • {faDuration(planned)}
            {canTick ? ` • ${fa(doneCount)} انجام‌شده` : ''}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title={`برای ${WEEKDAYS[day]} برنامه‌ای نچیده‌اید`}
          body="زمان و مدت هر جلسهٔ مطالعه را خودتان تعیین کنید. هر جلسه می‌تواند هر هفته در چند روز تکرار شود."
        />
      ) : (
        <m.ul className="list-group plan-list" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.03 } } }}>
          {items.map((p) => {
            const s = subject(p.subjectId);
            const done = doneIds.has(planEntryId(p.id, date));
            return (
              <m.li
                key={p.id}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                className={`list-item plan-row ${done ? 'done' : ''}`}
                style={subjectVars(s.id)}
              >
                {canTick ? (
                  <CompleteCheck checked={done} subjectId={s.id} label={`انجام شد: ${s.name}، ساعت ${faTime(p.start)}`} onChange={(v) => toggle(p, v)} />
                ) : (
                  <SubjectTile id={s.id} />
                )}
                <button type="button" className="li-text plan-open ripple" onClick={() => onEdit(p)} aria-label={`ویرایش جلسهٔ ${s.name}، ساعت ${faTime(p.start)}`}>
                  <span className="li-headline">{s.name}</span>
                  <span className="li-supporting num">
                    {faTime(p.start)} تا {faTime(endOf(p.start, p.minutes))} • {fa(p.minutes)} دقیقه
                    {p.days.length > 1 && <> • <Repeat aria-hidden size={12} className="inline-icon" /> {fa(p.days.length)} روز در هفته</>}
                  </span>
                </button>
                <span className="li-trailing">
                  {!canTick ? <span className="tag">پیش رو</span> : <ChevronLeft aria-hidden size={18} />}
                </span>
              </m.li>
            );
          })}
        </m.ul>
      )}
      <p className="t-body-s muted plan-note">
        برنامه هر هفته تکرار می‌شود. با تیک‌زدن یک جلسه، مدت آن در «گزارش» ثبت می‌شود. همه‌چیز فقط روی همین دستگاه ذخیره می‌شود.
      </p>
    </>
  );
}

function PlanSheet({ open, onClose, edit, defaultDay }: { open: boolean; onClose: () => void; edit?: StudyPlanItem; defaultDay: number }) {
  const [subj, setSubj] = useState(edit?.subjectId ?? 'math');
  const [days, setDays] = useState<number[]>(edit?.days ?? [defaultDay]);
  const [start, setStart] = useState(edit?.start ?? '17:00');
  const [min, setMin] = useState(edit?.minutes ?? 45);
  const valid = days.length > 0 && /^\d{2}:\d{2}$/.test(start);
  const [initial] = useState(() => JSON.stringify([edit?.subjectId ?? 'math', edit?.days ?? [defaultDay], edit?.start ?? '17:00', edit?.minutes ?? 45]));
  const dirty = JSON.stringify([subj, days, start, min]) !== initial;

  const toggleDay = (d: number) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));
  const save = () => {
    if (!valid) return;
    const item: StudyPlanItem = { id: edit?.id ?? `pl-${Date.now().toString(36)}`, subjectId: subj, days, start, minutes: min };
    setData((d) => ({ studyPlan: edit ? d.studyPlan.map((p) => (p.id === edit.id ? item : p)) : [...d.studyPlan, item] }));
    haptic(12);
    snackbar.show(edit ? 'جلسه به‌روز شد.' : `جلسهٔ ${subject(subj).short} به برنامه اضافه شد.`);
    onClose();
  };
  const remove = () => {
    if (!edit) return;
    const before = getState().data.studyPlan;
    setData((d) => ({ studyPlan: d.studyPlan.filter((p) => p.id !== edit.id) }));
    snackbar.show('جلسه از برنامه حذف شد.', { label: 'واگرد', onClick: () => setData(() => ({ studyPlan: before })) });
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={edit ? 'ویرایش جلسهٔ مطالعه' : 'جلسهٔ مطالعهٔ تازه'}
      dirty={dirty}
      footer={(requestClose) => (
        <div className="sheet-footer">
          {edit && (
            <IosBtn type="button" className="btn btn-text btn-text-danger ripple sheet-footer-start" onClick={remove}>
              <Trash2 aria-hidden />
              حذف
            </IosBtn>
          )}
          <IosBtn type="button" className="btn btn-text ripple" onClick={requestClose}>انصراف</IosBtn>
          <IosBtn type="button" className="btn btn-filled ripple" onClick={save} disabled={!valid}>ذخیره</IosBtn>
        </div>
      )}
    >
      <h3 className="t-title-s form-label">درس</h3>
      <div className="chip-row wrap">
        {STUDY_SUBJECTS().map((s) => (
          <FilterChip key={s.id} selected={subj === s.id} onClick={() => setSubj(s.id)}>{s.short}</FilterChip>
        ))}
      </div>

      <h3 className="t-title-s form-label">روزهای هفته</h3>
      <div className="chip-row wrap" role="group" aria-label="روزهای تکرار" aria-describedby={days.length === 0 ? 'plan-days-error' : undefined}>
        {WEEKDAYS.map((w, i) => (
          <FilterChip key={i} selected={days.includes(i)} onClick={() => toggleDay(i)}>{w}</FilterChip>
        ))}
      </div>
      {days.length === 0 && <p id="plan-days-error" className="field-hint error-hint" role="alert">دست‌کم یک روز را انتخاب کنید.</p>}

      <h3 className="t-title-s form-label">ساعت شروع</h3>
      <div className="time-pick" dir="ltr">
        <div className="field" dir="rtl">
          <label htmlFor="plan-hour">ساعت</label>
          <IosSelect id="plan-hour" value={start.slice(0, 2)} onChange={(e) => setStart(`${e.target.value}:${start.slice(3)}`)}>
            {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((h) => (
              <option key={h} value={h}>{fa(h)}</option>
            ))}
          </IosSelect>
        </div>
        <span className="time-colon" aria-hidden>:</span>
        <div className="field" dir="rtl">
          <label htmlFor="plan-min">دقیقه</label>
          <IosSelect id="plan-min" value={start.slice(3)} onChange={(e) => setStart(`${start.slice(0, 2)}:${e.target.value}`)}>
            {Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')).map((mm) => (
              <option key={mm} value={mm}>{fa(mm)}</option>
            ))}
          </IosSelect>
        </div>
      </div>
      <p className="field-hint">پایان جلسه: ساعت <span className="num">{faTime(endOf(start, min))}</span></p>

      <h3 className="t-title-s form-label">مدت</h3>
      <div className="min-display" style={subjectVars(subj)}>
        <m.span key={min} className="num" initial={{ y: 6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>{fa(min)}</m.span>
        <small>دقیقه</small>
      </div>
      <IosRange className="slider" min={10} max={180} step={5} value={min} style={{ ['--v' as string]: (min - 10) / 170 }} onValue={setMin} ariaLabel="مدت جلسه به دقیقه" valueText={`${fa(min)} دقیقه`} />
      <div className="chip-row quick-min">
        {STUDY_QUICK_MINUTES.map((q) => (
          <FilterChip key={q} selected={min === q} onClick={() => setMin(q)}>{fa(q)} دقیقه</FilterChip>
        ))}
      </div>
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

function GoalSheet({ open, goal, onClose }: { open: boolean; goal: number | null; onClose: () => void }) {
  const [val, setVal] = useState(goal ?? 90);
  const save = () => {
    setData(() => ({ studyGoal: val }));
    haptic(12);
    snackbar.show(`هدف روزانه: ${faDuration(val)}`);
    onClose();
  };
  const clear = () => {
    setData(() => ({ studyGoal: null }));
    snackbar.show('هدف روزانه برداشته شد.');
    onClose();
  };
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="هدف مطالعهٔ روزانه"
      footer={
        <div className="sheet-footer">
          {goal !== null && (
            <IosBtn type="button" className="btn btn-text btn-text-danger ripple sheet-footer-start" onClick={clear}>برداشتن هدف</IosBtn>
          )}
          <IosBtn type="button" className="btn btn-text ripple" onClick={onClose}>انصراف</IosBtn>
          <IosBtn type="button" className="btn btn-filled ripple" onClick={save}>ذخیره</IosBtn>
        </div>
      }
    >
      <p className="t-body-m muted">چند دقیقه در روز می‌خواهید درس بخوانید؟ این عدد فقط برای مقایسه در نمودار و صفحهٔ خانه استفاده می‌شود.</p>
      <div className="min-display goal-display">
        <m.span key={val} className="num" initial={{ y: 6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}>{fa(val)}</m.span>
        <small>دقیقه در روز</small>
      </div>
      <IosRange className="slider" min={15} max={360} step={15} value={val} onValue={(v) => setVal(v)} ariaLabel="هدف روزانه به دقیقه" valueText={`${fa(val)} دقیقه`} />
      <div className="chip-row quick-min">
        {GOAL_QUICK_MINUTES.map((q) => (
          <FilterChip key={q} selected={val === q} onClick={() => setVal(q)}>{faDuration(q)}</FilterChip>
        ))}
      </div>
    </BottomSheet>
  );
}
