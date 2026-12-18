import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ir.hammadreseh.app',
  appName: 'Hammadreseh',
  webDir: 'dist',
  // The app loads the live site, so every Vercel deploy reaches installed apps without a new APK.
  server: {
    url: 'https://hammadreseh.vercel.app',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
