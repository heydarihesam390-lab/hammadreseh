import { useState } from 'react';
import { AdvisorTopButton } from '../components/AdvisorTopButton';
import { AnimatePresence, m } from 'motion/react';
import { ChevronDown, Trophy, ClipboardList, FileClock } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { Shape, SubjectTile } from '../components/ui';
import { SUBJECTS, subject, subjectVars } from '../data/subjects';
import { GRADES, REPORT_CARD_ISSUED, STUDENT, avg } from '../data/mock';
import { fa, faNum, faRelativeDay } from '../lib/format';
import { useNow } from '../lib/clock';
import type { Route } from '../lib/router';
import { useMotionProfile } from '../ds/motion';
import { CtxLi } from '../components/winContext';
import { snackbar } from '../components/overlays';

const ORDINALS = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم'];

export default function Grades(_: { route: Route }) {
  const motionList = useMotionProfile().list;
  const mp = useMotionProfile();
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const rows = GRADES.map((g) => ({ ...g, avg: avg(g.items) })).sort((a, b) => b.avg - a.avg);
  const count = GRADES.reduce((n, g) => n + g.items.length, 0);
  const top = Math.max(0, ...GRADES.flatMap((g) => g.items.map((a) => (a.score / a.max) * 20)));
  const graded = new Set(GRADES.map((g) => g.subjectId));
  const ungraded = Object.values(SUBJECTS).filter((s) => !graded.has(s.id));

  return (
    <div className="screen grades">
      <TopAppBar back variant="medium" title="نمره‌ها و کارنامه" subtitle={`نیم‌سال اول • سال تحصیلی ${STUDENT.year}`} actions={<AdvisorTopButton />} />
      <div className="content narrow">
        <section className="grade-hero card card-primary">
          <Shape iosTile kind="cookie12" size={120} fill="var(--md-sys-primary)">
            <span className="gh-num num">
              {fa(count)}
              <small>نمرهٔ ثبت‌شده</small>
            </span>
          </Shape>
          <ul className="gh-facts">
            <li>
              <FileClock aria-hidden size={18} />
              <span>
                <span className="t-label-m">کارنامهٔ نیم‌سال</span>
                <span className="t-title-s">{REPORT_CARD_ISSUED ? 'صادر شده' : 'هنوز چیزی ثبت نشده است'}</span>
              </span>
            </li>
            {count > 0 && (
              <li>
                <Trophy aria-hidden size={18} />
                <span>
                  <span className="t-label-m">بالاترین نمره</span>
                  <span className="t-title-s num">{faNum(top, 2)} از ۲۰</span>
                </span>
              </li>
            )}
            <li>
              <ClipboardList aria-hidden size={18} />
              <span>
                <span className="t-label-m">درس‌های دارای نمره</span>
                <span className="t-title-s">{rows.length ? rows.map((r) => subject(r.subjectId).short).join(' و ') : 'هیچ‌کدام'}</span>
              </span>
            </li>
          </ul>
        </section>

        <h2 className="settings-title">نمره‌های ثبت‌شده</h2>
        <m.ul className="list-group grade-list" variants={motionList.container} initial="hidden" animate="show">
          {rows.map((g) => {
            const s = subject(g.subjectId);
            const expanded = open === g.subjectId;
            return (
              <m.li key={g.subjectId} variants={motionList.item} className="grade-item" style={subjectVars(s.id)}>
                <button type="button" className="grade-row ripple" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : g.subjectId)}>
                  <SubjectTile id={s.id} />
                  <span className="grade-row-main">
                    <span className="grade-row-top">
                      <span className="t-title-m">{s.name}</span>
                      <span className="grade-avg num">{faNum(g.avg, 2)}</span>
                    </span>
                    <span className="grade-bar" aria-hidden>
                      <span style={{ width: `${(g.avg / 20) * 100}%` }} />
                    </span>
                    <span className="grade-trend t-label-m">{fa(g.items.length)} نمره • {s.teacherShort}</span>
                  </span>
                  <ChevronDown aria-hidden size={20} className="expand-chev" />
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={mp.spring(500, 46)}
                      style={{ overflow: 'hidden' }}
                    >
                      <ul className="assess-list">
                        {g.items.map((a, i) => {
                          return (
                            <CtxLi key={i} entries={() => [
                              { id: 'score', label: 'کپی نمره', shortcut: 'Ctrl+C', onSelect: () => { void navigator.clipboard?.writeText(`${a.score} از ${a.max}`); snackbar.show('نمره کپی شد'); } },
                              { id: 'title', label: 'کپی عنوان آزمون', onSelect: () => { void navigator.clipboard?.writeText(a.title ?? `نمرهٔ ${ORDINALS[i] ?? fa(i + 1)}`); snackbar.show('عنوان کپی شد'); } },
                            ]}>
                              <span className="assess-dot" aria-hidden />
                              <span className="assess-text">
                                <bdi className="t-body-m">{a.title ?? `نمرهٔ ${ORDINALS[i] ?? fa(i + 1)}`}</bdi>
                                <span className="t-body-s muted">{a.date ? `${faRelativeDay(a.date, now)} • ` : ''}{s.teacherShort}</span>
                              </span>
                              <span className="assess-score num">
                                {faNum(a.score, 2)}
                                <small> / {fa(a.max)}</small>
                              </span>
                            </CtxLi>
                          );
                        })}
                      </ul>
                    </m.div>
                  )}
                </AnimatePresence>
              </m.li>
            );
          })}
        </m.ul>
        {ungraded.length > 0 && (
          <>
            <h2 className="settings-title">هنوز نمره‌ای ثبت نشده</h2>
            <div className="ungraded">
              {ungraded.map((u) => (
                <span key={u.id} className="ungraded-chip" style={subjectVars(u.id)}>
                  <SubjectTile id={u.id} />
                  <span className="t-label-l">{u.short}</span>
                </span>
              ))}
            </div>
          </>
        )}
        <p className="settings-note t-body-s">نمره‌ها از ۲۰ هستند. عدد کنار هر درس میانگین نمره‌های ثبت‌شدهٔ همان درس است. کارنامهٔ نیم‌سال پس از ثبت مدرسه اینجا نمایش داده می‌شود.</p>
      </div>
    </div>
  );
}
