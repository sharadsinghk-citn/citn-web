import {
  IonPage,
  IonContent,
  IonSpinner,
  IonButton,
  IonIcon,
} from '@ionic/react';

import {
  refreshOutline,
  cloudOfflineOutline,
} from 'ionicons/icons';

import { useEffect, useState } from 'react';

const HOME_URL = 'https://www.citn.in/login?app=true';

const Home: React.FC = () => {

  const [online, setOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);


  // Real Internet Check
  const checkInternet = async () => {
    try {
      await fetch('https://www.google.com/generate_204', {
        mode: 'no-cors',
      });
      return true;
    } catch {
      return false;
    }
  };


  // Auto Check Every 5s
  useEffect(() => {

    const check = async () => {
      const ok = await checkInternet();
      setOnline(ok);
    };

    check();

    const interval = setInterval(check, 5000);

    return () => clearInterval(interval);

  }, []);


  // Retry
  const retry = async () => {

    setLoading(true);

    const ok = await checkInternet();

    if (ok) {
      setOnline(true);
      setReloadKey(k => k + 1);
    } else {
      setOnline(false);
      setLoading(false);
    }
  };


  return (
    <IonPage>
      <IonContent fullscreen>


        {/* LOADING */}
        {online && loading && (

          <div className="loader">
            <IonSpinner name="crescent" />
            <p>Loading CITN...</p>
          </div>

        )}


        {/* OFFLINE */}
        {!online && (

          <div
            className="offline-bg"
            style={{ backgroundImage: `url('./intro3.png')` }}
          >

            <div className="overlay">

              <IonIcon
                icon={cloudOfflineOutline}
                className="icon"
              />

              <h2>No Internet</h2>

              <p>Please check your connection</p>

              <IonButton className="btn" onClick={retry}>
                <IonIcon slot="start" icon={refreshOutline} />
                Retry
              </IonButton>

            </div>

          </div>

        )}


        {/* WEBVIEW */}
        {online && (

          <iframe
            key={reloadKey}
            src={HOME_URL}
            className="webview"

            onLoad={() => setLoading(false)}

            onError={() => {
              setOnline(false);
              setLoading(false);
            }}
          />

        )}


        {/* STYLES */}
        <style>{`

          .webview {
            width: 100%;
            height: 100%;
            border: none;
          }

          .loader {
            width: 100%;
            height: 100%;
            background: white;

            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
          }

          .loader p {
            margin-top: 12px;
            opacity: 0.7;
          }

          .offline-bg {
            width: 100%;
            height: 100%;

            background-size: cover;
            background-position: center;

            display: flex;
            justify-content: center;
            align-items: center;
          }

          .overlay {
            width: 100%;
            height: 100%;

            background: rgba(0,0,0,0.6);

            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;

            text-align: center;
            color: white;
            padding: 24px;
          }

          .icon {
            font-size: 72px;
            color: #ad2732;
            margin-bottom: 16px;
          }

          .btn {
            width: 180px;

            --background: #ad2732;
            --color: white;

            border-radius: 10px;
            font-weight: 600;
          }

        `}</style>

      </IonContent>
    </IonPage>
  );
};

export default Home;
