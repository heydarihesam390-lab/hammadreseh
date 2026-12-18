import { useSyncExternalStore, type ReactNode } from 'react';
import { FluentProvider, webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { useDesignSystem } from './index';

/**
 * Windows 11 is built with Fluent 2 React components (@fluentui/react-components).
 * Only the windows-11 design gets the provider; other designs keep their own components.
 */

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => mo.disconnect();
}
const isDarkNow = () => document.documentElement.dataset.theme === 'dark';

export function useIsDarkTheme() {
  return useSyncExternalStore(subscribeTheme, isDarkNow, () => false);
}

export function useIsWin11() {
  return useDesignSystem() === 'windows-11';
}

export function WinFluentProvider({ children }: { children: ReactNode }) {
  const ds = useDesignSystem();
  const dark = useIsDarkTheme();
  if (ds !== 'windows-11') return <>{children}</>;
  return (
    <FluentProvider theme={dark ? webDarkTheme : webLightTheme} dir={document.documentElement.dir === 'ltr' ? 'ltr' : 'rtl'} className="win11-fluent-root">
      {children}
    </FluentProvider>
  );
}
