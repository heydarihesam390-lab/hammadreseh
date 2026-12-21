import { Button as GlisseButton, Glass } from 'glisse';
import { useAttendanceEvents } from '../lib/attendanceData';
import { useMemo, useState } from 'react';
import { AdminHome } from './AdminHome';
import { useRole } from '../lib/role';
import { m } from 'motion/react';
import { Bell, ChevronLeft, GraduationCap, CalendarCheck, CalendarRange, ClipboardList, ListChecks, Megaphone, Check, Coffee, Sunrise, MoonStar, Download, X, Clock } from '../ds/icons';
import { BrandMark } from '../components/shell';
import { CompleteCheck, IconButton, Ring, SectionHead, Shape, SubjectTile, WavyProgress, platformGlyph, useScrolled, type ShapeKind } from '../components/ui';
import { LessonSheet } from '../components/LessonSheet';
import { snackbar } from '../components/overlays';
import { lessonTeacher, roomOf, subject, subjectVars } from '../data/subjects';
import { ANNOUNCEMENTS, GRADES, MY_POINTS, REPORT_CARD_ISSUED, STUDENT, attendanceHistory, schoolYearStart } from '../data/mock';
import { useNow } from '../lib/clock';
import {
  dayStatus, lessonSlots, slotLabel, useHomework, useStudy, useStudyGoal, useStudyPlan, planForDay, planEntryId,
  useUnreadAnnouncements, announcementUnread, classRanking, myPointsTotal, faSigned, firstName, type DaySlot,
} from '../lib/selectors';
import { PointRow } from '../components/points';
import {
  fa, faNum, faTime, faDateLong, faRelativeDay, greeting, faDuration, minutesOf, WEEKDAYS, dayDiff, startOfDay, addDays, WEEKDAYS_SHORT, schoolDayIndex,
} from '../lib/format';
import { setData, setPrefs, useData, useStore } from '../lib/store';
import { useRouter } from '../lib/router';
import { promptInstall, useInstallState } from '../lib/pwa';
import type { Route } from '../lib/router';
import { useMotionProfile } from '../ds/motion';
import { useDesignSystem } from '../ds';
import { IosBtn } from '../components/ui';

const ORDINALS = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم', 'دهم', 'یازدهم', 'دوازدهم'];

function schoolWeek(now: Date) {
  const start = schoolYearStart(now);
  const weekStart = addDays(start, -schoolDayIndex(start));
  const w = Math.floor(dayDiff(now, weekStart) / 7) + 1;
  return w >= 1 && w <= 12 ? `هفتهٔ ${ORDINALS[w - 1]}` : `هفتهٔ ${fa(w)}`;
}

/* ------------------------------------------------------------------ */

export function HomeScreen(_: { route: Route }) {
  const ios = useDesignSystem() === 'iphone';
  const now = useNow();
  const { navigate } = useRouter();
  const scrolled = useScrolled(8);
  const unreadAnn = useUnreadAnnouncements();
  const status = dayStatus(now);
  const homework = useHomework();
  const pending = homework.filter((h) => !h.done);
  const dueTonight = pending.filter((h) => h.dueOffset <= 0).length;
  const [lesson, setLesson] = useState<{ day: number; slot: string } | null>(null);
  const [lastLesson, setLastLesson] = useState({ day: 0, slot: '1' });
  const openLesson = (day: number, slot: string) => {
    setLastLesson({ day, slot });
    setLesson({ day, slot });
  };

  const isSchoolDay = status.phase !== 'weekend';
  const lessonsToday = isSchoolDay ? lessonSlots(status.dayIdx).length : 0;

  const summary = isSchoolDay
    ? status.phase === 'after'
      ? 'کلاس‌های امروز تمام شد'
      : `${fa(lessonsToday)} کلاس امروز`
    : 'امروز کلاسی ندارید';

  const role = useRole();
  if (role !== 'student') {
    return (
      <div className="screen home">
        <div className="content home-grid">
          <AdminHome role={role} />
        </div>
      </div>
    );
  }
  return (
    <div className="screen home">
      <header className={`top-bar home-bar ${scrolled ? 'scrolled' : ''}`}>
        <div className="top-bar-row">
          <div className="home-brand">
            <BrandMark size={36} />
            <span className="t-title-m">هم‌مدرسه</span>
          </div>
          {ios ? (
            <Glass className="top-bar-actions ios-glass-group">
            <IconButton icon={Bell} label={unreadAnn ? `اطلاعیه‌ها، ${fa(unreadAnn)} مورد تازه` : 'اطلاعیه‌ها'} badge={unreadAnn || undefined} onClick={() => navigate('/announcements')} glass />
            <GlisseButton variant="glass" aria-label="حساب کاربری" className="home-avatar-ios" onClick={() => navigate('/profile')} icon={<span className="avatar">{STUDENT.initials}</span>} />
            </Glass>
          ) : (
            <div className="top-bar-actions">
            <IconButton icon={Bell} label={unreadAnn ? `اطلاعیه‌ها، ${fa(unreadAnn)} مورد تازه` : 'اطلاعیه‌ها'} badge={unreadAnn || undefined} onClick={() => navigate('/announcements')} glass />
            <button type="button" className="home-avatar ripple" aria-label="حساب کاربری" onClick={() => navigate('/profile')}>
              <span className="avatar">{STUDENT.initials}</span>
            </button>
            </div>
          )}
        </div>
      </header>

      <div className="content home-grid">
        <div className="home-col home-col-main">
          <section className="home-hero" aria-labelledby="greet">
            <p className="home-date t-label-l">
              {faDateLong(now)} • {schoolWeek(now)}
            </p>
            <h1 id="greet" className="home-greet">
              {greeting(now)}، {STUDENT.firstName}
            </h1>
            <p className="home-sub t-body-l">
              {summary}
              {dueTonight > 0 && (
                <>
                  {' • '}
                  <button type="button" className="inline-link" onClick={() => navigate('/homework')}>
                    {fa(dueTonight)} تکلیف تا امشب
                  </button>
                </>
              )}
            </p>
          </section>

          <NowCard status={status} onOpen={openLesson} />
          {isSchoolDay && <DayStrip dayIdx={status.dayIdx} now={now} onOpen={openLesson} />}
          {!isSchoolDay && <DayStrip dayIdx={status.nextSchoolDay} now={now} onOpen={openLesson} preview />}

          <QuickActions />

          <HomeworkDue />
        </div>

        <div className="home-col home-col-side">
          <StatsBento now={now} />
          <PointsCard now={now} />
          <LatestAnnouncement now={now} />
          <InstallCard />
        </div>
      </div>

      <LessonSheet open={!!lesson} onClose={() => setLesson(null)} dayIdx={lastLesson.day} slotId={lastLesson.slot} />
    </div>
  );
}

/* ---------------- Now / next card ---------------- */

function NowCard({ status, onOpen }: { status: ReturnType<typeof dayStatus>; onOpen: (d: number, slot: string) => void }) {
  const mp = useMotionProfile();
  const { goTab } = useRouter();
  let focus: DaySlot | undefined;
  let overline = '';
  let OverIcon = Clock;
  let live = false;
  let dayForFocus = status.dayIdx;

  switch (status.phase) {
    case 'lesson':
      focus = status.current;
      overline = `در حال برگزاری • ${slotLabel(focus!)}`;
      live = true;
      break;
    case 'break':
      focus = status.next;
      overline = `${status.current!.label} • ${fa(status.remaining)} دقیقه تا کلاس بعد`;
      OverIcon = Coffee;
      break;
    case 'before':
      focus = status.next;
      overline = `کلاس اول ${faDuration(status.untilNext)} دیگر`;
      OverIcon = Sunrise;
      break;
    case 'after':
    case 'weekend': {
      dayForFocus = status.nextSchoolDay;
      focus = lessonSlots(dayForFocus)[0];
      overline = status.phase === 'after' ? `کلاس‌های امروز تمام شد • ${WEEKDAYS[dayForFocus]}` : `آخر هفته • کلاس بعدی ${WEEKDAYS[dayForFocus]}`;
      OverIcon = MoonStar;
      break;
    }
  }
  if (!focus?.lesson) return null;
  const s = subject(focus.lesson.subjectId);
  const Icon = s.icon;
  const next = status.phase === 'lesson' ? status.next : undefined;

  return (
    <m.article
      className="now-card"
      style={subjectVars(s.id)}
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={mp.spring(500, 40)}
    >
      <button type="button" className="now-main ripple" onClick={() => onOpen(dayForFocus, focus!.id)} aria-label={`${overline}، ${s.name}، جزئیات کلاس`}>
        <Shape kind="cookie9" size={168} fill="var(--now-shape)" className="now-shape" iosTile>
          <Icon aria-hidden size={64} strokeWidth={1.6} style={{ color: 'var(--now-shape-icon)' }} />
        </Shape>
        <span className="now-over t-label-l">
          {live ? <span className="live-dot" aria-hidden /> : <OverIcon aria-hidden size={16} />}
          {overline}
        </span>
        <span className="now-title">{s.name}</span>
        <bdi className="now-topic t-body-m">{focus.lesson.topic}</bdi>
        <span className="now-meta t-label-l">
          {[lessonTeacher(focus.lesson), roomOf(s)].filter(Boolean).join(' • ')}
        </span>
        {live ? (
          <span className="now-progress">
            <WavyProgress value={status.progress} label="پیشرفت کلاس" color="var(--now-accent)" track="var(--now-track)" />
            <span className="now-times t-label-m num">
              <span>{faTime(focus.start)}</span>
              <span className="now-remaining">{fa(status.remaining)} دقیقه مانده</span>
              <span>{faTime(focus.end)}</span>
            </span>
          </span>
        ) : (
          <span className="now-times solo t-title-s num">
            {faTime(focus.start)} تا {faTime(focus.end)}
          </span>
        )}
      </button>
      {next?.lesson && (
        <button type="button" className="now-next ripple" onClick={() => onOpen(status.dayIdx, next.id)}>
          <span className="t-label-m now-next-label">بعدی</span>
          <SubjectTile id={next.lesson.subjectId} size="sm" />
          <span className="now-next-text">
            <span className="t-title-s">{subject(next.lesson.subjectId).name}</span>
            <span className="t-body-s">{faTime(next.start)} • {roomOf(subject(next.lesson.subjectId))}</span>
          </span>
          <ChevronLeft aria-hidden size={20} />
        </button>
      )}
      {!next && status.phase === 'lesson' && (
        <button type="button" className="now-next ripple" onClick={() => goTab('schedule')}>
          <span className="now-next-text"><span className="t-title-s">آخرین کلاس امروز</span></span>
          <ChevronLeft aria-hidden size={20} />
        </button>
      )}
    </m.article>
  );
}

/* ---------------- Today strip ---------------- */

function DayStrip({ dayIdx, now, onOpen, preview }: { dayIdx: number; now: Date; onOpen: (d: number, slot: string) => void; preview?: boolean }) {
  const { goTab } = useRouter();
  const mins = now.getHours() * 60 + now.getMinutes();
  const lessons = lessonSlots(dayIdx);
  return (
    <section aria-labelledby="today-h">
      <SectionHead id="today-h" title={preview ? `برنامهٔ ${WEEKDAYS[dayIdx]}` : 'امروز'} action="برنامهٔ هفته" onAction={() => goTab('schedule')} />
      <ol className="day-strip">
        {lessons.map((l) => {
          const s = subject(l.lesson!.subjectId);
          const done = !preview && mins >= minutesOf(l.end);
          const current = !preview && mins >= minutesOf(l.start) && mins < minutesOf(l.end);
          return (
            <li key={l.id} className={`ds-item ${done ? 'done' : ''} ${current ? 'current' : ''}`} style={subjectVars(s.id)}>
              <button type="button" className="ripple" onClick={() => onOpen(dayIdx, l.id)} aria-label={`${slotLabel(l)}، ${s.name}، ${faTime(l.start)}${done ? '، برگزار شد' : current ? '، در حال برگزاری' : ''}`}>
                <span className="ds-time num">{faTime(l.start)}</span>
                <span className="ds-name">{current ? s.name : s.short}</span>
                {done && <Check className="ds-check" aria-hidden size={16} strokeWidth={2.5} />}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------------- Quick actions ---------------- */

const ACTIONS: { label: string; path: string; icon: typeof GraduationCap; shape: ShapeKind; tone: string }[] = [
  { label: 'کارنامه', path: '/grades', icon: GraduationCap, shape: 'cookie9', tone: 'primary' },
  { label: 'حضور و غیاب', path: '/attendance', icon: CalendarCheck, shape: 'clover', tone: 'tertiary' },
  { label: 'برنامهٔ مطالعه', path: '/reports', icon: ListChecks, shape: 'sunny', tone: 'secondary' },
  { label: 'اطلاعیه‌ها', path: '/announcements', icon: Megaphone, shape: 'burst', tone: 'warning' },
  { label: 'برنامه امتحانی', path: '/exams', icon: CalendarRange, shape: 'cookie12', tone: 'primary' },
  { label: 'درخواست‌ها', path: '/requests', icon: ClipboardList, shape: 'clover', tone: 'secondary' },
];

function QuickActions() {
  const { navigate } = useRouter();
  // Windows 11 uses flat Fluent tiles (no Android-style shapes or tints).
  const ds = useDesignSystem();
  const winTiles = ds === 'windows-11';
  return (
    <nav className="quick-actions" aria-label="دسترسی سریع" style={{ gridTemplateColumns: `repeat(${Math.ceil(ACTIONS.length / 2)}, minmax(0, 1fr))` }}>
      {ACTIONS.map((a) => {
        const Icon = platformGlyph(ds, a.icon);
        return (
          <button key={a.path} type="button" className={`qa qa-${a.tone}`} style={{ minWidth: 0 }} onClick={() => navigate(a.path)}>
            {winTiles ? (
              <span className="qa-win-icon" aria-hidden><Icon size={20} /></span>
            ) : (
              <Shape kind={a.shape} size={64} fill="var(--qa-bg)" className="qa-shape" iosTile>
                <Icon aria-hidden size={28} style={{ color: 'var(--qa-fg)' }} />
              </Shape>
            )}
            <span className="t-label-m">{a.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/* ---------------- Stats bento ---------------- */

function StatsBento({ now }: { now: Date }) {
  const { navigate } = useRouter();
  const gradeCount = GRADES.reduce((n, g) => n + g.items.length, 0);
  const recordedEvents = useAttendanceEvents();
  const hist = useMemo(() => attendanceHistory(now, recordedEvents), [now, recordedEvents]);
  // A partial-day absence (one half-period) still counts as a day at school.
  const presentish = hist.filter((d) => d.state === 'present' || d.state === 'late' || d.partial).length;
  const late = hist.filter((d) => d.state === 'late').length;
  const excused = hist.filter((d) => d.state === 'excused').length;
  const rate = hist.length ? presentish / hist.length : 1;
  const study = useStudy();
  const goal = useStudyGoal();
  const plan = useStudyPlan();
  const today = startOfDay(now).getTime();
  const mins = now.getHours() * 60 + now.getMinutes();
  const doneIds = new Set(study.map((r) => r.id));
  const nextPlanned = planForDay(plan, schoolDayIndex(now)).find((p) => !doneIds.has(planEntryId(p.id, now)) && minutesOf(p.start) + p.minutes > mins);
  const todayMin = study.filter((s) => s.date.getTime() === today).reduce((a, b) => a + b.minutes, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(startOfDay(now), i - 6);
    return { d, min: study.filter((s) => s.date.getTime() === d.getTime()).reduce((a, b) => a + b.minutes, 0) };
  });
  const maxWeek = Math.max(...week.map((w) => w.min));

  return (
    <section className="bento" aria-label="خلاصهٔ تحصیلی">
      <button type="button" className="bento-tile tile-grade ripple" onClick={() => navigate('/grades')}>
        <span className="tile-label t-label-l">نمره‌ها</span>
        <Shape kind="cookie12" size={84} fill="var(--md-sys-primary)" className="grade-shape" iosTile>
          <span className="grade-num num">{fa(gradeCount)}</span>
        </Shape>
        <span className="t-label-m muted">{REPORT_CARD_ISSUED ? 'کارنامه صادر شده' : `${fa(gradeCount)} نمرهٔ ثبت‌شده • کارنامه هنوز ثبت نشده`}</span>
      </button>

      <button type="button" className="bento-tile tile-att ripple" onClick={() => navigate('/attendance')}>
        <span className="tile-label t-label-l">حضور در کلاس</span>
        <Ring value={rate} size={84} stroke={8} color="var(--md-sys-tertiary)" track="color-mix(in srgb, var(--md-sys-tertiary) 22%, transparent)" label={`حضور ${faNum(rate * 100)} درصد`}>
          <span className="att-num num">{faNum(rate * 100)}<small>٪</small></span>
        </Ring>
        <span className="t-label-m muted">
          {fa(presentish)} از {fa(hist.length)} روز{late ? ` • ${fa(late)} تأخیر` : ''}{excused ? ` • ${fa(excused)} غیبت موجه` : ''}
        </span>
      </button>

      <button type="button" className="bento-tile tile-study ripple" onClick={() => navigate('/reports')}>
        <span className="study-text">
          <span className="tile-label t-label-l">مطالعهٔ امروز</span>
          <span className="study-big num">
            {fa(todayMin)}
            <small>{goal ? ` از ${fa(goal)} دقیقه` : ' دقیقه'}</small>
          </span>
          <span className="t-label-m muted">
            {nextPlanned
              ? `بعدی: ${subject(nextPlanned.subjectId).short} • ساعت ${faTime(nextPlanned.start)}`
              : goal
                ? todayMin >= goal
                  ? 'هدف امروز کامل شد'
                  : `${fa(goal - todayMin)} دقیقه تا هدف روزانه`
                : plan.length === 0
                  ? 'برنامهٔ مطالعه‌تان را بچینید'
                  : 'برای امروز جلسه‌ای نمانده'}
          </span>
        </span>
        <span className="spark" aria-hidden>
          {week.map((w, i) => (
            <span key={i} className={`spark-col ${i === 6 ? 'today' : ''}`}>
              <span className="spark-bar" style={{ height: `${Math.max(6, Math.min(1, w.min / Math.max(goal ?? 0, maxWeek, 60)) * 100)}%` }} />
              <span className="spark-day">{WEEKDAYS_SHORT[schoolDayIndex(w.d)]}</span>
            </span>
          ))}
        </span>
      </button>

      <button type="button" className="bento-tile tile-report ripple" onClick={() => navigate('/study-report')}>
        <span className="tile-label t-label-l">گزارش مطالعه</span>
        <span className="t-label-m muted">گزارش مطالعهٔ امروز را ارسال کنید</span>
      </button>
    </section>
  );
}

/* ---------------- Homework due ---------------- */

function HomeworkDue() {
  const motionList = useMotionProfile().list;
  const { navigate, goTab } = useRouter();
  const now = useNow();
  const homework = useHomework();
  const pending = homework.filter((h) => !h.done).slice(0, 3);
  const toggle = (id: string, v: boolean, title: string) => {
    setData((d) => ({ homeworkDone: { ...d.homeworkDone, [id]: v } }));
    if (v)
      snackbar.show(`«${title}» انجام‌شده علامت خورد.`, {
        label: 'واگرد',
        onClick: () => setData((d) => ({ homeworkDone: { ...d.homeworkDone, [id]: false } })),
      });
  };
  return (
    <section aria-labelledby="hw-h">
      <SectionHead id="hw-h" title="تکالیف نزدیک" action="همهٔ تکالیف" onAction={() => goTab('homework')} />
      {pending.length === 0 ? (
        <div className="card all-done">
          <Shape kind="sunny" size={48} fill="var(--md-sys-tertiary-container)" iosTile>
            <Check aria-hidden size={22} style={{ color: 'var(--md-sys-on-tertiary-container)' }} />
          </Shape>
          <div>
            <p className="t-title-m">همهٔ تکالیف انجام شده</p>
            <p className="t-body-m muted">آفرین! تکلیف تازه‌ای که اضافه شود اینجا نمایش داده می‌شود.</p>
          </div>
        </div>
      ) : (
        <m.ul className="list-group" variants={motionList.container} initial="hidden" animate="show">
          {pending.map((h) => {
            const s = subject(h.subjectId);
            const urgent = h.dueOffset <= 0;
            return (
              <m.li key={h.id} variants={motionList.item} className="list-item hw-row ripple" onClick={() => navigate(`/homework/${h.id}`)} style={subjectVars(s.id)}>
                <CompleteCheck checked={h.done} subjectId={h.subjectId} label={`انجام شد: ${h.title}`} onChange={(v) => toggle(h.id, v, h.title)} />
                <button type="button" className="li-text hw-open" onClick={(e) => { e.stopPropagation(); navigate(`/homework/${h.id}`); }}>
                  <span className="li-overline">{s.short}</span>
                  <span className="li-headline">{h.title}</span>
                </button>
                <span className={`li-trailing due ${urgent ? 'urgent' : ''}`}>
                  {faRelativeDay(h.due, now)}
                  <small className="num">{faTime(h.dueTime)}</small>
                </span>
              </m.li>
            );
          })}
        </m.ul>
      )}
    </section>
  );
}

/* ---------------- Announcement ---------------- */

function LatestAnnouncement({ now }: { now: Date }) {
  const { navigate } = useRouter();
  const data = useData();
  const a = ANNOUNCEMENTS[0];
  // Guests and empty classes have no announcements: show nothing rather than crash the whole app.
  if (!a) return null;
  const unread = announcementUnread(a.id, data);
  const event = a.eventDate ?? (a.eventOffset !== undefined ? addDays(startOfDay(now), a.eventOffset) : null);
  return (
    <section aria-labelledby="ann-h">
      <SectionHead id="ann-h" title="اطلاعیهٔ مدرسه" action="همه" onAction={() => navigate('/announcements')} />
      <button type="button" className="ann-card ripple" onClick={() => navigate(`/announcements/${a.id}`)}>
        <span className="ann-top">
          <span className="tag tag-tertiary">
            <Megaphone aria-hidden />
            {a.tag}
          </span>
          {unread && <span className="ann-new t-label-m"><span className="badge dot" aria-hidden />تازه</span>}
        </span>
        <span className="t-title-l ann-title">{a.title}</span>
        <span className="t-body-m ann-summary">{a.summary}</span>
        {event && (
          <span className="ann-event">
            <span className="ann-date">
              <span className="t-label-s">{WEEKDAYS[schoolDayIndex(event)]}</span>
              <span className="t-title-l num">{faNum(Number(new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { day: 'numeric' }).format(event)))}</span>
            </span>
            <span className="t-label-l">{faRelativeDay(event, now)} • {a.author}</span>
          </span>
        )}
      </button>
    </section>
  );
}

/* ---------------- Install suggestion ---------------- */

function InstallCard() {
  const state = useInstallState();
  const dismissed = useStore((s) => s.prefs.installDismissed);
  if (state !== 'available' || dismissed) return null;
  return (
    <section className="card card-high install-card" aria-label="نصب برنامه">
      <BrandMark size={44} />
      <div className="install-text">
        <p className="t-title-m">هم‌مدرسه را نصب کنید</p>
        <p className="t-body-m muted">اجرای سریع‌تر از صفحهٔ اصلی گوشی، تمام‌صفحه و حتی بدون اینترنت.</p>
        <div className="install-actions">
          <IosBtn
            type="button"
            className="btn btn-filled ripple"
            onClick={async () => {
              const r = await promptInstall();
              if (r === 'accepted') snackbar.show('هم‌مدرسه روی دستگاه نصب شد.');
            }}
          >
            <Download aria-hidden />
            نصب
          </IosBtn>
          <IosBtn type="button" className="btn btn-text ripple" onClick={() => setPrefs({ installDismissed: true })}>
            بعداً
          </IosBtn>
        </div>
      </div>
      <IconButton icon={X} label="بستن پیشنهاد نصب" onClick={() => setPrefs({ installDismissed: true })} className="install-close" />
    </section>
  );
}

/* ---------------- Points ---------------- */

function PointsCard({ now }: { now: Date }) {
  const { navigate } = useRouter();
  const ranking = useMemo(classRanking, []);
  const me = ranking.find((r) => r.me)!;
  const total = myPointsTotal();
  const recent = MY_POINTS.slice(0, 3);
  const top = ranking.filter((r) => r.score > 0).slice(0, 3);
  return (
    <section aria-labelledby="pts-h">
      <SectionHead id="pts-h" title="امتیازات" action="همه" onAction={() => navigate('/points')} />
      <div className="card card-low points-card">
        <button type="button" className="pc-head ripple" onClick={() => navigate('/points')} aria-label={`امتیاز شما ${faSigned(total)}، رتبهٔ ${fa(me.rank)} از ${fa(ranking.length)}. دیدن جزئیات`}>
          <span className={`pc-total num ${total >= 0 ? 'pos' : 'neg'}`} dir="ltr">{faSigned(total)}</span>
          <span className="pc-head-text">
            <span className="t-title-s">امتیاز این نیمسال</span>
            <span className="t-body-s muted">رتبهٔ {fa(me.rank)} از {fa(ranking.length)} در کلاس</span>
          </span>
          <ChevronLeft aria-hidden size={20} className="muted" />
        </button>
        <ul className="pc-list">
          {recent.map((p) => (
            <PointRow key={p.id} p={p} now={now} compact />
          ))}
        </ul>
        {top.length > 0 && <button type="button" className="pc-top ripple" onClick={() => navigate('/points/rank')} aria-label="دیدن رتبه‌بندی کامل کلاس">
          <span className="t-label-l">نفرات برتر</span>
          <span className={`pc-top-list ${top.length === 1 ? 'single' : ''}`} style={{ gridTemplateColumns: `repeat(${top.length}, minmax(0, 1fr))` }}>
            {top.map((r) => (
              <span key={r.name} className="pc-top-item">
                <span className="pc-top-rank num">{fa(r.rank)}</span>
                <span className="t-body-s">{r.me ? 'شما' : firstName(r.name)}</span>
                <b className="num t-label-m" dir="ltr">{faSigned(r.score)}</b>
              </span>
            ))}
          </span>
        </button>}
      </div>
    </section>
  );
}
