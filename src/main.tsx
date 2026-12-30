import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { WinFluentProvider } from './ds/fluent';
import '@fontsource-variable/vazirmatn/wght.css';
import 'glisse/styles.css';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/shell.css';
import './styles/screens.css';
/* Design-language layers: scoped by [data-ds] / [data-ds-family] on <html>. */
import './styles/ds/windows.css';
import './styles/ds/windows-10-family.css';
import './styles/ds/windows-11.css';
import './styles/ds/windows-11-foundation.css';
import './styles/ds/windows-11-geometry.css';
import './styles/ds/windows-11-components.css';
import './styles/ds/windows-11-files.css';
import './styles/ds/windows-10.css';
import './styles/ds/iphone.css';
import './styles/ds/iphone-symbols.css';
import './styles/ds/samsung.css';
import './styles/chooser.css';
import './styles/admin.css';
import { App } from './App';
import { initPwa, registerServiceWorker, applyUpdate } from './lib/pwa';
import { installRipple } from './lib/ripple';
import { installReveal } from './ds/reveal';
import { installNativeBack } from './lib/nativeBack';
import { installNotifications } from './lib/notifications';
import { snackbar } from './components/overlays';
import { logout, useAuth } from './lib/auth';
import { clearStudent, loadStudent } from './lib/studentSession';
import { useRole } from './lib/role';

initPwa();
installRipple();
installReveal();
installNativeBack();
void installNotifications().catch(() => {});
registerServiceWorker(() =>
  snackbar.show('نسخهٔ تازهٔ هم‌مدرسه آماده است.', { label: 'به‌روزرسانی', onClick: applyUpdate }, 10000),
);

/**
 * Loads the signed-in student's own data before the app shows. The app remounts (key) on every sign-in and
 * sign-out, so no screen keeps the previous student's data.
 */
function Root() {
  const auth = useAuth();
  const uid = auth.user?.id ?? null;
  const [ready, setReady] = useState<'ok' | 'error' | null>(null);
  const role = useRole();
  useEffect(() => {
    document.documentElement.dataset.role = role;
  }, [role]);

  useEffect(() => {
    if (auth.status === 'loading') return;
    let cancelled = false;
    setReady(null);
    (async () => {
      let result: 'ok' | 'error' = 'ok';
      if (auth.status === 'signed-in' && auth.user) result = await loadStudent(auth.user);
      else clearStudent();
      if (!cancelled) setReady(result);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the signed-in user changes
  }, [auth.status, uid]);

  if (auth.status === 'loading' || ready === null) {
    return <p style={{ padding: 24, textAlign: 'center' }}>در حال بارگذاری…</p>;
  }
  if (ready === 'error') {
    return (
      <div style={{ padding: 24, textAlign: 'center' }} role="alert">
        <p>اطلاعات حساب شما بارگذاری نشد. با مدیر مدرسه تماس بگیرید.</p>
        <button type="button" onClick={() => logout()}>خروج</button>
      </div>
    );
  }
  return <App key={uid ?? 'guest'} />;
}

createRoot(document.getElementById('root')!).render(
  <WinFluentProvider>
    <Root />
  </WinFluentProvider>,
);
