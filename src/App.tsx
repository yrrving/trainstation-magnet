import { useState, useEffect, useRef } from 'react';
import QRCode from 'react-qr-code';
import './App.css';

type AppState = 'selectLocation' | 'selectSubject' | 'presentation' | 'learnPreview';

interface Location {
  id: string;
  label: string;
  active: boolean;
  demo: boolean;
}

interface Subject {
  id: string;
  title: string;
  enabled: boolean;
  presentation?: {
    loopVideo: {
      provider: string;
      url: string;
      loop: boolean;
      mute: boolean;
    };
    ctaLabel: string;
  };
  tutorial?: {
    video: {
      provider: string;
      url: string;
    };
    timestamps: Array<{ label: string; time: string }>;
    actions: {
      backLabel: string;
      nextLabel: string;
    };
  };
  learnPreview?: {
    description: string;
    thumbnails: Array<{ id: string; label: string }>;
    overlay: {
      text: string;
      qr: {
        enabled: boolean;
        target: string;
      };
    };
  };
}

const locations: Location[] = [
  { id: 'vivalla', label: 'Vivalla – Örebro', active: true, demo: true },
  { id: 'haninge', label: 'Jordbro – Haninge', active: false, demo: false },
  { id: 'skultuna', label: 'Skultuna – Västerås', active: false, demo: false },
  { id: 'karlskoga', label: 'Karlskoga', active: false, demo: false },
];

const subjects: Subject[] = [
  {
    id: 'music',
    title: 'Musik',
    enabled: true,
    presentation: {
      loopVideo: {
        provider: 'youtube',
        url: 'https://youtu.be/dS8ve4fa1P8',
        loop: true,
        mute: true,
      },
      ctaLabel: 'Prova på musik',
    },
    tutorial: {
      video: {
        provider: 'youtube',
        url: 'https://youtu.be/itJUeG_JQrY',
      },
      timestamps: [
        { label: 'Introduktion', time: '0:00' },
        { label: 'Loopar', time: '0:12' },
        { label: 'Effekter', time: '0:49' },
        { label: 'Record / spela in', time: '1:50' },
        { label: 'Spara', time: '2:12' },
        { label: 'Skapa ett hiphop beat', time: '2:43' },
      ],
      actions: {
        backLabel: 'Gå tillbaka',
        nextLabel: 'Vad händer sen?',
      },
    },
    learnPreview: {
      description: 'Så här ser musik ut på Learn',
      thumbnails: [
        { id: 'placeholder-1', label: 'Skapa beats' },
        { id: 'placeholder-2', label: 'Spela in ljud' },
        { id: 'placeholder-3', label: 'Bygga låtar' },
      ],
      overlay: {
        text: 'Fortsätt med musik på Learn.trainstation.se',
        qr: {
          enabled: true,
          target: 'https://learn.trainstation.se',
        },
      },
    },
  },
  {
    id: 'spelutveckling',
    title: 'Spelutveckling',
    enabled: false,
  },
];

function getYouTubeVideoId(url: string): string {
  const match = url.match(/youtu\.be\/([^?]+)|v=([^&]+)/);
  return match?.[1] || match?.[2] || '';
}

function timeToSeconds(time: string): number {
  const parts = time.split(':').map(Number);
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

// Declare YouTube IFrame API types
interface YTPlayer {
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    elementId: string,
    options: { videoId: string; playerVars?: Record<string, number> }
  ) => YTPlayer;
}

declare global {
  interface Window {
    YT: YTNamespace | undefined;
    onYouTubeIframeAPIReady: () => void;
  }
}

function App() {
  const [state, setState] = useState<AppState>('selectLocation');
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const tutorialPlayerRef = useRef<YTPlayer | null>(null);

  // Load YouTube IFrame API
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }
  }, []);

  function handleSelectLocation(location: Location) {
    setSelectedLocation(location);
    setState('selectSubject');
  }

  function handleSelectSubject(subject: Subject) {
    setSelectedSubject(subject);
    setState('presentation');
  }

  function handleToggleTutorial() {
    setTutorialOpen(!tutorialOpen);
  }

  function handleShowLearnPreview() {
    setState('learnPreview');
    setTutorialOpen(false);
  }

  function handleBack() {
    if (state === 'selectSubject') {
      setState('selectLocation');
      setSelectedLocation(null);
    } else if (state === 'presentation') {
      setState('selectSubject');
      setSelectedSubject(null);
      setTutorialOpen(false);
    } else if (state === 'learnPreview') {
      setState('presentation');
    }
  }

  function handleReset() {
    setState('selectLocation');
    setSelectedLocation(null);
    setSelectedSubject(null);
    setTutorialOpen(false);
    setShowOverlay(false);
  }

  function handleTimestampClick(time: string) {
    const seconds = timeToSeconds(time);
    if (tutorialPlayerRef.current && tutorialPlayerRef.current.seekTo) {
      tutorialPlayerRef.current.seekTo(seconds, true);
    }
  }

  // Initialize YouTube player when tutorial opens
  useEffect(() => {
    if (tutorialOpen && selectedSubject?.tutorial) {
      const videoId = getYouTubeVideoId(selectedSubject.tutorial.video.url);

      // Wait for YT API and DOM element
      const initPlayer = () => {
        if (window.YT && window.YT.Player && document.getElementById('tutorial-player')) {
          tutorialPlayerRef.current = new window.YT.Player('tutorial-player', {
            videoId: videoId,
            playerVars: {
              autoplay: 1,
              rel: 0,
            },
          });
        }
      };

      // Small delay to ensure DOM element exists after overlay animation
      const timer = setTimeout(initPlayer, 150);

      return () => {
        clearTimeout(timer);
      };
    } else {
      // Destroy player when overlay closes
      if (tutorialPlayerRef.current && tutorialPlayerRef.current.destroy) {
        tutorialPlayerRef.current.destroy();
        tutorialPlayerRef.current = null;
      }
    }
  }, [tutorialOpen, selectedSubject]);

  return (
    <div className="min-h-screen magnet-root" style={{ backgroundColor: '#2f2f2f' }}>
      {/* Header */}
      <header style={{
        backgroundColor: '#1f1f1f',
        borderBottom: '1px solid #404040'
      }} className="px-6 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold" style={{ color: '#ffffff' }}>Trainstation</h1>
            {selectedLocation && (
              <span className="text-sm" style={{ color: '#bdbdbd' }}>
                → {selectedLocation.label}
              </span>
            )}
            {selectedSubject && (
              <span className="text-sm" style={{ color: '#bdbdbd' }}>
                → {selectedSubject.title}
              </span>
            )}
          </div>
          {state !== 'selectLocation' && (
            <button
              onClick={handleReset}
              style={{
                color: 'var(--color-primary)',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '0.5rem 1rem',
                borderRadius: '0.5rem',
                fontWeight: 500
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              Börja om
            </button>
          )}
        </div>
      </header>

      <main className="w-full">
        {/* Select Location */}
        {state === 'selectLocation' && (
          <div className="max-w-4xl mx-auto px-6 py-16">
            <h2 className="text-4xl font-bold mb-3" style={{ color: '#ffffff' }}>Välj plats</h2>
            <p className="text-lg mb-12" style={{ color: '#bdbdbd' }}>Vilken Trainstation vill du utforska?</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {locations.map((location) => (
                <button
                  key={location.id}
                  onClick={() => location.active && handleSelectLocation(location)}
                  disabled={!location.active}
                  style={{
                    backgroundColor: location.active ? '#1f1f1f' : '#252525',
                    border: location.active ? '2px solid #3b82f6' : '2px solid #404040',
                    cursor: location.active ? 'pointer' : 'not-allowed',
                    opacity: location.active ? 1 : 0.6,
                    padding: '2rem',
                    borderRadius: '1rem',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
                  }}
                  onMouseEnter={(e) => {
                    if (location.active) {
                      e.currentTarget.style.boxShadow = '0 10px 15px rgba(0, 0, 0, 0.1)';
                      e.currentTarget.style.borderColor = 'var(--color-primary-hover)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (location.active) {
                      e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.1)';
                      e.currentTarget.style.borderColor = 'var(--color-primary)';
                    }
                  }}
                >
                  <h3 className="text-2xl font-bold mb-2" style={{ color: '#ffffff' }}>
                    {location.label}
                  </h3>
                  {location.demo && (
                    <span style={{
                      display: 'inline-block',
                      padding: '0.25rem 0.75rem',
                      backgroundColor: '#d1fae5',
                      color: '#065f46',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      borderRadius: '9999px'
                    }}>
                      Demo tillgänglig
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Select Subject */}
        {state === 'selectSubject' && (
          <div className="max-w-4xl mx-auto px-6 py-16">
            <button
              onClick={handleBack}
              className="mb-8 px-4 py-2 flex items-center gap-2"
              style={{
                color: 'var(--color-primary)',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 500,
                borderRadius: '0.5rem'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              ← Tillbaka
            </button>

            <h2 className="text-4xl font-bold mb-3" style={{ color: '#ffffff' }}>Välj ämne</h2>
            <p className="text-lg mb-12" style={{ color: '#bdbdbd' }}>Vad vill du prova på?</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {subjects.map((subject) => (
                <button
                  key={subject.id}
                  onClick={() => subject.enabled && handleSelectSubject(subject)}
                  disabled={!subject.enabled}
                  style={{
                    backgroundColor: subject.enabled ? '#1f1f1f' : '#252525',
                    border: subject.enabled ? '2px solid #3b82f6' : '2px solid #404040',
                    cursor: subject.enabled ? 'pointer' : 'not-allowed',
                    opacity: subject.enabled ? 1 : 0.6,
                    padding: '2rem',
                    borderRadius: '1rem',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
                  }}
                  onMouseEnter={(e) => {
                    if (subject.enabled) {
                      e.currentTarget.style.boxShadow = '0 10px 15px rgba(0, 0, 0, 0.1)';
                      e.currentTarget.style.borderColor = 'var(--color-primary-hover)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (subject.enabled) {
                      e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.1)';
                      e.currentTarget.style.borderColor = 'var(--color-primary)';
                    }
                  }}
                >
                  <h3 className="text-2xl font-bold mb-2" style={{ color: '#ffffff' }}>
                    {subject.title}
                  </h3>
                  {!subject.enabled && (
                    <span style={{
                      display: 'inline-block',
                      padding: '0.25rem 0.75rem',
                      backgroundColor: '#e5e7eb',
                      color: '#374151',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      borderRadius: '9999px'
                    }}>
                      Kommer snart
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Presentation - Full screen video with overlay */}
        {state === 'presentation' && selectedSubject?.presentation && (
          <div className="fixed inset-0 w-full h-full">
            {/* Full-screen video background */}
            <iframe
              src={`https://www.youtube.com/embed/${getYouTubeVideoId(selectedSubject.presentation.loopVideo.url)}?autoplay=1&mute=1&loop=1&playlist=${getYouTubeVideoId(selectedSubject.presentation.loopVideo.url)}&controls=0&showinfo=0&rel=0&modestbranding=1`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              style={{
                width: '100vw',
                height: '100vh',
                objectFit: 'cover',
              }}
              allow="autoplay; encrypted-media"
              allowFullScreen
            ></iframe>

            {/* Dark overlay for better readability */}
            <div className="absolute inset-0 bg-black bg-opacity-30"></div>

            {/* UI Overlay */}
            <div className="absolute inset-0 z-10 flex flex-col">
              {/* Top right - QR Code */}
              <div className="absolute top-8 right-8">
                <div style={{ backgroundColor: '#ffffff' }} className="p-4 rounded-2xl shadow-2xl">
                  <QRCode
                    value="https://learn.trainstation.se"
                    size={120}
                  />
                </div>
              </div>

              {/* Back button top left */}
              <div className="absolute top-8 left-8">
                <button
                  onClick={handleBack}
                  style={{
                    backgroundColor: '#1f1f1f',
                    color: '#ffffff'
                  }}
                  className="px-6 py-3 font-bold rounded-xl shadow-2xl hover:opacity-90 transition"
                >
                  ← Tillbaka
                </button>
              </div>

              {/* Bottom center - CTA */}
              <div className="absolute bottom-16 left-1/2 transform -translate-x-1/2">
                <button
                  onClick={handleToggleTutorial}
                  className="btn-primary text-2xl px-12 py-6"
                  style={{
                    fontSize: '1.5rem',
                    borderRadius: '1.5rem'
                  }}
                >
                  {tutorialOpen ? 'Gå tillbaka' : selectedSubject.presentation.ctaLabel}
                </button>
              </div>
            </div>

            {/* Tutorial Overlay - slides up from bottom */}
            {tutorialOpen && selectedSubject?.tutorial && (
              <div
                className="absolute bottom-0 left-0 right-0 slide-up"
                style={{
                  zIndex: 20,
                  backgroundColor: '#1f1f1f',
                  minHeight: '85vh',
                  maxHeight: '95vh',
                  overflowY: 'auto',
                  borderTopLeftRadius: '2rem',
                  borderTopRightRadius: '2rem',
                  boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.3)'
                }}
              >
                {/* Sticky back button */}
                <div
                  style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 30,
                    backgroundColor: '#1f1f1f',
                    borderTopLeftRadius: '2rem',
                    borderTopRightRadius: '2rem',
                    padding: '1rem 1.5rem',
                    borderBottom: '1px solid #404040'
                  }}
                >
                  <button
                    onClick={handleToggleTutorial}
                    style={{
                      color: 'var(--color-primary)',
                      backgroundColor: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 600,
                      padding: '0.5rem 1rem',
                      borderRadius: '0.5rem',
                      fontSize: '1rem'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    ← {selectedSubject.tutorial.actions.backLabel}
                  </button>
                </div>

                <div className="max-w-7xl mx-auto px-6 py-8">

                  {/* Video */}
                  <div style={{ backgroundColor: '#1f1f1f' }} className="rounded-2xl shadow-lg overflow-hidden mb-6">
                    <div className="bg-black" style={{ maxHeight: '55vh', height: '55vh', position: 'relative' }}>
                      <div id="tutorial-player" style={{ width: '100%', height: '100%' }}></div>
                    </div>
                  </div>

                  {/* Timestamps */}
                  <div style={{ backgroundColor: '#1f1f1f' }} className="rounded-2xl shadow-lg p-6 mb-6">
                    <h3 className="text-xl font-bold mb-4" style={{ color: '#ffffff' }}>
                      Kapitel
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                      {selectedSubject.tutorial.timestamps.map((timestamp, index) => (
                        <button
                          key={index}
                          onClick={() => handleTimestampClick(timestamp.time)}
                          style={{
                            backgroundColor: 'rgba(59, 130, 246, 0.1)',
                            border: '2px solid var(--color-primary)',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.2)';
                            e.currentTarget.style.borderColor = 'var(--color-primary-hover)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.1)';
                            e.currentTarget.style.borderColor = 'var(--color-primary)';
                          }}
                        >
                          <div className="text-sm font-bold mb-1" style={{ color: '#3b82f6' }}>
                            {timestamp.label}
                          </div>
                          <div className="text-xs" style={{ color: '#bdbdbd' }}>
                            {timestamp.time}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Next button */}
                  <div className="text-center">
                    <button
                      onClick={handleShowLearnPreview}
                      className="btn-secondary text-xl"
                      style={{
                        fontSize: '1.25rem',
                        padding: '1rem 3rem'
                      }}
                    >
                      {selectedSubject.tutorial.actions.nextLabel}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Learn Preview */}
        {state === 'learnPreview' && selectedSubject?.learnPreview && (
          <div className="max-w-6xl mx-auto px-6 py-12">
            <button
              onClick={handleBack}
              className="mb-8 px-4 py-2 flex items-center gap-2"
              style={{
                color: 'var(--color-primary)',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 500,
                borderRadius: '0.5rem'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              ← Tillbaka
            </button>

            <div style={{ backgroundColor: '#1f1f1f' }} className="rounded-2xl shadow-lg p-12">
              <h2 className="text-4xl font-bold mb-4" style={{ color: '#ffffff' }}>
                {selectedSubject.learnPreview.description}
              </h2>
              <p className="text-xl mb-12" style={{ color: '#bdbdbd' }}>
                Här kan du fortsätta lära dig mer och bygga riktiga projekt
              </p>

              {/* Thumbnails - Click to see QR */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {selectedSubject.learnPreview.thumbnails.map((thumbnail) => (
                  <button
                    key={thumbnail.id}
                    onClick={() => setShowOverlay(true)}
                    className="aspect-video rounded-2xl flex items-center justify-center transition-all shadow-lg hover:shadow-xl cursor-pointer"
                    style={{
                      background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    <span className="text-white font-bold text-2xl">{thumbnail.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Overlay modal */}
            {showOverlay && (
              <div
                className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-8"
                onClick={() => setShowOverlay(false)}
              >
                <div
                  style={{ backgroundColor: '#1f1f1f' }}
                  className="rounded-3xl p-12 max-w-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <h3 className="text-3xl font-bold mb-8 text-center" style={{ color: '#ffffff' }}>
                    {selectedSubject.learnPreview.overlay.text}
                  </h3>

                  <div className="flex justify-center mb-8">
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: '4px solid #3b82f6'
                    }} className="p-8 rounded-2xl shadow-xl">
                      <QRCode
                        value={selectedSubject.learnPreview.overlay.qr.target}
                        size={300}
                      />
                    </div>
                  </div>

                  <p className="text-lg text-center mb-4" style={{ color: '#bdbdbd' }}>
                    Scanna QR-koden med din telefon
                  </p>

                  <button
                    onClick={() => setShowOverlay(false)}
                    className="btn-primary w-full text-lg"
                  >
                    Stäng
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
