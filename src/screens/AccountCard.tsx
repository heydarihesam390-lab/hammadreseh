import { useId, useState, type FormEvent } from 'react';
import { GlassInput } from '../components/GlassField';
import { Dialog, snackbar } from '../components/overlays';
import { authConfigured, login, logout, useAuth, type AuthError } from '../lib/auth';
import { useRole } from '../lib/role';
import { useRouter } from '../lib/router';
import { IosBtn } from '../components/ui';

/**
 * Account block at the top of the Profile screen. Students sign in with the username and password that the
 * school gives them. There is no registration and no email address. Signed-in: name and sign-out.
 */
export function AccountCard() {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const role = useRole();
  const { navigate } = useRouter();

  if (auth.status === 'loading') {
    return (
      <section className="account-card" aria-busy="true">
        <p className="t-body-m muted">در حال بررسی ورود…</p>
      </section>
    );
  }

  if (auth.status === 'signed-in' && auth.user) {
    const user = auth.user;
    return (
      <section className="account-card" aria-label="حساب کاربری">
        <div className="list-group">
          <div className="list-item">
            <span className="li-text">
              <span className="li-headline">{user.name}</span>
              <span className="li-supporting">نام کاربری: {user.email}</span>
            </span>
          </div>
          {role !== 'student' && (
            <button type="button" className="list-item ripple" onClick={() => navigate(role === 'deputy' ? '/deputy' : '/admin')}>
              <span className="li-text">
                <span className="li-headline">{role === 'admin' ? 'پنل مدیر' : role === 'deputy' ? 'پنل معاون' : 'پنل معلم'}</span>
                <span className="li-supporting">{role === 'admin' ? 'نمره، امتیاز و تکالیف دانش‌آموزان' : role === 'deputy' ? 'فهرست و سابقهٔ دانش‌آموزان' : 'نمره، امتیاز و تکلیف درس من'}</span>
              </span>
            </button>
          )}
          <button
            type="button"
            className="list-item ripple"
            disabled={busy}
            onClick={() => setConfirmOut(true)}
          >
            <span className="li-text">
              <span className="li-headline" style={{ color: 'var(--md-sys-error)' }}>خروج از حساب</span>
            </span>
          </button>
        </div>
        <Dialog
          open={confirmOut}
          onClose={() => setConfirmOut(false)}
          title="از حساب خارج می‌شوید؟"
          actions={
            <>
              <IosBtn type="button" className="btn btn-text ripple" onClick={() => setConfirmOut(false)}>
                انصراف
              </IosBtn>
              <IosBtn
                type="button"
                className="btn btn-text ripple"
                disabled={busy}
                onClick={async () => {
                  setConfirmOut(false);
                  setBusy(true);
                  await logout();
                  setBusy(false);
                  snackbar.show('از حساب خارج شدید');
                }}
              >
                خروج
              </IosBtn>
            </>
          }
        >
          <p>برای ورود دوباره باید نام کاربری و رمز خود را وارد کنید.</p>
        </Dialog>
      </section>
    );
  }

  return (
    <section className="account-card" aria-label="ورود">
      <div className="list-group">
        <button type="button" className="list-item ripple" onClick={() => setOpen(true)}>
          <span className="li-text">
            <span className="li-headline">ورود به حساب</span>
            <span className="li-supporting">با نام کاربری و رمزی که مدرسه داده است</span>
          </span>
        </button>
      </div>
      <LoginDialog open={open} onClose={() => setOpen(false)} />
    </section>
  );
}

function LoginDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [error, setError] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = { username: useId(), password: useId() };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const err = await login({ username: String(f.get('username') ?? ''), password: String(f.get('password') ?? '') });
    setBusy(false);
    if (err) return setError(err);
    snackbar.show('وارد شدید');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="ورود به حساب"
      actions={
        <IosBtn type="button" className="btn btn-text ripple" onClick={onClose}>
          انصراف
        </IosBtn>
      }
    >
      {!authConfigured && (
        <p className="field-hint error-hint" role="alert">
          سرویس حساب کاربری تنظیم نشده است.
        </p>
      )}
      <form onSubmit={submit} noValidate aria-describedby={error ? 'auth-error' : undefined}>
        <div className="lg-form">
        <div>
          <label htmlFor={ids.username}>نام کاربری</label>
          <GlassInput id={ids.username} className="lg-input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" required />
        </div>
        <div>
          <label htmlFor={ids.password}>رمز عبور</label>
          <GlassInput id={ids.password} className="lg-input" name="password" type="password" autoComplete="current-password" dir="ltr" required />
        </div>
        </div>
        {error && (
          <p id="auth-error" className="field-hint error-hint" role="alert">
            {error.message}
          </p>
        )}
        <IosBtn type="submit" className="btn btn-filled ripple" disabled={busy} style={{ marginTop: 12, width: '100%' }}>
          {busy ? 'در حال ورود…' : 'ورود'}
        </IosBtn>
      </form>
    </Dialog>
  );
}
