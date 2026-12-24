import { Children, isValidElement, type ChangeEvent, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Select as GlisseSelect, type SelectItem } from 'glisse';
import { useDsMeta } from '../ds';
import { isIosSafari } from '../lib/browser';

type OptionProps = { value?: string | number; children?: ReactNode; disabled?: boolean };

/** Plain text of an <option>'s children (strings and numbers only, as the app writes them). */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return '';
}

/** Turns <option> and <optgroup> children into Glisse items. Groups are flattened (Glisse Select has no groups). */
function itemsOf(children: ReactNode): SelectItem[] {
  const items: SelectItem[] = [];
  const walk = (nodes: ReactNode) => {
    Children.forEach(nodes, (c) => {
      if (!isValidElement(c)) return;
      const p = c.props as OptionProps & { children?: ReactNode };
      if (c.type === 'option') {
        const label = textOf(p.children);
        const value = p.value !== undefined ? String(p.value) : label;
        items.push({ value, label, disabled: p.disabled });
      } else if (c.type === 'optgroup') {
        walk(p.children);
      }
    });
  };
  walk(children);
  return items;
}

/**
 * A <select> with the same props the app already uses. On iPhone outside Safari it is Glisse's Select (ComboBox). Safari on iPhone and
 * other designs get the native select. onChange still receives an event-like object with target.value.
 */
export function IosSelect({ children, value, defaultValue, onChange, className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  const { family } = useDsMeta();
  const v = value !== undefined && value !== null ? String(value) : undefined;
  const d = defaultValue !== undefined && defaultValue !== null ? String(defaultValue) : undefined;
  // Safari on iPhone keeps the browser's own list. Other browsers on iPhone get the Glisse ComboBox.
  // Other designs (Windows) keep the plain select.
  if (family !== 'apple' || isIosSafari()) {
    return (
      <select {...rest} className={className} value={value} defaultValue={defaultValue} onChange={onChange}>
        {children}
      </select>
    );
  }
  const handle = (next: string) => {
    if (!onChange) return;
    const ev = { target: { value: next }, currentTarget: { value: next } } as unknown as ChangeEvent<HTMLSelectElement>;
    onChange(ev);
  };
  return (
    <GlisseSelect
      {...(rest as Record<string, unknown>)}
      className={(className ?? '').replace(/\blg-input\b/g, '').trim() || undefined}
      items={itemsOf(children)}
      value={v}
      defaultValue={d}
      onValueChange={handle}
    />
  );
}

