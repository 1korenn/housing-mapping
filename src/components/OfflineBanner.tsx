import { WifiOff } from 'lucide-react';
import { formatLastSynced } from '../utils/offlineStore';

interface OfflineBannerProps {
  isOnline: boolean;
  lastSyncedAt: string | null;
}

export function OfflineBanner({ isOnline, lastSyncedAt }: OfflineBannerProps) {
  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-3 sm:left-4 z-30 max-w-[calc(100vw-6rem)] flex items-center gap-2 rounded-xl bg-dark-brown/95 text-cream border border-brown/55 px-3 py-2 text-xs font-medium shadow-[0_8px_24px_rgba(70,54,42,0.28)]"
    >
      <WifiOff className="w-3.5 h-3.5 text-peach shrink-0" aria-hidden="true" />
      <span className="truncate">
        Offline mode
        {lastSyncedAt ? ` · Saved ${formatLastSynced(lastSyncedAt)}` : ' · Using saved data'}
      </span>
    </div>
  );
}
