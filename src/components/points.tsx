import { ShieldCheck } from '../ds/icons';
import { SubjectTile } from './ui';
import type { PointEvent } from '../data/mock';
import { subject, subjectVars } from '../data/subjects';
import { faSigned } from '../lib/selectors';
import { WEEKDAYS, dayDiff, fa, faDateShort, faRelativeDay, schoolDayIndex } from '../lib/format';

export const tone = (n: number) => (n > 0 ? 'pos' : n < 0 ? 'neg' : 'zero');

export function PointRow({ p, now, compact }: { p: PointEvent; now: Date; compact?: boolean }) {
  const diff = dayDiff(p.date, now);
  const when = diff >= -6 ? faRelativeDay(p.date, now) : `${WEEKDAYS[schoolDayIndex(p.date)]} ${faDateShort(p.date)}`;
  const s = p.subjectId ? subject(p.subjectId) : null;
  const from = s ? `${s.short} • ${s.teacher}` : p.by ?? 'مدرسه';
  return (
    <li className={`list-item point-row ${compact ? 'compact' : ''}`} style={s ? subjectVars(s.id) : undefined}>
      {s ? (
        <SubjectTile id={s.id} />
      ) : (
        <span className="subj-tile staff-tile" aria-hidden>
          <ShieldCheck size={20} />
        </span>
      )}
      <span className="li-text">
        <span className="li-headline">{p.reason}</span>
        <span className="li-supporting">{compact ? `${s ? s.short : 'مدرسه'} • ${when}` : `${from} • ${when}`}</span>
      </span>
      <span className={`pt-delta num ${tone(p.delta)}`} dir="ltr" aria-label={`${p.delta > 0 ? 'مثبت' : 'منفی'} ${fa(Math.abs(p.delta))}`}>
        {faSigned(p.delta)}
      </span>
    </li>
  );
}

