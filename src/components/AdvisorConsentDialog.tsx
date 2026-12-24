import { useEffect, useState } from 'react';
import { Dialog, snackbar } from './overlays';
import { useAdvisorConsent, saveAdvisorConsent, loadAdvisorConsent, clearAdvisorConsent } from '../lib/advisorConsent';
import { useAuth } from '../lib/auth';
import { useRole } from '../lib/role';
import { IosBtn } from './ui';

/**
 * Asks the student whether «مشاور هم‌مدرسه» may analyse their study time, grades and points.
 * mandatory: shown on first sign-in; it cannot be dismissed without answering.
 * Otherwise it is opened from Profile to allow or withdraw permission.
 */
export function AdvisorConsentDialog({ open, onClose, mandatory = false }: { open: boolean; onClose: () => void; mandatory?: boolean }) {
  const consent = useAdvisorConsent();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const allowedNow = consent?.decided === true && consent.allowed;

  const answer = async (allowed: boolean) => {
    setBusy(true);
    setFailed(false);
    const ok = await saveAdvisorConsent(allowed);
    setBusy(false);
    if (!ok) {
      setFailed(true);
      return;
    }
    snackbar.show(allowed ? 'مشاور هم‌مدرسه فعال شد.' : 'دسترسی مشاور هم‌مدرسه بسته شد.');
    onClose();
  };

  const actions = mandatory ? (
    <>
      <IosBtn type="button" className="btn btn-text ripple" disabled={busy} onClick={() => answer(false)}>فعلاً نه</IosBtn>
      <IosBtn type="button" className="btn btn-filled ripple" disabled={busy} onClick={() => answer(true)}>اجازه می‌دهم</IosBtn>
    </>
  ) : allowedNow ? (
    <>
      <IosBtn type="button" className="btn btn-text ripple" onClick={onClose}>بستن</IosBtn>
      <IosBtn type="button" className="btn btn-filled ripple" disabled={busy} onClick={() => answer(false)}>لغو اجازه</IosBtn>
    </>
  ) : (
    <>
      <IosBtn type="button" className="btn btn-text ripple" onClick={onClose}>بستن</IosBtn>
      <IosBtn type="button" className="btn btn-filled ripple" disabled={busy} onClick={() => answer(true)}>اجازه می‌دهم</IosBtn>
    </>
  );

  return (
    <Dialog open={open} onClose={mandatory ? () => {} : onClose} title="مشاور هم‌مدرسه" actions={actions}>
      <div className="copyright-body">
        <p className="t-body-m" style={{ margin: '0 0 10px' }}>
          مشاور هم‌مدرسه با بررسی میزان مطالعه، نمرات و امتیازهای شما، پیشنهادهای مطالعه برای خودتان می‌دهد.
        </p>
        <ul className="t-body-m" style={{ margin: '0 0 10px', paddingInlineStart: 20, display: 'grid', gap: 6 }}>
          <li>داده‌ای که استفاده می‌شود: میزان مطالعهٔ هفتگی، نمرات و امتیازها.</li>
          <li>نام و کد دانش‌آموزی شما به سرویس فرستاده نمی‌شود.</li>
          <li>پاسخ‌ها توسط OpenAI تولید می‌شوند و خلاصهٔ داده برای همین کار به این سرویس فرستاده می‌شود.</li>
          <li>پیشنهادها فقط برای خودتان نمایش داده می‌شوند. هیچ امتیازی ثبت نمی‌شود و مدیر یا معاون از آن خبردار نمی‌شوند.</li>
          <li>هر وقت بخواهید می‌توانید اجازه را از «تنظیمات، بخش مشاور هم‌مدرسه» لغو کنید.</li>
        </ul>
        {failed && <p role="alert" className="t-body-s" style={{ margin: 0 }}>ذخیره نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>}
      </div>
    </Dialog>
  );
}

/** Shown once after sign-in to a student account who has not answered yet. Mounted once in the app root. */
export function AdvisorConsentGate() {
  const role = useRole();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const active = role === 'student' && userId !== null;
  const consent = useAdvisorConsent();

  useEffect(() => {
    clearAdvisorConsent();
    if (active) void loadAdvisorConsent();
  }, [active, userId]);

  return <AdvisorConsentDialog open={active && consent !== null && !consent.decided} onClose={() => {}} mandatory />;
}
