import { ChevronDown, ChevronUp, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CATEGORY_STYLES, HOUSE_CATEGORIES, MAP_CONFIG } from '../config/map';
import type { HouseMapPoint } from '../types/house';
import type { CategoryFilter } from '../utils/houseData';

interface FilterSidebarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  categoryCounts: Record<CategoryFilter, number>;
  visibleCount: number;
  visiblePoints: HouseMapPoint[];
  selectedHouseId: string | null;
  onSelectHouse: (house: HouseMapPoint) => void;
  isLoading: boolean;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

export function FilterSidebar({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categoryCounts,
  visibleCount,
  visiblePoints,
  selectedHouseId,
  onSelectHouse,
  isLoading,
  onClearFilters,
  hasActiveFilters,
}: FilterSidebarProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Auto-collapse mobile filter list when typing so search results stay clear of the map
  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      setMobileFiltersOpen(false);
    }
  }, [searchQuery]);

  const activeCategoryLabel =
    selectedCategory === 'All' ? 'All types' : CATEGORY_STYLES[selectedCategory].label;

  return (
    <aside
      aria-label="Search and filter houses"
      className="pointer-events-auto w-full sm:w-80 bg-cream/95 backdrop-blur-sm border border-brown/30 rounded-2xl shadow-[0_12px_32px_rgba(70,54,42,0.16)] overflow-hidden flex flex-col max-h-[calc(100dvh-6.5rem)] sm:max-h-[calc(100vh-7rem)]"
    >
      <div className="p-2.5 sm:p-3.5 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-sm sm:text-base font-bold text-dark-brown leading-tight truncate">
            {MAP_CONFIG.areaName}
          </h1>
          <span
            className="text-xs font-medium text-brown tabular-nums whitespace-nowrap shrink-0"
            data-testid="visible-house-count"
          >
            {isLoading ? 'Loading…' : `${visibleCount} ${visibleCount === 1 ? 'house' : 'houses'}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="house-search" className="sr-only">
              Search houses by name or address
            </label>
            <Search
              className="w-4 h-4 text-brown absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="house-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name or address"
              className="w-full h-11 sm:h-10 pl-9 pr-9 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/50 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown transition-shadow"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search text"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-md text-brown hover:bg-peach/60 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            aria-label={mobileFiltersOpen ? 'Hide category filters' : 'Show category filters'}
            className={`sm:hidden h-11 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
              selectedCategory !== 'All' || mobileFiltersOpen
                ? 'bg-orange border-brown/50 text-dark-brown'
                : 'bg-cream border-brown/35 text-dark-brown hover:bg-peach/60'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{selectedCategory === 'All' ? 'Filter' : activeCategoryLabel}</span>
            {mobileFiltersOpen ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {searchQuery.trim().length > 0 && (
          <div className="max-h-48 overflow-y-auto rounded-xl border border-brown/20 bg-cream divide-y divide-brown/15">
            {isLoading ? (
              <p className="px-3 py-2 text-xs text-dark-brown/70">Searching…</p>
            ) : visiblePoints.length === 0 ? (
              <p className="px-3 py-2 text-xs text-dark-brown/70">
                No matching houses
              </p>
            ) : (
              visiblePoints.slice(0, 6).map((house) => {
                const style = CATEGORY_STYLES[house.category];
                const isSelected = selectedHouseId === house.id;
                return (
                  <button
                    key={house.id}
                    type="button"
                    onClick={() => onSelectHouse(house)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 sm:py-2 text-left text-xs transition-colors cursor-pointer min-h-[42px] sm:min-h-0 ${
                      isSelected
                        ? 'bg-peach text-dark-brown font-medium'
                        : 'text-dark-brown hover:bg-peach/55'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-dark-brown/60"
                        style={{ backgroundColor: style.fill }}
                      />
                      <span className="truncate font-medium">{house.name}</span>
                    </span>
                    <span className="text-[11px] text-brown shrink-0">
                      {style.label}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Category filter list (always visible on sm+, collapsible on phone) */}
      <div
        className={`${
          mobileFiltersOpen ? 'block' : 'hidden'
        } sm:block border-t border-brown/20 px-2.5 sm:px-3.5 py-2.5 sm:py-3 overflow-y-auto space-y-2`}
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-medium text-dark-brown/70 uppercase tracking-wide">
            House Types
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              aria-label="Clear active filters"
              className="text-xs font-medium text-brown hover:text-dark-brown underline underline-offset-2 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <nav aria-label="Filter houses by category" className="space-y-1">
          <button
            type="button"
            onClick={() => {
              onCategoryChange('All');
              setMobileFiltersOpen(false);
            }}
            aria-pressed={selectedCategory === 'All'}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer min-h-[40px] sm:min-h-[36px] ${
              selectedCategory === 'All'
                ? 'bg-orange text-dark-brown'
                : 'text-dark-brown hover:bg-peach/65'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-full shrink-0 border border-dark-brown/70"
                style={{
                  background:
                    'conic-gradient(#ffd08d 0deg 90deg, #ffb070 90deg 180deg, #9c5e33 180deg 270deg, #46362a 270deg 360deg)',
                }}
              />
              <span>All Houses</span>
            </span>
            <span className="tabular-nums opacity-85">{categoryCounts.All}</span>
          </button>

          {HOUSE_CATEGORIES.map((category) => {
            const style = CATEGORY_STYLES[category];
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  onCategoryChange(category);
                  setMobileFiltersOpen(false);
                }}
                aria-pressed={isActive}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer min-h-[40px] sm:min-h-[36px] ${
                  isActive
                    ? 'bg-orange text-dark-brown'
                    : 'text-dark-brown hover:bg-peach/65'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-full shrink-0 border"
                    style={{
                      backgroundColor: style.fill,
                      borderColor: style.stroke,
                    }}
                  />
                  <span>{style.label}</span>
                </span>
                <span className="tabular-nums opacity-85">{categoryCounts[category]}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
