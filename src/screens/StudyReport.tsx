import { useEffect, useState } from 'react';
import { useNow } from '../lib/clock';
import { useDesignSystem } from '../ds';
import { useRouter } from '../lib/router';
import {
  HOUR_OPTIONS, hourLabel, IosStudyConfirmation, IosStudyForm, IosStudyWeek, newRow, type IosWeekItem, type Row,
} from './StudyFormIos';
import { SUBJECTS } from '../data/subjects';
import { fa } from '../lib/format';
import { snackbar } from '../components/overlays';
import { getClient } from '../lib/auth';
import {
  addDays, dayLabel, fetchMyStudyWeek, reportDay, REPORT_CUTOFF_HOUR, submitStudyDay, totalHours, weekDays, weekStartOf,
  type DayHours, type StudyWeek,
} from '../lib/studyReports';
import '../styles/study-report.css';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';

/** Subjects a student reports on (physical education is not reported). */
export const REPORT_SUBJECTS = () => Object.values(SUBJECTS).filter((s) => s.id !== 'pe');

/**
 * Daily study report. The student chooses a subject, the hours for it, and can add more subjects.
 * Or they choose "no study today". Then they submit. Submitting is what counts, so a no-study day is still submitted.
 */
export default function StudyReportView() {
  const now = useNow();
  const today = reportDay(now);
  const ios = useDesignSystem() === 'iphone';
  const start = weekStartOf(today);
  const [week, setWeek] = useState<StudyWeek | null | 'loading'>('loading');
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const [noStudy, setNoStudy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const { navigate } = useRouter();
  const connected = !!getClient();

  useEffect(() => {
    if (!connected) return;
    let alive = true;
    fetchMyStudyWeek(start).then((w) => {
      if (alive) setWeek(w);
    });
    return () => {
      alive = false;
    };
  }, [start, connected, version]);

  // Pre-fill from today's stored report once it loads.
  useEffect(() => {
    if (week === 'loading' || !week) return;
    const todays = week[today];
    if (todays && todays.submitted) {
      const entries = Object.entries(todays.hours).filter(([, v]) => v > 0);
      if (entries.length === 0) {
        setNoStudy(true);
        setRows([newRow()]);
      } else {
        setNoStudy(false);
        setRows(entries.map(([id, v]) => newRow(id, String(v))));
      }
    }
  }, [week, today]);

  if (!connected) {
    return (
      <div className="study-report">
        <p className="study-note">برای ثبت گزارش مطالعه باید به حساب خود وارد شوید.</p>
      </div>
    );
  }
  if (week === 'loading') return <div className="study-report"><p className="study-note">در حال بارگذاری…</p></div>;
  if (week === null) {
    return (
      <div className="study-report">
        <p className="study-note">گزارش مطالعه الان در دسترس نیست. اتصال را بررسی کنید.</p>
      </div>
    );
  }

  const subjects = REPORT_SUBJECTS();
  const todays = week[today];
  const isWeekDay = weekDays(start).includes(today);
  const deadlineDay = dayLabel(addDays(today, 1));

  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [newRow()]));
  const addRow = () => {
    setNoStudy(false);
    setRows((rs) => [...rs, newRow()]);
  };
  const chooseNoStudy = () => {
    setNoStudy(true);
    setRows([newRow()]);
  };

  const submit = async () => {
    let payload: DayHours = {};
    if (!noStudy) {
      const filled = rows.filter((r) => r.subject || r.hours);
      if (filled.length === 0) {
        snackbar.show('یک درس انتخاب کنید، یا گزینهٔ «امروز مطالعه‌ای نداشتم» را بزنید.', undefined, 6000);
        return;
      }
      if (filled.some((r) => !r.subject || !r.hours)) {
        snackbar.show('برای هر درس، هم درس و هم ساعت را انتخاب کنید.', undefined, 6000);
        return;
      }
      const ids = filled.map((r) => r.subject);
      if (new Set(ids).size !== ids.length) {
        snackbar.show('هر درس فقط یک بار می‌تواند در گزارش باشد.', undefined, 6000);
        return;
      }
      payload = Object.fromEntries(filled.map((r) => [r.subject, Number(r.hours)]));
    }
    setBusy(true);
    const r = await submitStudyDay(today, payload);
    setBusy(false);
    if (r.ok) {
      if (ios) setConfirmed(true);
      else snackbar.show('گزارش امروز ثبت شد.');
      setVersion((v) => v + 1);
    } else {
      snackbar.show(`ثبت گزارش انجام نشد: ${r.error ?? 'خطای ناشناخته'}`, undefined, 7000);
    }
  };

  const weekItems: IosWeekItem[] = weekDays(start).map((d) => {
    const w = week[d];
    return {
      day: dayLabel(d),
      status: d > today ? 'هنوز نرسیده' : w?.submitted ? 'ارسال شد' : d === today ? 'باز است' : 'ارسال نشد',
      hours: w?.submitted ? `${fa(totalHours(w))} ساعت` : '',
      state: w?.submitted ? 'ok' : d < today ? 'miss' : '',
    };
  });
  const weekFootnote = 'پایان هفته (جمعه) برای هر روز: ارسال‌شده +۱ و ارسال‌نشده −۱ امتیاز.';
  const deadlineNote = `مهلت گزارش هر روز تا ساعت ${fa(REPORT_CUTOFF_HOUR)} صبح روز بعد است؛ گزارش ${dayLabel(today)} تا ${deadlineDay} ${fa(REPORT_CUTOFF_HOUR)} صبح باز است.`;

  if (ios && confirmed) {
    return (
      <div className="study-report study-report-ios">
        <IosStudyConfirmation onDone={() => navigate('/')} onEdit={() => setConfirmed(false)} />
      </div>
    );
  }

  if (ios) {
    return (
      <div className="study-report study-report-ios">
        {isWeekDay ? (
          <>
            <IosStudyForm
              subjects={subjects}
              rows={rows}
              onRowsChange={setRows}
              noStudy={noStudy}
              onToggleNoStudy={() => (noStudy ? setNoStudy(false) : chooseNoStudy())}
              onAddSubject={addRow}
              busy={busy}
              submitted={!!todays?.submitted}
              onSubmit={submit}
            />
            <p className="study-note study-note-ios">{deadlineNote}</p>
          </>
        ) : (
          <p className="study-note">امروز روز گزارش نیست.</p>
        )}
        <IosStudyWeek items={weekItems} footnote={weekFootnote} />
      </div>
    );
  }

  return (
    <div className="study-report">
      <section className="study-card" aria-labelledby="study-today">
        <h2 id="study-today" className="study-title">گزارش امروز</h2>
        <p className="study-note">
          {dayLabel(today)} · {isWeekDay ? 'درس و ساعت مطالعه را انتخاب کنید.' : 'امروز روز گزارش نیست.'}
        </p>

        {isWeekDay && (
          <>
            {!noStudy && (
              <ul className="study-subjects" aria-label="دروس امروز">
                {rows.map((r, i) => {
                  const taken = rows.filter((x) => x.key !== r.key).map((x) => x.subject);
                  return (
                    <li key={r.key} className="study-row">
                      <IosSelect
                        className="study-select"
                        aria-label={`درس ${fa(i + 1)}`}
                        value={r.subject}
                        onChange={(e) => updateRow(r.key, { subject: e.target.value })}
                      >
                        <option value="">انتخاب درس</option>
                        {subjects
                          .filter((s) => !taken.includes(s.id) || s.id === r.subject)
                          .map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                      </IosSelect>
                      <IosSelect
                        className="study-select study-select-hours"
                        aria-label={`ساعت مطالعهٔ ${fa(i + 1)}`}
                        value={r.hours}
                        onChange={(e) => updateRow(r.key, { hours: e.target.value })}
                      >
                        <option value="">ساعت</option>
                        {HOUR_OPTIONS.map((h) => (
                          <option key={h} value={String(h)}>{hourLabel(h)}</option>
                        ))}
                      </IosSelect>
                      <IosBtn
                        type="button"
                        className="btn btn-text study-remove"
                        onClick={() => removeRow(r.key)}
                        aria-label="حذف این درس"
                        disabled={busy}
                      >
                        ✕
                      </IosBtn>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="study-choices">
              {!noStudy && (
                <IosBtn type="button" className="btn btn-tonal" onClick={addRow} disabled={busy}>
                  + اضافه کردن درسی دیگر
                </IosBtn>
              )}
              <IosBtn
                type="button"
                className={`btn ${noStudy ? 'btn-filled' : 'btn-text'}`}
                onClick={noStudy ? () => setNoStudy(false) : chooseNoStudy}
                aria-pressed={noStudy}
                disabled={busy}
              >
                {noStudy ? '✓ امروز مطالعه‌ای نداشتم' : 'اصلاً مطالعه‌ای نداشتم'}
              </IosBtn>
            </div>

            <div className="study-actions">
              <span className="study-note">
                {todays?.submitted ? 'گزارش امروز ثبت شده است.' : 'هنوز ارسال نشده.'}
              </span>
              <IosBtn type="button" className="btn btn-filled" onClick={submit} disabled={busy}>
                {todays?.submitted ? 'به‌روزرسانی و ارسال' : 'ارسال'}
              </IosBtn>
            </div>
            <p className="study-note">{deadlineNote}</p>
          </>
        )}
      </section>

      <section className="study-card" aria-labelledby="study-week">
        <h2 id="study-week" className="study-title">این هفته</h2>
        <ol className="study-week">
          {weekItems.map((it, i) => (
            <li key={weekDays(start)[i]} className={`study-day ${it.state}`}>
              <span className="study-day-name">{it.day}</span>
              <span className="study-day-status">{it.status}</span>
              <span className="study-day-hours">{it.hours}</span>
            </li>
          ))}
        </ol>
        <p className="study-note">{weekFootnote}</p>
      </section>
    </div>
  );
}
