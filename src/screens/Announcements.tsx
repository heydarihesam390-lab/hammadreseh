import { useState } from 'react';
import { useMotionProfile } from '../ds/motion';
import { m } from 'motion/react';
import { Pin, ChevronLeft, CheckCheck, Megaphone, MailOpen } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { EmptyState, FilterChip, IconButton } from '../components/ui';
import { snackbar } from '../components/overlays';
import { ANNOUNCEMENTS } from '../data/mock';
import { announcementUnread } from '../lib/selectors';
import { addDays, fa, faRelativeDay, startOfDay } from '../lib/format';
import { getState, setData, useData } from '../lib/store';
import { useNow } from '../lib/clock';
import { useRouter, type Route } from '../lib/router';
import { IosBtn } from '../components/ui';

export default function Announcements(_: { route: Route }) {
  const motionList = useMotionProfile().list;
  const data = useData();
  const now = useNow();
  const { navigate } = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const unreadCount = ANNOUNCEMENTS.filter((a) => announcementUnread(a.id, data)).length;
  const list = ANNOUNCEMENTS.filter((a) => !unreadOnly || announcementUnread(a.id, data));

  const markAll = () => {
    const before = getState().data.announcementRead;
    setData((d) => ({ announcementRead: { ...d.announcementRead, ...Object.fromEntries(ANNOUNCEMENTS.map((a) => [a.id, true])) } }));
    snackbar.show('همهٔ اطلاعیه‌ها خوانده‌شده علامت خوردند.', { label: 'واگرد', onClick: () => setData(() => ({ announcementRead: before })) });
  };

  return (
    <div className="screen announcements">
      <TopAppBar
        back
        variant="medium"
        title="اطلاعیه‌ها"
        subtitle={unreadCount ? `${fa(unreadCount)} اطلاعیهٔ تازه` : 'همه را خوانده‌اید'}
        actions={<IconButton icon={CheckCheck} label="علامت همه به‌عنوان خوانده‌شده" onClick={markAll} disabled={!unreadCount} />}
      />
      <div className="content narrow">
        <div className="chip-row">
          <FilterChip selected={unreadOnly} onClick={() => setUnreadOnly((v) => !v)} count={unreadCount}>تازه‌ها</FilterChip>
        </div>
        {list.length === 0 ? (
          <EmptyState icon={MailOpen} title="اطلاعیهٔ تازه‌ای نیست" body="همهٔ اطلاعیه‌ها را خوانده‌اید." action={<IosBtn type="button" className="btn btn-tonal ripple" onClick={() => setUnreadOnly(false)}>نمایش همه</IosBtn>} />
        ) : (
          <m.ul className="ann-list" variants={motionList.container} initial="hidden" animate="show">
            {list.map((a) => {
              const unread = announcementUnread(a.id, data);
              const posted = addDays(startOfDay(now), -a.daysAgo);
              return (
                <m.li key={a.id} variants={motionList.item}>
                  <button type="button" className={`ann-item ripple tone-${a.tone} ${unread ? 'unread' : ''}`} onClick={() => navigate(`/announcements/${a.id}`)}>
                    <span className="ann-item-top">
                      <span className={`tag ${a.tone === 'tertiary' ? 'tag-tertiary' : a.tone === 'warning' ? 'tag-warning' : a.tone === 'primary' ? 'tag-primary' : ''}`}>
                        <Megaphone aria-hidden />
                        {a.tag}
                      </span>
                      {a.pinned && <span className="ann-pin t-label-m"><Pin aria-hidden size={14} />سنجاق‌شده</span>}
                      <span className="ann-when t-label-m muted">{faRelativeDay(posted, now)}</span>
                    </span>
                    <span className="ann-item-title t-title-m">
                      {unread && <span className="badge dot" aria-label="خوانده‌نشده" />}
                      {a.title}
                    </span>
                    <span className="t-body-m muted ann-item-sum">{a.summary}</span>
                    <span className="ann-item-foot t-label-m muted">
                      {a.author}
                      <ChevronLeft aria-hidden size={18} />
                    </span>
                  </button>
                </m.li>
              );
            })}
          </m.ul>
        )}
      </div>
    </div>
  );
}
