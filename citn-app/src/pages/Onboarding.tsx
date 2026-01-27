import {
  IonContent,
  IonPage,
  IonButton,
} from '@ionic/react';

import { Preferences } from '@capacitor/preferences';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination } from 'swiper/modules';
import { useHistory } from 'react-router';

import 'swiper/css';
import 'swiper/css/pagination';

const Onboarding: React.FC = () => {

  const history = useHistory();

  const finishOnboarding = async () => {
    await Preferences.set({
      key: 'onboarded',
      value: 'true',
    });

    history.replace('/login');
  };

  return (
    <IonPage>

      {/* Fullscreen Content */}
      <IonContent fullscreen scrollY={false}>

        <Swiper
          modules={[Pagination]}
          pagination={{ clickable: true }}
          className="onboard-swiper"
        >

          {/* Slide 1 */}
          <SwiperSlide>
            <div className="video-slide">
              <video
                autoPlay
                loop
                muted
                playsInline
                className="onboard-video"
              >
                <source src="./intro1.mp4" type="video/mp4" />
              </video>
            </div>
          </SwiperSlide>


          {/* Slide 2 */}
          <SwiperSlide>
            <div className="video-slide">
              <video
                autoPlay
                loop
                muted
                playsInline
                className="onboard-video"
              >
                <source src="./intro2.mp4" type="video/mp4" />
              </video>
            </div>
          </SwiperSlide>


          {/* Slide 3 - Final */}
          <SwiperSlide>
            <div className="final-slide">

              <h1>Welcome to CITN Institute</h1>

              <p>
                Learn smarter, practice better, and achieve
                your academic goals with expert guidance.
              </p>

              <IonButton
                expand="block"
                className="start-btn"
                onClick={finishOnboarding}
              >
                Start Learning
              </IonButton>

            </div>
          </SwiperSlide>

        </Swiper>

      </IonContent>


      {/* Inline Styles */}
      <style>{`

        /* Swiper Full Screen */
        .onboard-swiper {
          width: 100vw;
          height: 100vh;
        }


        /* Video Slides */
        .video-slide {
          width: 100vw;
          height: 100vh;

          background: black;

          display: flex;
          justify-content: center;
          align-items: center;
        }


        /* Video */
        .onboard-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }


        /* Final Slide */
        .final-slide {
          width: 100vw;
          height: 100vh;

          background: linear-gradient(135deg, #ff9800, #ff5722);
          color: white;

          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;

          text-align: center;
          padding: 28px;
        }


        .final-slide h1 {
          font-size: 30px;
          font-weight: 700;
          margin-bottom: 14px;
        }


        .final-slide p {
          font-size: 16px;
          max-width: 320px;
          line-height: 1.5;
          opacity: 0.95;
          margin-bottom: 36px;
        }


        /* Button */
        .start-btn {
          width: 80%;
          max-width: 280px;

          --background: #ad2732;
          --color: #ffffff;

          font-weight: 600;
          letter-spacing: 0.5px;
          border-radius: 10px;
        }

      `}</style>

    </IonPage>
  );
};

export default Onboarding;
