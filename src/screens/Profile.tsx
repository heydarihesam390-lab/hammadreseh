import { WinTip } from '../components/ui';
import { useState } from 'react';
import { GlassTile } from '../components/ui';
import { SunMoon, Sun, Moon, Check, School, UserRound, HeartHandshake, CalendarRange, BookOpenCheck, Megaphone, BellRing, MoonStar, Vibrate, Download, Info, RotateCcw, Type, Sparkles, Smartphone, ChevronLeft } from '../ds/icons';
import { TopAppBar } from '../components/shell';
import { Dialog, snackbar } from '../components/overlays';
import { CopyrightDialog } from './CopyrightDialog';
import { useAdvisorConsent } from '../lib/advisorConsent';
import { AboutDialog } from './AboutDialog';
import { WinSelect } from '../components/WinSelect';
import { AccountCard } from './AccountCard';
import { useRole } from '../lib/role';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { isNativeApp, refreshNotifications, requestNotificationAccess } from '../lib/notifications';
import { isStudentNow } from '../lib/studentSession';
import { Copyright } from 'lucide-react';
import { ButtonGroup, Shape, Switch } from '../components/ui';
import { STUDENT } from '../data/mock';
import { setPrefs, resetDemoData, usePrefs, useData, type Accent, type ThemePref } from '../lib/store';
import { AvatarPicker } from '../components/AvatarPicker';
import { promptInstall, useInstallState, isStandalone } from '../lib/pwa';
import { fa } from '../lib/format';
import type { Route } from '../lib/router';
import { useDesignSystem, useDsMeta } from '../ds';
import { DesignSystemPicker } from '../ds/DesignSystemPicker';
import { GlassTintSlider } from '../ds/GlassTintSlider';
import { IosBtn } from '../components/ui';

const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'indigo', label: 'آبی نیلی', color: '#7f8ff0' },
  { id: 'blue', label: 'آبی آسمانی', color: '#4c9be8' },
  { id: 'cyan', label: 'فیروزه‌ای', color: '#2bb5c8' },
  { id: 'teal', label: 'سبزآبی', color: '#3fb3a3' },
  { id: 'green', label: 'سبز', color: '#5aa85c' },
  { id: 'lime', label: 'سبز زیتونی', color: '#8f9d35' },
  { id: 'amber', label: 'کهربایی', color: '#d9a21b' },
  { id: 'orange', label: 'نارنجی', color: '#e5813f' },
  { id: 'brown', label: 'قهوه‌ای', color: '#a07560' },
  { id: 'rose', label: 'رز', color: '#d97a99' },
  { id: 'magenta', label: 'ارغوانی', color: '#c061c4' },
  { id: 'violet', label: 'بنفش', color: '#9a7ae0' },
  { id: 'slate', label: 'خاکستری', color: '#7d8597' },
];

export function ProfileScreen(_: { route: Route }) {
  const prefs = usePrefs();
  const install = useInstallState();
  const { family } = useDsMeta();
  const ds = useDesignSystem();
  const avatar = useData().avatar;
  const role = useRole();
  const signedIn = useAuth().status === 'signed-in';
  const { navigate } = useRouter();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const isNative = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  const installHint =
    family === 'apple'
      ? 'در Safari دکمهٔ اشتراک‌گذاری و سپس «افزودن به صفحهٔ اصلی» را بزنید'
      : family === 'windows'
        ? 'در Edge یا Chrome، نماد نصب در نوار نشانی یا گزینهٔ «نصب هم‌مدرسه» در منوی مرورگر را بزنید'
        : 'در Chrome اندروید از منوی ⋮ گزینهٔ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزنید';
  const [about, setAbout] = useState(false);
  const [copyright, setCopyright] = useState(false);
  const advisorConsent = useAdvisorConsent();
  const advisorStatus = advisorConsent === null ? 'در حال بررسی' : !advisorConsent.decided ? 'هنوز تصمیم نگرفته‌اید' : advisorConsent.allowed ? 'فعال است' : 'غیرفعال است';
  const [reset, setReset] = useState(false);

  const [notifyNote, setNotifyNote] = useState<string | null>(null);
  const notify = (k: keyof typeof prefs.notify) => async (v: boolean) => {
    if (v && isNativeApp()) {
      const granted = await requestNotificationAccess();
      if (!granted) {
        setNotifyNote('برای دریافت یادآوری، اجازهٔ اعلان را در تنظیمات اندروید برای هم‌مدرسه فعال کنید.');
        return;
      }
    }
    setNotifyNote(null);
    setPrefs((p) => ({ notify: { ...p.notify, [k]: v } }));
    void refreshNotifications(isStudentNow());
  };

  return (
    <div className="screen profile">
      <TopAppBar title="حساب کاربری" />
      <div className="content narrow">
        <section className="profile-hero" aria-label="مشخصات دانش‌آموز" data-student-only>
          {ds === 'iphone' ? (
            <GlassTile
              type="button"
              className="profile-avatar-btn ripple"
              onClick={() => setAvatarOpen(true)}
              aria-label="تغییر آواتار"
            >
              {avatar ? (
                <img className="profile-photo" src={avatar.value} alt="" />
              ) : (
                <Shape kind="cookie12" size={112} fill="var(--md-sys-primary-container)" className="profile-avatar">
                  <span className="profile-initials">{STUDENT.initials}</span>
                </Shape>
              )}
            </GlassTile>
          ) : avatar ? (
            <img className="profile-photo" src={avatar.value} alt="" />
          ) : (
            <Shape kind="cookie12" size={112} fill="var(--md-sys-primary-container)" className="profile-avatar">
              <span className="profile-initials">{STUDENT.initials}</span>
            </Shape>
          )}
          <h1 className="t-headline-m">{STUDENT.fullName}</h1>
          <p className="t-body-l muted">
            {STUDENT.grade} • {STUDENT.stage}
          </p>
          <div className="profile-chips">
            <span className="tag tag-primary">{STUDENT.className}</span>
            <span className="tag">کد دانش‌آموزی {STUDENT.studentId}</span>
          </div>
        </section>

        <AccountCard />
        {role === 'student' && signedIn && (
          <section className="card status-entry" aria-label="وضعیت من">
            <h2 className="t-title-m">وضعیت من</h2>
            <p className="muted">انضباطی و تحصیلی خودم</p>
            <IosBtn type="button" className="btn btn-filled ripple" onClick={() => navigate('/status')}>
              نمایش وضعیت من
            </IosBtn>
          </section>
        )}
        <AvatarPicker open={avatarOpen} onClose={() => setAvatarOpen(false)} />

        <div data-student-only>
        <h2 className="settings-title">مدرسه</h2>
        <div className="list-group">
          <Row icon={School} title={STUDENT.school} sub={STUDENT.district} />
          <Row icon={UserRound} title={STUDENT.principal} sub="مدیر مدرسه" />
          <Row icon={HeartHandshake} title={STUDENT.deputy} sub="معاون پرورشی" />
          <Row icon={CalendarRange} title={`سال تحصیلی ${STUDENT.year}`} sub="نیم‌سال اول" />
        </div>

        </div>
        <h2 className="settings-title" id="ds-section">سبک ظاهری</h2>
        <DesignSystemPicker />
        {family === 'apple' && <GlassTintSlider />}

        <h2 className="settings-title">ظاهر</h2>
        <div className="list-group">
          <div className={`list-item ${ds === 'windows-11' ? 'win-inline' : 'stacked'}`}>
            <span className="li-text">
              <span className="li-headline">پوستهٔ برنامه</span>
              <span className="li-supporting">{prefs.theme === 'system' ? 'هماهنگ با تنظیمات دستگاه' : prefs.theme === 'dark' ? 'همیشه تیره' : 'همیشه روشن'}</span>
            </span>
            {ds === 'windows-11' ? (
              <WinSelect<ThemePref>
                label="پوستهٔ برنامه"
                value={prefs.theme}
                onChange={(v) => setPrefs({ theme: v })}
                options={[
                  { value: 'system', label: 'سیستم' },
                  { value: 'light', label: 'روشن' },
                  { value: 'dark', label: 'تیره' },
                ]}
              />
            ) : (
              <ButtonGroup<ThemePref>
                label="پوستهٔ برنامه"
                glass
                value={prefs.theme}
                onChange={(v) => setPrefs({ theme: v })}
                options={[
                  { value: 'system', label: 'سیستم', icon: SunMoon },
                  { value: 'light', label: 'روشن', icon: Sun },
                  { value: 'dark', label: 'تیره', icon: Moon },
                ]}
              />
            )}
          </div>
          {family !== 'apple' && (
          <div className="list-item stacked">
            <span className="li-text">
              <span className="li-headline">رنگ اصلی</span>
              <span className="li-supporting">{ACCENTS.find((a) => a.id === prefs.accent)?.label}</span>
            </span>
            <AccentRow value={prefs.accent} onChange={(id) => setPrefs({ accent: id, accentChosen: true })} />
          </div>
          )}
          <div className={`list-item ${ds === 'windows-11' ? 'win-inline' : 'stacked'}`}>
            <span className="li-text">
              <span className="li-headline">اندازهٔ متن</span>
            </span>
            {ds === 'windows-11' ? (
              <WinSelect<'small' | 'normal' | 'large'>
                label="اندازهٔ متن"
                value={prefs.textScale}
                onChange={(v) => setPrefs({ textScale: v })}
                options={[
                  { value: 'small', label: 'کوچک' },
                  { value: 'normal', label: 'معمولی' },
                  { value: 'large', label: 'درشت' },
                ]}
              />
            ) : (
              <ButtonGroup
                label="اندازهٔ متن"
                glass
                value={prefs.textScale}
                onChange={(v) => setPrefs({ textScale: v })}
                options={[
                  { value: 'small', label: 'کوچک', icon: Type },
                  { value: 'normal', label: 'معمولی', icon: Type },
                  { value: 'large', label: 'درشت', icon: Type },
                ]}
                compact
              />
            )}
          </div>
          <ToggleRow icon={Sparkles} title="کاهش جلوه‌های حرکتی" sub="انیمیشن‌ها کوتاه و ساده می‌شوند" checked={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />
          {ds === 'windows-11' && <ToggleRow icon={Type} title="نمایش تایتل تب در ساید بار بسته" sub="نام هر بخش زیر آیکنش در حالت بسته دیده شود" checked={prefs.winRailLabels ?? false} onChange={(v) => setPrefs({ winRailLabels: v })} />}
        </div>

        <div data-student-only>
        <h2 className="settings-title">اعلان‌ها</h2>
        <div className="list-group">
          <ToggleRow icon={BookOpenCheck} title="تکالیف و مهلت‌ها" sub="یادآوری عصرِ روز پیش از مهلت" checked={prefs.notify.homework} onChange={notify('homework')} />
          <ToggleRow icon={Megaphone} title="اطلاعیه‌های مدرسه" checked={prefs.notify.announcements} onChange={notify('announcements')} />
          <ToggleRow icon={BellRing} title="یادآوری شروع کلاس" sub="۱۰ دقیقه پیش از هر زنگ" checked={prefs.notify.classReminder} onChange={notify('classReminder')} />
          <ToggleRow icon={MoonStar} title="ساعت سکوت" sub={`از ${fa(22)} تا ${fa(7)} صبح هیچ اعلانی نمایش داده نشود`} checked={prefs.quietHours} onChange={(v) => { setPrefs({ quietHours: v }); void refreshNotifications(isStudentNow()); }} />
        </div>
        {notifyNote && <p className="settings-note t-body-s" role="status">{notifyNote}</p>}
        {!isNativeApp() && <p className="settings-note t-body-s">روی مرورگر، یادآوری‌ها فقط در برنامهٔ اندروید زمان‌بندی می‌شوند.</p>}

        </div>
        <h2 className="settings-title">تجربهٔ برنامه</h2>
        <div className="list-group">
          {family === 'material' && (
            <ToggleRow icon={Vibrate} title="بازخورد لمسی" sub="لرزش کوتاه هنگام انجام کارها (در دستگاه‌های پشتیبانی‌شده)" checked={prefs.haptics} onChange={(v) => setPrefs({ haptics: v })} />
          )}
        </div>

        <h2 className="settings-title">برنامه</h2>
        <div className="list-group">
          {role === 'student' && (
            <GlassTile type="button" className="list-item" onClick={() => navigate('/advisor')}>
              <span className="li-leading"><Sparkles aria-hidden /></span>
              <span className="li-text">
                <span className="li-headline">مشاور هم‌مدرسه</span>
                <span className="li-supporting">{advisorStatus}</span>
              </span>
              <span className="li-trailing"><ChevronLeft aria-hidden /></span>
            </GlassTile>
          )}
          {!isNative && (install === 'installed' || isStandalone() ? (
            <Row icon={Smartphone} title="روی این دستگاه نصب شده است" sub="اجرا به‌صورت تمام‌صفحه از صفحهٔ اصلی" />
          ) : install === 'available' ? (
            <GlassTile
              type="button"
              className="list-item"
              onClick={async () => {
                const r = await promptInstall();
                if (r === 'accepted') snackbar.show('هم‌مدرسه روی دستگاه نصب شد.');
              }}
            >
              <span className="li-leading li-icon-tile"><Download aria-hidden /></span>
              <span className="li-text">
                <span className="li-headline">نصب هم‌مدرسه</span>
                <span className="li-supporting">افزودن به صفحهٔ اصلی و استفاده بدون اینترنت</span>
              </span>
              <span className="li-trailing"><ChevronLeft aria-hidden /></span>
            </GlassTile>
          ) : (
            <Row icon={Download} title="نصب هم‌مدرسه" sub={installHint} />
          ))}
          <GlassTile type="button" className="list-item" onClick={() => setAbout(true)}>
            <span className="li-leading"><Info aria-hidden /></span>
            <span className="li-text">
              <span className="li-headline">دربارهٔ هم‌مدرسه</span>
              <span className="li-supporting">نسخهٔ {fa(__APP_VERSION__)} • نسخهٔ آزمایشی</span>
            </span>
            <span className="li-trailing"><ChevronLeft aria-hidden /></span>
          </GlassTile>
          <GlassTile type="button" className="list-item" onClick={() => setCopyright(true)}>
            <span className="li-leading"><Copyright aria-hidden /></span>
            <span className="li-text">
              <span className="li-headline">کپی‌رایت‌ها</span>
              <span className="li-supporting">مجوزها، کتابخانه‌ها، نمادها و علامت‌های تجاری</span>
            </span>
            <span className="li-trailing"><ChevronLeft aria-hidden /></span>
          </GlassTile>
          <GlassTile type="button" className="list-item" data-student-only onClick={() => setReset(true)}>
            <span className="li-leading"><RotateCcw aria-hidden /></span>
            <span className="li-text">
              <span className="li-headline">بازنشانی داده‌های نمایشی</span>
              <span className="li-supporting">تکالیف و گزارش‌های ثبت‌شده به حالت اول برمی‌گردند</span>
            </span>
          </GlassTile>
        </div>
      </div>

      <AboutDialog open={about} onClose={() => setAbout(false)} onCopyright={() => { setAbout(false); setCopyright(true); }} />
      <CopyrightDialog open={copyright} onClose={() => setCopyright(false)} />

      <Dialog
        open={reset}
        onClose={() => setReset(false)}
        icon={RotateCcw}
        title="داده‌های نمایشی بازنشانی شود؟"
        actions={
          <>
            <IosBtn type="button" className="btn btn-text ripple" onClick={() => setReset(false)}>انصراف</IosBtn>
            <IosBtn
              type="button"
              className="btn btn-text ripple"
              onClick={() => {
                resetDemoData();
                setReset(false);
                snackbar.show('داده‌های نمایشی به حالت اول برگشت.');
              }}
            >
              بازنشانی
            </IosBtn>
          </>
        }
      >
        <p>وضعیت تکالیف، یادداشت‌ها، یادآورهای شخصی، گزارش‌های مطالعه پاک می‌شوند. تنظیمات ظاهری حفظ می‌شود.</p>
      </Dialog>
    </div>
  );
}

function Row({ icon: Icon, title, sub }: { icon: typeof Sun; title: string; sub?: string }) {
  return (
    <div className="list-item">
      <span className="li-leading"><Icon aria-hidden /></span>
      <span className="li-text">
        <span className="li-headline">{title}</span>
        {sub && <span className="li-supporting">{sub}</span>}
      </span>
    </div>
  );
}

function ToggleRow({ icon: Icon, title, sub, checked, onChange }: { icon: typeof Sun; title: string; sub?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="list-item ripple toggle-row" onClick={() => onChange(!checked)}>
      <span className="li-leading"><Icon aria-hidden /></span>
      <span className="li-text">
        <span className="li-headline">{title}</span>
        {sub && <span className="li-supporting">{sub}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

/* ---------------- Accent palette: horizontal scroller with arrow buttons ---------------- */

function AccentRow({ value, onChange }: { value: Accent; onChange: (id: Accent) => void }) {
  return (
    <div className="accent-row" role="radiogroup" aria-label="رنگ اصلی">
      {ACCENTS.map((a) => {
        const on = value === a.id;
        return (
          <WinTip key={a.id} label={a.label}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={a.label}
              title={a.label}
              className="accent-dot"
              style={{ ['--c' as string]: a.color } as React.CSSProperties}
              onClick={() => onChange(a.id)}
            >
              {on && <Check aria-hidden className="accent-tick" size={14} strokeWidth={3} />}
            </button>
          </WinTip>
        );
      })}
    </div>
  );
}
