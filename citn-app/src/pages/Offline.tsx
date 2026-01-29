import {
  IonPage,
  IonContent,
  IonButton,
  IonIcon,
} from '@ionic/react';

import {
  refreshOutline,
  cloudOfflineOutline,
} from 'ionicons/icons';

import { useHistory } from 'react-router';


const Offline: React.FC = () => {

  const history = useHistory();


  // Go to Startup for Re-check
  const retryApp = () => {
    history.replace('/startup');
  };


  return (
    <IonPage>
      <IonContent fullscreen>


        {/* Background */}
        <div
          className="offline-bg"
          style={{
            backgroundImage: `url('./intro3.png')`
          }}
        >

          {/* Overlay */}
          <div className="overlay">

            <IonIcon
              icon={cloudOfflineOutline}
              className="icon"
            />

            <h2>No Internet</h2>

            <p>
              Please check your connection and try again.
            </p>


            <IonButton
              className="btn"
              onClick={retryApp}
            >
              <IonIcon slot="start" icon={refreshOutline} />
              Retry
            </IonButton>

          </div>

        </div>


        {/* Styles */}
        <style>{`

          .offline-bg {
            width: 100%;
            height: 100%;

            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;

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

            color: white;
            text-align: center;
            padding: 24px;
          }


          .icon {
            font-size: 80px;
            color: #ad2732;
            margin-bottom: 20px;
          }


          .overlay h2 {
            font-size: 26px;
            font-weight: 600;
            margin-bottom: 8px;
          }


          .overlay p {
            font-size: 15px;
            max-width: 280px;
            line-height: 1.5;
            opacity: 0.9;
            margin-bottom: 28px;
          }


          .btn {
            width: 180px;

            --background: #ad2732;
            --color: white;

            border-radius: 10px;
            font-weight: 600;
            letter-spacing: 0.4px;
          }

        `}</style>


      </IonContent>
    </IonPage>
  );
};

export default Offline;
