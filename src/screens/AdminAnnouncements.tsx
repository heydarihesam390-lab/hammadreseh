import { useState } from 'react';
import { TopAppBar } from '../components/shell';
import { snackbar } from '../components/overlays';
import { AnnounceForm } from './AdminHome';
import type { Announcement } from '../data/mock';
import { getAllAnnouncements, saveClassContent } from '../lib/classContent';
import { classLabel } from '../lib/classes';
import { fa } from '../lib/format';
import type { Route } from '../lib/router';
import '../styles/admin.css';
import '../styles/staff-forms.css';
import { IosBtn } from '../components/ui';

/** One section for announcements: write a new one, or review and edit the recorded ones. Admin and upbringing deputy. */
export default function AdminAnnouncements(_: { route: Route }) {
  const [tab, setTab] = useState<'write' | 'list'>('write');
  const [items, setItems] = useState<Announcement[]>(() => getAllAnnouncements());
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async (a: Announcement) => {
    if (!window.confirm(`«${a.title}» حذف شود؟`)) return;
    setBusy(true);
    const next = getAllAnnouncements().filter((x) => x.id !== a.id);
    const ok = await saveClassContent('announcements', next);
    setBusy(false);
    if (!ok) return snackbar.show('حذف انجام نشد. دوباره امتحان کنید.');
    setItems(next);
    snackbar.show('اطلاعیه حذف شد');
  };

  const startEdit = (a: Announcement) => {
    setEditing(a);
    setTab('write');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scope = (a: Announcement) => (a.classes?.length ? a.classes.map((c) => classLabel(c)).join('، ') : 'همهٔ کلاس‌ها');

  return (
    <div className="screen">
      <TopAppBar back title="اطلاعیه‌ها" subtitle={tab === 'write' ? (editing ? 'ویرایش' : 'نوشتن اطلاعیه') : 'اطلاعیه‌های ثبت‌شده'} />
      <div className="content narrow admin-page">
        <div className="staff-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'write'} className={`staff-tab${tab === 'write' ? ' on' : ''}`} onClick={() => { setEditing(null); setTab('write'); }}>
            {editing ? 'ویرایش اطلاعیه' : 'نوشتن'}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'list'} className={`staff-tab${tab === 'list' ? ' on' : ''}`} onClick={() => setTab('list')}>
            ثبت‌شده‌ها
          </button>
        </div>

        {tab === 'write' && (
          <AnnounceForm
            key={editing?.id ?? 'new'}
            initial={editing}
            onDone={() => {
              setEditing(null);
              setItems(getAllAnnouncements());
            }}
          />
        )}

        {tab === 'list' && (
          items.length === 0 ? (
            <p className="staff-empty">هنوز اطلاعیه‌ای ثبت نشده است.</p>
          ) : (
            <ul className="staff-list" aria-label="فهرست اطلاعیه‌ها">
              {items.map((a) => (
                <li key={a.id} className="staff-item">
                  <strong>{a.title}</strong>
                  <span className="staff-meta">{a.author} • {scope(a)} • {a.daysAgo === 0 ? 'امروز' : `${fa(a.daysAgo)} روز پیش`}</span>
                  <span className="staff-meta" style={{ whiteSpace: 'pre-wrap' }}>{a.summary}</span>
                  <div className="staff-actions">
                    <IosBtn type="button" className="btn btn-sm" disabled={busy} onClick={() => startEdit(a)}>ویرایش</IosBtn>
                    <IosBtn type="button" className="btn btn-sm" disabled={busy} onClick={() => remove(a)}>حذف</IosBtn>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </div>
  );
}
