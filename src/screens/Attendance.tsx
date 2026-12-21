import { useMemo, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { GlassTile } from '../components/ui';
import { CircleCheck, Clock, FileCheck2, CircleX, CalendarOff, CalendarClock } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { Ring } from '../components/ui';
import { J_MONTHS, WEEKDAYS, WEEKDAYS_SHORT, fa, faDateFull, faNum, schoolDayIndex, startOfDay, dayDiff } from '../lib/format';
import { attendanceHistory, monthCalendar, type AttendanceState } from '../data/mock';
import { useAttendanceEvents } from '../lib/attendanceData';
import { useNow } from '../lib/clock';
import type { Route } from '../lib/router';
import { useMotionProfile } from '../ds/motion';

const STATE_INFO: Record<AttendanceState, { label: string; icon: typeof Clock }> = {
  present: { label: 'حاضر', icon: CircleCheck },
  late: { label: 'تأخیر', icon: Clock },
  excused: { label: 'غیبت موجه', icon: FileCheck2 },
  absent: { label: 'غیبت غیرموجه', icon: CircleX },
  holiday: { label: 'تعطیل', icon: CalendarOff },
  future: { label: 'پیش رو', icon: CalendarClock },
  none: { label: 'ثبت نشده', icon: CalendarClock },
};

export default function Attendance(_: { route: Route }) {
  const mp = useMotionProfile();
  const now = useNow();
  const today = startOfDay(now);
  const recordedEvents = useAttendanceEvents();
  const hist = useMemo(() => attendanceHistory(now, recordedEvents), [now, recordedEvents]);
  const cal = useMemo(() => monthCalendar(now, recordedEvents), [now, recordedEvents]);
  const [selected, setSelected] = useState<number>(today.getTime());

  const counts = {
    present: hist.filter((h) => h.state === 'present').length,
    late: hist.filter((h) => h.state === 'late').length,
    excused: hist.filter((h) => h.state === 'excused').length,
    absent: hist.filter((h) => h.state === 'absent').length,
  };
  // A partial-day absence (e.g. one half-period) still counts as attending that day.
  const attended = counts.present + counts.late + hist.filter((h) => h.partial).length;
  const rate = hist.length ? attended / hist.length : 1;
  const events = hist.filter((h) => h.state !== 'present');
  const sel = cal.cells.find((c) => c.date.getTime() === selected);

  return (
    <div className="screen attendance">
      <TopAppBar back variant="medium" title="حضور و غیاب" subtitle={`از ابتدای مهر تا امروز • ${fa(hist.length)} روز آموزشی`} />
      <div className="content narrow">
        <section className="att-summary card">
          <Ring value={rate} size={104} stroke={10} color="var(--md-sys-tertiary)" track="color-mix(in srgb, var(--md-sys-tertiary) 20%, transparent)" label={`نرخ حضور ${faNum(rate * 100)} درصد`}>
            <span className="att-big num">{faNum(rate * 100)}<small>٪</small></span>
          </Ring>
          <ul className="att-stats">
            {(['present', 'late', 'excused', 'absent'] as const).map((k) => {
              const Icon = STATE_INFO[k].icon;
              return (
                <li key={k} className={`st-${k}`}>
                  <Icon aria-hidden size={18} />
                  <span className="t-label-m">{STATE_INFO[k].label}</span>
                  <span className="t-title-m num">{fa(counts[k])}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="cal card card-low" aria-label={`تقویم ${J_MONTHS[cal.month - 1]}`}>
          <div className="cal-head">
            <h2 className="t-title-l">{J_MONTHS[cal.month - 1]} <span className="num muted">{fa(cal.year)}</span></h2>
          </div>
          <div className="cal-grid" role="grid">
            <div className="cal-row" role="row">
              {WEEKDAYS_SHORT.map((d, i) => (
                <span key={i} role="columnheader" aria-label={WEEKDAYS[i]} className="cal-wd t-label-m">{d}</span>
              ))}
            </div>
            <div className="cal-days" role="rowgroup">
              {Array.from({ length: cal.leading }, (_, i) => <span key={`b${i}`} aria-hidden />)}
              {cal.cells.map((c) => {
                const isToday = c.date.getTime() === today.getTime();
                const isSel = c.date.getTime() === selected;
                return (
                  <GlassTile
                    key={c.date.getTime()}
                    type="button"
                    role="gridcell"
                    aria-selected={isSel}
                    aria-label={`${WEEKDAYS[schoolDayIndex(c.date)]} ${fa(c.jDay)} ${J_MONTHS[cal.month - 1]}: ${STATE_INFO[c.state].label}`}
                    className={`cal-day s-${c.state} ${isToday ? 'today' : ''} ${isSel ? 'sel' : ''}`}
                    onClick={() => setSelected(c.date.getTime())}
                  >
                    {isSel && <m.span layoutId="cal-sel" className="cal-sel" transition={mp.spring(600, 36)} />}
                    <span className="cal-num num">{fa(c.jDay)}</span>
                    <span className="cal-mark" aria-hidden />
                  </GlassTile>
                );
              })}
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            {sel && (
              <m.div key={selected} className={`cal-detail s-${sel.state}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
                {(() => {
                  const Icon = STATE_INFO[sel.state].icon;
                  return <Icon aria-hidden size={20} />;
                })()}
                <span>
                  <span className="t-title-s">{WEEKDAYS[schoolDayIndex(sel.date)]} {faDateFull(sel.date)}</span>
                  <span className="t-body-s">
                    {sel.note ??
                      (sel.state === 'present'
                        ? 'در همهٔ زنگ‌ها حاضر بودید.'
                        : sel.state === 'holiday'
                          ? 'روز تعطیل'
                          : sel.state === 'future'
                            ? `${fa(dayDiff(sel.date, today))} روز دیگر`
                            : 'پیش از آغاز سال تحصیلی')}
                  </span>
                </span>
              </m.div>
            )}
          </AnimatePresence>
          <ul className="cal-legend t-label-s">
            {(['present', 'late', 'excused', 'absent'] as const).map((k) => (
              <li key={k} className={`s-${k}`}><span aria-hidden />{STATE_INFO[k].label}</li>
            ))}
          </ul>
        </section>

        <h2 className="settings-title">رویدادهای ثبت‌شده</h2>
        {events.length ? (
          <ul className="list-group">
            {events.map((e) => {
              const Icon = STATE_INFO[e.state].icon;
              return (
                <li key={e.date.getTime()} className={`list-item att-event s-${e.state}`}>
                  <span className="li-leading att-event-icon"><Icon aria-hidden /></span>
                  <span className="li-text">
                    <span className="li-overline">{WEEKDAYS[schoolDayIndex(e.date)]} {faDateFull(e.date)}</span>
                    <span className="li-headline">{STATE_INFO[e.state].label}</span>
                    {e.note && <span className="li-supporting">{e.note}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="t-body-m muted">هیچ غیبت یا تأخیری ثبت نشده است.</p>
        )}
      </div>
    </div>
  );
}
