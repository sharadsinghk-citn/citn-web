import {
  IonContent,
  IonPage,
  IonSpinner,
} from '@ionic/react';

import { useState } from 'react';

const Home: React.FC = () => {

  const [loading, setLoading] = useState(true);

  return (
    <IonPage>

      {/* Loader */}
      {loading && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: '#fff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <IonSpinner name="crescent" />
          <p>Loading CITN...</p>
        </div>
      )}

      <IonContent fullscreen>

        <iframe
          src="https://citn.in/login?app=true"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
          }}
          onLoad={() => setLoading(false)}
        />

      </IonContent>
    </IonPage>
  );
};

export default Home;
