import { useState } from 'react';
import { Dialog, snackbar } from './overlays';
import { AdvisorConsentDialog } from './AdvisorConsentDialog';
import { useAdvisorConsent } from '../lib/advisorConsent';
import { ChevronLeft, ShieldCheck, Trash2 } from '../ds/icons';
import { IosBtn } from './ui';

/**
 * Settings only for «مشاور هم‌مدرسه»: opened from the advisor's top bar.
 * Holds the data permission and the local "clear chat" action. Nothing else lives here.
 */
export function AdvisorSettingsDialog({ open, onClose, onClear }: { open: boolean; onClose: () => void; onClear: () => void }) {
  const consent = useAdvisorConsent();
  const [consentOpen, setConsentOpen] = useState(false);
  const status = consent === null ? 'در حال بررسی' : !consent.decided ? 'هنوز تصمیم نگرفته‌اید' : consent.allowed ? 'فعال است' : 'غیرفعال است';

  return (
    <>
      <Dialog open={open} onClose={onClose} title="تنظیمات مشاور" actions={<IosBtn type="button" className="btn btn-text" onClick={onClose}>بستن</IosBtn>}>
        <div className="list-group">
          <button type="button" className="list-item ripple" onClick={() => setConsentOpen(true)}>
            <span className="li-leading"><ShieldCheck aria-hidden /></span>
            <span className="li-text">
              <span className="li-headline">اجازهٔ دسترسی به داده‌ها</span>
              <span className="li-supporting">{status}</span>
            </span>
            <span className="li-trailing"><ChevronLeft aria-hidden /></span>
          </button>
          <button
            type="button"
            className="list-item ripple"
            onClick={() => { onClear(); snackbar.show('گفتگو پاک شد'); onClose(); }}
          >
            <span className="li-leading"><Trash2 aria-hidden /></span>
            <span className="li-text">
              <span className="li-headline">پاک کردن گفتگو</span>
              <span className="li-supporting">فقط از همین صفحه پاک می‌شود</span>
            </span>
          </button>
        </div>
      </Dialog>
      <AdvisorConsentDialog open={consentOpen} onClose={() => setConsentOpen(false)} />
    </>
  );
}
