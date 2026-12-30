import { createContext, useContext, useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { IosBtn } from './ui';

/*
 * Multi-selection for lists (Windows 11 desktop convention, Explorer / WinUI ListView).
 *
 * Interaction model
 *  - Click: select only this item and make it the anchor. Plain click on a button inside a row keeps its own action.
 *  - Ctrl+click (Cmd on Mac): toggle this item, keep the others, move the anchor.
 *  - Shift+click: select the range from the anchor to this item (Ctrl+Shift adds the range to the selection).
 *  - Ctrl+A: select every item in the list. Escape: clear the selection.
 *  - Space on a focused row: toggle it. Arrow keys keep their normal focus movement.
 *  - Selection is only kept while the list is on screen.
 */

type Mods = Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey'>;

export function hasModifier(e: Mods) {
  return e.ctrlKey || e.metaKey || e.shiftKey;
}

export function useSelection(orderedIds: string[], enabled = true) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [anchor, setAnchor] = useState<string | null>(null);

  // Ctrl+A and Escape work wherever focus is on the page (a mouse click on a row leaves focus on the body).
  useEffect(() => {
    if (!enabled) return;
    const onDoc = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'Escape' && selected.size) {
        setSelected(new Set());
        setAnchor(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && orderedIds.length) {
        e.preventDefault();
        setSelected(new Set(orderedIds));
        setAnchor(orderedIds[0]);
      }
    };
    document.addEventListener('keydown', onDoc);
    return () => document.removeEventListener('keydown', onDoc);
  }, [enabled, orderedIds, selected]);

  const api = useMemo(() => {
    const click = (id: string, e: Mods) => {
      const additive = e.ctrlKey || e.metaKey;
      if (e.shiftKey && anchor && orderedIds.includes(anchor)) {
        const a = orderedIds.indexOf(anchor);
        const b = orderedIds.indexOf(id);
        const [lo, hi] = a < b ? [a, b] : [b, a];
        const range = orderedIds.slice(lo, hi + 1);
        setSelected((prev) => new Set(additive ? [...prev, ...range] : range));
        return;
      }
      if (additive) {
        setSelected((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
        setAnchor(id);
        return;
      }
      setSelected(new Set([id]));
      setAnchor(id);
    };
    const clear = () => {
      setSelected(new Set());
      setAnchor(null);
    };
    const selectAll = () => {
      setSelected(new Set(orderedIds));
      setAnchor(orderedIds[0] ?? null);
    };
    /** Keyboard on a focused row: Space toggles it, Ctrl+A selects all, Escape clears. */
    const onKey = (id: string) => (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === ' ' && e.target === e.currentTarget) {
        e.preventDefault();
        click(id, { ctrlKey: true, metaKey: false, shiftKey: false });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectAll();
      } else if (e.key === 'Escape' && selected.size) {
        e.preventDefault();
        clear();
      }
    };
    return { click, clear, selectAll, onKey };
  }, [anchor, orderedIds, selected]);

  return { selected, count: selected.size, has: (id: string) => selected.has(id), ...api };
}

export type Selection = ReturnType<typeof useSelection>;

/** Lets a row read the list's selection without prop drilling. */
export const SelectionContext = createContext<Selection | null>(null);
export const useListSelection = () => useContext(SelectionContext);

/** Bulk-action bar shown above a list while items are selected. */
export function SelectionBar({ count, label, actions, onClear }: {
  count: number;
  label: string;
  actions: { id: string; label: string; onRun: () => void }[];
  onClear: () => void;
}) {
  if (!count) return null;
  return (
    <div className="selection-bar" role="toolbar" aria-label="عملیات روی موارد انتخاب‌شده">
      <span className="selection-count t-label-m">{label.replace('{n}', String(count))}</span>
      {actions.map((a) => (
        <IosBtn key={a.id} type="button" className="btn btn-sm" onClick={a.onRun}>
          {a.label}
        </IosBtn>
      ))}
      <IosBtn type="button" className="btn btn-text btn-sm" onClick={onClear}>
        لغو انتخاب
      </IosBtn>
    </div>
  );
}
