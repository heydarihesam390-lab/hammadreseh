import { useState } from 'react';
import { AnimatePresence, m, type PanInfo } from 'motion/react';
import { GlassTile } from '../components/ui';
import { CalendarDays, LayoutGrid, Rows3, Coffee, Check, Sunrise, Moon, Palmtree } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { ButtonGroup, LinearProgress, SubjectTile } from '../components/ui';
import { LessonSheet } from '../components/LessonSheet';
import { lessonTeacher, roomOf, subject, subjectVars } from '../data/subjects';
import { HALF_NAMES, PERIOD_NAMES, SCHOOL_DAYS, STUDENT, TIMETABLE, type Lesson } from '../data/mock';
import { useNow } from '../lib/clock';
import { dayEnd, daySlots, dateForDayIdx, dayStatus, maxPeriods, slotLabel, type DaySlot } from '../lib/selectors';
import { usePrefs } from '../lib/store';
import { WEEKDAYS, fa, faTime, jParts, minutesOf, schoolDayIndex, faDateShort } from '../lib/format';
import { haptic } from '../lib/store';
import type { Route } from '../lib/router';
import { useMotionProfile } from '../ds/motion';

export function ScheduleScreen(_: { route: Route }) {
  const mp = useMotionProfile();
  const now = useNow();
  const todayIdx = schoolDayIndex(now);
  const isSchoolToday = todayIdx < SCHOOL_DAYS;
  const [day, setDay] = useState(isSchoolToday ? todayIdx : 0);
  const [dir, setDir] = useState(0);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [sheet, setSheet] = useState(false);
  const [sel, setSel] = useState({ day: 0, slot: '1' });

  const pick = (d: number) => {
    if (d === day || d < 0 || d >= SCHOOL_DAYS) return;
    setDir(d > day ? 1 : -1);
    setDay(d);
    haptic(5);
  };
  const open = (d: number, slot: string) => {
    setSel({ day: d, slot });
    setSheet(true);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    // RTL: the following day lives to the left, so a rightward swipe reveals it.
    if (info.offset.x > 70 || info.velocity.x > 500) pick(day + 1);
    else if (info.offset.x < -70 || info.velocity.x < -500) pick(day - 1);
  };

  return (
    <div className="screen schedule">
      <TopAppBar variant="medium" title="برنامهٔ هفتگی" subtitle={`${STUDENT.grade} • ${STUDENT.className}`} />
      <div className="content narrow">
        <ButtonGroup
          label="نمای برنامه"
          value={view}
          onChange={setView}
          options={[
            { value: 'day', label: 'روزانه', icon: Rows3 },
            { value: 'week', label: 'هفتگی', icon: LayoutGrid },
          ]}
        />

        <LiveStatus now={now} onOpen={open} />

        <AnimatePresence mode="wait" initial={false}>
          {view === 'day' ? (
            <m.div key="day" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <div className="day-picker" role="tablist" aria-label="روزهای هفته">
                {Array.from({ length: SCHOOL_DAYS }, (_, i) => {
                  const date = dateForDayIdx(now, i);
                  const selected = i === day;
                  const isToday = isSchoolToday && i === todayIdx;
                  return (
                    <GlassTile
                      key={i}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`${WEEKDAYS[i]} ${faDateShort(date)}${isToday ? '، امروز' : ''}`}
                      className={`dp-day ripple ${selected ? 'selected' : ''}`}
                      onClick={() => pick(i)}
                    >
                      {selected && <m.span layoutId="dp-ind" className="dp-ind" transition={mp.spring(600, 38)} />}
                      <span className="dp-name">{WEEKDAYS[i]}</span>
                      <span className="dp-date num">{fa(jParts(date).day)}</span>
                      {isToday && <span className="dp-today" aria-hidden />}
                    </GlassTile>
                  );
                })}
              </div>

              <m.div className="day-swipe" drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18} onDragEnd={onDragEnd} dragSnapToOrigin>
                <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                  <m.ol
                    key={day}
                    className="timeline"
                    custom={dir}
                    variants={{
                      in: (d: number) => ({ opacity: 0, x: d > 0 ? -48 : 48 }),
                      on: { opacity: 1, x: 0, transition: mp.spring(520, 42) },
                      out: (d: number) => ({ opacity: 0, x: d > 0 ? 48 : -48, transition: { duration: 0.12 } }),
                    }}
                    initial="in"
                    animate="on"
                    exit="out"
                  >
                    <DayTimeline day={day} now={now} isToday={isSchoolToday && day === todayIdx} onOpen={open} />
                  </m.ol>
                </AnimatePresence>
              </m.div>
              <p className="swipe-hint t-body-s muted">برای رفتن به روز دیگر، فهرست را به چپ یا راست بکشید.</p>
            </m.div>
          ) : (
            <m.div key="week" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <WeekGrid now={now} todayIdx={isSchoolToday ? todayIdx : -1} onOpen={open} />
            </m.div>
          )}
        </AnimatePresence>
      </div>
      <LessonSheet open={sheet} onClose={() => setSheet(false)} dayIdx={sel.day} slotId={sel.slot} />
    </div>
  );
}

function DayTimeline({ day, now, isToday, onOpen }: { day: number; now: Date; isToday: boolean; onOpen: (d: number, slot: string) => void }) {
  const mins = now.getHours() * 60 + now.getMinutes();
  return (
    <>
      {daySlots(day).map((slot) => {
        const start = minutesOf(slot.start);
        const end = minutesOf(slot.end);
        const past = isToday && mins >= end;
        const live = isToday && mins >= start && mins < end;
        if (slot.kind === 'break') {
          return (
            <li key={slot.id} className={`tl-break ${live ? 'live' : ''}`}>
              <Coffee aria-hidden size={16} />
              <span>{slot.label}</span>
              <span className="num">{faTime(slot.start)} – {faTime(slot.end)}</span>
              <span className="tl-break-line" aria-hidden />
              <span className="num">{live ? `${fa(end - mins)} دقیقه مانده` : `${fa(end - start)} دقیقه`}</span>
            </li>
          );
        }
        const s = subject(slot.lesson!.subjectId);
        return (
          <li key={slot.id} className={`tl-lesson ${past ? 'past' : ''} ${live ? 'live' : ''} ${slot.half ? `half half-${slot.half}` : ''}`} style={subjectVars(s.id)}>
            <div className="tl-time num" aria-hidden>
              <span>{faTime(slot.start)}</span>
              <span className="muted">{faTime(slot.end)}</span>
            </div>
            <button type="button" className="tl-card ripple" onClick={() => onOpen(day, slot.id)}>
              <span className="tl-card-top">
                <SubjectTile id={s.id} />
                <span className="tl-card-text">
                  <span className="t-label-m tl-period">
                    {slotLabel(slot)}
                    {live && <span className="tag tag-subj tl-now"><span className="live-dot" aria-hidden />اکنون</span>}
                    {past && (
                      <span className="tl-done">
                        <Check aria-hidden size={14} /> برگزار شد
                      </span>
                    )}
                  </span>
                  <span className="t-title-m tl-name">{s.name}</span>
                  <bdi className="t-body-m tl-topic">{slot.lesson!.topic}</bdi>
                  <span className="t-label-m muted">{[lessonTeacher(slot.lesson!), roomOf(s)].filter(Boolean).join(' • ')}</span>
                </span>
              </span>
              {live && (
                <span className="tl-progress">
                  <LinearProgress value={(mins - start) / (end - start)} label="پیشرفت کلاس" color="var(--subj-accent)" track="color-mix(in srgb, var(--on-subj) 18%, transparent)" />
                  <span className="t-label-m">{fa(end - mins)} دقیقه مانده</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </>
  );
}

type CellState = 'past' | 'live' | 'next' | 'upcoming';
const CELL_STATE_LABEL: Record<CellState, string> = { past: '، برگزار شد', live: '، در حال برگزاری', next: '، کلاس بعدی', upcoming: '' };

function WeekGrid({ now, todayIdx, onOpen }: { now: Date; todayIdx: number; onOpen: (d: number, slot: string) => void }) {
  const lessonBells = Array.from({ length: maxPeriods() }, (_, i) => ({ period: i + 1 }));
  const mins = now.getHours() * 60 + now.getMinutes();
  const todaySlots = todayIdx >= 0 ? daySlots(todayIdx) : [];
  const nextId = todaySlots.find((x) => x.kind === 'lesson' && minutesOf(x.start) > mins)?.id;
  const stateOf = (d: number, slotId: string): { state: CellState; slot?: DaySlot } => {
    if (todayIdx < 0 || d > todayIdx) return { state: 'upcoming' };
    if (d < todayIdx) return { state: 'past' };
    const slot = todaySlots.find((x) => x.id === slotId);
    if (!slot) return { state: 'upcoming' };
    if (mins >= minutesOf(slot.end)) return { state: 'past', slot };
    if (mins >= minutesOf(slot.start)) return { state: 'live', slot };
    return { state: slotId === nextId ? 'next' : 'upcoming', slot };
  };
  const cell = (d: number, l: Lesson, slotId: string, label: string, half?: boolean) => {
    const s = subject(l.subjectId);
    const Icon = s.icon;
    const { state, slot } = stateOf(d, slotId);
    const progress = state === 'live' && slot ? (mins - minutesOf(slot.start)) / (minutesOf(slot.end) - minutesOf(slot.start)) : 0;
    return (
      <button
        key={slotId}
        type="button"
        className={`wg-cell ripple ${half ? 'wg-half' : ''} wg-${state}`}
        style={subjectVars(s.id)}
        onClick={() => onOpen(d, slotId)}
        aria-label={`${WEEKDAYS[d]}، ${label}: ${s.name}${CELL_STATE_LABEL[state]}`}
        aria-current={state === 'live' ? 'time' : undefined}
      >
        {state === 'past' ? <Check aria-hidden size={half ? 13 : 15} strokeWidth={2.6} /> : state === 'live' ? <span className="live-dot" aria-hidden /> : <Icon aria-hidden size={half ? 14 : 16} />}
        <span>{s.short}</span>
        {state === 'live' && <span className="wg-prog" aria-hidden style={{ inlineSize: `${Math.round(progress * 100)}%` }} />}
      </button>
    );
  };
  return (
    <div className="week-grid-wrap">
      <table className="week-grid">
        <caption className="visually-hidden">جدول برنامهٔ هفتگی</caption>
        <thead>
          <tr>
            <th scope="col" className="wg-corner">
              <CalendarDays aria-hidden size={18} />
            </th>
            {lessonBells.map((b) => (
              <th key={b.period} scope="col">
                <span className="t-label-m">{PERIOD_NAMES[b.period]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TIMETABLE.map((periods, d) => (
            <tr key={d} className={d === todayIdx ? 'today' : todayIdx >= 0 && d < todayIdx ? 'past-day' : ''}>
              <th scope="row" aria-label={`${WEEKDAYS[d]} ${faDateShort(dateForDayIdx(now, d))}${d === todayIdx ? '، امروز' : ''}، تا ساعت ${faTime(dayEnd(d))}`}>
                <span className="t-label-l">{WEEKDAYS[d]}</span>
                {d === todayIdx ? <span className="wg-today t-label-s">امروز</span> : <span className="t-label-s muted num">تا {faTime(dayEnd(d))}</span>}
              </th>
              {lessonBells.map((b, p) => {
                const period = periods[p];
                if (!period) {
                  return (
                    <td key={p}>
                      <span className="wg-empty t-label-s" aria-label={`${WEEKDAYS[d]}، ${PERIOD_NAMES[p + 1]}: کلاس ندارد`}>—</span>
                    </td>
                  );
                }
                if ('split' in period) {
                  return (
                    <td key={p}>
                      <div className="wg-split">
                        {cell(d, period.split[0], `${b.period}a`, `${PERIOD_NAMES[p + 1]} ${HALF_NAMES[1]}`, true)}
                        {cell(d, period.split[1], `${b.period}b`, `${PERIOD_NAMES[p + 1]} ${HALF_NAMES[2]}`, true)}
                      </div>
                    </td>
                  );
                }
                return <td key={p}>{cell(d, period, String(b.period), PERIOD_NAMES[p + 1])}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="t-body-s muted wg-note">شنبه و دوشنبه تا ساعت ۱۴:۰۰ و روزهای دیگر تا ۱۲:۳۰ کلاس دارید. ساعت زنگ‌ها در هر روز فرق می‌کند؛ برای دیدن ساعت و جزئیات هر کلاس روی خانهٔ آن بزنید. خانه‌های دوتکه نیم‌زنگ هستند. وضعیت کلاس‌ها با ساعت دستگاه زنده به‌روز می‌شود.</p>
    </div>
  );
}

/* ---------------- Live status: what is happening right now ---------------- */

function LiveStatus({ now, onOpen }: { now: Date; onOpen: (d: number, slot: string) => void }) {
  const { demoClock } = usePrefs();
  const st = dayStatus(now);
  const clock = faTime(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`);
  const firstOf = (d: number) => daySlots(d).find((x) => x.kind === 'lesson');

  let icon = <Sunrise aria-hidden size={22} />;
  let title = '';
  let sub = '';
  let progress: number | null = null;
  let target: { d: number; slot: string } | null = null;
  let vars: React.CSSProperties | undefined;

  if (st.phase === 'lesson' && st.current?.lesson) {
    const s = subject(st.current.lesson.subjectId);
    const Icon = s.icon;
    icon = <Icon aria-hidden size={22} />;
    vars = subjectVars(s.id);
    title = `اکنون: ${s.name}`;
    sub = `${slotLabel(st.current)} • ${fa(st.remaining)} دقیقه مانده${st.next ? ` • بعدی: ${subject(st.next.lesson!.subjectId).name}` : ' • آخرین کلاس امروز'}`;
    progress = st.progress;
    target = { d: st.dayIdx, slot: st.current.id };
  } else if (st.phase === 'break' && st.next?.lesson) {
    const ns = subject(st.next.lesson.subjectId);
    icon = <Coffee aria-hidden size={22} />;
    title = `زنگ تفریح • ${fa(st.remaining)} دقیقه مانده`;
    sub = `کلاس بعدی: ${ns.name}، ساعت ${faTime(st.next.start)}`;
    progress = st.progress;
    target = { d: st.dayIdx, slot: st.next.id };
  } else if (st.phase === 'before' && st.next?.lesson) {
    const ns = subject(st.next.lesson.subjectId);
    const count = daySlots(st.dayIdx).filter((x) => x.kind === 'lesson').length;
    title = st.untilNext <= 90 ? `${fa(st.untilNext)} دقیقه تا شروع کلاس‌ها` : `امروز ${fa(count)} کلاس دارید`;
    sub = `کلاس اول: ${ns.name}، ساعت ${faTime(st.next.start)} • تا ${faTime(dayEnd(st.dayIdx))}`;
    target = { d: st.dayIdx, slot: st.next.id };
  } else {
    const nd = st.nextSchoolDay;
    const f = firstOf(nd);
    const isTomorrow = (st.dayIdx + 1) % 7 === nd;
    icon = st.phase === 'weekend' ? <Palmtree aria-hidden size={22} /> : <Moon aria-hidden size={22} />;
    title = st.phase === 'weekend' ? `${WEEKDAYS[st.dayIdx]} • تعطیل` : 'کلاس‌های امروز تمام شد';
    sub = f?.lesson ? `${isTomorrow ? 'فردا' : WEEKDAYS[nd]}: ${subject(f.lesson.subjectId).name}، ساعت ${faTime(f.start)}` : '';
    if (f) target = { d: nd, slot: f.id };
  }

  const body = (
    <>
      <span className="ls-icon">{icon}</span>
      <span className="ls-text">
        <span className="t-title-s ls-title">{title}</span>
        {sub && <span className="t-body-s ls-sub">{sub}</span>}
        {progress !== null && (
          <LinearProgress value={progress} label="پیشرفت زنگ" color={vars ? 'var(--subj-accent)' : 'var(--md-sys-primary)'} track={vars ? 'color-mix(in srgb, var(--on-subj) 18%, transparent)' : undefined} />
        )}
      </span>
      <span className="ls-clock">
        <span className="t-label-l num">{clock}</span>
        <span className={`t-label-s ls-mode ${demoClock ? 'demo' : ''}`}>
          {!demoClock && <span className="live-dot" aria-hidden />}
          {demoClock ? 'نمایشی' : 'زنده'}
        </span>
      </span>
    </>
  );
  return target ? (
    <button type="button" className={`live-status ripple ${vars ? 'subj' : ''}`} style={vars} onClick={() => onOpen(target!.d, target!.slot)} aria-label={`${title}. ${sub}. ساعت ${clock}`}>
      {body}
    </button>
  ) : (
    <div className="live-status">{body}</div>
  );
}
