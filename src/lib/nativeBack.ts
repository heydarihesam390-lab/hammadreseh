import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';

/**
 * Android hardware Back inside the native shell.
 * Without a listener, Capacitor exits the app whenever the WebView has no history entry to return to.
 * The router keeps its own history (idx on each entry, overlays push entries too), so Back walks that
 * stack first and only closes the app from the home screen with nothing open.
 */
export function installNativeBack() {
  if (!Capacitor.isNativePlatform()) return;
  CapacitorApp.addListener('backButton', () => {
    const st = window.history.state as { idx?: number; overlay?: string } | null;
    if ((st?.idx ?? 0) > 0 || st?.overlay) {
      window.history.back();
      return;
    }
    CapacitorApp.exitApp();
  });
}
