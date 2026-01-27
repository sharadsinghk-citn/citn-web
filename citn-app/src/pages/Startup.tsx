import { IonPage, IonContent, IonSpinner } from '@ionic/react';
import { useEffect } from 'react';
import { useHistory } from 'react-router';
import { Preferences } from '@capacitor/preferences';


const Startup: React.FC = () => {
  const history = useHistory();

useEffect(() => {
  const check = async () => {

    const { value } = await Preferences.get({ key: 'onboarded' });

    if (!value) {
      history.replace('/onboarding');
    } else {
      history.replace('/login');
    }
  };

  setTimeout(check, 1500);

}, []);

  return (
    <IonPage>
      <IonContent
        fullscreen
        className="ion-text-center ion-padding"
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <IonSpinner name="crescent" />
      </IonContent>
    </IonPage>
  );
};

export default Startup;
