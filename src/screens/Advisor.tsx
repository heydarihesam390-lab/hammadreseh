import { useEffect, useRef, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { AdvisorSettingsDialog } from '../components/AdvisorSettingsDialog';
import { IconButton } from '../components/ui';
import { Button as GlisseButton, Glass } from 'glisse';
import { GRADES, MY_POINTS, STUDENT } from '../data/mock';
import { SUBJECTS } from '../data/subjects';
import { getClient } from '../lib/auth';
import { useAdvisorConsent, loadAdvisorConsent } from '../lib/advisorConsent';
import { fetchMyStudyWeek, tehranDay, weekStartOf, type StudyWeek } from '../lib/studyReports';
import { useRole } from '../lib/role';
import { useDesignSystem } from '../ds';
import { ArrowRight, ArrowUp, BookOpen, GraduationCap, Mic, Plus, Settings, Star } from '../ds/icons';
import { useRouter, type Route } from '../lib/router';
import '../styles/advisor.css';
import { IosBtn } from '../components/ui';

/**
 * «مشاور هم‌مدرسه»: a chat with the student's own advisor. The app builds an anonymous summary
 * (weekly study hours per subject, grade averages, points) and sends it with each question to the
 * `student-advisor` Edge Function. The function checks the student's permission on the server.
 * Messages are kept for 30 days in advisor_messages (owner-only RLS) and are never sent to staff.
 */

type Msg = { id: number; role: 'assistant' | 'user'; text: string; pending?: boolean; error?: boolean };

const CAPABILITIES: { label: string; prompt: string; icon: typeof BookOpen }[] = [
  { label: 'پیشنهاد مطالعه برای این هفته', prompt: 'برای این هفته پیشنهاد مطالعه بده. بگو هر درس چند ساعت و در کدام روزها.', icon: BookOpen },
  { label: 'بررسی نمرات من', prompt: 'نمرات مرا بررسی کن و بگو روی کدام درس بیشتر کار کنم.', icon: GraduationCap },
  { label: 'کارهای دارای امتیاز مثبت', prompt: 'چه کارهایی در مدرسه می‌توانم انجام بدهم تا امتیاز مثبت بگیرم؟', icon: Star },
];

/** Anonymous summary: no name, no student code, no school identifiers. */
function buildSummary(week: StudyWeek | null): string {
  const lines: string[] = [];
  const hoursBySubject: Record<string, number> = {};
  let total = 0;
  if (week) {
    for (const day of Object.values(week)) {
      for (const [id, h] of Object.entries(day.hours)) {
        hoursBySubject[id] = (hoursBySubject[id] ?? 0) + h;
        total += h;
      }
    }
  }
  lines.push(`میزان مطالعهٔ این هفته: ${total} ساعت`);
  for (const [id, h] of Object.entries(hoursBySubject)) lines.push(`- ${SUBJECTS[id]?.name ?? id}: ${h} ساعت`);
  if (Object.keys(hoursBySubject).length === 0) lines.push('- ثبت مطالعه برای این هفته وجود ندارد.');

  lines.push('نمرات ثبت‌شده:');
  for (const g of GRADES) {
    if (g.items.length === 0) continue;
    const avg = g.items.reduce((a, x) => a + (x.score / x.max) * 20, 0) / g.items.length;
    lines.push(`- ${SUBJECTS[g.subjectId]?.name ?? g.subjectId}: میانگین ${avg.toFixed(1)} از ۲۰ (${g.items.length} نمره)`);
  }

  const points = MY_POINTS.reduce((a, p) => a + p.delta, 0);
  lines.push(`مجموع امتیازها: ${points}`);
  for (const p of MY_POINTS.slice(-5)) lines.push(`- ${p.reason} (${p.delta > 0 ? '+' : ''}${p.delta})`);
  return lines.join('\n');
}

/** Chat history is kept for 30 days, only for the student who wrote it (RLS on advisor_messages). */
const HISTORY_DAYS = 30;

async function loadHistory(): Promise<Msg[]> {
  const client = getClient();
  if (!client) return [];
  const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await client
    .from('advisor_messages')
    .select('id, role, body')
    .gte('created_at', since)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error || !data) return [];
  return data.map((r: { id: number; role: 'user' | 'assistant'; body: string }) => ({ id: -Number(r.id), role: r.role, text: r.body }));
}

async function saveExchange(question: string, answer: string): Promise<void> {
  const client = getClient();
  if (!client) return;
  const { error } = await client.from('advisor_messages').insert([
    { role: 'user', body: question.slice(0, 4000) },
    { role: 'assistant', body: answer.slice(0, 4000) },
  ]);
  if (error) console.warn('advisor history not saved');
}

async function clearHistory(): Promise<void> {
  const client = getClient();
  if (!client) return;
  await client.from('advisor_messages').delete().gte('id', 0);
}

/** Turns a failed Edge Function call into a short message the student can understand. */
async function explain(error: unknown, data: unknown): Promise<string> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    let body: { error?: string; status?: number; detail?: string } = {};
    try { body = await ctx.json(); } catch { /* not JSON */ }
    if (body.error === 'consent_required') return 'برای استفاده از مشاور، اجازهٔ دسترسی لازم است.';
    if (body.error === 'unauthorized') return 'نشست شما منقضی شده است. دوباره وارد شوید.';
    if (body.error === 'upstream_error') return `سرویس پاسخ نداد (کد ${body.status ?? '?'})${body.detail ? `: ${body.detail}` : ''}`;
    return `پیشنهاد دریافت نشد (کد ${ctx.status}${body.error ? `: ${body.error}` : ''}).`;
  }
  const d = data as { error?: string } | null;
  if (d?.error === 'consent_required') return 'برای استفاده از مشاور، اجازهٔ دسترسی لازم است.';
  return 'اتصال به سرویس مشاور برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.';
}

export default function AdvisorScreen(_: { route: Route }) {
  const role = useRole();
  const ds = useDesignSystem();
  const android = ds === 'android';
  const ios = ds === 'iphone';
  const { back: goBack } = useRouter();
  const consent = useAdvisorConsent();
  const allowed = consent?.decided === true && consent.allowed;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { void loadAdvisorConsent(); }, []);
  useEffect(() => {
    if (!allowed || role !== 'student') return;
    let cancelled = false;
    void loadHistory().then((rows) => {
      if (!cancelled && rows.length > 0) setMessages((m) => (m.length === 0 ? rows : m));
    });
    return () => { cancelled = true; };
  }, [allowed, role]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages]);

  if (role !== 'student') {
    return (
      <div className="screen">
        <TopAppBar back title="مشاور هم‌مدرسه" />
        <div className="content narrow" style={{ padding: 24 }}><p>این بخش فقط برای دانش‌آموزان است.</p></div>
      </div>
    );
  }

  const greeting: Msg = {
    id: 0,
    role: 'assistant',
    text: `سلام ${STUDENT.firstName}! من مشاور هم‌مدرسه هستم. دربارهٔ مطالعه، نمرات و امتیازهای خودتان می‌توانم کمک کنم. پیام‌های این گفتگو تا ۳۰ روز نگه داشته می‌شوند و فقط برای خود شما قابل مشاهده‌اند.`,
  };
  const consentNote: Msg | null = consent === null
    ? null
    : !consent.decided
      ? { id: -1, role: 'assistant', text: 'هنوز تصمیم نگرفته‌اید که مشاور به داده‌هایتان دسترسی داشته باشد. از «تنظیمات مشاور» در بالای صفحه می‌توانید تصمیم بگیرید.' }
      : !consent.allowed
        ? { id: -1, role: 'assistant', text: 'دسترسی مشاور برای شما بسته است. اگر بخواهید، از «تنظیمات مشاور» در بالای صفحه می‌توانید دوباره اجازه بدهید.' }
        : null;

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy || !allowed) return;
    const client = getClient();
    const userMsg: Msg = { id: nextId.current++, role: 'user', text: question };
    const waitId = nextId.current++;
    setMessages((m) => [...m, userMsg, { id: waitId, role: 'assistant', text: '', pending: true }]);
    setDraft('');
    setBusy(true);

    const replace = (patch: Partial<Msg>) =>
      setMessages((m) => m.map((x) => (x.id === waitId ? { ...x, pending: false, ...patch } : x)));

    try {
      if (!client) {
        replace({ text: 'اتصال برقرار نیست.', error: true });
        return;
      }
      const week = await fetchMyStudyWeek(weekStartOf(tehranDay()));
      const summary = buildSummary(week);
      const { data, error } = await client.functions.invoke<{ suggestion?: string }>('student-advisor', {
        body: { summary, message: question },
      });
      if (error || !data?.suggestion) {
        replace({ text: await explain(error, data), error: true });
        return;
      }
      replace({ text: data.suggestion });
      void saveExchange(question, data.suggestion);
    } catch {
      replace({ text: 'اتصال به سرویس مشاور برقرار نشد.', error: true });
    } finally {
      setBusy(false);
    }
  };

  if (android || ios) {
    const hasMessages = messages.length > 0;
    const skin = ios ? 'is-ios' : 'is-android';
    return (
      <div className={`screen advisor-screen ${skin}`}>
        <header className="gm-header">
          {ios ? (
            <GlisseButton type="button" className="ios-glass-btn" size="lg" aria-label="بازگشت" onClick={goBack} icon={<ArrowRight aria-hidden />} />
          ) : (
            <button type="button" className="gm-icon-btn" aria-label="بازگشت" onClick={goBack}>
              <ArrowRight aria-hidden />
            </button>
          )}
          <span className={ios ? 'ai-title-pill glass' : 'gm-title'}>مشاور هم‌مدرسه</span>
          {ios ? (
            <GlisseButton type="button" className="ios-glass-btn" size="lg" aria-label="تنظیمات مشاور" onClick={() => setSettingsOpen(true)} icon={<Settings aria-hidden />} />
          ) : (
            <button type="button" className="gm-icon-btn" aria-label="تنظیمات مشاور" onClick={() => setSettingsOpen(true)}>
              <Settings aria-hidden />
            </button>
          )}
        </header>

        <div className="advisor-chat">
          <div className="advisor-log" role="log" aria-live="polite">
            {!hasMessages && !ios && (
              <section className="gm-hero" aria-label="خوش‌آمد">
                <h2 className="gm-greeting">سلام، {STUDENT.firstName}</h2>
              </section>
            )}
            {consentNote && <Bubble msg={consentNote} plain />}
            {messages.map((m) => <Bubble key={m.id} msg={m} plain />)}
            <div ref={endRef} />
          </div>

          <div className={`advisor-dock ${skin}`}>
            {allowed && !hasMessages && (
              <ul className="gm-caps" aria-label="قابلیت‌های مشاور">
                {CAPABILITIES.map((c) => (
                  <li key={c.label}>
                    <button type="button" className="gm-cap" disabled={busy} onClick={() => send(c.prompt)}>
                      <c.icon aria-hidden />
                      <span>{c.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form className={ios ? 'advisor-capsule-form' : 'advisor-capsule'} onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
              {ios ? (
                <Glass className="advisor-capsule">
                  <GlisseButton type="button" variant="glass" size="lg" disabled aria-label="پیوست (به‌زودی)" icon={<Plus aria-hidden />} />
                  <input
                    className="advisor-capsule-input"
                    aria-label="پیام به مشاور"
                    placeholder={allowed ? 'از مشاور بپرسید' : 'برای گفتگو، اجازه را تنظیم کنید'}
                    value={draft}
                    disabled={!allowed || busy}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <GlisseButton type="button" variant="glass" size="lg" disabled aria-label="ورودی صوتی (به‌زودی)" icon={<Mic aria-hidden />} />
                  <GlisseButton
                    type="submit"
                    variant="filled"
                    size="lg"
                    aria-label="ارسال"
                    disabled={!allowed || busy || draft.trim() === ''}
                    icon={<ArrowUp aria-hidden />}
                  />
                </Glass>
              ) : (
                <>
                  <button type="button" className="gm-plus" disabled aria-label="پیوست (به‌زودی)">
                    <Plus aria-hidden />
                  </button>
                  <input
                    className="advisor-capsule-input"
                    aria-label="پیام به مشاور"
                    placeholder={allowed ? 'از مشاور بپرسید' : 'برای گفتگو، اجازه را تنظیم کنید'}
                    value={draft}
                    disabled={!allowed || busy}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <button type="button" className="gm-mic" disabled aria-label="ورودی صوتی (به‌زودی)">
                    <Mic aria-hidden />
                  </button>
                  <button
                    type="submit"
                    className="advisor-send"
                    aria-label="ارسال"
                    disabled={!allowed || busy || draft.trim() === ''}
                  >
                    <ArrowUp aria-hidden />
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
        <AdvisorSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} onClear={() => { setMessages([]); void clearHistory(); }} />
      </div>
    );
  }

  return (
    <div className="screen advisor-screen">
      <TopAppBar
        back
        title="مشاور هم‌مدرسه"
        actions={<IconButton icon={Settings} label="تنظیمات مشاور" onClick={() => setSettingsOpen(true)} />}
      />
      <div className="advisor-chat">
        <div className="advisor-log" role="log" aria-live="polite">
          <Bubble msg={greeting} />
          {consentNote && <Bubble msg={consentNote} />}
          {messages.map((m) => <Bubble key={m.id} msg={m} />)}
          <div ref={endRef} />
        </div>

        <div className="advisor-dock">
          {allowed && (
            <div className="advisor-caps" aria-label="قابلیت‌ها">
              <span className="advisor-caps-title">قابلیت‌ها</span>
              <div className="advisor-caps-list">
                {CAPABILITIES.map((c) => (
                  <button key={c.label} type="button" className="advisor-cap ripple" disabled={busy} onClick={() => send(c.prompt)}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            className="advisor-composer"
            onSubmit={(e) => { e.preventDefault(); void send(draft); }}
          >
            <input
              className="advisor-input"
              aria-label="پیام به مشاور"
              placeholder={allowed ? 'پیامتان را بنویسید…' : 'برای گفتگو، اجازه را تنظیم کنید'}
              value={draft}
              disabled={!allowed || busy}
              onChange={(e) => setDraft(e.target.value)}
            />
            <IosBtn type="submit" className="btn btn-filled ripple" disabled={!allowed || busy || draft.trim() === ''}>
              ارسال
            </IosBtn>
          </form>
        </div>
      </div>
      <AdvisorSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} onClear={() => { setMessages([]); void clearHistory(); }} />
    </div>
  );
}

function Bubble({ msg, plain = false }: { msg: Msg; plain?: boolean }) {
  const cls = plain && msg.role === 'assistant' ? 'advisor-plain' : 'advisor-bubble';
  return (
    <div className={`advisor-row ${msg.role === 'user' ? 'me' : 'bot'}`}>
      <div className={`${cls} ${msg.error ? 'error' : ''}`}>
        {msg.pending ? <span className="advisor-typing" aria-label="در حال پاسخ">…</span> : <span style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</span>}
      </div>
    </div>
  );
}
