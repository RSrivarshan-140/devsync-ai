import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.devsync.ai',
  appName: 'DevSync AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
  backgroundColor: '#040814',
  android: {
    allowMixedContent: true,
    backgroundColor: '#040814',
  },
  ios: {
    backgroundColor: '#040814',
    contentInset: 'automatic',
  },
};

export default config;
