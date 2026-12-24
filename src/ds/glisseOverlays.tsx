import { useEffect, useState, type ReactNode } from 'react';
import { Button, Dialog, Sheet } from 'glisse';

/**
 * iPhone (Apple family) overlays, drawn with Glisse. They keep the props of the shared `Dialog` and
 * `BottomSheet` in overlays.tsx, so screens do not change. Other designs never reach this file.
 */

export function GlisseDialog({ open, onClose, title, children, actions }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; actions: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }} title={title} actions={actions}>
      {children}
    </Dialog>
  );
}

export function GlisseSheet({ open, onClose, title, children, headAction, footer, dirty, onDiscard }: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  headAction?: ReactNode;
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
  dirty?: boolean;
  onDiscard?: () => void;
}) {
  // HIG Sheets: unsaved changes ask before the sheet is dismissed.
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { if (!open) setConfirming(false); }, [open]);

  const requestClose = () => {
    if (dirty) setConfirming(true);
    else onClose();
  };
  const discard = () => {
    setConfirming(false);
    onDiscard?.();
    onClose();
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(o) => { if (!o) requestClose(); }}
        title={title}
        action={headAction}
        closeButton
        fullWidth
      >
        {children}
        {footer && <div className="sheet-footer-slot">{typeof footer === 'function' ? footer(requestClose) : footer}</div>}
      </Sheet>
      <Dialog
        open={confirming}
        onOpenChange={(o) => { if (!o) setConfirming(false); }}
        title="تغییرات ذخیره نشده‌اند. از آن‌ها صرف‌نظر شود؟"
        actions={(
          <>
            <Button destructive onClick={discard}>صرف‌نظر از تغییرات</Button>
            <Button variant="filled" onClick={() => setConfirming(false)}>ادامهٔ ویرایش</Button>
          </>
        )}
      />
    </>
  );
}
