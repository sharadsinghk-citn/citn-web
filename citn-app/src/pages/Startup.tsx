import { IonPage, IonContent, IonSpinner } from '@ionic/react';
import { useEffect } from 'react';
import { useHistory } from 'react-router';
import { Preferences } from '@capacitor/preferences';


const Startup: React.FC = () => {

  const history = useHistory();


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

    const boot = async () => {

      const online = await checkInternet();

      if (!online) {
        history.replace('/offline');
        return;
      }

      const { value } = await Preferences.get({ key: 'onboarded' });

      if (!value) {
        history.replace('/onboarding');
      } else {
        history.replace('/login');
      }
    };

    setTimeout(boot, 1200);

  }, [history]);


  return (
    <IonPage>
      <IonContent fullscreen>


        <div
          className="startup-bg"
          style={{
            backgroundImage: `url('./intro3.png')`
          }}
        >

          <div className="startup-overlay">

            <div className="startup-box">

              <img
                src="./logo2.png"
                alt="CITN"
                className="startup-logo"
              />

              <IonSpinner name="crescent" />

              <p className="startup-text">
                Initializing...
              </p>

            </div>

          </div>

        </div>


        <style>{`

          .startup-bg {
            width: 100%;
            height: 100%;

            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;

            display: flex;
            justify-content: center;
            align-items: center;
          }

          .startup-overlay {
            width: 100%;
            height: 100%;

            background: rgba(0,0,0,0.45);

            display: flex;
            justify-content: center;
            align-items: center;
          }

          .startup-box {
            text-align: center;
            color: white;

            display: flex;
            flex-direction: column;
            align-items: center;
          }

          .startup-logo {
            width: 120px;
            margin-bottom: 20px;
          }

          .startup-text {
            margin-top: 14px;
            font-size: 20px;
            opacity: 0.9;
            letter-spacing: 0.3px;
          }

        `}</style>

      </IonContent>
    </IonPage>
  );
};

export default Startup;
