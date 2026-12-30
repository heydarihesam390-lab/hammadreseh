import { Dialog } from '../components/overlays';
import { IosBtn } from '../components/ui';

/**
 * Copyright and licence notices.
 */
type Entry = { name: string; detail: string; licence?: string };

const APP: Entry[] = [
  { name: 'هم‌مدرسه', detail: '© 2026 Hesam Heydari. All rights reserved. حقوق مالکیت فکری قابل حمایت این اثر محفوظ است.' },
];

const TRADEMARKS: Entry[] = [
  { name: 'Apple و iPhone', detail: 'علامت‌های تجاری Apple Inc.' },
  { name: 'Windows', detail: 'علامت تجاری Microsoft Corporation.' },
  { name: 'Android و Material Design', detail: 'علامت‌های تجاری Google LLC.' },
];

function Section({ title, items }: { title: string; items: Entry[] }) {
  return (
    <section style={{ marginTop: 16 }}>
      <h3 className="t-title-m" style={{ margin: '0 0 8px' }}>{title}</h3>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        {items.map((e) => (
          <li key={e.name}>
            <strong>{e.name}</strong>
            {e.licence && <> — <span>{e.licence}</span></>}
            {e.detail && <div className="t-body-s muted">{e.detail}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProprietaryNotice() {
  return (
    <section style={{ marginTop: 16 }}>
      <h3 className="t-title-m" style={{ margin: '0 0 8px' }}>اعلامیهٔ مالکیت فکری</h3>
      <div className="t-body-s" style={{ display: 'grid', gap: 10 }}>
        <strong>© 2026 Hesam Heydari. All Rights Reserved.</strong>
        <p style={{ margin: 0 }}>نرم‌افزار HamMadreseh و کلیه حقوق مالکیت فکری قابل حمایت مرتبط با آن، به‌صورت انحصاری متعلق به صاحب حقوق این اثر است.</p>
        <p style={{ margin: 0 }}>این اثر تحت حمایت قوانین و مقررات مربوط به مالکیت فکری و حقوق پدیدآورندگان قرار دارد. هیچ‌گونه مجوز، امتیاز یا حق بهره‌برداری از طریق دسترسی، مشاهده، دریافت، بررسی یا تعامل با این اثر به اشخاص ثالث اعطا نمی‌شود.</p>
        <p style={{ margin: 0 }}>هرگونه استفاده، نسخه‌برداری، بازتولید، اقتباس، بازنشر، انتشار، توزیع، انتقال، بهره‌برداری یا ایجاد آثار مشتق‌شده، تماماً یا جزئاً، بدون مجوز کتبی و قبلی صاحب حقوق، ممنوع است.</p>
        <p style={{ margin: 0 }}>هرگونه اقدام ناقض حقوق قانونی صاحب اثر، حسب مورد، می‌تواند موجب پیگیری حقوقی و مطالبه جبران خسارات از طریق مراجع ذی‌صلاح شود.</p>
        <p style={{ margin: 0 }}>عدم درج نام صاحب اثر، تغییر قالب یا ساختار، ایجاد تغییرات ظاهری یا فنی و استفاده از روش‌های غیرمستقیم، به‌خودی‌خود موجب رفع مسئولیت ناشی از نقض حقوق قانونی نخواهد بود.</p>
        <p style={{ margin: 0 }}>کلیه حقوقی که صراحتاً و به‌صورت معتبر واگذار نشده‌اند، محفوظ باقی می‌مانند.</p>
        <strong>UNAUTHORIZED USE IS PROHIBITED.<br />ALL RIGHTS RESERVED.</strong>
      </div>
    </section>
  );
}

export function CopyrightDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="کپی‌رایت‌ها" actions={<IosBtn type="button" className="btn btn-filled ripple" onClick={onClose}>متوجه شدم</IosBtn>}>
      {/* The list scrolls inside the dialog, so a long list never runs off the screen or under the top edge */}
      <div className="copyright-body">
        <ProprietaryNotice />
        <Section title="برنامه" items={APP} />
        <Section title="علامت‌های تجاری" items={TRADEMARKS} />
      </div>
    </Dialog>
  );
}
