import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.citn.app',
  appName: 'CITN Institute',
  webDir: 'dist',

  server: {
    cleartext: true, // allow http
    allowNavigation: [
      '192.168.29.27',
      'citn.in'
    ]
  },

  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      fadeOutDuration: 500,
      showSpinner: false,
    },
  },
};

export default config;
