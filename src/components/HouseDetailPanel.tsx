import { Crosshair, Home, MapPin, RefreshCw, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CATEGORY_STYLES, MAP_CONFIG } from '../config/map';
import { SUPABASE_URL } from '../lib/supabase';
import type { HouseDetail } from '../types/house';
import {
  buildPhotoUrl,
  formatCoordinates,
  formatResidentLabel,
  formatUpdatedDate,
} from '../utils/houseData';

interface HouseDetailPanelProps {
  houseId: string | null;
  house: HouseDetail | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
  onFocusHouse: (house: HouseDetail) => void;
}

export function HouseDetailPanel({
  houseId,
  house,
  isLoading,
  error,
  onClose,
  onRetry,
  onFocusHouse,
}: HouseDetailPanelProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    setIsExpanded(false);
  }, [house?.id, house?.photo_path]);

  if (!houseId) {
    return null;
  }

  const photoUrl = house
    ? buildPhotoUrl(house.photo_path, SUPABASE_URL, MAP_CONFIG.storageBucket)
    : null;
  const categoryStyle = house ? CATEGORY_STYLES[house.category] : null;

  return (
    <>
      {isExpanded && (
        <div
          aria-hidden="true"
          onClick={() => setIsExpanded(false)}
          className="lg:hidden fixed inset-0 z-30 bg-dark-brown/35 backdrop-blur-[1px]"
        />
      )}
      <section
        aria-label="Selected house details"
        data-testid="house-detail-panel"
        className={`pointer-events-auto fixed lg:static inset-x-0 bottom-0 lg:inset-auto z-40 lg:z-20 w-full lg:w-[360px] ${
          isExpanded ? 'max-h-[86dvh]' : 'max-h-[54dvh]'
        } lg:max-h-full bg-cream border-t lg:border-t-0 lg:border-l border-brown/30 rounded-t-3xl lg:rounded-none shadow-[0_-12px_36px_rgba(70,54,42,0.22)] lg:shadow-[-8px_0_28px_rgba(70,54,42,0.12)] flex flex-col overflow-hidden motion-safe-transition transition-[max-height] duration-200`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-label={isExpanded ? 'Collapse details sheet' : 'Expand details sheet'}
          className="lg:hidden w-full flex flex-col items-center pt-2.5 pb-1 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
        >
          <span className="w-11 h-1.5 rounded-full bg-brown/40" />
        </button>

        <div className="flex items-center justify-between gap-3 px-5 py-2.5 sm:py-3 border-b border-brown/20 shrink-0">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="lg:pointer-events-none text-xs font-medium text-brown text-left cursor-pointer lg:cursor-default"
          >
            House Details
            <span className="lg:hidden text-dark-brown/55 font-normal">
              {' '}· {isExpanded ? 'Tap to shrink' : 'Tap to expand'}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close house details"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-dark-brown hover:bg-peach transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {isLoading && (
          <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading house details">
            <div className="w-full aspect-[4/3] rounded-2xl bg-peach/45" />
            <div className="h-6 w-3/4 rounded-lg bg-peach/55" />
            <div className="h-4 w-full rounded-lg bg-peach/35" />
            <div className="h-4 w-2/3 rounded-lg bg-peach/35" />
            <div className="h-20 w-full rounded-xl bg-peach/30" />
          </div>
        )}

        {!isLoading && error && (
          <div className="py-8 text-center space-y-3" role="alert">
            <p className="text-sm font-medium text-dark-brown">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {!isLoading && !error && house && categoryStyle && (
          <article className="space-y-4">
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-peach/35 border border-brown/20">
              {photoUrl && !imageFailed ? (
                <img
                  src={photoUrl}
                  alt={`${house.name} exterior`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-cream via-peach/40 to-orange/25 text-brown px-4 text-center">
                  <Home className="w-9 h-9 stroke-[1.5]" aria-hidden="true" />
                  <span className="text-xs font-medium text-dark-brown/75">
                    No photo available
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-brown font-medium">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-dark-brown/60"
                  style={{ backgroundColor: categoryStyle.fill }}
                />
                <span>{categoryStyle.label}</span>
                <span aria-hidden="true">·</span>
                <span className="text-dark-brown/70">
                  Updated {formatUpdatedDate(house.updated_at)}
                </span>
              </div>
              <h2 className="text-xl font-bold text-dark-brown leading-snug">
                {house.name}
              </h2>
            </div>

            <dl className="divide-y divide-brown/15 border-y border-brown/15 text-sm">
              <div className="py-3 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-brown shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs text-dark-brown/65">Address</dt>
                  <dd className="text-dark-brown font-medium leading-snug mt-0.5">
                    {house.address}
                  </dd>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <Users className="w-4 h-4 text-brown shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-dark-brown/65">Household size</dt>
                  <dd className="text-dark-brown font-medium tabular-nums mt-0.5">
                    {formatResidentLabel(house.residents_count)}
                  </dd>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <Crosshair className="w-4 h-4 text-brown shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-dark-brown/65">Coordinates</dt>
                  <dd className="text-dark-brown font-medium tabular-nums mt-0.5">
                    {formatCoordinates(house.latitude, house.longitude)}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="space-y-1">
              <h3 className="text-xs font-medium text-dark-brown/65">Notes</h3>
              <p className="text-sm text-dark-brown leading-relaxed">
                {house.public_notes && house.public_notes.trim().length > 0
                  ? house.public_notes
                  : 'No public notes recorded for this house yet.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onFocusHouse(house)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
            >
              <Crosshair className="w-4 h-4" aria-hidden="true" />
              <span>Center on map</span>
            </button>
          </article>
        )}
        </div>
      </section>
    </>
  );
}
