import { useEffect } from 'react';
import { CalendarDays, UserRound, MailWarning, SearchX, Megaphone } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { EmptyState, IconButton, Shape } from '../components/ui';
import { snackbar } from '../components/overlays';
import { ANNOUNCEMENTS } from '../data/mock';
import { WEEKDAYS, addDays, faDateFull, faRelativeDay, schoolDayIndex, startOfDay } from '../lib/format';
import { setData } from '../lib/store';
import { useNow } from '../lib/clock';
import { useRouter, type Route } from '../lib/router';

export default function AnnouncementDetail({ route }: { route: Route }) {
  const a = ANNOUNCEMENTS.find((x) => x.id === route.params.id);
  const now = useNow();
  const { back } = useRouter();

  useEffect(() => {
    if (a) setData((d) => ({ announcementRead: { ...d.announcementRead, [a.id]: true } }));
  }, [a]);

  if (!a) {
    return (
      <div className="screen">
        <TopAppBar back title="اطلاعیه" />
        <EmptyState icon={SearchX} title="این اطلاعیه پیدا نشد" body="ممکن است حذف شده باشد." />
      </div>
    );
  }
  const posted = addDays(startOfDay(now), -a.daysAgo);
  const event = a.eventDate ?? (a.eventOffset !== undefined ? addDays(startOfDay(now), a.eventOffset) : null);
  const tone = a.tone === 'neutral' ? 'secondary' : a.tone;

  return (
    <div className="screen ann-detail">
      <TopAppBar
        back
        title="اطلاعیه"
        actions={
          <IconButton
            icon={MailWarning}
            label="علامت خوانده‌نشده"
            onClick={() => {
              setData((d) => ({ announcementRead: { ...d.announcementRead, [a.id]: false } }));
              snackbar.show('اطلاعیه خوانده‌نشده علامت خورد.');
              back();
            }}
          />
        }
      />
      <article className="content narrow">
        <header className={`ad-hero tone-${tone}`}>
          <Shape iosTile kind="burst" size={72} fill={`var(--md-sys-${tone}-container)`}>
            <Megaphone aria-hidden size={30} style={{ color: `var(--md-sys-on-${tone}-container)` }} />
          </Shape>
          <span className="tag">{a.tag}</span>
          <h1 className="t-headline-m">{a.title}</h1>
        </header>
        <div className="list-group ad-meta">
          <div className="list-item">
            <span className="li-leading"><UserRound aria-hidden /></span>
            <span className="li-text">
              <span className="li-overline">فرستنده</span>
              <span className="li-headline">{a.author}</span>
            </span>
            <span className="li-trailing">{faRelativeDay(posted, now)}</span>
          </div>
          {event && (
            <div className="list-item">
              <span className="li-leading"><CalendarDays aria-hidden /></span>
              <span className="li-text">
                <span className="li-overline">تاریخ برگزاری</span>
                <span className="li-headline">{WEEKDAYS[schoolDayIndex(event)]} {faDateFull(event)}</span>
              </span>
              <span className="li-trailing">{faRelativeDay(event, now)}</span>
            </div>
          )}
        </div>
        <div className="ad-body">
          {a.body.map((p, i) => (
            <p key={i} className="t-body-l">{p}</p>
          ))}
        </div>
      </article>
    </div>
  );
}
