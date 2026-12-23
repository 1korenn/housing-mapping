import { ChevronLeft, ChevronRight, Home, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface LightboxPhoto {
  id: string;
  url: string;
  caption: string | null;
}

interface PhotoLightboxProps {
  houseName: string;
  photos: LightboxPhoto[];
  activeIndex: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

export function PhotoLightbox({
  houseName,
  photos,
  activeIndex,
  onIndexChange,
  onClose,
}: PhotoLightboxProps) {
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const total = photos.length;
  const safeIndex = total > 0 ? Math.min(Math.max(activeIndex, 0), total - 1) : 0;
  const current = photos[safeIndex];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft' && total > 1) {
        onIndexChange((safeIndex - 1 + total) % total);
      } else if (event.key === 'ArrowRight' && total > 1) {
        onIndexChange((safeIndex + 1) % total);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onIndexChange, safeIndex, total]);

  if (!current) {
    return null;
  }

  const handlePrev = () => {
    onIndexChange((safeIndex - 1 + total) % total);
  };

  const handleNext = () => {
    onIndexChange((safeIndex + 1) % total);
  };

  const isFailed = failedIds.has(current.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${houseName} photo album`}
      data-testid="photo-lightbox"
      className="fixed inset-0 z-50 flex flex-col bg-dark-brown/95 text-cream"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 shrink-0 border-b border-cream/15">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold truncate">{houseName}</h2>
          <p className="text-xs text-peach tabular-nums">
            Photo {safeIndex + 1} of {total}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo album"
          className="w-10 h-10 rounded-xl inline-flex items-center justify-center bg-brown/45 text-cream hover:bg-orange hover:text-dark-brown transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main stage */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-14 py-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous photo"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full inline-flex items-center justify-center bg-dark-brown/80 border border-cream/25 text-cream hover:bg-orange hover:text-dark-brown hover:border-orange transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        <figure className="relative max-w-full max-h-full flex flex-col items-center justify-center">
          {isFailed ? (
            <div className="w-[min(86vw,520px)] aspect-[4/3] rounded-2xl bg-brown/30 border border-cream/20 flex flex-col items-center justify-center gap-2 text-cream/80">
              <Home className="w-10 h-10 stroke-[1.5]" aria-hidden="true" />
              <span className="text-sm font-medium">Photo could not be loaded</span>
            </div>
          ) : (
            <img
              src={current.url}
              alt={current.caption || `${houseName} photo ${safeIndex + 1}`}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedIds((prev) => {
                  const next = new Set(prev);
                  next.add(current.id);
                  return next;
                })
              }
              className="max-w-full max-h-[68dvh] sm:max-h-[72dvh] w-auto h-auto rounded-xl object-contain shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
            />
          )}

          {current.caption && (
            <figcaption className="mt-3 max-w-2xl text-center text-sm text-cream/95 leading-relaxed px-3">
              {current.caption}
            </figcaption>
          )}
        </figure>

        {total > 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next photo"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full inline-flex items-center justify-center bg-dark-brown/80 border border-cream/25 text-cream hover:bg-orange hover:text-dark-brown hover:border-orange transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom thumbnail strip */}
      {total > 1 && (
        <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-cream/15 shrink-0">
          <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar">
            {photos.map((photo, index) => {
              const isSelected = index === safeIndex;
              const thumbFailed = failedIds.has(photo.id);
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onIndexChange(index)}
                  aria-label={`View photo ${index + 1}`}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach ${
                    isSelected
                      ? 'border-orange opacity-100 scale-[1.03]'
                      : 'border-cream/20 opacity-65 hover:opacity-100'
                  }`}
                >
                  {thumbFailed ? (
                    <div className="w-full h-full bg-brown/40 flex items-center justify-center">
                      <Home className="w-4 h-4 text-cream/70" aria-hidden="true" />
                    </div>
                  ) : (
                    <img
                      src={photo.url}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedIds((prev) => {
                          const next = new Set(prev);
                          next.add(photo.id);
                          return next;
                        })
                      }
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
  );
}
