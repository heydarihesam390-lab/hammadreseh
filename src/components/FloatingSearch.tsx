import { useDesignSystem } from '../ds';
import { SearchField } from 'glisse';
import { Mic, Search } from 'lucide-react';
import '../styles/admin.css';

/** Search bar that floats above the bottom of the screen (glass capsule with a magnifier and a mic). */
export function FloatingSearch({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const ds = useDesignSystem();
  const win11 = ds === 'windows-11';
  if (ds === 'iphone') {
    // iPhone: Glisse SearchField (magnifier, clear button) inside the same floating position.
    return (
      <div className="float-search ios-float-search" role="search">
        <SearchField id={id} value={value} onValueChange={onChange} placeholder={placeholder} aria-label={placeholder} />
      </div>
    );
  }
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
