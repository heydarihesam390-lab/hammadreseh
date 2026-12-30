import { Switch } from 'glisse';
import { haptic } from '../lib/store';
import { GLISSE_SPEED, GlisseTempo } from './glisseSpeed';

/**
 * iPhone toggle: Glisse `Switch` (Liquid Glass). It renders a button with role="switch", so keyboard
 * (Space), focus and screen-reader behaviour come from the native control. The wrapper stops clicks
 * from reaching the settings row behind the switch.
 */
export function IosLgSwitch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <span className="ios-lg-switch-wrap" onClick={(e) => e.stopPropagation()}>
      <GlisseTempo value={GLISSE_SPEED.switch} />
      <Switch
        id={id}
        checked={checked}
        aria-label={label}
        className="ios-lg-switch"
        onCheckedChange={(v) => {
          haptic(6);
          onChange(v);
        }}
      />
      <GlisseTempo value={GLISSE_SPEED.default} />
    </span>
  );
}
