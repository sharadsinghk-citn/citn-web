import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {

  appId: 'in.citn.app',
  appName: 'CITN Institute',

  webDir: 'dist',

  server: {

    androidScheme: 'https',

    cleartext: false, // ❗ disable http

    allowNavigation: [
      'app.citn.in',
      'citn.in',
      '*.citn.in'
    ],

  },

  plugins: {

    SplashScreen: {

      launchShowDuration: 1200,
      fadeOutDuration: 400,

      showSpinner: false,

      backgroundColor: '#ffffff',

      splashFullScreen: true,
      splashImmersive: true,
    },

  },

};

export default config;
