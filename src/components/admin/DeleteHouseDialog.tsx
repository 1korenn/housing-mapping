import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { AdminHouseRecord } from '../../services/adminService';

interface DeleteHouseDialogProps {
  house: AdminHouseRecord | null;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteHouseDialog({
  house,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteHouseDialogProps) {
  useEffect(() => {
    if (!house) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [house, isDeleting, onCancel]);

  if (!house) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-dark-brown/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-house-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-cream border border-brown/40 p-6 shadow-[0_20px_48px_rgba(70,54,42,0.28)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange/35 border border-brown/25 flex items-center justify-center text-dark-brown shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            aria-label="Close delete confirmation"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-dark-brown hover:bg-peach transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h2 id="delete-house-title" className="text-lg font-bold text-dark-brown">
            Delete &ldquo;{house.name}&rdquo;?
          </h2>
          <p className="text-sm text-dark-brown/80 leading-relaxed">
            This permanently removes the house from the public map along with its admin-only private notes and uploaded photo.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-orange/25 border border-brown/45 px-3.5 py-2 text-xs font-medium text-dark-brown"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-brown/35 text-sm font-medium text-dark-brown hover:bg-peach/65 transition-colors cursor-pointer disabled:opacity-50 min-h-[40px]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-dark-brown text-cream text-sm font-medium hover:bg-brown transition-colors cursor-pointer disabled:opacity-60 min-h-[40px]"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>{isDeleting ? 'Deleting…' : 'Delete house'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
