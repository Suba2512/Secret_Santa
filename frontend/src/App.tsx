import { useCallback, useEffect, useState } from 'react';
import { LogOut, Volume2, VolumeX, WifiOff } from 'lucide-react';
import type { AuthUser, DestinationId, Exchange } from './types';
import { restoreSession, signOutAccount } from './lib/auth';
import { listExchanges } from './lib/api';
import { royalAudio } from './lib/audio';
import { toSafeError } from './lib/errors';
import { KingdomScene } from './components/KingdomScene';
import { AuthGate } from './components/AuthGate';
import { KingdomChambers } from './components/KingdomChambers';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastLayer, type ToastItem, type ToastTone } from './components/ToastLayer';
import { FairyCelebration, type CelebrationPayload } from './components/FairyCelebration';

const DESTINATIONS: Array<{ id: DestinationId; label: string }> = [
  { id: 'citadel', label: 'The Citadel' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'vault', label: 'Sealed Vault' },
  { id: 'tower', label: "Messenger's Tower" },
  { id: 'conservatory', label: 'Secret Serenade' },
  { id: 'workshop', label: 'Gift Chronicle' },
];

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [destination, setDestination] = useState<DestinationId>('overview');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [activeExchangeId, setActiveExchangeId] = useState<string | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [reconnectedFlash, setReconnectedFlash] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);

  const celebrate = useCallback((eyebrow: string, title: string, message: string) => {
    setCelebration({ id: crypto.randomUUID(), eyebrow, title, message });
  }, []);

  const closeCelebration = useCallback(() => {
    setCelebration(null);
  }, []);

  useEffect(() => {
    return () => {
      royalAudio.stop();
    };
  }, []);

  const toggleAudio = () => {
    const playing = royalAudio.toggle();
    setAudioOn(playing);
  };

  const notify = useCallback((tone: ToastTone, message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Online / offline resilience indicator.
  useEffect(() => {
    const handleOffline = () => {
      setOnline(false);
      setReconnectedFlash(false);
    };
    const handleOnline = () => {
      setOnline(true);
      setReconnectedFlash(true);
      window.setTimeout(() => setReconnectedFlash(false), 3800);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Restore session on boot.
  useEffect(() => {
    void restoreSession()
      .then((sessionUser) => {
        setUser(sessionUser);
      })
      .finally(() => setBooting(false));
  }, []);

  const refreshExchanges = useCallback(
    async (selectId?: string) => {
      if (!user) return;
      try {
        const list = await listExchanges(user);
        setExchanges(list);
        if (selectId && list.some((e) => e.id === selectId)) {
          setActiveExchangeId(selectId);
        } else if (list.length > 0 && !list.some((e) => e.id === activeExchangeId)) {
          setActiveExchangeId(list[0].id);
        }
      } catch (raw) {
        notify('error', toSafeError(raw).message);
      }
    },
    [user, activeExchangeId, notify],
  );

  useEffect(() => {
    if (user) {
      void refreshExchanges();
    } else {
      setExchanges([]);
      setActiveExchangeId(null);
      setDestination('overview');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.userId]);

  const activeExchange = exchanges.find((e) => e.id === activeExchangeId) ?? null;

  const handleSignOut = async () => {
    await signOutAccount();
    setUser(null);
    notify('info', 'You have stepped out of the kingdom. Farewell for now.');
  };

  return (
    <ErrorBoundary>
      <div className="app-shell">
        <KingdomScene
          activeDestination={destination}
          interactive={Boolean(user)}
          onSelectDestination={(id) => setDestination(id)}
        />

        {/* Delicate atmospheric scrim for crisp legibility */}
        <div
          className={destination === 'overview' ? 'scene-scrim light' : 'scene-scrim deep'}
          aria-hidden="true"
        />

        {/* Connection status banner */}
        {!online && (
          <div className="conn-banner offline" role="status">
            <WifiOff size={14} />
            <span>
              No connection to the kingdom. Your changes are safe on this device. We&apos;ll reconnect when the network returns.
            </span>
          </div>
        )}
        {online && reconnectedFlash && (
          <div className="conn-banner restored" role="status">
            <span>You&apos;re back online. Let&apos;s continue where you left off.</span>
          </div>
        )}

        {/* Top bar */}
        <header className="top-bar">
          <button
            type="button"
            className="wordmark"
            onClick={() => setDestination('overview')}
          >
            Secret Santa, <em>Sorted</em>
          </button>

          <div className="top-user">
            <button
              type="button"
              className="audio-toggle"
              onClick={toggleAudio}
              aria-label={audioOn ? 'Stop ambient music' : 'Play ambient music'}
              title={audioOn ? 'Stop ambient music' : 'Play royal ambient music'}
            >
              {audioOn ? <Volume2 size={15} strokeWidth={1.6} /> : <VolumeX size={15} strokeWidth={1.6} />}
              <span>{audioOn ? 'Music On' : 'Music Off'}</span>
            </button>

            {user && (
              <>
                <span className="user-greeting">
                  {user.name}
                  {user.mode === 'local' ? ' · Local' : ''}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => void handleSignOut()}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={16} strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Main overlay content */}
        <main className="main-stage">
          {booting ? (
            <section className="hero-overlay">
              <div className="hero-inner">
                <div className="boot-ring" aria-hidden="true" />
                <p className="eyebrow">Awakening the Winter Kingdom…</p>
              </div>
            </section>
          ) : !user ? (
            <AuthGate
              onAuthenticated={(authUser) => {
                setUser(authUser);
                setDestination('overview');
              }}
              onNotify={notify}
            />
          ) : destination === 'overview' ? (
            <section className="overview-hud">
              <div className="overview-caption">
                <p className="eyebrow">
                  {activeExchange ? activeExchange.name : 'The Winter Kingdom Awaits'}
                </p>
                <h1 className="overview-title">
                  {activeExchange
                    ? activeExchange.status === 'drawn'
                      ? 'Your Secret Match Is Sealed'
                      : 'Choose a Chamber Below'
                    : 'Click Any Landmark or Choose Below'}
                </h1>
                {!activeExchange && (
                  <button
                    type="button"
                    className="btn-gold"
                    onClick={() => setDestination('citadel')}
                  >
                    Create or Join an Exchange
                  </button>
                )}
              </div>
            </section>
          ) : (
            <KingdomChambers
              destination={destination}
              user={user}
              exchanges={exchanges}
              activeExchange={activeExchange}
              onSelectExchange={(id) => setActiveExchangeId(id)}
              onExchangesChanged={refreshExchanges}
              onClose={() => setDestination('overview')}
              onNavigate={(dest) => setDestination(dest)}
              onNotify={notify}
              onCelebrate={celebrate}
            />
          )}
        </main>

        {/* Open bottom compass navigation (no boxes, no cards) */}
        {user && !booting && (
          <nav className="kingdom-nav" aria-label="Kingdom destinations">
            {DESTINATIONS.map((dest) => (
              <button
                key={dest.id}
                type="button"
                className={destination === dest.id ? 'nav-link active' : 'nav-link'}
                onClick={() => setDestination(dest.id)}
              >
                {dest.label}
              </button>
            ))}
          </nav>
        )}

        <ToastLayer toasts={toasts} onDismiss={dismissToast} />
        <FairyCelebration celebration={celebration} onClose={closeCelebration} />
      </div>
    </ErrorBoundary>
  );
}
export default App;
