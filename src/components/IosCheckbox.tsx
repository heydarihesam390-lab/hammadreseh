import { type ChangeEvent, type InputHTMLAttributes } from 'react';
import { Checkbox as GlisseCheckbox } from 'glisse';
import { useDsMeta } from '../ds';

/**
 * A checkbox with the props the app already uses (checked, onChange). On iPhone it is Glisse's Checkbox;
 * the onChange receives an event-like object with target.checked. Other designs get the native input.
 */
export function IosCheckbox({ checked, onChange, className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const { family } = useDsMeta();
  if (family !== 'apple') {
    return <input type="checkbox" {...rest} className={className} checked={checked} onChange={onChange} />;
  }
  const handle = (next: boolean) => {
    if (!onChange) return;
    const ev = { target: { checked: next }, currentTarget: { checked: next } } as unknown as ChangeEvent<HTMLInputElement>;
    onChange(ev);
  };
  return (
    <GlisseCheckbox
      {...rest}
      className={className}
      checked={checked}
      onCheckedChange={handle}
    />
  );
}
