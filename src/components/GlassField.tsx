import { forwardRef, useRef, useImperativeHandle, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useGlassOver } from '../ds/glassPane';
import { Input as FluentInput, Textarea as FluentTextarea } from '@fluentui/react-components';
import { useIsWin11 } from '../ds/fluent';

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
  if (win11) return <FluentInput ref={ref} className={className.replace(/\blg-input\b/g, '').trim() || undefined} appearance="outline" {...(rest as object)} />;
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
  if (win11) return <FluentTextarea ref={ref} className={className.replace(/\blg-input\b/g, '').trim() || undefined} appearance="outline" {...(rest as object)} />;
  return <textarea ref={ref} className={`lg-input ${live ? 'lg-live' : ''} ${className}`.trim()} {...rest} />;
});
