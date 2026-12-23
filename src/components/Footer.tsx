import { MAP_CONFIG } from '../config/map';

export function Footer() {
  return (
    <footer className="bg-dark-brown text-cream/90 shrink-0 z-20 border-t border-brown/40 px-3 sm:px-6 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[11px] sm:text-xs">
      <div className="flex items-center justify-center sm:justify-between gap-x-4">
        <span className="hidden sm:inline truncate">{MAP_CONFIG.areaName}</span>
        <div className="flex items-center gap-2 text-cream/85 whitespace-nowrap">
          <span>Commissioner by Kostas Bartsokas</span>
          <span aria-hidden="true">·</span>
          <a
            href="https://openfreemap.org"
            target="_blank"
            rel="noopener noreferrer"
            className="text-peach hover:text-cream underline underline-offset-2 transition-colors whitespace-nowrap"
          >
            OpenFreeMap
          </a>
        </div>
      </div>
    </footer>
  );
}
