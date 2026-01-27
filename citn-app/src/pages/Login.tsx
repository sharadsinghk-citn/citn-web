import { IonPage, IonContent } from '@ionic/react';

const Login: React.FC = () => {
  return (
    <IonPage>
      <IonContent fullscreen>
        <iframe
          src="https://citn.in/login?app=true"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
          }}
        />
      </IonContent>
    </IonPage>
  );
};

export default Login;
