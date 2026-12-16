import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nutritrack.ai',
  appName: 'NutriTrack AI',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
