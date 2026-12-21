import { forwardRef, useRef, useImperativeHandle, type ChangeEvent, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useGlassOver } from '../ds/glassPane';
import { Input as FluentInput, Textarea as FluentTextarea } from '@fluentui/react-components';
import { useIsWin11 } from '../ds/fluent';
import { useDesignSystem } from '../ds';
import { Glass, Input as GlisseInput } from 'glisse';

/** Off until the text-box rendering is verified: the CSS glass (.lg-input) is shown instead. */
const LIQUID_FIELDS = false;

/**
 * Text boxes with real liquidGL glass. Only the box itself is glass (not the dialog or the page).
 * The glass pane is created once the library is ready; until then the CSS glass (.lg-input) is shown.
 */

export const GlassInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function GlassInput(
  { className = '', ...rest },
  fwd,
) {
  const ref = useRef<HTMLInputElement>(null);
  useImperativeHandle(fwd, () => ref.current as HTMLInputElement);
  const live = useGlassOver(ref, LIQUID_FIELDS);
  const win11 = useIsWin11();
  const ios = useDesignSystem() === 'iphone';
  if (win11) return <FluentInput ref={ref} className={className.replace(/\blg-input\b/g, '').trim() || undefined} appearance="outline" {...(rest as object)} />;
  // iPhone: Glisse Input, only for controlled fields (a `value` prop). Glisse's own state would block typing
  // in an uncontrolled field, so those keep the CSS glass.
  // Glisse's Input owns its value and spreads props after its own onChange, so a passed onChange would break typing.
  // The native onChange is therefore turned into onValueChange, and an uncontrolled field passes defaultValue.
  const textLike = !rest.type || ['text', 'search', 'email', 'tel', 'url', 'password', 'number', 'date', 'time'].includes(rest.type);
  if (ios && textLike) {
    const { onChange, value, defaultValue, ...others } = rest;
    const glisseProps = {
      ...others,
      value: value === null ? undefined : (value as string | undefined),
      defaultValue: defaultValue as string | undefined,
      onValueChange: (next: string) => onChange?.({ target: { value: next }, currentTarget: { value: next } } as unknown as ChangeEvent<HTMLInputElement>),
    } as unknown as Parameters<typeof GlisseInput>[0];
    return <GlisseInput ref={ref} className={className.replace(/\blg-input\b/g, '').trim() || undefined} {...glisseProps} />;
  }
  return <input ref={ref} className={`lg-input ${live ? 'lg-live' : ''} ${className}`.trim()} {...rest} />;
});

export const GlassTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function GlassTextarea(
  { className = '', ...rest },
  fwd,
) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(fwd, () => ref.current as HTMLTextAreaElement);
  const live = useGlassOver(ref, LIQUID_FIELDS);
  const win11 = useIsWin11();
  const ios = useDesignSystem() === 'iphone';
  if (win11) return <FluentTextarea ref={ref} className={className.replace(/\blg-input\b/g, '').trim() || undefined} appearance="outline" {...(rest as object)} />;
  // iPhone: a Glisse Glass surface holds a transparent textarea. The native textarea keeps its ref, value and onChange.
  if (ios) {
    return (
      <Glass className={`ios-textarea-glass ${className.replace(/\blg-input\b/g, '')}`.trim()}>
        <textarea ref={ref} className="ios-textarea" {...rest} />
      </Glass>
    );
  }
  return <textarea ref={ref} className={`lg-input ${live ? 'lg-live' : ''} ${className}`.trim()} {...rest} />;
});
