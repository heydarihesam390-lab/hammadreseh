import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Slider } from 'glisse';
import { useDesignSystem } from '.';

/**
 * Range input used by the settings sliders. It is the native `input[type=range]` on every design, styled by
 * the `.ios-range` rules in iphone.css. The Liquid Glass `<lg-slider>` was removed: its thumb could be
 * invisible in the iPhone design, so the native control, with its own visible thumb, keyboard and
 * screen-reader behaviour, is used instead.
 * `valueText` and `describedBy` are set on the input.
 */
export function IosRange({
  value,
  min,
  max,
  step,
  onValue,
  ariaLabel,
  labelledBy,
  describedBy,
  valueText,
  className,
  style,
  children,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onValue: (n: number) => void;
  ariaLabel?: string;
  labelledBy?: string;
  describedBy?: string;
  valueText?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    if (labelledBy) el.setAttribute('aria-labelledby', labelledBy);
    else el.removeAttribute('aria-labelledby');
    if (describedBy) el.setAttribute('aria-describedby', describedBy);
    else el.removeAttribute('aria-describedby');
    if (valueText) el.setAttribute('aria-valuetext', valueText);
    else el.removeAttribute('aria-valuetext');
  });

  // Fraction of the range, read by the CSS fill gradient.
  const t = max > min ? (value - min) / (max - min) : 0;
  // iPhone: Glisse Slider (Liquid Glass thumb). It is controlled, so it works with the value prop as is.
  if (useDesignSystem() === 'iphone') {
    // Glisse's root takes its direction from the nearest `dir`. Setting dir on the input alone leaves the
    // fill and thumb mirrored, so the slider sits in an LTR wrapper that holds the whole control.
    return (
      <>
        <div dir="ltr" className="ios-range-ltr" style={{ width: '100%' }}>
          <Slider
            ref={input}
            className={className}
            style={style}
            min={min}
            max={max}
            step={step}
            value={value}
            aria-label={ariaLabel}
            onValueChange={onValue}
          />
        </div>
        {children}
      </>
    );
  }
  return (
    <>
      <input
        ref={input}
        type="range"
        className={className}
        style={{ ...style, ['--t' as string]: t }}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onValue(Number(e.currentTarget.value))}
      />
      {children}
    </>
  );
}
