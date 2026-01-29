import {
  IonPage,
  IonContent,
  IonButton,
  IonIcon,
  IonSpinner,
} from '@ionic/react';

import {
  refreshOutline,
  cloudOfflineOutline,
} from 'ionicons/icons';

import { useEffect, useState } from 'react';

const LOGIN_URL = 'https://www.citn.in/login?app=true';

const Login: React.FC = () => {

  const [online, setOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);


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


  useEffect(() => {

    const check = async () => {
      const ok = await checkInternet();
      setOnline(ok);
    };

    check();

    const i = setInterval(check, 5000);

    return () => clearInterval(i);

  }, []);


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


        {/* WEB */}
        {online && (

          <iframe
            key={reloadKey}
            src={LOGIN_URL}
            className="webview"

            onLoad={() => setLoading(false)}

            onError={() => {
              setOnline(false);
              setLoading(false);
            }}
          />

        )}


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
            opacity: .7;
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

            background: rgba(0,0,0,.6);

            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;

            color: white;
            text-align: center;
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

export default Login;
