import { StaffList } from '../components/AdminTabs';
import { useEffect, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { ClassPicker, countByClass } from '../components/ClassPicker';
import { SUBJECTS } from '../data/subjects';
import { useNow } from '../lib/clock';
import { classLabel, normalizeClass } from '../lib/classes';
import { fa } from '../lib/format';
import { fetchStudentList, type StudentListItem } from '../lib/records';
import { useDeputyKind, useRole } from '../lib/role';
import type { Route } from '../lib/router';
import {
  addDays, dayLabel, fetchStudyDayForAll, reportDay, totalHours, weekDays, weekStartOf, WEEK_LENGTH,
  type StudyDay,
} from '../lib/studyReports';
import '../styles/admin.css';
import '../styles/study-report.css';
import { IosBtn } from '../components/ui';

/**
 * Staff study report (admin and education deputy). Same list pattern at every step:
 * 1) class  2) student of that class  3) weekday of the study week  4) that student's report for the day.
 * The server (RLS) decides what each account may read; this screen only shows the flow.
 */
export default function StudyMonitorPage(_: { route: Route }) {
  const role = useRole();
  const kind = useDeputyKind();
  const allowed = role === 'admin' || (role === 'deputy' && (kind === 'education' || kind === 'upbringing'));
  const now = useNow();
  const today = reportDay(now);
  const thisWeek = weekStartOf(today);

  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [classCode, setClassCode] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [start, setStart] = useState(thisWeek);
  const [day, setDay] = useState<string | null>(null);
  const [reports, setReports] = useState<Record<string, StudyDay> | null | 'loading'>('loading');

  useEffect(() => {
    if (!allowed) return;
    fetchStudentList().then((list) => setStudents(list ?? []));
  }, [allowed]);

  useEffect(() => {
    if (!allowed || !day) return;
    let alive = true;
    setReports('loading');
    fetchStudyDayForAll(day).then((r) => {
      if (alive) setReports(r);
    });
    return () => {
      alive = false;
    };
  }, [allowed, day]);

  if (!allowed) {
    return (
      <div className="screen">
        <TopAppBar back title="گزارش مطالعه" />
        <div className="content narrow" style={{ padding: 24 }}>
          <p>این بخش فقط برای مدیر و معاون آموزشی است.</p>
        </div>
      </div>
    );
  }

  const back = () => {
    if (day) setDay(null);
    else if (studentId) setStudentId(null);
    else setClassCode(null);
  };
  const classStudents = (students ?? []).filter((s) => (normalizeClass(s.className) ?? '__none__') === classCode);
  const student = classStudents.find((s) => s.id === studentId) ?? null;
  const days = weekDays(start);
  const backLabel = day ? 'روزهای هفته' : studentId ? 'دانش‌آموزان کلاس' : 'همهٔ کلاس‌ها';
  const subtitle = !classCode
    ? 'ابتدا کلاس را انتخاب کنید'
    : !student
      ? classLabel(classCode)
      : `${student.fullName} — ${classLabel(classCode)}`;

  return (
    <div className="screen">
      <TopAppBar back title="گزارش مطالعه" subtitle={subtitle} />
      <div className="content narrow admin-page float-space study-monitor">
        {students === null && <p className="muted">در حال بارگذاری…</p>}

        {students !== null && !classCode && (
          <ClassPicker counts={countByClass(students, normalizeClass)} onPick={(code) => setClassCode(code)} />
        )}

        {students !== null && classCode && (
          <>
            <div className="admin-class-head">
              <IosBtn type="button" className="btn btn-text" onClick={back}>
                {backLabel}
              </IosBtn>
            </div>

            {/* Step 2: students of the class (same list as the student list) */}
            {!student && (
              <>
                <h3 className="admin-subject-title">دانش‌آموزان {classLabel(classCode)}</h3>
                {classStudents.length === 0 && <p className="muted">در این کلاس هنوز دانش‌آموزی ثبت نشده است.</p>}
                <ul className="admin-list" aria-label="دانش‌آموزان">
                  {classStudents.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="admin-list-item ripple" onClick={() => setStudentId(s.id)}>
                        <span>{s.fullName}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {/* Step 3: weekdays of the Saturday-to-Friday week, as a vertical list */}
            {student && !day && (
              <>
                <div className="study-week-nav">
                  <IosBtn type="button" className="btn btn-sm" onClick={() => setStart(addDays(start, -7))}>
                    هفتهٔ قبل
                  </IosBtn>
                  <IosBtn
                    type="button"
                    className="btn btn-sm"
                    disabled={start >= thisWeek}
                    onClick={() => setStart(addDays(start, 7))}
                  >
                    هفتهٔ بعد
                  </IosBtn>
                </div>
                <h3 className="admin-subject-title">روز هفته</h3>
                <p className="study-note">
                  هفته از شنبه تا جمعه است ({fa(WEEK_LENGTH)} روز). {`${dayLabel(days[0])} تا ${dayLabel(days[WEEK_LENGTH - 1])}`}
                </p>
                <StaffList label="روزهای هفته">
                  {days.map((d) => (
                    <li key={d}>
                      <button
                        type="button"
                        className="admin-list-item ripple"
                        disabled={d > today}
                        onClick={() => setDay(d)}
                      >
                        <span>{dayLabel(d)}</span>
                      </button>
                    </li>
                  ))}
                </StaffList>
              </>
            )}

            {/* Step 4: that student's report for the day */}
            {student && day && (
              <>
                <h3 className="admin-subject-title">گزارش {dayLabel(day)}</h3>
                {reports === 'loading' && <p className="study-note">در حال بارگذاری…</p>}
                {reports === null && <p className="study-note">گزارش مطالعه در دسترس نیست. اتصال را بررسی کنید.</p>}
                {reports && reports !== 'loading' && (() => {
                  const r = reports[student.id];
                  const lines = r
                    ? Object.entries(r.hours)
                        .filter(([, h]) => h > 0)
                        .map(([id, h]) => `${SUBJECTS[id]?.name ?? id}: ${fa(h)} ساعت`)
                    : [];
                  return (
                    <ul className="study-student-list" aria-label={`گزارش ${student.fullName}`}>
                      <li className="study-student">
                        <div className="study-student-head">
                          <strong>{student.fullName}</strong>
                          <span className={`study-student-status ${r?.submitted ? 'ok' : 'miss'}`}>
                            {r?.submitted ? 'ارسال شد' : 'ارسال نشد'}
                          </span>
                        </div>
                        <span className="study-student-lines">
                          {!r?.submitted
                            ? 'گزارشی برای این روز ارسال نشده است.'
                            : lines.length === 0
                              ? 'امروز مطالعه نداشته است.'
                              : `${lines.join(' • ')} (جمع ${fa(totalHours(r))} ساعت)`}
                        </span>
                      </li>
                    </ul>
                  );
                })()}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
