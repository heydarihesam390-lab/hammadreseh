import { Clock, MapPin, UserRound, BookOpen, Info, BellRing, ChevronLeft } from '../ds/icons';
import { BottomSheet } from './overlays';
import { SubjectTile, Switch } from './ui';
import { lessonTeacher, roomOf, subject, subjectVars } from '../data/subjects';
import { daySlots, slotLabel, useHomework } from '../lib/selectors';
import { WEEKDAYS, faTime, minutesOf, faRelativeDay, fa } from '../lib/format';
import { setData, useStore } from '../lib/store';
import { useRouter } from '../lib/router';
import { useNow } from '../lib/clock';

export function LessonSheet({ open, onClose, dayIdx, slotId }: { open: boolean; onClose: () => void; dayIdx: number; slotId: string }) {
  const slot = daySlots(dayIdx).find((s) => s.kind === 'lesson' && s.id === slotId);
  const key = `${dayIdx}-${slotId}`;
  const reminder = useStore((s) => !!s.data.lessonReminders[key]);
  const homework = useHomework();
  const now = useNow();
  const { navigate } = useRouter();
  if (!slot?.lesson) return <BottomSheet open={false} onClose={onClose}>{null}</BottomSheet>;
  const s = subject(slot.lesson.subjectId);
  const related = homework.filter((h) => h.subjectId === s.id && !h.done);
  const duration = minutesOf(slot.end) - minutesOf(slot.start);

  return (
    <BottomSheet open={open} onClose={onClose}>
      <div className="lesson-sheet" style={subjectVars(s.id)}>
        <div className="lesson-sheet-head">
          <SubjectTile id={s.id} size="lg" />
          <div>
            <p className="t-label-l muted">{slotLabel(slot)} • {WEEKDAYS[dayIdx]}</p>
            <h2 className="t-headline-s">{s.name}</h2>
          </div>
        </div>

        <ul className="lesson-facts">
          <li>
            <Clock aria-hidden />
            <div>
              <span className="t-title-s">{faTime(slot.start)} تا {faTime(slot.end)}</span>
              <span className="t-body-s muted">{fa(duration)} دقیقه</span>
            </div>
          </li>
          <li>
            <MapPin aria-hidden />
            <div>
              <span className="t-title-s">{roomOf(s)}</span>
            </div>
          </li>
          <li>
            <UserRound aria-hidden />
            <div>
              <span className="t-title-s">{lessonTeacher(slot.lesson)}</span>
              <span className="t-body-s muted">{s.name}</span>
            </div>
          </li>
          <li>
            <BookOpen aria-hidden />
            <div>
              <span className="t-label-m muted">موضوع این جلسه</span>
              <bdi className="t-title-s">{slot.lesson.topic}</bdi>
            </div>
          </li>
          {slot.lesson.note && (
            <li className="lesson-note">
              <Info aria-hidden />
              <span className="t-body-m">{slot.lesson.note}</span>
            </li>
          )}
        </ul>

        {related.length > 0 && (
          <>
            <h3 className="t-title-s lesson-sub">تکالیف این درس</h3>
            <div className="list-group">
              {related.map((h) => (
                <button key={h.id} type="button" className="list-item ripple" onClick={() => navigate(`/homework/${h.id}`)}>
                  <div className="li-text">
                    <span className="li-headline">{h.title}</span>
                    <span className="li-supporting">مهلت: {faRelativeDay(h.due, now)} • {faTime(h.dueTime)}</span>
                  </div>
                  <span className="li-trailing"><ChevronLeft aria-hidden /></span>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="list-group lesson-reminder">
          <label className="list-item" htmlFor={`rem-${key}`}>
            <span className="li-leading"><BellRing aria-hidden /></span>
            <span className="li-text">
              <span className="li-headline">یادآوری پیش از کلاس</span>
              <span className="li-supporting">۱۰ دقیقه قبل • در نسخهٔ آزمایشی اعلان واقعی ارسال نمی‌شود</span>
            </span>
            <Switch
              id={`rem-${key}`}
              label="یادآوری پیش از کلاس"
              checked={reminder}
              onChange={(v) => setData((d) => ({ lessonReminders: { ...d.lessonReminders, [key]: v } }))}
            />
          </label>
        </div>
      </div>
    </BottomSheet>
  );
}
