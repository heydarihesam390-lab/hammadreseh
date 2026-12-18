import { useDesignSystem } from '../ds';
import { Mic, Search } from 'lucide-react';
import '../styles/admin.css';

/** Search bar that floats above the bottom of the screen (glass capsule with a magnifier and a mic). */
export function FloatingSearch({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const win11 = useDesignSystem() === 'windows-11';
  return (
    <div className="float-search" role="search">
      <Search aria-hidden size={18} />
      <label className="sr-only" htmlFor={id}>{placeholder}</label>
      <input id={id} type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {win11 && <kbd className="kbd-hint" aria-label="میان‌بر: Ctrl+K">Ctrl K</kbd>}
      <Mic aria-hidden size={18} />
    </div>
  );
}
