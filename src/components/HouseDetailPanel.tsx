import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Expand,
  Home,
  MapPin,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_STYLES, MAP_CONFIG } from '../config/map';
import { SUPABASE_URL } from '../lib/supabase';
import type { HouseDetail } from '../types/house';
import {
  buildPhotoUrl,
  formatCoordinates,
  formatResidentLabel,
  formatUpdatedDate,
} from '../utils/houseData';
import { PhotoLightbox, type LightboxPhoto } from './PhotoLightbox';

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
  const [failedPhotoIds, setFailedPhotoIds] = useState<Set<string>>(() => new Set());
  const [isExpanded, setIsExpanded] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const albumPhotos = useMemo<LightboxPhoto[]>(() => {
    if (!house) {
      return [];
    }
    const sourceItems =
      house.album_photos && house.album_photos.length > 0
        ? house.album_photos
        : house.photo_path
          ? [
              {
                id: `${house.id}-cover`,
                house_id: house.id,
                photo_path: house.photo_path,
                caption: null,
                sort_order: 0,
              },
            ]
          : [];

    const resolved: LightboxPhoto[] = [];
    for (const item of sourceItems) {
      const url = buildPhotoUrl(item.photo_path, SUPABASE_URL, MAP_CONFIG.storageBucket);
      if (url) {
        resolved.push({
          id: item.id,
          url,
          caption: item.caption,
        });
      }
    }
    return resolved;
  }, [house]);

  useEffect(() => {
    setFailedPhotoIds(new Set());
    setIsExpanded(false);
    setActivePhotoIndex(0);
    setLightboxOpen(false);
  }, [house?.id, house?.photo_path]);

  if (!houseId) {
    return null;
  }

  const categoryStyle = house ? CATEGORY_STYLES[house.category] : null;
  const photoCount = albumPhotos.length;
  const safePhotoIndex = photoCount > 0 ? Math.min(activePhotoIndex, photoCount - 1) : 0;
  const activePhoto = albumPhotos[safePhotoIndex] ?? null;
  const activePhotoFailed = activePhoto ? failedPhotoIds.has(activePhoto.id) : false;

  const markPhotoFailed = (id: string) => {
    setFailedPhotoIds((prev) => {
      if (prev.has(id)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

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
        className={`pointer-events-auto fixed lg:static inset-x-0 bottom-0 lg:inset-auto z-40 lg:z-20 w-full lg:w-[376px] ${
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
              {/* Showcase Photo Album */}
              <div className="space-y-2">
                <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-peach/35 border border-brown/20 group">
                  {activePhoto && !activePhotoFailed ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        aria-label={`Open ${house.name} photo album (${safePhotoIndex + 1} of ${photoCount})`}
                        className="w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange"
                      >
                        <img
                          src={activePhoto.url}
                          alt={activePhoto.caption || `${house.name} exterior`}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => markPhotoFailed(activePhoto.id)}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </button>

                      {/* Top counter and expand cue */}
                      <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex items-center justify-between">
                        {photoCount > 1 ? (
                          <span className="rounded-lg bg-dark-brown/75 px-2 py-1 text-[11px] font-medium text-cream tabular-nums backdrop-blur-[2px]">
                            {safePhotoIndex + 1} / {photoCount}
                          </span>
                        ) : (
                          <span />
                        )}
                        <span className="w-7 h-7 rounded-lg bg-dark-brown/70 text-cream flex items-center justify-center backdrop-blur-[2px] opacity-85 group-hover:opacity-100 transition-opacity">
                          <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>

                      {/* Prev / Next arrows when album has multiple photos */}
                      {photoCount > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActivePhotoIndex((safePhotoIndex - 1 + photoCount) % photoCount)
                            }
                            aria-label="Previous photo"
                            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-dark-brown/75 text-cream hover:bg-orange hover:text-dark-brown flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
                          >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActivePhotoIndex((safePhotoIndex + 1) % photoCount)}
                            aria-label="Next photo"
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-dark-brown/75 text-cream hover:bg-orange hover:text-dark-brown flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
                          >
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </>
                      )}

                      {/* Caption overlay with contrast scrim */}
                      {activePhoto.caption && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-dark-brown/85 via-dark-brown/50 to-transparent px-3 pt-6 pb-2.5">
                          <p className="text-xs text-cream leading-snug line-clamp-2">
                            {activePhoto.caption}
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-cream via-peach/40 to-orange/25 text-brown px-4 text-center">
                      <Home className="w-9 h-9 stroke-[1.5]" aria-hidden="true" />
                      <span className="text-xs font-medium text-dark-brown/75">
                        No photo available
                      </span>
                    </div>
                  )}
                </div>

                {/* Scrollable thumbnail showcase strip */}
                {photoCount > 1 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-dark-brown/70">
                      <span className="font-medium text-brown tabular-nums">
                        Photo Album · {photoCount} photos
                      </span>
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        className="text-brown hover:text-dark-brown underline underline-offset-2 cursor-pointer"
                      >
                        View all
                      </button>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {albumPhotos.map((photo, index) => {
                        const isSelected = index === safePhotoIndex;
                        const thumbFailed = failedPhotoIds.has(photo.id);
                        return (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setActivePhotoIndex(index)}
                            aria-label={`Show photo ${index + 1}`}
                            aria-current={isSelected ? 'true' : undefined}
                            className={`relative w-16 h-12 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange ${
                              isSelected
                                ? 'border-orange opacity-100'
                                : 'border-brown/20 opacity-75 hover:opacity-100 hover:border-brown/45'
                            }`}
                          >
                            {thumbFailed ? (
                              <div className="w-full h-full bg-peach/40 flex items-center justify-center text-brown">
                                <Home className="w-4 h-4" aria-hidden="true" />
                              </div>
                            ) : (
                              <img
                                src={photo.url}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() => markPhotoFailed(photo.id)}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-brown font-medium">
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

      {lightboxOpen && house && albumPhotos.length > 0 && (
        <PhotoLightbox
          houseName={house.name}
          photos={albumPhotos}
          activeIndex={safePhotoIndex}
          onIndexChange={setActivePhotoIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
}
