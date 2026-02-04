import {
  IonApp,
  IonRouterOutlet,
  setupIonicReact
} from '@ionic/react';

import { IonReactRouter } from '@ionic/react-router';
import { Route, Redirect, useHistory } from 'react-router-dom';

import { useEffect } from 'react';

import { App as CapacitorApp } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';

import Startup from './pages/Startup';
import Onboarding from './pages/Onboarding';
import Login from './pages/Login';
import Home from './pages/Home';
import Offline from './pages/Offline';

/* Core CSS */
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

import './theme/variables.css';

setupIonicReact();

/* ✅ Deep Link Handler (HTTPS) */
const DeepLinkHandler: React.FC = () => {

  const history = useHistory();

  useEffect(() => {

    const listener = CapacitorApp.addListener(
      'appUrlOpen',
      async (event) => {

        const url = event.url;

        console.log('Deep link:', url);

        // ✅ Only accept HTTPS app link
        if (!url.startsWith('https://app.citn.in/applogin')) return;

        try {

          const parsed = new URL(url);

          const token = parsed.searchParams.get('token');

          if (!token) return;

          // Save token
          await Preferences.set({
            key: 'token',
            value: token,
          });

          console.log('Token saved successfully');

          // Go to dashboard
          history.replace('/home');

        } catch (err) {
          console.error('Deep link error:', err);
        }
      }
    );

    return () => {
      listener.remove();
    };

  }, [history]);

  return null;
};

const App: React.FC = () => (
  <IonApp>
    <IonReactRouter>

      <DeepLinkHandler />

      <IonRouterOutlet>

        <Route exact path="/startup" component={Startup} />
        <Route exact path="/onboarding" component={Onboarding} />
        <Route exact path="/login" component={Login} />
        <Route exact path="/home" component={Home} />
        <Route exact path="/offline" component={Offline} />

        <Route exact path="/">
          <Redirect to="/startup" />
        </Route>

      </IonRouterOutlet>

    </IonReactRouter>
  </IonApp>
);

export default App;
