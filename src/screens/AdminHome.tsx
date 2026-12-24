import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { GlassInput, GlassTextarea } from '../components/GlassField';
import { Dialog, snackbar } from '../components/overlays';
import { getClient } from '../lib/auth';
import type { Announcement } from '../data/mock';
import { getAllAnnouncements, saveClassContent } from '../lib/classContent';
import { CLASS_GROUPS } from '../lib/classes';
import { BookOpen, BookOpenCheck, CalendarDays, ChartColumn, ClipboardCheck, GraduationCap, Mail, Medal, Megaphone, MessageCircle, NotebookPen, Users } from '../ds/icons';
import { useRouter } from '../lib/router';
import { useDeputyKind, useFullAccess, type Role } from '../lib/role';
import { IosBtn } from '../components/ui';
import { IosCheckbox } from '../components/IosCheckbox';

/** Home screen tools for staff. Admin: everything. Teacher: only their own subject's students and homework. */
export function AdminHome({ role }: { role: Role }) {
  const { navigate } = useRouter();
  const [dialog, setDialog] = useState<'announce' | 'message' | null>(null);
  const deputyKind = useDeputyKind();
  // The educational deputy gets the admin's home (same tools as the admin).
  const isAdmin = useFullAccess();
  const canMonitorStudy = isAdmin || (role === 'deputy' && deputyKind === 'upbringing');
  if (role === 'deputy' && !isAdmin) {
    const upbringing = deputyKind === 'upbringing';
    return (
      <section className="admin-home" aria-label="ابزار معاون" style={{ gridColumn: '1 / -1' }}>
        <h2 className="t-title-m" style={{ margin: '4px 0 8px' }}>ابزار معاون</h2>
        <div className="admin-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
          <AdminCard title="مشخصات دانش‌آموزان" icon={Users} sub="اطلاعات کامل و افزودن" onClick={() => navigate('/staff/profiles')} />
          {deputyKind === 'education' && <AdminCard title="نمره‌دهی" icon={BookOpenCheck} sub="مشاهدهٔ نمره‌ها" onClick={() => navigate('/deputy/grades')} />}
          {upbringing && <AdminCard title="امتیازدهی" icon={Medal} sub="ثبت امتیاز انضباطی" onClick={() => navigate('/deputy/points')} />}
          <AdminCard title="غیبت‌ها" icon={ClipboardCheck} sub="حضور و غیاب" onClick={() => navigate('/deputy/attendance')} />
          {canMonitorStudy && <AdminCard title="گزارش مطالعه" icon={BookOpen} sub="بر حسب کلاس و روز" onClick={() => navigate('/study-monitor')} />}
          {upbringing && <AdminCard title="پیام به کلاس‌ها" icon={MessageCircle} sub="پیام عمومی" onClick={() => setDialog('message')} />}
          <AdminCard title="برنامه امتحانی" icon={GraduationCap} sub="ثبت و مشاهدهٔ برنامه" onClick={() => navigate('/admin/exams')} />
          <AdminCard title="درخواست‌ها" icon={Mail} sub="بررسی و پاسخ" onClick={() => navigate('/admin/requests')} />
          {upbringing && <AdminCard title="اطلاعیه‌ها" icon={Megaphone} sub="نوشتن و ویرایش" onClick={() => navigate('/admin/announcements')} />}
          {upbringing && <AdminCard title="مدیریت تکلیف" icon={NotebookPen} sub="ثبت و ویرایش" onClick={() => navigate('/admin/homework')} />}
          {deputyKind === 'education' && <AdminCard title="برنامهٔ هفتگی" icon={CalendarDays} sub="ویرایش" onClick={() => navigate('/schedule/edit')} />}
          {upbringing && (
            <section className="card status-entry" aria-label="وضعیت دانش‌آموزان">
              <h2 className="t-title-m">وضعیت دانش‌آموز</h2>
              <p className="muted">انضباطی دانش‌آموزان</p>
              <IosBtn type="button" className="btn btn-filled ripple" onClick={() => navigate('/admin/students')}>
                نمایش دانش‌آموزان
              </IosBtn>
            </section>
          )}
        </div>
        {upbringing && <ClassMessageDialog open={dialog === 'message'} onClose={() => setDialog(null)} />}
      </section>
    );
  }

  return (
    <section className="admin-home" aria-label={isAdmin ? 'ابزار مدیر' : 'ابزار معلم'} style={{ gridColumn: '1 / -1' }}>
      <h2 className="t-title-m" style={{ margin: '4px 0 8px' }}>{isAdmin ? 'ابزار مدیر' : 'ابزار معلم'}</h2>
      <div className="admin-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
        {isAdmin && <AdminCard title="برنامه امتحانی" icon={GraduationCap} sub="ثبت و مشاهدهٔ برنامه" onClick={() => navigate('/admin/exams')} />}
        {isAdmin && <AdminCard title="درخواست‌ها" icon={Mail} sub="بررسی و پاسخ" onClick={() => navigate('/admin/requests')} />}
        {isAdmin && <AdminCard title="گزارش کلاس" icon={ChartColumn} sub="چاپ معدل کلاس" onClick={() => navigate('/admin/class-report')} />}
        {isAdmin && <AdminCard title="مشخصات دانش‌آموزان" icon={Users} sub="اطلاعات کامل و افزودن" onClick={() => navigate('/staff/profiles')} />}
        <AdminCard title="نمره‌دهی" icon={BookOpenCheck} sub={isAdmin ? 'همهٔ دانش‌آموزان' : 'درس من'} onClick={() => navigate('/admin/grades')} />
        <AdminCard title="امتیازدهی" icon={Medal} sub={isAdmin ? 'همهٔ دانش‌آموزان' : 'درس من'} onClick={() => navigate('/admin/points')} />
        {!isAdmin && <AdminCard title="تکالیف" icon={NotebookPen} sub={isAdmin ? 'ثبت و ویرایش' : 'ثبت و ویرایش درس من'} onClick={() => navigate('/admin/homework')} />}
        <AdminCard title="حضور و غیاب" icon={ClipboardCheck} sub="ثبت تاخیر و غیبت" onClick={() => navigate('/staff/attendance')} />
        {canMonitorStudy && <AdminCard title="گزارش مطالعه" icon={BookOpen} sub="بر حسب کلاس و روز" onClick={() => navigate('/study-monitor')} />}
        {isAdmin && <AdminCard title="اطلاعیه‌ها" icon={Megaphone} sub="نوشتن و ویرایش" onClick={() => navigate('/admin/announcements')} />}
        {canMonitorStudy && <AdminCard title="برنامهٔ هفتگی" icon={CalendarDays} sub="ویرایش" onClick={() => navigate('/schedule/edit')} />}
        {isAdmin && (
          <section className="card status-entry" aria-label="وضعیت دانش‌آموزان">
            <h2 className="t-title-m">وضعیت دانش‌آموز</h2>
            <p className="muted">انضباطی و تحصیلی همهٔ دانش‌آموزان</p>
            <IosBtn type="button" className="btn btn-filled ripple" onClick={() => navigate('/admin/students')}>
              نمایش دانش‌آموزان
            </IosBtn>
          </section>
        )}
      </div>
    </section>
  );
}

/**
 * One staff tool tile. The icon comes from ds/icons, so each design system shows its own symbol set.
 * Every tile has the same size (set in styles/admin.css); the icon sits beside the title.
 */
function AdminCard({ title, sub, onClick, icon: Icon }: { title: string; sub: string; onClick: () => void; icon: LucideIcon }) {
  return (
    <button type="button" className="card ripple admin-pill" onClick={onClick} style={{ textAlign: "start", cursor: "pointer", display: 'flex', alignItems: 'center', gap: 12 }}>
      <Icon size={24} strokeWidth={2} aria-hidden="true" style={{ flex: 'none' }} />
      <span style={{ display: 'block', minWidth: 0 }}>
        <span className="t-title-s" style={{ display: 'block' }}>{title}</span>
        <span className="t-body-s muted" style={{ display: 'block' }}>{sub}</span>
      </span>
    </button>
  );
}

export function AnnounceForm({ onDone, author = 'مدیر مدرسه', initial = null }: { onDone: () => void; author?: string; initial?: Announcement | null }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial ? initial.body.join('\n') : '');
  const [busy, setBusy] = useState(false);
  const [allClasses, setAllClasses] = useState(!initial?.classes?.length);
  const [picked, setPicked] = useState<string[]>(initial?.classes ?? []);
  const toggleClass = (code: string) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]));

  const publish = async () => {
    const t = title.trim();
    const paragraphs = body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    if (!t || paragraphs.length === 0) return snackbar.show('عنوان و متن اطلاعیه را وارد کنید.');
    if (!allClasses && picked.length === 0) return snackbar.show('حداقل یک کلاس را انتخاب کنید.');
    setBusy(true);
    const item: Announcement = {
      id: initial?.id ?? `ann-${Date.now()}`,
      title: t,
      summary: paragraphs[0].slice(0, 120),
      body: paragraphs,
      tag: 'اطلاعیه',
      tone: 'primary',
      daysAgo: initial?.daysAgo ?? 0,
      author,
      unreadByDefault: true,
      ...(allClasses ? {} : { classes: CLASS_GROUPS.flatMap((g) => g.codes).filter((c) => picked.includes(c)) }),
    };
    const current = getAllAnnouncements();
    const next = initial ? current.map((a) => (a.id === initial.id ? item : a)) : [item, ...current];
    const ok = await saveClassContent('announcements', next);
    setBusy(false);
    if (!ok) return snackbar.show('انتشار انجام نشد. دوباره امتحان کنید.');
    setTitle('');
    setBody('');
    setAllClasses(true);
    setPicked([]);
    onDone();
    snackbar.show('اطلاعیه منتشر شد');
    window.setTimeout(() => window.location.reload(), 600);
  };

  return (
    <div className="staff-card">
      <h2 className="staff-title">{initial ? 'ویرایش اطلاعیه' : 'نوشتن اطلاعیه'}</h2>
      <div className="lg-form">
        <div>
          <label htmlFor="ann-title">عنوان</label>
          <GlassInput id="ann-title" className="lg-input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <fieldset className="ann-classes">
          <legend>برای کدام کلاس‌ها؟</legend>
          <label className="ann-check">
            <IosCheckbox checked={allClasses} onChange={(e) => setAllClasses(e.target.checked)} />
            <span>همهٔ کلاس‌ها</span>
          </label>
          {!allClasses && CLASS_GROUPS.map((g) => (
            <div key={g.grade} className="ann-grade">
              <span className="muted">پایهٔ {g.grade}</span>
              {g.codes.map((code) => (
                <label key={code} className="ann-check">
                  <IosCheckbox checked={picked.includes(code)} onChange={() => toggleClass(code)} />
                  <span>کلاس {code}</span>
                </label>
              ))}
            </div>
          ))}
        </fieldset>
        <div>
          <label htmlFor="ann-body">متن (هر خط یک پاراگراف)</label>
          <GlassTextarea id="ann-body" className="lg-input" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
      </div>
      <IosBtn type="button" className="btn btn-filled ripple" disabled={busy} onClick={publish}>انتشار</IosBtn>
    </div>
  );
}

/** Class message (upbringing deputy): a general message in the messages table (user_id empty = for the class). */
export function ClassMessageDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const text = body.trim();
    if (!text) return snackbar.show('متن پیام را بنویسید.');
    const client = getClient();
    if (!client) return snackbar.show('اتصال برقرار نیست.');
    setBusy(true);
    const { error } = await client.from('messages').insert({ body: text, user_id: null });
    setBusy(false);
    if (error) return snackbar.show(`ارسال انجام نشد: ${error.message}`, undefined, 6000);
    setBody('');
    onClose();
    snackbar.show('پیام ارسال شد.');
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="پیام به کلاس‌ها"
      actions={<IosBtn type="button" className="btn btn-filled ripple" disabled={busy} onClick={send}>ارسال</IosBtn>}
    >
      <label className="admin-field">
        <span>متن پیام</span>
        <GlassTextarea className="lg-input" rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
    </Dialog>
  );
}
