/**
 * @file Capacitor native configuration for NutriTrack AI Android app.
 */
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nutritrack.ai',
  appName: 'NutriTrack AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosIsEncryption: true,
      androidIsEncryption: true,
    },
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 1200,
    },
  },
};

export default config;
