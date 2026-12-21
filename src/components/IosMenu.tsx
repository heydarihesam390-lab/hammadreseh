import { type ReactNode } from 'react';
import { Menu as GlisseMenu, type MenuEntry } from 'glisse';
import { useDsMeta } from '../ds';
import type { LucideIcon } from 'lucide-react';

export type IosMenuItem = {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
};

/**
 * iPhone menu: a Glisse Menu with its own glass trigger. The trigger icon defaults to the ellipsis.
 * Other designs do not render this (their callers keep the anchored Menu), see `useIosMenu`.
 */
export function IosMenu({ items, label, icon }: { items: IosMenuItem[]; label: string; icon?: ReactNode }) {
  const entries: MenuEntry[] = items.map((it) => {
    const Icon = it.icon;
    return {
      label: it.label,
      icon: Icon ? <Icon aria-hidden /> : undefined,
      onSelect: it.onSelect,
      disabled: it.disabled,
      destructive: it.destructive,
    };
  });
  return <GlisseMenu items={entries} aria-label={label} icon={icon} />;
}

/** True on iPhone, where the screen renders IosMenu in place of an IconButton + anchored Menu. */
export function useIosMenu(): boolean {
  return useDsMeta().family === 'apple';
}
