import { RotateCcw } from 'lucide-react';
import { MAP_CONFIG } from '../config/map';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onResetView?: () => void;
}

export function Navbar({ currentPath, onNavigate, onResetView }: NavbarProps) {
  const isMapActive = currentPath !== '/admin';

  return (
    <header className="bg-dark-brown text-cream shrink-0 z-30 border-b border-brown/40">
      <div className="flex items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 h-14">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-cream whitespace-nowrap truncate max-w-[165px] sm:max-w-none shrink min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded-md px-1"
        >
          {MAP_CONFIG.shortTitle}
        </a>

        <nav
          aria-label="Main navigation"
          className="flex items-center gap-3 sm:gap-5 text-sm font-medium shrink-0"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className={`whitespace-nowrap shrink-0 inline-flex items-center min-h-[40px] px-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded-sm ${
              isMapActive
                ? 'border-orange text-cream'
                : 'border-transparent text-cream/75 hover:text-cream hover:border-peach/60'
            }`}
          >
            Map
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/admin');
            }}
            className={`whitespace-nowrap shrink-0 inline-flex items-center min-h-[40px] px-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded-sm ${
              !isMapActive
                ? 'border-orange text-cream'
                : 'border-transparent text-cream/75 hover:text-cream hover:border-peach/60'
            }`}
          >
            Admin
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          {isMapActive && onResetView ? (
            <button
              type="button"
              onClick={onResetView}
              aria-label="Reset map view"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 rounded-lg bg-brown text-cream text-xs sm:text-sm font-medium hover:bg-orange hover:text-dark-brown transition-colors whitespace-nowrap shrink-0 min-h-[40px] min-w-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
            >
              <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset View</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center px-3 sm:px-4 rounded-lg bg-brown text-cream text-xs sm:text-sm font-medium hover:bg-orange hover:text-dark-brown transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peach"
            >
              View Map
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
