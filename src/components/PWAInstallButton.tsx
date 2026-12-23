import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install app"
        className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-lg bg-peach text-dark-brown text-xs sm:text-sm font-medium hover:bg-orange transition-colors whitespace-nowrap shrink-0 min-h-[40px] min-w-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream"
      >
        <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install on iPhone or iPad"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-lg bg-peach text-dark-brown text-xs sm:text-sm font-medium hover:bg-orange transition-colors whitespace-nowrap shrink-0 min-h-[40px] min-w-[40px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream"
        >
          <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-dark-brown/60 backdrop-blur-[2px] p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowIOSGuide(false);
              }
            }}
          >
            <div className="w-full max-w-sm rounded-2xl bg-cream border border-brown/35 p-5 shadow-2xl text-dark-brown space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h2 id="ios-install-title" className="text-base font-bold">
                  Install on iPhone / iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-brown hover:bg-peach/65 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-dark-brown/85 leading-relaxed list-decimal list-inside">
                <li>
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-dark-brown">
                    <Share className="w-3.5 h-3.5 text-brown" aria-hidden="true" />
                    Share
                  </span>{' '}
                  button in Safari.
                </li>
                <li>
                  Scroll down and tap <strong className="text-dark-brown">Add to Home Screen</strong>.
                </li>
                <li>
                  Open the app once on Wi-Fi and tap <strong className="text-dark-brown">Sync</strong> to save houses offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[42px] rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
