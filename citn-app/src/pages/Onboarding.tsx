import {
  IonContent,
  IonPage,
  IonButton,
} from '@ionic/react';

import { Preferences } from '@capacitor/preferences';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination } from 'swiper/modules';
import { useHistory } from 'react-router';
import { useRef } from 'react';

import 'swiper/css';
import 'swiper/css/pagination';

import type { Swiper as SwiperType } from 'swiper';

const Onboarding: React.FC = () => {

  const history = useHistory();

  const swiperRef = useRef<SwiperType | null>(null);

  // Finish onboarding
  const finishOnboarding = async () => {
    await Preferences.set({
      key: 'onboarded',
      value: 'true',
    });

    history.replace('/login');
  };

  // Go to next slide
  const goNext = () => {
    if (swiperRef.current) {
      swiperRef.current.slideNext();
    }
  };

  // Handle video autoplay
  const handleSlideChange = (swiper: SwiperType) => {

    // Stop all videos
    document.querySelectorAll('video').forEach((v) => {
      v.pause();
      v.currentTime = 0;
    });

    // Play active video if exists
    const activeSlide = swiper.slides[swiper.activeIndex];
    const video = activeSlide.querySelector('video') as HTMLVideoElement;

    if (video) {
      video.play().catch(() => {
        console.log('Autoplay blocked');
      });
    }
  };

  return (
    <IonPage>

      <IonContent fullscreen scrollY={false}>

        <Swiper
          modules={[Pagination]}
          pagination={{ clickable: true }}
          className="onboard-swiper"

          onSwiper={(swiper) => {
            swiperRef.current = swiper;

            setTimeout(() => {
              handleSlideChange(swiper);
            }, 300);
          }}

          onSlideChange={handleSlideChange}
        >

          {/* Slide 1 - Image */}
          <SwiperSlide>
            <div className="image-slide">

              <img
                src="./intro1.png"
                alt="Welcome"
                className="onboard-image"
              />

            </div>
          </SwiperSlide>


          {/* Slide 2 - Video */}
          <SwiperSlide>
            <div className="video-slide">

              <video
                muted
                playsInline
                preload="auto"
                className="onboard-video"
                onEnded={goNext}
              >
                <source src="./intro2.mp4" type="video/mp4" />
              </video>

            </div>
          </SwiperSlide>


          {/* Slide 3 - Final Image + Overlay */}
          <SwiperSlide>
            <div
              className="final-slide"
              style={{
                backgroundImage: `url('./intro3.png')`
              }}
            >

              <div className="overlay">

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

            </div>
          </SwiperSlide>

        </Swiper>

      </IonContent>


      {/* Styles */}
      <style>{`

        /* Swiper */
        .onboard-swiper {
          width: 100vw;
          height: 100vh;
        }


        /* Image Slide */
        .image-slide {
          width: 100vw;
          height: 100vh;

          display: flex;
          justify-content: center;
          align-items: center;

          background: #000;
        }

        .onboard-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }


        /* Video Slide */
        .video-slide {
          width: 100vw;
          height: 100vh;

          background: black;

          display: flex;
          justify-content: center;
          align-items: center;
        }

        .onboard-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }


        /* Final Slide */
        .final-slide {
          width: 100vw;
          height: 100vh;

          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;

          display: flex;
          justify-content: center;
          align-items: center;
        }


        /* Overlay Content */
        .overlay {
          width: 100%;
          height: 100%;


          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;

          text-align: center;
          padding: 28px;

          color: white;
        }


        .overlay h1 {
          font-size: 30px;
          font-weight: 700;
          margin-bottom: 14px;
        }


        .overlay p {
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

        /* Swiper Pagination Dots */

.swiper-pagination {
  bottom: 40px !important; /* Move up from bottom */
}

.swiper-pagination-bullet {
  background: rgba(255, 255, 255, 0.6);
  opacity: 1;
  width: 8px;
  height: 8px;
  margin: 0 10px !important;
}

.swiper-pagination-bullet-active {
  background: #ffffff;
  width: 10px;
  height: 10px;
}


      `}</style>

    </IonPage>
  );
};

export default Onboarding;
