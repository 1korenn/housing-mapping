import { CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { OfflineBanner } from './components/OfflineBanner';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PublicMapPage } from './pages/PublicMapPage';
import { syncOfflineHouseData } from './services/housesService';
import { readOfflineSnapshot } from './services/offlineCache';

const AdminPage = lazy(() => import('./pages/AdminPage'));

function getNormalizedPath(): string {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.length > 0 ? path : '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => getNormalizedPath());
  const [resetSignal, setResetSignal] = useState(0);
  const [syncSignal, setSyncSignal] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncToast, setSyncToast] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(getNormalizedPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;
    readOfflineSnapshot()
      .then((snapshot) => {
        if (active && snapshot?.syncedAt) {
          setLastSyncedAt(snapshot.syncedAt);
        }
      })
      .catch(() => {
        // Ignore storage read errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!syncToast) {
      return;
    }
    const timer = window.setTimeout(() => setSyncToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [syncToast]);

  const navigate = useCallback((path: string) => {
    const target = path === '/' ? '/' : path.replace(/\/+$/, '');
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setCurrentPath(target);
  }, []);

  const handleResetView = useCallback(() => {
    setResetSignal((count) => count + 1);
  }, []);

  const handleSyncOffline = useCallback(async () => {
    if (isSyncing) {
      return;
    }
    setIsSyncing(true);
    setSyncToast(null);
    try {
      const result = await syncOfflineHouseData();
      setLastSyncedAt(result.syncedAt);
      setSyncSignal((count) => count + 1);
      const photoNote =
        result.photoCount > 0 ? `, ${result.photoCount} photos` : '';
      const mapNote = result.tileCount > 0 ? ' & map area' : '';
      setSyncToast({
        message: `Synced ${result.houseCount} ${
          result.houseCount === 1 ? 'house' : 'houses'
        }${photoNote}${mapNote} for offline use.`,
        tone: 'success',
      });
    } catch (err: unknown) {
      setSyncToast({
        message:
          err instanceof Error
            ? err.message
            : 'Could not sync offline updates right now.',
        tone: 'error',
      });
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing]);

  const isAdminRoute = currentPath === '/admin';

  return (
    <div className="h-dvh w-full flex flex-col bg-cream text-dark-brown overflow-hidden">
      <Navbar
        currentPath={currentPath}
        onNavigate={navigate}
        onResetView={isAdminRoute ? undefined : handleResetView}
        onSyncOffline={isAdminRoute ? undefined : () => void handleSyncOffline()}
        isSyncing={isSyncing}
        isOnline={isOnline}
      />

      {isAdminRoute ? (
        <Suspense
          fallback={
            <main className="flex-1 flex items-center justify-center bg-cream text-sm font-medium text-brown">
              Loading admin workspace…
            </main>
          }
        >
          <AdminPage />
        </Suspense>
      ) : (
        <PublicMapPage resetSignal={resetSignal} syncSignal={syncSignal} />
      )}

      {!isAdminRoute && (
        <OfflineBanner isOnline={isOnline} lastSyncedAt={lastSyncedAt} />
      )}

      {syncToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="sync-toast"
          className={`fixed bottom-4 left-3 sm:left-4 z-40 max-w-[calc(100vw-2rem)] sm:max-w-sm flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-[0_10px_28px_rgba(70,54,42,0.25)] ${
            syncToast.tone === 'error'
              ? 'bg-orange text-dark-brown border-brown'
              : 'bg-dark-brown text-cream border-brown/50'
          }`}
        >
          {syncToast.tone === 'error' ? (
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-peach shrink-0" aria-hidden="true" />
          )}
          <span className="leading-snug">{syncToast.message}</span>
          <button
            type="button"
            onClick={() => setSyncToast(null)}
            aria-label="Dismiss sync notification"
            className="ml-1 p-1 rounded hover:bg-cream/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
