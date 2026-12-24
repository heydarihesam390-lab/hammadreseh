import { useMemo, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Crown, TrendingDown, TrendingUp, LocateFixed, Medal } from '../ds/icons';
import { PointRow, tone } from '../components/points';
import { TopAppBar } from '../components/shell';
import { Avatar, FilterChip, Tabs } from '../components/ui';
import { MY_POINTS, STUDENT } from '../data/mock';
import { classRanking, faSigned, myPointsTotal, personColor, personInitials, type RankRow } from '../lib/selectors';
import { useNow } from '../lib/clock';
import { fa } from '../lib/format';
import type { Route } from '../lib/router';
import { IosBtn } from '../components/ui';

type Tab = 'mine' | 'rank';
type Filter = 'all' | 'pos' | 'neg';


export default function Points({ route }: { route: Route }) {
  const [tab, setTab] = useState<Tab>(route.path.endsWith('rank') ? 'rank' : 'mine');
  const ranking = useMemo(classRanking, []);
  const me = ranking.find((r) => r.me)!;
  const total = myPointsTotal();
  const pos = MY_POINTS.filter((p) => p.delta > 0).reduce((a, p) => a + p.delta, 0);
  const neg = MY_POINTS.filter((p) => p.delta < 0).reduce((a, p) => a + p.delta, 0);
  const shared = ranking.filter((r) => r.rank === me.rank).length > 1;

  return (
    <div className="screen points">
      <TopAppBar back variant="medium" title="امتیازات" subtitle={`${STUDENT.className} • نیمسال اول`} />
      <div className="content narrow">
        <section className={`points-hero ${tone(total)}`} aria-label="خلاصهٔ امتیاز شما">
          <div className="ph-main">
            <span className="t-label-l">امتیاز شما</span>
            <span className="ph-total num" dir="ltr">{faSigned(total)}</span>
          </div>
          <div className="ph-rank">
            <span className="ph-rank-n num">{fa(me.rank)}</span>
            <span className="t-label-m">رتبه از {fa(ranking.length)}{shared ? ' • مشترک' : ''}</span>
          </div>
          <div className="ph-split" aria-label={`${fa(pos)} امتیاز مثبت و ${fa(-neg)} امتیاز منفی`}>
            <div className="ph-bar" aria-hidden>
              {pos > 0 && <span className="pos" style={{ flexGrow: pos }} />}
              {neg < 0 && <span className="neg" style={{ flexGrow: -neg }} />}
              {pos === 0 && neg === 0 && <span className="zero" style={{ flexGrow: 1 }} />}
            </div>
            <div className="ph-legend t-label-m">
              <span><TrendingUp aria-hidden size={14} /> مثبت <b className="num" dir="ltr">{faSigned(pos)}</b></span>
              <span><TrendingDown aria-hidden size={14} /> منفی <b className="num" dir="ltr">{faSigned(neg)}</b></span>
            </div>
          </div>
        </section>

        <Tabs
          label="بخش‌های امتیازات"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'mine', label: 'امتیازهای من' },
            { value: 'rank', label: 'رتبه‌بندی کلاس' },
          ]}
        />

        <AnimatePresence mode="wait" initial={false}>
          <m.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {tab === 'mine' ? <MyPoints /> : <Ranking rows={ranking} />}
          </m.div>
        </AnimatePresence>

      </div>
    </div>
  );
}

/* ---------------- My point history ---------------- */

function MyPoints() {
  const now = useNow();
  const [filter, setFilter] = useState<Filter>('all');
  const list = MY_POINTS.filter((p) => (filter === 'pos' ? p.delta > 0 : filter === 'neg' ? p.delta < 0 : true));
  return (
    <>
      <div className="chip-row filter-row" role="group" aria-label="نمایش امتیازها">
        <FilterChip selected={filter === 'all'} onClick={() => setFilter('all')}>همه ({fa(MY_POINTS.length)})</FilterChip>
        <FilterChip selected={filter === 'pos'} onClick={() => setFilter('pos')}>مثبت</FilterChip>
        <FilterChip selected={filter === 'neg'} onClick={() => setFilter('neg')}>منفی</FilterChip>
      </div>
      {list.length === 0 ? (
        <p className="points-empty t-body-m muted">{filter === 'neg' ? 'امتیاز منفی ندارید.' : filter === 'pos' ? 'هنوز امتیاز مثبتی ثبت نشده است.' : 'هنوز امتیازی ثبت نشده است.'}</p>
      ) : (
        <ul className="list-group">
          {list.map((p) => (
            <PointRow key={p.id} p={p} now={now} />
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------------- Class ranking ---------------- */

function Ranking({ rows }: { rows: RankRow[] }) {
  // Only students with positive points stand on the podium.
  const podium = rows.filter((r) => r.score > 0).slice(0, 3);
  const rest = rows.slice(podium.length);
  const firstNonPositive = rest.findIndex((r) => r.score <= 0);
  const firstNegative = rest.findIndex((r) => r.score < 0);
  const jump = () => document.getElementById('rank-me')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <>
      {podium.length === 0 && (
        <div className="podium-empty card card-low">
          <Medal aria-hidden size={22} />
          <p className="t-body-m">هنوز کسی در کلاس امتیاز مثبت نگرفته است.</p>
        </div>
      )}
      <div className={`podium n${podium.length}`} aria-label="نفرات برتر کلاس" hidden={podium.length === 0}>
        {(podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium.length === 2 ? [podium[1], podium[0]] : podium).map((r) => r && (
          <div key={r.name} className={`podium-col p${r.rank} ${r.me ? 'me' : ''}`}>
            {r.rank === 1 && <Crown aria-hidden className="podium-crown" size={22} />}
            <Avatar initials={r.me ? STUDENT.initials : personInitials(r.name)} color={r.me ? 'teal' : personColor(r.idx)} size="lg" />
            <span className="podium-name t-label-l">{r.me ? 'شما' : r.name}</span>
            <span className="podium-score num t-title-s" dir="ltr">{faSigned(r.score)}</span>
            <span className="podium-step" aria-label={`رتبهٔ ${fa(r.rank)}`}><span className="num">{fa(r.rank)}</span></span>
          </div>
        ))}
      </div>

      <div className="section-head">
        <h2>همهٔ کلاس</h2>
        <IosBtn type="button" className="btn btn-text ripple" onClick={jump}>
          <LocateFixed aria-hidden />
          رتبهٔ من
        </IosBtn>
      </div>

      <ol className="list-group rank-list">
        {rest.map((r, i) => (
          <RankItem key={r.name} r={r} divider={i === firstNonPositive ? (r.score === 0 ? 'zero' : 'neg') : i === firstNegative && firstNegative !== firstNonPositive ? 'neg' : undefined} />
        ))}
      </ol>
    </>
  );
}

function RankItem({ r, divider }: { r: RankRow; divider?: 'zero' | 'neg' }) {
  return (
    <>
      {divider && (
        <li className={`rank-divider ${divider}`} aria-hidden>
          <span className="t-label-m">{divider === 'zero' ? 'بدون امتیاز' : 'زیر صفر'}</span>
        </li>
      )}
      <li id={r.me ? 'rank-me' : undefined} className={`list-item rank-row ${r.me ? 'me' : ''}`} aria-current={r.me ? 'true' : undefined}>
        <span className="rank-n num" aria-label={`رتبهٔ ${fa(r.rank)}`}>{fa(r.rank)}</span>
        <Avatar initials={r.me ? STUDENT.initials : personInitials(r.name)} color={r.me ? 'teal' : personColor(r.idx)} />
        <span className="li-text">
          <span className="li-headline">{r.name}</span>
          {r.me && <span className="li-supporting">شما</span>}
        </span>
        <span className={`pt-delta num ${tone(r.score)}`} dir="ltr">{faSigned(r.score)}</span>
      </li>
    </>
  );
}
