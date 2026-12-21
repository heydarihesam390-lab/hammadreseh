import { useState } from 'react';
import { Dialog, snackbar } from './overlays';
import { GlassInput } from './GlassField';
import { changePassword, useAuth } from '../lib/auth';
import { IosBtn } from './ui';

const MIN_LENGTH = 8;
const LATER_KEY = 'password-suggestion-later';

/**
 * After the first sign-in of an account made by staff, suggests a new password. Optional: «بعداً» hides it
 * until the next sign-in (for this browser session only). Staff accounts never have the flag.
 */
export function PasswordSuggestionGate() {
  const auth = useAuth();
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER_KEY) === '1');
  const open = auth.status === 'signed-in' && auth.user?.passwordSuggested === true && !later;

  const dismiss = () => {
    sessionStorage.setItem(LATER_KEY, '1');
    setLater(true);
  };

  return <PasswordSuggestionDialog open={open} onLater={dismiss} onDone={() => snackbar.show('رمز عبور تغییر کرد.')} />;
}

export function PasswordSuggestionDialog({ open, onLater, onDone }: { open: boolean; onLater: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    if (password.length < MIN_LENGTH) return setError(`رمز باید حداقل ${MIN_LENGTH} نویسه باشد.`);
    if (password !== confirm) return setError('دو رمز یکسان نیستند.');
    setError(null);
    setBusy(true);
    const res = await changePassword(password);
    setBusy(false);
    if (res) return setError(res.message);
    setPassword('');
    setConfirm('');
    onDone();
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onLater}
      title="تغییر رمز عبور"
      actions={
        <>
          <IosBtn type="button" className="btn btn-text" onClick={onLater} disabled={busy}>بعداً</IosBtn>
          <IosBtn type="button" className="btn btn-filled" onClick={submit} disabled={busy}>
            {busy ? 'در حال ذخیره…' : 'تغییر رمز'}
          </IosBtn>
        </>
      }
    >
      <div className="staff-form">
        <p className="t-body-m" style={{ margin: 0 }}>
          رمز اولیه‌ای که به شما داده شده است، باید تغییر کند. این کار اختیاری است، اما توصیه می‌شود تا حساب شما امن بماند.
        </p>
        <div className="staff-field">
          <label htmlFor="pw-new">رمز جدید</label>
          <GlassInput id="pw-new" type="password" autoComplete="new-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="staff-field">
          <label htmlFor="pw-confirm">تکرار رمز جدید</label>
          <GlassInput id="pw-confirm" type="password" autoComplete="new-password" dir="ltr" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <p role="alert" className="staff-error">{error}</p>}
      </div>
    </Dialog>
  );
}
