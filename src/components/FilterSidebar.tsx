import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { useState } from 'react';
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
  const [mobileLegendOpen, setMobileLegendOpen] = useState(false);

  return (
    <aside
      aria-label="Search and filter houses"
      className="pointer-events-auto w-full sm:w-80 bg-cream/95 backdrop-blur-sm border border-brown/30 rounded-2xl shadow-[0_12px_32px_rgba(70,54,42,0.16)] overflow-hidden"
    >
      <div className="p-2.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-2 sm:mb-2.5">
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
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (e.target.value.trim().length > 0) {
                  setMobileLegendOpen(false);
                }
              }}
              placeholder="Search name or address"
              className="w-full h-11 sm:h-9 pl-9 pr-9 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/50 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown transition-shadow"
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
            onClick={() => setMobileLegendOpen((prev) => !prev)}
            aria-expanded={mobileLegendOpen}
            aria-controls="category-legend-list"
            className={`sm:hidden inline-flex items-center gap-1 h-11 px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory !== 'All' || mobileLegendOpen
                ? 'bg-orange border-brown/50 text-dark-brown'
                : 'bg-peach/45 border-brown/35 text-dark-brown hover:bg-peach'
            }`}
          >
            <span>{selectedCategory === 'All' ? 'Filter' : selectedCategory}</span>
            {mobileLegendOpen ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {searchQuery.trim().length > 0 && (
          <div className="mt-2 max-h-40 sm:max-h-44 overflow-y-auto rounded-xl border border-brown/20 bg-cream divide-y divide-brown/15">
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
                    onClick={() => {
                      onSelectHouse(house);
                      setMobileLegendOpen(false);
                    }}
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

        <div
          id="category-legend-list"
          className={`${mobileLegendOpen ? 'block' : 'hidden'} sm:block mt-3 pt-3 border-t border-brown/20`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-dark-brown/75">
              Filter by house type
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="text-xs font-medium text-brown hover:text-dark-brown underline underline-offset-2 transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <div
            className="grid grid-cols-2 sm:flex sm:flex-col gap-1.5 sm:gap-1"
            role="group"
            aria-label="House category filters"
          >
            <button
              type="button"
              onClick={() => {
                onCategoryChange('All');
                setMobileLegendOpen(false);
              }}
              aria-pressed={selectedCategory === 'All'}
              className={`col-span-2 sm:col-span-1 w-full flex items-center justify-between px-3 py-2 sm:py-1.5 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer min-h-[42px] sm:min-h-[34px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown ${
                selectedCategory === 'All'
                  ? 'bg-orange text-dark-brown font-medium shadow-sm'
                  : 'text-dark-brown bg-peach/25 sm:bg-transparent hover:bg-peach/65'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full shrink-0 border border-dark-brown"
                  style={{
                    background:
                      'conic-gradient(#ffd08d 0deg 90deg, #ffb070 90deg 180deg, #9c5e33 180deg 270deg, #46362a 270deg 360deg)',
                  }}
                />
                <span>All house types</span>
              </span>
              <span className="text-xs tabular-nums font-medium">
                {categoryCounts.All}
              </span>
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
                    setMobileLegendOpen(false);
                  }}
                  aria-pressed={isActive}
                  className={`w-full flex items-center justify-between px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer min-h-[42px] sm:min-h-[34px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown ${
                    isActive
                      ? 'bg-orange text-dark-brown font-medium shadow-sm'
                      : 'text-dark-brown bg-peach/25 sm:bg-transparent hover:bg-peach/65'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-3 h-3 rounded-full shrink-0 border"
                      style={{
                        backgroundColor: style.fill,
                        borderColor: style.stroke === '#fffad8' ? '#46362a' : style.stroke,
                      }}
                    />
                    <span className="truncate">{style.label}</span>
                  </span>
                  <span className="text-xs tabular-nums font-medium shrink-0 ml-1">
                    {categoryCounts[category]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-brown/15 flex items-center gap-2 text-xs text-dark-brown/70">
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-orange border border-dark-brown text-[9px] font-bold text-dark-brown inline-flex items-center justify-center shrink-0"
            >
              5
            </span>
            <span>Numbered circles group nearby houses. Tap to zoom in.</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
