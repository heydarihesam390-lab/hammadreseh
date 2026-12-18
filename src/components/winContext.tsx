import { useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { Menu, MenuItem, MenuList, MenuPopover, MenuDivider, MenuTrigger } from '@fluentui/react-components';
import type { LucideIcon } from 'lucide-react';
import { useDesignSystem } from '../ds';
import { winGlyph } from '../ds/win-glyphs';

/*
 * Windows 11 context menus (WinUI MenuFlyout behaviour, built on Fluent Menu).
 *
 * Interaction model
 *  - Pointer: right-click opens the menu at the pointer (clamped to the viewport by Fluent positioning).
 *  - Keyboard: the ContextMenu key or Shift+F10 opens it near the focused row.
 *  - Keys inside the menu: Up/Down move, Home/End jump, Enter/Space activate, Escape closes and returns focus.
 *  - Click outside closes without action.
 *  - Shortcut hints are shown as secondary content on each item.
 *  - Other designs: bindings are empty and no menu is rendered, so their behaviour is unchanged.
 */

/** An item either runs `onSelect`, or opens a submenu through `children`. */
export type CtxEntry =
  | { kind?: 'item'; id: string; label: string; icon?: LucideIcon; shortcut?: string; disabled?: boolean; onSelect?: () => void; children?: CtxEntry[] }
  | { kind: 'divider'; id: string };

// Fluent glyph components are created once per icon; creating them on every render would remount the icon.
const glyphCache = new WeakMap<LucideIcon, LucideIcon>();
function glyphOf(icon: LucideIcon): LucideIcon {
  let g = glyphCache.get(icon);
  if (!g) {
    g = winGlyph(icon);
    glyphCache.set(icon, g);
  }
  return g;
}

/** Renders entries recursively. Submenus open on hover/ArrowRight and close with the whole menu when an item runs. */
function renderEntries(list: CtxEntry[], close: () => void): ReactNode[] {
  return list.map((en) => {
    if (en.kind === 'divider') return <MenuDivider key={en.id} />;
    const Icon = en.icon ? glyphOf(en.icon) : undefined;
    const icon = Icon ? <Icon aria-hidden /> : undefined;
    if (en.children && en.children.length) {
      return (
        <Menu key={en.id} positioning={{ position: 'after', align: 'top', offset: 2 }}>
          <MenuTrigger disableButtonEnhancement>
            <MenuItem disabled={en.disabled} icon={icon} aria-haspopup="menu">
              {en.label}
            </MenuItem>
          </MenuTrigger>
          <MenuPopover className="win-ctx-popover">
            <MenuList>{renderEntries(en.children, close)}</MenuList>
          </MenuPopover>
        </Menu>
      );
    }
    return (
      <MenuItem
        key={en.id}
        disabled={en.disabled}
        icon={icon}
        secondaryContent={en.shortcut}
        onClick={() => {
          close();
          en.onSelect?.();
        }}
      >
        {en.label}
      </MenuItem>
    );
  });
}

export function useWinContextMenu(build: () => CtxEntry[]) {
  const ds = useDesignSystem();
  const enabled = ds === 'windows-11';
  const [pt, setPt] = useState<{ x: number; y: number } | null>(null);

  const bind = enabled
    ? {
        onContextMenu: (e: MouseEvent<HTMLElement>) => {
          e.preventDefault();
          e.stopPropagation();
          setPt({ x: e.clientX, y: e.clientY });
        },
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            e.stopPropagation();
            const r = e.currentTarget.getBoundingClientRect();
            setPt({ x: r.left + 24, y: r.top + r.height / 2 });
          }
        },
      }
    : {};

  const menu: ReactNode =
    enabled && pt ? (
      <Menu
        open
        onOpenChange={(_, d) => {
          if (!d.open) setPt(null);
        }}
        positioning={{
          target: virtual(pt.x, pt.y),
          position: 'below',
          align: 'start',
          fallbackPositions: ['above', 'after', 'before'],
          offset: 2,
        }}
      >
        <MenuPopover className="win-ctx-popover">
          <MenuList>{renderEntries(build(), () => setPt(null))}</MenuList>
        </MenuPopover>
      </Menu>
    ) : null;

  return { bind, menu };
}

/** A zero-size element at the pointer, used as the menu anchor. */
function virtual(x: number, y: number) {
  const rect = { x, y, top: y, left: x, bottom: y, right: x, width: 0, height: 0, toJSON() { return this; } } as DOMRect;
  return { getBoundingClientRect: () => rect };
}

/** A list item that carries its own context menu (Windows 11 only). */
export function CtxLi({ entries, children, ...rest }: HTMLAttributes<HTMLLIElement> & { entries: () => CtxEntry[] }) {
  const cm = useWinContextMenu(entries);
  return (
    <>
      <li {...rest} {...cm.bind}>
        {children}
      </li>
      {cm.menu}
    </>
  );
}
