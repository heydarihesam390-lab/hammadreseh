import { useState } from 'react';
import { Dialog, snackbar } from './overlays';
import { AdvisorConsentDialog } from './AdvisorConsentDialog';
import { useAdvisorConsent } from '../lib/advisorConsent';
import {
  FOCUS_LABEL, LENGTH_LABEL, setAdvisorPrefs, useAdvisorPrefs, type AdvisorPrefs,
} from '../lib/advisorPrefs';
import { ChevronLeft, ShieldCheck, Trash2 } from '../ds/icons';
import { IosBtn } from './ui';

const FOCUS_ORDER: AdvisorPrefs['focus'][] = ['all', 'study', 'grades', 'points'];
const LENGTH_ORDER: AdvisorPrefs['length'][] = ['short', 'detailed'];

/** Next value in a fixed order, so each row cycles through its choices on tap. */
function nextOf<T>(order: T[], current: T): T {
  return order[(order.indexOf(current) + 1) % order.length];
}

/**
 * Settings of «مشاور هم‌مدرسه», opened from the advisor's top bar. Four groups:
 * access (the data permission), answers (length and topic, kept on this device), privacy (what is and is
 * not stored) and the conversation (clear the chat shown on this screen).
 */
export function AdvisorSettingsDialog({ open, onClose, onClear }: { open: boolean; onClose: () => void; onClear: () => void }) {
  const consent = useAdvisorConsent();
  const prefs = useAdvisorPrefs();
  const [consentOpen, setConsentOpen] = useState(false);
  const status = consent === null ? 'در حال بررسی' : !consent.decided ? 'هنوز تصمیم نگرفته‌اید' : consent.allowed ? 'فعال است' : 'غیرفعال است';

  return (
    <>
      <Dialog open={open} onClose={onClose} title="تنظیمات مشاور" actions={<IosBtn type="button" className="btn btn-text" onClick={onClose}>بستن</IosBtn>}>
        <div className="advisor-settings">
          <p className="advisor-settings-group">دسترسی</p>
          <div className="list-group">
            <button type="button" className="list-item ripple" onClick={() => setConsentOpen(true)}>
              <span className="li-leading"><ShieldCheck aria-hidden /></span>
              <span className="li-text">
                <span className="li-headline">اجازهٔ دسترسی به داده‌ها</span>
                <span className="li-supporting">{status}</span>
              </span>
              <span className="li-trailing"><ChevronLeft aria-hidden /></span>
            </button>
          </div>

          <p className="advisor-settings-group">پاسخ‌ها</p>
          <div className="list-group">
            <button
              type="button"
              className="list-item ripple"
              onClick={() => { setAdvisorPrefs({ length: nextOf(LENGTH_ORDER, prefs.length) }); }}
            >
              <span className="li-text">
                <span className="li-headline">طول پاسخ</span>
                <span className="li-supporting">{LENGTH_LABEL[prefs.length]}</span>
              </span>
              <span className="li-trailing"><ChevronLeft aria-hidden /></span>
            </button>
            <button
              type="button"
              className="list-item ripple"
              onClick={() => { setAdvisorPrefs({ focus: nextOf(FOCUS_ORDER, prefs.focus) }); }}
            >
              <span className="li-text">
                <span className="li-headline">موضوع پیشنهادها</span>
                <span className="li-supporting">{FOCUS_LABEL[prefs.focus]}</span>
              </span>
              <span className="li-trailing"><ChevronLeft aria-hidden /></span>
            </button>
          </div>
          <p className="advisor-settings-note">این دو تنظیم فقط روی همین دستگاه ذخیره می‌شوند.</p>

          <p className="advisor-settings-group">حریم خصوصی</p>
          <div className="list-group">
            <div className="list-item">
              <span className="li-text">
                <span className="li-headline">ذخیرهٔ گفتگو</span>
                <span className="li-supporting">پیام‌ها ذخیره نمی‌شوند و با خروج از صفحه پاک می‌شوند.</span>
              </span>
            </div>
            <div className="list-item">
              <span className="li-text">
                <span className="li-headline">ارسال به مدیر یا معاون</span>
                <span className="li-supporting">پیشنهادها به هیچ‌کس ارسال نمی‌شوند.</span>
              </span>
            </div>
          </div>

          <p className="advisor-settings-group">گفتگو</p>
          <div className="list-group">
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
        </div>
      </Dialog>
      <AdvisorConsentDialog open={consentOpen} onClose={() => setConsentOpen(false)} />
    </>
  );
}
