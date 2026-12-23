import { RefreshCw, SearchX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilterSidebar } from '../components/FilterSidebar';
import { HouseDetailPanel } from '../components/HouseDetailPanel';
import { HouseMapView } from '../components/HouseMapView';
import { fetchHouseDetail, fetchHouseMapPoints } from '../services/housesService';
import type { HouseDetail, HouseMapPoint } from '../types/house';
import { countHousesByCategory, type CategoryFilter } from '../utils/houseData';

interface PublicMapPageProps {
  resetSignal: number;
  syncSignal?: number;
}

export function PublicMapPage({ resetSignal, syncSignal = 0 }: PublicMapPageProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');

  const [allUnfilteredPoints, setAllUnfilteredPoints] = useState<HouseMapPoint[]>([]);
  const [visiblePoints, setVisiblePoints] = useState<HouseMapPoint[]>([]);
  const [dataSource, setDataSource] = useState<'supabase' | 'sample' | 'offline' | null>(null);
  const [isLoadingPoints, setIsLoadingPoints] = useState(true);
  const [pointsError, setPointsError] = useState<string | null>(null);
  const [reloadSeq, setReloadSeq] = useState(0);

  const [selectedHouseId, setSelectedHouseId] = useState<string | null>(null);
  const [selectedHouse, setSelectedHouse] = useState<HouseDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailReloadSeq, setDetailReloadSeq] = useState(0);

  const [focusTarget, setFocusTarget] = useState<{
    latitude: number;
    longitude: number;
    seq: number;
  } | null>(null);
  const focusSeqRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Fetch unfiltered lightweight coordinates once for accurate legend counts
  useEffect(() => {
    let cancelled = false;
    fetchHouseMapPoints('', 'All')
      .then((result) => {
        if (!cancelled) {
          setAllUnfilteredPoints(result.points);
          setDataSource(result.source);
        }
      })
      .catch(() => {
        // Error banner is handled by the filtered fetch effect below
      });
    return () => {
      cancelled = true;
    };
  }, [reloadSeq, syncSignal]);

  // Fetch filtered lightweight map points (minimal columns only)
  useEffect(() => {
    let cancelled = false;
    setIsLoadingPoints(true);
    setPointsError(null);

    fetchHouseMapPoints(debouncedSearch, selectedCategory)
      .then((result) => {
        if (!cancelled) {
          setVisiblePoints(result.points);
          setDataSource(result.source);
          setIsLoadingPoints(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPointsError(
            err instanceof Error
              ? err.message
              : 'Could not load houses. Please try again.',
          );
          setIsLoadingPoints(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, selectedCategory, reloadSeq, syncSignal]);

  // Fetch full public house details strictly on click
  useEffect(() => {
    if (!selectedHouseId) {
      setSelectedHouse(null);
      setDetailError(null);
      setIsLoadingDetail(false);
      return;
    }

    let cancelled = false;
    setIsLoadingDetail(true);
    setDetailError(null);

    fetchHouseDetail(selectedHouseId)
      .then((detail) => {
        if (!cancelled) {
          setSelectedHouse(detail);
          setIsLoadingDetail(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDetailError(
            err instanceof Error
              ? err.message
              : 'Could not load details for this house.',
          );
          setIsLoadingDetail(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedHouseId, detailReloadSeq, syncSignal]);

  const categoryCounts = useMemo(
    () => countHousesByCategory(allUnfilteredPoints),
    [allUnfilteredPoints],
  );

  const hasActiveFilters =
    searchInput.trim().length > 0 || selectedCategory !== 'All';

  const handleClearFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('All');
  }, []);

  const handleSelectHouseById = useCallback((id: string) => {
    setSelectedHouseId(id);
  }, []);

  const handleSelectHouseFromList = useCallback((house: HouseMapPoint) => {
    setSelectedHouseId(house.id);
    focusSeqRef.current += 1;
    setFocusTarget({
      latitude: house.latitude,
      longitude: house.longitude,
      seq: focusSeqRef.current,
    });
  }, []);

  const handleFocusHouse = useCallback((house: HouseDetail) => {
    focusSeqRef.current += 1;
    setFocusTarget({
      latitude: house.latitude,
      longitude: house.longitude,
      seq: focusSeqRef.current,
    });
  }, []);

  const showEmptyState = !isLoadingPoints && !pointsError && visiblePoints.length === 0;

  return (
    <main className="relative flex-1 flex flex-col min-h-0 overflow-hidden bg-cream">
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        <div className="relative flex-1 min-w-0 flex">
          <HouseMapView
            points={visiblePoints}
            selectedHouseId={selectedHouseId}
            focusTarget={focusTarget}
            resetSignal={resetSignal}
            onSelectHouse={handleSelectHouseById}
          />

          {/* Floating search + category filter panel */}
          <div className="pointer-events-none fixed sm:absolute top-[4.25rem] sm:top-4 left-3 right-3 sm:right-auto z-20 flex flex-col gap-2 max-h-[calc(100dvh-6rem)] sm:max-h-[calc(100%-2rem)]">
            <FilterSidebar
              searchQuery={searchInput}
              onSearchChange={setSearchInput}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              categoryCounts={categoryCounts}
              visibleCount={visiblePoints.length}
              visiblePoints={visiblePoints}
              selectedHouseId={selectedHouseId}
              onSelectHouse={handleSelectHouseFromList}
              isLoading={isLoadingPoints}
              onClearFilters={handleClearFilters}
              hasActiveFilters={hasActiveFilters}
            />
          {dataSource === 'sample' && (
            <div className="pointer-events-auto rounded-xl bg-cream/95 border border-brown/30 px-3 py-2 text-xs text-dark-brown/85 shadow-sm sm:w-80">
              Preview data active. Add <code className="font-medium text-brown">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-medium text-brown">VITE_SUPABASE_ANON_KEY</code> in Secrets to load your live Supabase houses.
            </div>
          )}
        </div>

        {/* Loading overlay before first load completes */}
        {isLoadingPoints && allUnfilteredPoints.length === 0 && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center z-20 px-4"
          >
            <div className="rounded-xl bg-cream/95 border border-brown/30 px-4 py-2.5 text-sm font-medium text-dark-brown shadow-md">
              Loading houses on map…
            </div>
          </div>
        )}

        {/* Error state */}
        {pointsError && (
          <div
            role="alert"
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-30 w-[min(92vw,360px)] rounded-2xl bg-cream border border-brown/40 p-5 text-center shadow-[0_16px_40px_rgba(70,54,42,0.2)] space-y-3"
          >
            <h2 className="text-base font-bold text-dark-brown">Unable to load houses</h2>
            <p className="text-sm text-dark-brown/80">{pointsError}</p>
            <button
              type="button"
              onClick={() => setReloadSeq((n) => n + 1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Empty state */}
        {showEmptyState && (
          <div
            role="status"
            data-testid="empty-houses-state"
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-20 w-[min(90vw,340px)] rounded-2xl bg-cream/95 border border-brown/35 p-5 text-center shadow-[0_12px_32px_rgba(70,54,42,0.16)] space-y-2.5"
          >
            <SearchX className="w-7 h-7 text-brown mx-auto" aria-hidden="true" />
            <h2 className="text-base font-bold text-dark-brown">No houses found</h2>
            <p className="text-xs text-dark-brown/75 leading-relaxed">
              {hasActiveFilters
                ? 'Try a different name, address, or house type filter.'
                : 'No houses are available on the map yet.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-1 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-brown text-cream text-xs font-medium hover:bg-dark-brown transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
        </div>

        {/* Desktop side panel / Mobile bottom sheet */}
        <HouseDetailPanel
          houseId={selectedHouseId}
          house={selectedHouse}
          isLoading={isLoadingDetail}
          error={detailError}
          onClose={() => setSelectedHouseId(null)}
          onRetry={() => setDetailReloadSeq((n) => n + 1)}
          onFocusHouse={handleFocusHouse}
        />
      </div>
    </main>
  );
}
