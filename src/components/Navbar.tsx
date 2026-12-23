import { RefreshCw, RotateCcw } from 'lucide-react';
import { MAP_CONFIG } from '../config/map';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onResetView?: () => void;
  onSyncOffline?: () => void;
  isSyncing?: boolean;
  isOnline?: boolean;
}

export function Navbar({
  currentPath,
  onNavigate,
  onResetView,
  onSyncOffline,
  isSyncing = false,
  isOnline = true,
}: NavbarProps) {
  const isMapActive = currentPath !== '/admin';

  return (
    <header className="bg-dark-brown text-cream shrink-0 z-30 border-b border-brown/40">
      <div className="flex items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-6 h-14">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="text-sm sm:text-lg font-bold tracking-tight text-cream whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded-md px-1"
        >
          {MAP_CONFIG.shortTitle}
        </a>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isMapActive ? (
            <>
              <PWAInstallButton />

              {onSyncOffline && (
                <button
                  type="button"
                  onClick={onSyncOffline}
                  disabled={isSyncing || !isOnline}
                  title={
                    !isOnline
                      ? 'Connect to Wi-Fi or mobile data to sync updates'
                      : 'Download latest houses and neighborhood map for offline use'
                  }
                  aria-label={
                    isSyncing
                      ? 'Syncing houses for offline use'
                      : !isOnline
                        ? 'Offline — sync unavailable'
                        : 'Sync houses and map for offline use'
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-lg border border-peach/45 bg-dark-brown text-cream text-xs sm:text-sm font-medium hover:bg-peach hover:text-dark-brown hover:border-peach transition-colors whitespace-nowrap shrink-0 min-h-[40px] min-w-[40px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
                >
                  <RefreshCw
                    className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">
                    {isSyncing ? 'Syncing…' : 'Sync'}
                  </span>
                </button>
              )}

              {onResetView && (
                <button
                  type="button"
                  onClick={onResetView}
                  aria-label="Reset map view"
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 rounded-lg bg-brown text-cream text-xs sm:text-sm font-medium hover:bg-orange hover:text-dark-brown transition-colors whitespace-nowrap shrink-0 min-h-[40px] min-w-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
                >
                  <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset View</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center px-3.5 sm:px-4 rounded-lg bg-brown text-cream text-xs sm:text-sm font-medium hover:bg-orange hover:text-dark-brown transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
            >
              View Map
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
