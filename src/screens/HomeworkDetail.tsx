import { GlassTextarea } from '../components/GlassField';
import { IosMenu } from '../components/IosMenu';
import { useDsMeta } from '../ds';
import { useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { EllipsisVertical, CalendarClock, CalendarPlus, UserRound, FileText, ImageIcon, Download, Check, Undo2, Trash2, SearchX, Flag, Eye } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { BottomSheet, Dialog, Menu, snackbar } from '../components/overlays';
import { EmptyState, IconButton, Ring, Shape, SubjectTile } from '../components/ui';
import { subject, subjectVars } from '../data/subjects';
import { STUDENT, type Attachment } from '../data/mock';
import { useNow } from '../lib/clock';
import { useHomework } from '../lib/selectors';
import { fa, faDateFull, faRelativeDay, faTime, WEEKDAYS, schoolDayIndex } from '../lib/format';
import { haptic, setData, useStore } from '../lib/store';
import { useRouter, type Route } from '../lib/router';
import { PRIORITY_LABEL } from './Homework';
import { useMotionProfile } from '../ds/motion';
import { IosBtn } from '../components/ui';

export default function HomeworkDetail({ route }: { route: Route }) {
  const mp = useMotionProfile();
  const id = route.params.id;
  const h = useHomework().find((x) => x.id === id);
  const now = useNow();
  const { back } = useRouter();
  const note = useStore((s) => s.data.homeworkNotes[id] ?? '');
  const [menu, setMenu] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);

  if (!h) {
    return (
      <div className="screen">
        <TopAppBar back title="تکلیف" />
        <EmptyState icon={SearchX} title="این تکلیف پیدا نشد" body="ممکن است حذف شده باشد یا نشانی آن اشتباه باشد." action={<IosBtn className="btn btn-tonal ripple" onClick={back}>بازگشت</IosBtn>} />
      </div>
    );
  }

  const s = subject(h.subjectId);
  const assigned = new Date(now);
  assigned.setDate(assigned.getDate() + h.assignedOffset);
  const stepsDone = h.stepsDone;

  const setDone = (v: boolean) => {
    setData((d) => ({ homeworkDone: { ...d.homeworkDone, [h.id]: v } }));
    haptic(v ? 16 : 6);
    if (v) {
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 1400);
    }
  };
  const toggleStep = (i: number) => {
    const next = stepsDone.includes(i) ? stepsDone.filter((x) => x !== i) : [...stepsDone, i];
    setData((d) => ({ homeworkSteps: { ...d.homeworkSteps, [h.id]: next } }));
    haptic(6);
    if (next.length === h.steps.length && !h.done) {
      snackbar.show('همهٔ مراحل کامل شد. تکلیف را انجام‌شده علامت بزنید؟', { label: 'علامت بزن', onClick: () => setDone(true) }, 6000);
    }
  };

  const ios = useDsMeta().family === 'apple';
  const menuItems = [
    h.done
      ? { label: 'علامت انجام‌نشده', icon: Undo2, onSelect: () => setDone(false) }
      : { label: 'علامت انجام‌شده', icon: Check, onSelect: () => setDone(true) },
    ...(h.personal ? [{ label: 'حذف یادآور', icon: Trash2, onSelect: () => setConfirmDelete(true) }] : []),
  ];

  return (
    <div className="screen hw-detail" style={subjectVars(s.id)}>
      <TopAppBar
        back
        title={s.name}
        actions={ios ? <IosMenu label="گزینه‌های تکلیف" items={menuItems} /> : <IconButton ref={menuBtn} icon={EllipsisVertical} label="گزینه‌های بیشتر" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(true)} />}
      />
      {!ios && <Menu open={menu} onClose={() => setMenu(false)} anchor={menuBtn} items={menuItems} label="گزینه‌های تکلیف" />}

      <div className="content narrow">
        <header className="hwd-hero">
          <div className="hwd-subject">
            <SubjectTile id={s.id} size="lg" />
            <div>
              <p className="t-title-s">{s.name}</p>
              <p className="t-body-s hwd-teacher">{h.personal ? 'یادآور شخصی' : s.teacher}</p>
            </div>
          </div>
          <h1 className="hwd-title">{h.title}</h1>
          <div className="hwd-tags">
            {h.done ? (
              <span className="tag tag-success"><Check aria-hidden />انجام شد</span>
            ) : h.dueOffset < 0 ? (
              <span className="tag tag-error">مهلت گذشته</span>
            ) : (
              <span className={`tag ${h.dueOffset === 0 ? 'tag-warning' : ''}`}>
                <CalendarClock aria-hidden />
                {faRelativeDay(h.due, now)} • {faTime(h.dueTime)}
              </span>
            )}
            {h.priority === 'high' && !h.done && (
              <span className="tag tag-error"><Flag aria-hidden />{PRIORITY_LABEL.high}</span>
            )}
          </div>
        </header>

        <div className="list-group hwd-facts">
          <div className="list-item">
            <span className="li-leading"><CalendarClock aria-hidden /></span>
            <span className="li-text">
              <span className="li-overline">مهلت تحویل</span>
              <span className="li-headline">{WEEKDAYS[schoolDayIndex(h.due)]} {faDateFull(h.due)} • ساعت {faTime(h.dueTime)}</span>
            </span>
          </div>
          {!h.personal && (
            <>
              <div className="list-item">
                <span className="li-leading"><CalendarPlus aria-hidden /></span>
                <span className="li-text">
                  <span className="li-overline">تاریخ ارائه</span>
                  <span className="li-headline">{faRelativeDay(assigned, now)} • {faDateFull(assigned)}</span>
                </span>
              </div>
              <div className="list-item">
                <span className="li-leading"><UserRound aria-hidden /></span>
                <span className="li-text">
                  <span className="li-overline">دبیر</span>
                  <span className="li-headline">{s.teacher}</span>
                </span>
              </div>
            </>
          )}
        </div>

        <section className="hwd-section">
          <h2 className="t-title-m">شرح تکلیف</h2>
          <p className="t-body-l hwd-desc">{h.description}</p>
        </section>

        {h.steps.length > 0 && (
          <section className="hwd-section">
            <div className="hwd-steps-head">
              <h2 className="t-title-m">مراحل انجام</h2>
              <Ring value={stepsDone.length / h.steps.length} size={40} stroke={4} color="var(--subj-accent)" track="var(--md-sys-surface-container-highest)" label={`${fa(stepsDone.length)} از ${fa(h.steps.length)} مرحله`}>
                <span className="t-label-s num">{fa(stepsDone.length)}/{fa(h.steps.length)}</span>
              </Ring>
            </div>
            <ul className="list-group">
              {h.steps.map((st, i) => {
                const on = stepsDone.includes(i);
                return (
                  <li key={i}>
                    <button type="button" role="checkbox" aria-checked={on} className={`list-item step ripple ${on ? 'on' : ''}`} onClick={() => toggleStep(i)}>
                      <span className="step-box" aria-hidden>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                      <span className="li-text"><span className="li-headline">{st}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {h.attachment && (
          <section className="hwd-section">
            <h2 className="t-title-m">پیوست</h2>
            <button type="button" className="attach ripple" onClick={() => setPreview(true)}>
              <AttachThumb a={h.attachment} />
              <span className="attach-text">
                <bdi className="t-title-s">{h.attachment.name}</bdi>
                <span className="t-body-s muted">
                  {h.attachment.size}
                  {h.attachment.pages ? ` • ${fa(h.attachment.pages)} صفحه` : ''}
                </span>
              </span>
              <span className="attach-action t-label-l"><Eye aria-hidden size={18} />مشاهده</span>
            </button>
          </section>
        )}

        <section className="hwd-section">
          <h2 className="t-title-m">یادداشت من</h2>
          <div className="field note-field">
            <label htmlFor="hw-note">فقط برای خودتان • خودکار ذخیره می‌شود</label>
            <GlassTextarea
              id="hw-note"
              rows={3}
              value={note}
              placeholder="سؤال‌هایی که باید از معلم بپرسم…"
              onChange={(e) => setData((d) => ({ homeworkNotes: { ...d.homeworkNotes, [h.id]: e.target.value } }))}
            />
          </div>
        </section>
      </div>

      <div className="hwd-bar">
        <div className="content narrow hwd-bar-inner">
          <AnimatePresence mode="wait" initial={false}>
            {h.done ? (
              <m.div key="done" className="hwd-done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                <span className="hwd-done-badge">
                  <Shape iosTile kind="cookie9" size={44} fill="var(--md-sys-tertiary)">
                    <m.span initial={celebrate ? { scale: 0, rotate: mp.playful ? -40 : 0 } : false} animate={{ scale: 1, rotate: 0 }} transition={mp.spring(500, 18)} style={{ display: 'grid' }}>
                      <Check aria-hidden size={22} strokeWidth={3} style={{ color: 'var(--md-sys-on-tertiary)' }} />
                    </m.span>
                  </Shape>
                  <span>
                    <span className="t-title-s">انجام‌شده علامت خورد</span>
                    <span className="t-body-s muted">فقط روی همین دستگاه • تحویل طبق روال کلاس</span>
                  </span>
                </span>
                <IosBtn type="button" className="btn btn-outlined ripple" onClick={() => setDone(false)}>
                  <Undo2 aria-hidden />
                  برگرداندن
                </IosBtn>
              </m.div>
            ) : (
              <m.div key="todo" className="hwd-todo" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                <IosBtn type="button" className="btn btn-filled btn-lg btn-block ripple" onClick={() => setDone(true)}>
                  <Check aria-hidden />
                  علامت‌گذاری به‌عنوان انجام‌شده
                </IosBtn>
                <p className="t-body-s muted">وضعیت فقط روی این دستگاه ذخیره می‌شود و چیزی برای معلم ارسال نمی‌شود.</p>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {h.attachment && <AttachmentPreview open={preview} onClose={() => setPreview(false)} a={h.attachment} subjectId={s.id} title={h.title} />}

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        icon={Trash2}
        title="یادآور حذف شود؟"
        actions={
          <>
            <IosBtn type="button" className="btn btn-text ripple" onClick={() => setConfirmDelete(false)}>انصراف</IosBtn>
            <IosBtn
              type="button"
              className="btn btn-text ripple"
              onClick={() => {
                setConfirmDelete(false);
                setData((d) => ({ personalTasks: d.personalTasks.filter((t) => t.id !== h.id) }));
                snackbar.show('یادآور حذف شد.');
                back();
              }}
            >
              حذف
            </IosBtn>
          </>
        }
      >
        <p>«{h.title}» از این دستگاه حذف می‌شود.</p>
      </Dialog>
    </div>
  );
}

function AttachThumb({ a }: { a: Attachment }) {
  const Icon = a.kind === 'image' ? ImageIcon : FileText;
  return (
    <span className={`attach-thumb ${a.kind}`} aria-hidden>
      <Icon size={22} />
      <span className="t-label-s">{a.kind === 'pdf' ? 'PDF' : a.kind === 'image' ? 'JPG' : 'DOC'}</span>
    </span>
  );
}

function AttachmentPreview({ open, onClose, a, subjectId, title }: { open: boolean; onClose: () => void; a: Attachment; subjectId: string; title: string }) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="پیش‌نمایش پیوست"
      footer={
        <div className="sheet-footer">
          <p className="t-body-s muted sheet-footer-note">نمونهٔ نمایشی • فایل واقعی در این نسخه وجود ندارد.</p>
          <IosBtn type="button" className="btn btn-tonal ripple" disabled>
            <Download aria-hidden />
            دریافت
          </IosBtn>
        </div>
      }
    >
      <div className="preview-frame" style={subjectVars(subjectId)}>
        {a.kind === 'image' ? <AtomFigure /> : <WorksheetPage title={title} name={a.name} lines={a.sheet ?? []} />}
      </div>
    </BottomSheet>
  );
}

function WorksheetPage({ title, name, lines }: { title: string; name: string; lines: [string, string, string][] }) {
  return (
    <div className="paper">
      <div className="paper-head">
        <span className="t-label-s">{STUDENT.school} • {STUDENT.grade}</span>
        <bdi className="t-label-s">{name}</bdi>
      </div>
      <h3 className="t-title-m">{title}</h3>
      <ol className="paper-list">
        {lines.map(([pre, math, post], i) => (
          <li key={i}>
            <span className="num">{fa(i + 1)}.</span>
            <span>
              {pre}
              <bdi className="ltr math">{math}</bdi>
              {post}
            </span>
          </li>
        ))}
      </ol>
      <div className="paper-lines" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => <span key={i} />)}
      </div>
    </div>
  );
}

function AtomFigure() {
  // Bohr model of oxygen (2, 6) next to carbon (2, 4) — a simple, honest sample image.
  const atom = (cx: number, shells: number[], label: string, sym: string) => (
    <g>
      {shells.map((n, si) => {
        const r = 26 + si * 22;
        return (
          <g key={si}>
            <circle cx={cx} cy={96} r={r} fill="none" stroke="var(--subj-accent)" strokeWidth="1.6" opacity={0.7} />
            {Array.from({ length: n }, (_, k) => {
              const a = (k / n) * Math.PI * 2 - Math.PI / 2 + si * 0.4;
              return <circle key={k} cx={cx + r * Math.cos(a)} cy={96 + r * Math.sin(a)} r="5" fill="var(--subj-accent)" />;
            })}
          </g>
        );
      })}
      <circle cx={cx} cy={96} r="15" fill="var(--subj)" stroke="var(--subj-accent)" strokeWidth="2" />
      <text x={cx} y={101} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--on-subj)" direction="ltr">{sym}</text>
      <text x={cx} y={184} textAnchor="middle" fontSize="12" fill="var(--md-sys-on-surface)">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 320 200" className="neuron" role="img" aria-label="مدل اتمی بور برای کربن با دو و چهار الکترون و اکسیژن با دو و شش الکترون">
      <rect width="320" height="200" rx="16" fill="var(--md-sys-surface-container-lowest)" />
      {atom(84, [2, 4], 'کربن • ۲ و ۴', 'C')}
      {atom(236, [2, 6], 'اکسیژن • ۲ و ۶', 'O')}
    </svg>
  );
}
