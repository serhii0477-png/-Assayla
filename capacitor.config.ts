import type { CapacitorConfig } from '@capacitor/cli';
import { APP_NAME, APPLICATION_ID } from './src/app-id';

/**
 * The applicationId lives only in src/app-id.ts (TZ §1: it can't change after the first
 * Google Play upload).
 */
const config: CapacitorConfig = {
  appId: APPLICATION_ID,
  appName: APP_NAME,
  webDir: 'dist',
  android: {
    // No mixed content, no WebView debugging in release builds.
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false, // hidden by the app once the first screen is ready
      backgroundColor: '#FCEFE7',
      showSpinner: false,
    },
  },
};

export default config;
