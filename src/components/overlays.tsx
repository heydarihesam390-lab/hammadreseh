import {
  Dialog as FluentDialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
} from '@fluentui/react-components';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, useDragControls, useReducedMotion, type PanInfo } from 'motion/react';
import { Check, X } from '../ds/icons';
import type { LucideIcon } from 'lucide-react';
import { isTopOverlay, pushOverlay, releaseOverlay } from '../lib/overlay';
import { useMotionProfile } from '../ds/motion';
import { useDesignSystem, useDsMeta } from '../ds';
import { Glass } from 'glisse';
import { WinTip } from './ui';
import { GlisseDialog, GlisseSheet } from '../ds/glisseOverlays';
import { IosBtn } from './ui';

/* Keyboard-initiated actions do not animate (emil: keyboard users repeat them often).
   Tracks the last input device; pointer input re-enables motion. */
let lastInputWasKeyboard = false;
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => { if (e.key !== 'Tab') lastInputWasKeyboard = true; }, true);
  document.addEventListener('pointerdown', () => { lastInputWasKeyboard = false; }, true);
}
function useNoMotion() {
  return !!useReducedMotion() || lastInputWasKeyboard;
}

/* ---------------- Shared overlay behaviour ---------------- */

let lockCount = 0;
function lockScroll(on: boolean) {
  lockCount += on ? 1 : -1;
  document.body.classList.toggle('scroll-locked', lockCount > 0);
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])';

/**
 * Back-button integration, scroll lock, Escape, focus trap & focus restore.
 * `topOnly` (opt-in, default off): Escape and the Tab trap act only while this overlay is the top of the stack.
 * Without it, every open overlay's document listener runs on Escape, so a nested layer does not stop its parent.
 */
export function useOverlay(open: boolean, onClose: () => void, container: RefObject<HTMLElement>, opts: { lock?: boolean; guard?: () => boolean; topOnly?: boolean } = {}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const guardRef = useRef(opts.guard);
  guardRef.current = opts.guard;
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const id = pushOverlay(() => closeRef.current(), () => !!guardRef.current?.());
    if (opts.lock !== false) lockScroll(true);
    const onKey = (e: KeyboardEvent) => {
      if (opts.topOnly && !isTopOverlay(id)) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === 'Tab' && container.current) {
        const items = Array.from(container.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]'));
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => {
      const el = container.current;
      if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    }, 30);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      if (opts.lock !== false) lockScroll(false);
      releaseOverlay(id);
      if (prevFocus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

/* ---------------- Modal bottom sheet ---------------- */

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  headAction?: ReactNode;
  /** Footer node, or a render function receiving the guarded close (use it for «انصراف»). */
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
  /** The sheet holds unsaved input. On iPhone, dismissal (scrim, Esc, Back, drag, Close, Cancel) asks first. */
  dirty?: boolean;
  /** Called when the person confirms discarding unsaved input. */
  onDiscard?: () => void;
}

/** Sheet dispatch. Windows 11 uses a side panel (Fluent 2 panel pattern); other designs keep their sheet. */
export function BottomSheet(props: SheetProps) {
  const ds = useDesignSystem();
  const { family } = useDsMeta();
  if (family === 'apple') return <GlisseSheet {...props} />;
  return ds === 'windows-11' ? <Win11SidePanel {...props} /> : <GenericSheet {...props} />;
}

function GenericSheet({
  open, onClose, title, children, headAction, footer, dirty, onDiscard,
}: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const controls = useDragControls();
  const titleId = useId();
  const confirmId = useId();
  const mp = useMotionProfile();
  const { family } = useDsMeta();
  // Material sheets are dismissed by dragging the handle; other languages add an explicit close control.
  const showClose = family !== 'material';
  // HIG Sheets: confirm before dismissing a sheet that holds unsaved changes (iPhone design language only).
  const guardOn = !!dirty && family === 'apple';
  const [confirming, setConfirming] = useState(false);
  const confirmingRef = useRef(false);
  confirmingRef.current = confirming;
  useEffect(() => {
    if (!open) setConfirming(false);
  }, [open]);
  useEffect(() => {
    if (confirming) window.setTimeout(() => confirmRef.current?.querySelector<HTMLElement>('[data-safe]')?.focus(), 30);
    else if (open && ref.current?.contains(document.activeElement) === false) ref.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirming]);
  /** Returns true when the dismissal was intercepted. */
  const intercept = () => {
    if (!guardOn) return false;
    setConfirming(!confirmingRef.current); // a second dismiss gesture cancels the question
    return true;
  };
  const requestClose = () => {
    if (!intercept()) onClose();
  };
  const discard = () => {
    setConfirming(false);
    onDiscard?.();
    onClose();
  };
  useOverlay(open, requestClose, ref, { guard: intercept });
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) requestClose();
  };
  const inert = confirming ? { inert: '' as unknown as boolean } : {};
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <m.div
            key="scrim"
            className="scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: mp.scrimOpacity }}
            exit={{ opacity: 0, transition: { duration: mp.scrimOut ?? 0.2 } }}
            transition={{ duration: mp.scrimIn ?? 0.3 }}
            onClick={requestClose}
          />
          <m.div
            key="sheet"
            ref={ref}
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            data-family={family}
            initial={mp.sheet.initial}
            animate={mp.sheet.animate}
            exit={mp.sheet.exit}
            drag={mp.sheetDrag ? 'y' : false}
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.8 }}
            onDragEnd={onDragEnd}
          >
            {mp.sheetDrag && (
              <div className="sheet-grab" onPointerDown={(e) => controls.start(e)} aria-hidden>
                <span />
              </div>
            )}
            {(title || showClose) && (
              <div className="sheet-head" {...inert} onPointerDown={(e) => mp.sheetDrag && controls.start(e)}>
                {title && <h2 id={titleId}>{title}</h2>}
                {headAction}
                {showClose && (
                  <WinTip label={'بستن'}><button type="button" className="sheet-close" aria-label="بستن" title="بستن" onClick={requestClose}>
                    <X aria-hidden />
                  </button></WinTip>
                )}
              </div>
            )}
            <div className="sheet-body" {...inert}>{children}</div>
            {footer && <div className="sheet-footer-slot" {...inert}>{typeof footer === 'function' ? footer(requestClose) : footer}</div>}
            {confirming && (
              <div className="sheet-confirm" ref={confirmRef} role="alertdialog" aria-modal="true" aria-labelledby={confirmId}>
                <div className="sheet-confirm-panel">
                  <p id={confirmId} className="sheet-confirm-title">تغییرات ذخیره نشده‌اند. از آن‌ها صرف‌نظر شود؟</p>
                  <button type="button" className="sheet-confirm-btn destructive" onClick={discard}>صرف‌نظر از تغییرات</button>
                  <button type="button" className="sheet-confirm-btn" data-safe onClick={() => setConfirming(false)}>ادامهٔ ویرایش</button>
                </div>
              </div>
            )}
          </m.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- Basic dialog ---------------- */

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  icon?: LucideIcon;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}

/** Dialog dispatch. Windows 11 gets a ContentDialog; other designs keep their own dialog. */
export function Dialog(props: DialogProps) {
  const ds = useDesignSystem();
  const { family } = useDsMeta();
  if (family === 'apple') return <GlisseDialog {...props} />;
  return ds === 'windows-11' ? <FluentContentDialog {...props} /> : <GenericDialog {...props} />;
}

/** Windows 11: Fluent 2 Dialog (focus, Escape and scrim behaviour come from Fluent). */
function FluentContentDialog({ open, onClose, title, children, actions }: DialogProps) {
  return (
    <FluentDialog open={open} onOpenChange={(_, d) => { if (!d.open) onClose(); }} modalType="modal">
      <DialogSurface className="win11-fluent-dialog">
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>{children}</DialogContent>
          <DialogActions className="win-dialog-actions">{actions}</DialogActions>
        </DialogBody>
      </DialogSurface>
    </FluentDialog>
  );
}

function GenericDialog({
  open, onClose, icon: Icon, title, children, actions,
}: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const mp = useMotionProfile();
  useOverlay(open, onClose, ref);
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <m.div key="scrim" className="scrim" initial={{ opacity: 0 }} animate={{ opacity: mp.scrimOpacity }} exit={{ opacity: 0 }} transition={{ duration: mp.scrimOut ?? 0.2 }} onClick={onClose} />
          <div className="dialog-wrap" key="wrap">
            <m.div
              ref={ref}
              className={`dialog ${Icon ? 'centered' : ''}`}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              initial={mp.dialog.initial}
              animate={mp.dialog.animate}
              exit={mp.dialog.exit}
            >
              {Icon && (
                <div className="dialog-icon">
                  <Icon aria-hidden />
                </div>
              )}
              <h2 id={titleId}>{title}</h2>
              <div className="dialog-body">{children}</div>
              <div className="dialog-actions">{actions}</div>
            </m.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- Windows 11 dialog and panel ----------------
   ContentDialog (Fluent 2): a centred solid surface (no blur), 8px radius, 1px border and an
   elevation shadow. It is modal, so a scrim click does not dismiss it (Escape and the actions do).
   Focus moves to the default action, is trapped with Tab, and returns to the opener on close.
   Side panel (Fluent 2 panel): a solid surface on the inline-end edge below the title bar. It is
   dismissed with Escape, the close button or the scrim. When the content is unsaved (dirty) the first
   dismissal asks first. Styles live in windows-11.css under data-ds='windows-11' only. */
function Win11ContentDialog({ open, onClose, title, children, actions }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reduce = useNoMotion();
  useOverlay(open, onClose, ref, { lock: false, topOnly: true });
  useEffect(() => {
    if (!open) return;
    // Default action first: the one marked data-safe (keeps the content), else the filled button, else the last action.
    const t = window.setTimeout(() => {
      const btns = Array.from(ref.current?.querySelectorAll<HTMLElement>('.win-dialog-actions button:not(:disabled)') ?? []);
      (btns.find((b) => b.hasAttribute('data-safe')) ?? btns.find((b) => b.classList.contains('btn-filled')) ?? btns[btns.length - 1] ?? ref.current)?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(t);
  }, [open]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <m.div
            key="scrim"
            className="win-scrim win-scrim--modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.1 } }}
            transition={{ duration: reduce ? 0 : 0.15 }}
            aria-hidden
          />
          <div className="win-dialog-wrap" key="wrap">
            <m.div
              ref={ref}
              className="win-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.1 } }}
              transition={{ duration: reduce ? 0 : 0.167, ease: [0, 0, 0, 1] }}
            >
              <h2 id={titleId}>{title}</h2>
              <div className="win-dialog-body">{children}</div>
              <div className="win-dialog-actions">{actions}</div>
            </m.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Win11SidePanel({ open, onClose, title, children, headAction, footer, dirty, onDiscard }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reduce = useNoMotion();
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!open) setConfirming(false);
  }, [open]);
  // Unsaved input: the first dismissal asks; the question's own actions decide what happens.
  const requestClose = () => {
    if (dirty) setConfirming(true);
    else onClose();
  };
  // topOnly: while the unsaved-changes dialog is open, Escape belongs to that dialog, not to the panel beneath it.
  // The guard keeps the panel on the overlay stack when Back is pressed while dirty: the pop is vetoed and the
  // unsaved-changes dialog is shown instead. Without it, the panel would leave the stack while still open.
  useOverlay(open, requestClose, ref, {
    lock: false,
    topOnly: true,
    guard: () => {
      if (!dirty) return false;
      setConfirming(true);
      return true;
    },
  });
  // The Windows 11 panel is pinned to the right edge (opposite the left-side pane), so it always enters from the right.
  const offscreen = '100%';
  const foot = typeof footer === 'function' ? footer(requestClose) : footer;
  return (
    <>
      {createPortal(
        <AnimatePresence>
          {open && (
            <>
              <m.div
                key="scrim"
                className="win-scrim"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.1 } }}
                transition={{ duration: reduce ? 0 : 0.15 }}
                onClick={requestClose}
                aria-hidden
              />
              <m.div
                key="panel"
                ref={ref}
                className="win-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                initial={reduce ? { transform: 'translateX(0)' } : { transform: `translateX(${offscreen})` }}
                animate={{ transform: 'translateX(0)' }}
                exit={{ transform: `translateX(${offscreen})`, transition: { duration: reduce ? 0 : 0.167, ease: [0.7, 0, 1, 0.5] } }}
                transition={{ duration: reduce ? 0 : 0.25, ease: [0, 0, 0, 1] }}
              >
                <div className="win-panel-head">
                  <h2 id={titleId}>{title}</h2>
                  {headAction}
                  <WinTip label={'بستن'}><button type="button" className="win-panel-close" aria-label="بستن" title="بستن" onClick={requestClose}>
                    <X aria-hidden />
                  </button></WinTip>
                </div>
                <div className="win-panel-body">{children}</div>
                {foot && <div className="win-panel-foot">{foot}</div>}
              </m.div>
            </>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <Win11ContentDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="تغییرات ذخیره‌نشده"
        actions={
          <>
            <IosBtn type="button" className="btn btn-text" data-safe onClick={() => setConfirming(false)}>
              ادامهٔ ویرایش
            </IosBtn>
            <IosBtn
              type="button"
              className="btn btn-filled"
              onClick={() => {
                setConfirming(false);
                onDiscard?.();
                onClose();
              }}
            >
              دورریختن تغییرات
            </IosBtn>
          </>
        }
      >
        <p>تغییرات این بخش هنوز ذخیره نشده‌اند. اگر بسته شوند از بین می‌روند.</p>
      </Win11ContentDialog>
    </>
  );
}

/* ---------------- Menu ---------------- */

export interface MenuItem {
  icon?: LucideIcon;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Windows 11: right-aligned shortcut hint (display only, not a binding). */
  shortcut?: string;
  /** Windows 11: makes the item a checkable menuitemcheckbox. */
  checked?: boolean;
  /** Windows 11: destructive command (error colour). */
  destructive?: boolean;
  /** Windows 11: a separator is drawn before this item. */
  separatorBefore?: boolean;
}

type MenuProps = { open: boolean; onClose: () => void; anchor: RefObject<HTMLElement>; items: MenuItem[]; label: string };

/** Menu dispatch. Windows 11 gets the Fluent flyout; every other design keeps its own menu. */
export function Menu(props: MenuProps) {
  const ds = useDesignSystem();
  return ds === 'windows-11' ? <Win11Flyout {...props} /> : <GenericMenu {...props} />;
}

function GenericMenu({ open, onClose, anchor, items, label }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const mp = useMotionProfile();
  useOverlay(open, onClose, ref, { lock: false });
  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const r = anchor.current.getBoundingClientRect();
    const rtl = document.documentElement.dir === 'rtl';
    const width = 232;
    let left = rtl ? r.left + 4 : r.right - width - 4;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setPos({ top: r.bottom - 4, left });
  }, [open, anchor]);
  useEffect(() => {
    if (open) window.setTimeout(() => ref.current?.querySelector<HTMLElement>('.menu-item')?.focus(), 40);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = Array.from(ref.current?.querySelectorAll<HTMLElement>('.menu-item') ?? []);
    const i = list.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[next]?.focus();
  };
  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <>
          <div key="bd" className="menu-backdrop" onClick={onClose} />
          <m.div
            key="menu"
            ref={ref}
            className="menu"
            role="menu"
            aria-label={label}
            tabIndex={-1}
            style={{ top: pos.top, left: pos.left, width: 232 }}
            onKeyDown={onKey}
            initial={mp.menu.initial}
            animate={mp.menu.animate}
            exit={mp.menu.exit}
          >
            {items.map((it) => {
              const Icon = it.icon;
              return (
                <button
                  key={it.label}
                  type="button"
                  role="menuitem"
                  className="menu-item ripple"
                  disabled={it.disabled}
                  style={it.disabled ? { opacity: 0.38 } : undefined}
                  onClick={() => {
                    onClose();
                    it.onSelect();
                  }}
                >
                  {Icon && <Icon aria-hidden />}
                  <span className="menu-label">{it.label}</span>
                </button>
              );
            })}
          </m.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}


/* ---------------- Windows 11 flyout (MenuFlyout) ----------------
   Fluent 2 MenuFlyout: 8px overlay radius, 1px border and elevation 3 shadow, an Acrylic-inspired
   surface (translucent with blur; a solid fallback when backdrop-filter is missing), 36px items with
   4px item radius, separators, checkable and destructive items, shortcut hints. Opens below the
   anchor, flips above when there is no room, and stays inside the viewport. Keyboard: arrows wrap,
   Home/End, type-ahead, Tab and Escape close, and focus returns to the anchor. Motion is a short fade
   and 4px slide, and is skipped under reduced motion. Styles are in windows-11.css. */
function Win11Flyout({ open, onClose, anchor, items, label }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const reduce = useNoMotion();
  useOverlay(open, onClose, ref, { lock: false });

  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const a = anchor.current.getBoundingClientRect();
    const margin = 8;
    const width = Math.min(320, window.innerWidth - margin * 2);
    const rows = items.length + items.filter((i) => i.separatorBefore).length;
    const estH = Math.min(rows * 36 + 10, window.innerHeight - margin * 2);
    const below = a.bottom + 4;
    const up = below + estH > window.innerHeight - margin && a.top - 4 - estH >= margin;
    const top = up ? a.top - 4 - estH : Math.min(below, window.innerHeight - margin - estH);
    // Align to the anchor's nearer side of the window, not to a document-direction edge: anchors in the right half
    // open leftwards (right edges aligned); anchors in the left half open rightwards. Then keep the menu in the viewport.
    const anchorInEndHalf = (a.left + a.right) / 2 > window.innerWidth / 2;
    let left = anchorInEndHalf ? a.right - width : a.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
    setPos({ top: Math.max(margin, top), left, up });
  }, [open, anchor, items]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => enabledItems()[0]?.focus(), 40);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const enabledItems = () => Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? []);

  const onKey = (e: React.KeyboardEvent) => {
    const list = enabledItems();
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    const go = (n: number) => {
      e.preventDefault();
      list[(n + list.length) % list.length]?.focus();
    };
    switch (e.key) {
      case 'ArrowDown': return go(i + 1);
      case 'ArrowUp': return go(i < 0 ? list.length - 1 : i - 1);
      case 'Home': return go(0);
      case 'End': return go(list.length - 1);
      case 'Tab':
        e.preventDefault();
        onClose();
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          // Type-ahead: move to the next item whose label starts with the typed character.
          const ch = e.key.toLowerCase();
          const start = i < 0 ? 0 : i + 1;
          const hit = list.slice(start).concat(list.slice(0, start)).find((el) => (el.textContent ?? '').trim().toLowerCase().startsWith(ch));
          if (hit) {
            e.preventDefault();
            hit.focus();
          }
        }
    }
  };

  const reduceMotion = !!reduce;
  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <>
          <div key="bd" className="menu-backdrop" onClick={onClose} />
          <m.div
            key="menu"
            ref={ref}
            className="win-flyout"
            role="menu"
            aria-label={label}
            tabIndex={-1}
            style={{ top: pos.top, left: pos.left, transformOrigin: pos.up ? 'center bottom' : 'center top' }}
            onKeyDown={onKey}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: pos.up ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : pos.up ? 4 : -4, transition: { duration: reduceMotion ? 0 : 0.083, ease: [0.7, 0, 1, 0.5] } }}
            transition={{ duration: reduceMotion ? 0 : 0.125, ease: [0, 0, 0, 1] }}
          >
            {items.map((it) => {
              const Icon = it.icon;
              const cls = `win-flyout-item${it.destructive ? ' destructive' : ''}`;
              return (
                <Fragment key={it.label}>
                  {it.separatorBefore && <div className="win-flyout-sep" role="separator" />}
                  <button
                    type="button"
                    role={it.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
                    aria-checked={it.checked !== undefined ? it.checked : undefined}
                    className={cls}
                    disabled={it.disabled}
                    onClick={() => {
                      onClose();
                      it.onSelect();
                    }}
                  >
                    {it.checked !== undefined && <span className="win-flyout-check" aria-hidden>{it.checked && <Check size={14} />}</span>}
                    {Icon && <Icon aria-hidden size={16} className="win-flyout-icon" />}
                    <span className="win-flyout-label">{it.label}</span>
                    {it.shortcut && <span className="win-flyout-shortcut" aria-hidden>{it.shortcut}</span>}
                  </button>
                </Fragment>
              );
            })}
          </m.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- Snackbar ---------------- */

interface Snack {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
  duration: number;
}

let current: Snack | null = null;
const snackListeners = new Set<() => void>();
let snackTimer: number | undefined;
let snackSeq = 0;

function emit() {
  snackListeners.forEach((l) => l());
}

export const snackbar = {
  show(message: string, action?: Snack['action'], duration = 4000) {
    window.clearTimeout(snackTimer);
    current = { id: ++snackSeq, message, action, duration };
    emit();
    snackTimer = window.setTimeout(() => snackbar.dismiss(), duration);
  },
  dismiss() {
    window.clearTimeout(snackTimer);
    current = null;
    emit();
  },
};

export function SnackbarHost() {
  const snack = useSyncExternalStore(
    (l) => {
      snackListeners.add(l);
      return () => snackListeners.delete(l);
    },
    () => current,
  );
  const snackRef = useRef<HTMLDivElement>(null);
  const mp = useMotionProfile();
  // Lift the FAB above a visible snackbar (Material behaviour) via a root CSS variable.
  useEffect(() => {
    const root = document.documentElement;
    if (!snack) {
      root.style.removeProperty('--snack-lift');
      return;
    }
    const h = snackRef.current?.offsetHeight ?? 48;
    root.style.setProperty('--snack-lift', `${h + 8}px`);
  }, [snack]);
  const ios = useDsMeta().family === 'apple';
  const content = snack ? (
    <>
      <p>{snack.message}</p>
      {snack.action && (
        <IosBtn
          type="button"
          className="btn btn-text ripple"
          onClick={() => {
            snack.action!.onClick();
            snackbar.dismiss();
          }}
        >
          {snack.action.label}
        </IosBtn>
      )}
      {!snack.action && (
        <WinTip label={'بستن'}><button type="button" className="icon-btn ripple" aria-label="بستن" onClick={() => snackbar.dismiss()}>
          <X aria-hidden size={20} />
        </button></WinTip>
      )}
    </>
  ) : null;
  return (
    <div className="snackbar-host" aria-live="polite">
      <AnimatePresence mode="popLayout">
        {snack && (
          <m.div
            key={snack.id}
            ref={snackRef}
            className={`snackbar${ios ? ' ios-snackbar' : ''}`}
            role="status"
            initial={mp.snack.initial}
            animate={mp.snack.animate}
            exit={mp.snack.exit}
          >
            {ios ? <Glass className="ios-snack-glass">{content}</Glass> : content}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
