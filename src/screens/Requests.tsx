import { useEffect, useMemo, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { snackbar } from '../components/overlays';
import { fetchStudentList } from '../lib/records';
import { faDateFull } from '../lib/format';
import {
  CATEGORY_LABEL,
  STATUS_LABEL,
  createRequest,
  fetchRequests,
  updateRequest,
  type RequestCategory,
  type RequestStatus,
  type SupportRequest,
} from '../lib/examsRequests';
import type { Route } from '../lib/router';
import '../styles/admin.css';
import '../styles/staff-forms.css';
import { IosBtn } from '../components/ui';
import { IosSelect } from '../components/IosSelect';
import { Combobox } from 'glisse';
import { isSafari } from '../lib/browser';
import { useDesignSystem } from '../ds';

const STATUSES: RequestStatus[] = ['new', 'in_progress', 'answered', 'closed'];
const CATEGORIES = Object.keys(CATEGORY_LABEL) as RequestCategory[];
const dateOf = (iso: string) => faDateFull(new Date(iso));

/** Student: submit a request and follow its status. */
export default function StudentRequests(_: { route: Route }) {
  const ios = useDesignSystem() === 'iphone';
  const [list, setList] = useState<SupportRequest[] | null>(null);
  const [category, setCategory] = useState<RequestCategory>('education');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => fetchRequests().then((l) => setList(l ?? []));
  useEffect(() => {
    load();
  }, []);

  const send = async () => {
    if (!body.trim()) return snackbar.show('متن درخواست را بنویسید.');
    setBusy(true);
    const ok = await createRequest(category, body);
    setBusy(false);
    if (!ok) return snackbar.show('ثبت درخواست انجام نشد. دوباره امتحان کنید.');
    setBody('');
    snackbar.show('درخواست ثبت شد');
    load();
  };

  return (
    <div className="screen">
      <TopAppBar back title="درخواست‌ها" subtitle="ثبت و پیگیری" />
      <div className="content narrow admin-page">
        <section className="staff-card" aria-label="درخواست جدید">
          <h2 className="staff-title">درخواست جدید</h2>
          <label className="staff-field">
            <span>موضوع</span>
            {ios && !isSafari() ? (
              <Combobox
                items={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
                value={category}
                onValueChange={(v) => v && setCategory(v as RequestCategory)}
                aria-label="موضوع"
              />
            ) : (
              <IosSelect className="lg-input" value={category} onChange={(e) => setCategory(e.target.value as RequestCategory)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </IosSelect>
            )}
          </label>
          <label className="staff-field">
            <span>متن درخواست</span>
            <textarea className="lg-input" rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          <div className="staff-actions">
            <IosBtn type="button" className="btn btn-filled" disabled={busy} onClick={send}>ارسال درخواست</IosBtn>
          </div>
        </section>

        <h2 className="staff-title" style={{ margin: '0 0 12px' }}>درخواست‌های من</h2>
        {list === null && <p className="staff-empty">در حال بارگذاری…</p>}
        {list && list.length === 0 && <p className="staff-empty">هنوز درخواستی ثبت نکرده‌اید.</p>}
        {list && list.length > 0 && (
          <ul className="staff-list" aria-label="درخواست‌های من">
            {list.map((r) => (
              <li key={r.id} className="staff-item">
                <span className="staff-meta">{CATEGORY_LABEL[r.category]} • {dateOf(r.createdAt)} • {STATUS_LABEL[r.status]}</span>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{r.body}</p>
                {r.staffReply && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}><strong>پاسخ مدرسه:</strong> {r.staffReply}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Admin and both deputies: list all requests, filter, change status and reply. */
export function StaffRequests(_: { route: Route }) {
  const [list, setList] = useState<SupportRequest[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<RequestStatus | 'all'>('all');
  const [drafts, setDrafts] = useState<Record<string, { status: RequestStatus; reply: string }>>({});

  const load = async () => {
    const [reqs, students] = await Promise.all([fetchRequests(), fetchStudentList(true)]);
    setList(reqs ?? []);
    setNames(Object.fromEntries((students ?? []).map((s) => [s.id, s.fullName])));
  };
  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => (list ?? []).filter((r) => filter === 'all' || r.status === filter), [list, filter]);
  const draftOf = (r: SupportRequest) => drafts[r.id] ?? { status: r.status, reply: r.staffReply };
  const setDraft = (r: SupportRequest, patch: Partial<{ status: RequestStatus; reply: string }>) =>
    setDrafts((d) => ({ ...d, [r.id]: { ...draftOf(r), ...patch } }));

  const save = async (r: SupportRequest) => {
    const d = draftOf(r);
    const ok = await updateRequest(r.id, d.status, d.reply);
    if (!ok) return snackbar.show('ذخیره انجام نشد.');
    snackbar.show('وضعیت ذخیره شد');
    setDrafts((all) => {
      const next = { ...all };
      delete next[r.id];
      return next;
    });
    load();
  };

  return (
    <div className="screen">
      <TopAppBar back title="درخواست‌ها" subtitle="بررسی و پاسخ" />
      <div className="content narrow admin-page">
        <div className="staff-tabs" role="tablist" aria-label="فیلتر وضعیت">
          <button type="button" className={`staff-tab${filter === 'all' ? ' on' : ''}`} onClick={() => setFilter('all')}>همه</button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`staff-tab${filter === s ? ' on' : ''}`} onClick={() => setFilter(s)}>{STATUS_LABEL[s]}</button>
          ))}
        </div>
        {list === null && <p className="staff-empty">در حال بارگذاری…</p>}
        {list && shown.length === 0 && <p className="staff-empty">درخواستی برای نمایش نیست.</p>}
        {list && shown.length > 0 && (
          <ul className="staff-list" aria-label="فهرست درخواست‌ها">
            {shown.map((r) => {
              const d = draftOf(r);
              return (
                <li key={r.id} className="staff-item">
                  <strong>{names[r.studentId] ?? 'دانش‌آموز'} — {CATEGORY_LABEL[r.category]}</strong>
                  <span className="staff-meta">{dateOf(r.createdAt)}</span>
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{r.body}</p>
                  <label className="staff-field">
                    <span>وضعیت</span>
                    <IosSelect className="lg-input" value={d.status} onChange={(e) => setDraft(r, { status: e.target.value as RequestStatus })}>
                      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                    </IosSelect>
                  </label>
                  <label className="staff-field">
                    <span>پاسخ به دانش‌آموز</span>
                    <textarea className="lg-input" rows={2} maxLength={2000} value={d.reply} onChange={(e) => setDraft(r, { reply: e.target.value })} />
                  </label>
                  <div className="staff-actions">
                    <IosBtn type="button" className="btn btn-sm" onClick={() => save(r)}>ذخیره</IosBtn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
