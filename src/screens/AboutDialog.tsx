import { Dialog } from '../components/overlays';
import { BrandMark } from '../components/nav-model';
import { fa } from '../lib/format';
import { IosBtn } from '../components/ui';

/**
 * About هم‌مدرسه: centred identity block, short product note, and the two actions.
 * Credits and licences stay in the copyright dialog.
 */
export function AboutDialog({ open, onClose, onCopyright }: { open: boolean; onClose: () => void; onCopyright: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="دربارهٔ هم‌مدرسه"
      actions={
        <>
          {/* Primary first: in RTL it sits at the start (right), as in the Files install dialog */}
          <IosBtn type="button" className="btn btn-filled ripple" onClick={onClose}>
            متوجه شدم
          </IosBtn>
          <IosBtn type="button" className="btn ripple" onClick={onCopyright}>
            کپی‌رایت‌ها
          </IosBtn>
        </>
      }
    >
      <div className="about-hero">
        <BrandMark size={72} />
        <p className="about-name">هم‌مدرسه</p>
        <p className="about-meta">نسخهٔ {fa(__APP_VERSION__)} • نسخهٔ آزمایشی</p>
      </div>
      <p className="about-text">
        هم‌مدرسه یک وب‌اپ پیش‌رونده برای دانش‌آموز، معلم، معاون و مدیر است. اطلاعات مدرسه را خودتان وارد یا مشاهده می‌کنید و داده‌ها در حافظهٔ همین مرورگر می‌مانند.
      </p>
      <p className="about-text">ساخته‌شده توسط حسام حیدری</p>
    </Dialog>
  );
}
