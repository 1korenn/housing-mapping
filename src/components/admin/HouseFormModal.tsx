import {
  ArrowLeft,
  ArrowRight,
  Home,
  ImagePlus,
  Lock,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { HOUSE_CATEGORIES, MAP_CONFIG, type HouseCategory } from '../../config/map';
import { SUPABASE_URL } from '../../lib/supabase';
import type { AdminHouseRecord } from '../../services/adminService';
import type { HouseMapPoint } from '../../types/house';
import {
  formatFileSize,
  validateHouseForm,
  type HouseFormErrors,
  type HouseFormValues,
  type ValidatedHousePayload,
} from '../../utils/adminValidation';
import { buildPhotoUrl } from '../../utils/houseData';
import {
  compressHousePhoto,
  type CompressedPhotoResult,
} from '../../utils/imageCompression';
import { LocationPickerMap } from './LocationPickerMap';

const MAX_ALBUM_PHOTOS = 20;

export interface AlbumDraftItem {
  uid: string;
  id?: string;
  photo_path?: string;
  compressed?: CompressedPhotoResult;
  previewUrl: string | null;
  caption: string;
  isExisting: boolean;
}

interface HouseFormModalProps {
  mode: 'create' | 'edit';
  initialHouse: AdminHouseRecord | null;
  existingHouses: HouseMapPoint[];
  isSaving: boolean;
  saveError: string | null;
  onClose: () => void;
  onSave: (options: {
    payload: ValidatedHousePayload;
    albumItems: AlbumDraftItem[];
  }) => Promise<void>;
}

function getInitialValues(house: AdminHouseRecord | null): HouseFormValues {
  if (!house) {
    return {
      name: '',
      address: '',
      category: 'Bungalow',
      residents_count: '1',
      latitude: MAP_CONFIG.center[1].toFixed(6),
      longitude: MAP_CONFIG.center[0].toFixed(6),
      public_notes: '',
      owner_full_name: '',
      contact_number: '',
      internal_notes: '',
    };
  }
  return {
    name: house.name,
    address: house.address,
    category: house.category,
    residents_count: String(house.residents_count),
    latitude: house.latitude.toFixed(6),
    longitude: house.longitude.toFixed(6),
    public_notes: house.public_notes ?? '',
    owner_full_name: house.privateDetails?.owner_full_name ?? '',
    contact_number: house.privateDetails?.contact_number ?? '',
    internal_notes: house.privateDetails?.internal_notes ?? '',
  };
}

function getInitialAlbumItems(house: AdminHouseRecord | null): AlbumDraftItem[] {
  if (!house) {
    return [];
  }
  const sourcePhotos =
    house.albumPhotos && house.albumPhotos.length > 0
      ? house.albumPhotos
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

  return sourcePhotos.map((photo, index) => ({
    uid: `existing-${photo.id}-${index}`,
    id: photo.id,
    photo_path: photo.photo_path,
    previewUrl: buildPhotoUrl(photo.photo_path, SUPABASE_URL, MAP_CONFIG.storageBucket),
    caption: photo.caption ?? '',
    isExisting: true,
  }));
}

export function HouseFormModal({
  mode,
  initialHouse,
  existingHouses,
  isSaving,
  saveError,
  onClose,
  onSave,
}: HouseFormModalProps) {
  const [values, setValues] = useState<HouseFormValues>(() =>
    getInitialValues(initialHouse),
  );
  const [errors, setErrors] = useState<HouseFormErrors>({});
  const [albumItems, setAlbumItems] = useState<AlbumDraftItem[]>(() =>
    getInitialAlbumItems(initialHouse),
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [mobileMapExpanded, setMobileMapExpanded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSaving, onClose]);

  useEffect(() => {
    const createdUrls = createdUrlsRef.current;
    return () => {
      for (const url of createdUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const parsedLat = values.latitude.trim() === '' ? null : Number(values.latitude);
  const parsedLng = values.longitude.trim() === '' ? null : Number(values.longitude);

  function updateField<K extends keyof HouseFormValues>(
    field: K,
    nextValue: HouseFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  async function handlePhotosSelected(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const availableSlots = MAX_ALBUM_PHOTOS - albumItems.length;
    if (availableSlots <= 0) {
      setPhotoError(`Maximum of ${MAX_ALBUM_PHOTOS} photos per house album.`);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    const files = Array.from(fileList).slice(0, availableSlots);
    const skippedCount = fileList.length - files.length;

    setPhotoError(null);
    setIsCompressing(true);

    const addedItems: AlbumDraftItem[] = [];
    const errorsFound: string[] = [];

    for (const file of files) {
      try {
        const compressed = await compressHousePhoto(file);
        const objectUrl = URL.createObjectURL(compressed.blob);
        createdUrlsRef.current.push(objectUrl);
        addedItems.push({
          uid: `new-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          compressed,
          previewUrl: objectUrl,
          caption: '',
          isExisting: false,
        });
      } catch (err: unknown) {
        errorsFound.push(
          err instanceof Error ? `${file.name}: ${err.message}` : `Could not process ${file.name}.`,
        );
      }
    }

    if (addedItems.length > 0) {
      setAlbumItems((prev) => [...prev, ...addedItems]);
    }

    if (errorsFound.length > 0) {
      setPhotoError(errorsFound[0]);
    } else if (skippedCount > 0) {
      setPhotoError(
        `Added ${addedItems.length} photo(s). ${skippedCount} skipped (max ${MAX_ALBUM_PHOTOS} per album).`,
      );
    }

    setIsCompressing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleUpdateCaption(uid: string, caption: string) {
    setAlbumItems((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, caption } : item)),
    );
  }

  function handleRemovePhoto(uid: string) {
    setAlbumItems((prev) => prev.filter((item) => item.uid !== uid));
    setPhotoError(null);
  }

  function handleSetCover(index: number) {
    if (index <= 0) {
      return;
    }
    setAlbumItems((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return next;
    });
  }

  function handleMovePhoto(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    setAlbumItems((prev) => {
      if (targetIndex < 0 || targetIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateHouseForm(values);
    if (!validation.valid || !validation.data) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    await onSave({
      payload: validation.data,
      albumItems,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-dark-brown/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="house-form-title"
    >
      <div className="w-full max-w-5xl max-h-[96dvh] sm:max-h-[90dvh] rounded-t-3xl sm:rounded-2xl bg-cream border border-brown/35 shadow-[0_24px_60px_rgba(70,54,42,0.3)] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-brown/20 shrink-0">
          <div className="min-w-0">
            <h2 id="house-form-title" className="text-base sm:text-lg font-bold text-dark-brown truncate">
              {mode === 'create' ? 'Add New House' : `Edit ${initialHouse?.name ?? 'House'}`}
            </h2>
            <p className="text-xs text-dark-brown/70 mt-0.5 hidden sm:block">
              Click the map to auto-fill coordinates, or type latitude and longitude directly.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close house form"
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-dark-brown hover:bg-peach transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 p-4 sm:p-6">
            {/* Left column: interactive location picker */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="flex items-center justify-between lg:hidden">
                <span className="text-xs font-medium text-dark-brown/75">
                  Tap map to place pin
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMapExpanded((prev) => !prev)}
                  className="text-xs font-medium text-brown underline underline-offset-2 cursor-pointer"
                >
                  {mobileMapExpanded ? 'Shrink map' : 'Expand map'}
                </button>
              </div>
              <div
                className={`${
                  mobileMapExpanded ? 'h-80' : 'h-56'
                } lg:h-auto lg:flex-1 lg:min-h-[380px] transition-[height] duration-200`}
              >
                <LocationPickerMap
                  latitude={parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : null}
                  longitude={parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : null}
                  existingHouses={existingHouses}
                  editingHouseId={initialHouse?.id ?? null}
                  onPickLocation={(lat, lng) => {
                    updateField('latitude', lat.toFixed(6));
                    updateField('longitude', lng.toFixed(6));
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="house-lat"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    Latitude *
                  </label>
                  <input
                    id="house-lat"
                    type="text"
                    inputMode="decimal"
                    value={values.latitude}
                    onChange={(e) => updateField('latitude', e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown tabular-nums focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                  />
                  {errors.latitude && (
                    <p className="text-xs text-brown font-medium">{errors.latitude}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="house-lng"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    Longitude *
                  </label>
                  <input
                    id="house-lng"
                    type="text"
                    inputMode="decimal"
                    value={values.longitude}
                    onChange={(e) => updateField('longitude', e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown tabular-nums focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                  />
                  {errors.longitude && (
                    <p className="text-xs text-brown font-medium">{errors.longitude}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right column: public fields + photo album + private details */}
            <div className="lg:col-span-7 space-y-5">
              {saveError && (
                <div
                  role="alert"
                  className="rounded-xl bg-orange/25 border border-brown/45 px-4 py-2.5 text-sm font-medium text-dark-brown"
                >
                  {saveError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="house-name"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    House name *
                  </label>
                  <input
                    id="house-name"
                    type="text"
                    value={values.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Acacia Porch House"
                    className="w-full h-10 px-3.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                  />
                  {errors.name && (
                    <p className="text-xs text-brown font-medium">{errors.name}</p>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="house-address"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    Address *
                  </label>
                  <input
                    id="house-address"
                    type="text"
                    value={values.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Street, Purok, Barangay"
                    className="w-full h-10 px-3.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                  />
                  {errors.address && (
                    <p className="text-xs text-brown font-medium">{errors.address}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="house-category"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    House type *
                  </label>
                  <select
                    id="house-category"
                    value={values.category}
                    onChange={(e) =>
                      updateField('category', e.target.value as HouseCategory)
                    }
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                  >
                    {HOUSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {errors.category && (
                    <p className="text-xs text-brown font-medium">{errors.category}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="house-residents"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    No. of residents *
                  </label>
                  <input
                    id="house-residents"
                    type="number"
                    min={0}
                    max={200}
                    step={1}
                    value={values.residents_count}
                    onChange={(e) => updateField('residents_count', e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown tabular-nums focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                  />
                  {errors.residents_count && (
                    <p className="text-xs text-brown font-medium">
                      {errors.residents_count}
                    </p>
                  )}
                </div>
              </div>

              {/* Multi-photo Album Showcase manager */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="house-album-photos"
                    className="block text-xs font-medium text-dark-brown"
                  >
                    Photo album showcase (auto-compressed · first photo is cover)
                  </label>
                  <span className="text-[11px] font-medium text-brown tabular-nums">
                    {albumItems.length} / {MAX_ALBUM_PHOTOS} photos
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    id="house-album-photos"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isCompressing || albumItems.length >= MAX_ALBUM_PHOTOS}
                    onChange={handlePhotosSelected}
                    className="block w-full text-xs text-dark-brown file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-brown/35 file:bg-peach/65 file:text-xs file:font-medium file:text-dark-brown hover:file:bg-orange file:cursor-pointer disabled:opacity-60"
                  />
                  {isCompressing && (
                    <span className="text-xs text-brown font-medium whitespace-nowrap">
                      Compressing…
                    </span>
                  )}
                </div>

                {photoError && (
                  <p className="text-xs text-brown font-medium">{photoError}</p>
                )}

                {albumItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-brown/35 bg-peach/20 px-4 py-5 flex items-center justify-center gap-2 text-xs text-dark-brown/70">
                    <ImagePlus className="w-4 h-4 text-brown shrink-0" aria-hidden="true" />
                    <span>Select one or more photos to build a showcase album for this house.</span>
                  </div>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                    {albumItems.map((item, index) => {
                      const isCover = index === 0;
                      return (
                        <li
                          key={item.uid}
                          className={`rounded-xl border p-2.5 flex items-start gap-3 ${
                            isCover
                              ? 'border-orange bg-peach/30'
                              : 'border-brown/25 bg-cream'
                          }`}
                        >
                          <div className="w-20 h-[60px] rounded-lg overflow-hidden border border-brown/25 bg-peach/30 shrink-0 flex items-center justify-center">
                            {item.previewUrl ? (
                              <img
                                src={item.previewUrl}
                                alt={item.caption || `Album photo ${index + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Home className="w-5 h-5 text-brown/70" aria-hidden="true" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <span
                                  className={`font-semibold ${
                                    isCover ? 'text-dark-brown' : 'text-brown'
                                  }`}
                                >
                                  {isCover ? 'Cover photo' : `Photo ${index + 1}`}
                                </span>
                                {item.compressed && (
                                  <span className="text-dark-brown/65 tabular-nums">
                                    · {formatFileSize(item.compressed.compressedBytes)}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1">
                                {!isCover && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetCover(index)}
                                    aria-label={`Set photo ${index + 1} as cover`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-brown hover:bg-peach hover:text-dark-brown transition-colors cursor-pointer"
                                  >
                                    <Star className="w-3 h-3" aria-hidden="true" />
                                    <span>Set cover</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => handleMovePhoto(index, -1)}
                                  aria-label={`Move photo ${index + 1} earlier`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-brown hover:bg-peach disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === albumItems.length - 1}
                                  onClick={() => handleMovePhoto(index, 1)}
                                  aria-label={`Move photo ${index + 1} later`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-brown hover:bg-peach disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemovePhoto(item.uid)}
                                  aria-label={`Remove photo ${index + 1}`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-dark-brown/75 hover:bg-orange/45 hover:text-dark-brown cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <input
                              type="text"
                              maxLength={180}
                              value={item.caption}
                              onChange={(e) => handleUpdateCaption(item.uid, e.target.value)}
                              placeholder="Optional caption (e.g. Front porch, living area, garden)"
                              aria-label={`Caption for photo ${index + 1}`}
                              className="w-full h-8 px-2.5 rounded-lg bg-cream border border-brown/30 text-xs text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="house-notes"
                  className="block text-xs font-medium text-dark-brown"
                >
                  Public notes
                </label>
                <textarea
                  id="house-notes"
                  rows={2}
                  value={values.public_notes}
                  onChange={(e) => updateField('public_notes', e.target.value)}
                  placeholder="Visible to everyone on the public map details panel."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown resize-y"
                />
                {errors.public_notes && (
                  <p className="text-xs text-brown font-medium">{errors.public_notes}</p>
                )}
              </div>

              {/* Admin-only private section */}
              <div className="pt-4 border-t border-brown/25 space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-brown">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Admin-only details (never shown on the public map)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="house-owner"
                      className="block text-xs font-medium text-dark-brown"
                    >
                      Owner full name
                    </label>
                    <input
                      id="house-owner"
                      type="text"
                      value={values.owner_full_name}
                      onChange={(e) => updateField('owner_full_name', e.target.value)}
                      placeholder="Stored privately"
                      className="w-full h-10 px-3.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                    />
                    {errors.owner_full_name && (
                      <p className="text-xs text-brown font-medium">
                        {errors.owner_full_name}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="house-contact"
                      className="block text-xs font-medium text-dark-brown"
                    >
                      Contact number
                    </label>
                    <input
                      id="house-contact"
                      type="text"
                      value={values.contact_number}
                      onChange={(e) => updateField('contact_number', e.target.value)}
                      placeholder="Stored privately"
                      className="w-full h-10 px-3.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
                    />
                    {errors.contact_number && (
                      <p className="text-xs text-brown font-medium">
                        {errors.contact_number}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label
                      htmlFor="house-internal-notes"
                      className="block text-xs font-medium text-dark-brown"
                    >
                      Internal notes
                    </label>
                    <textarea
                      id="house-internal-notes"
                      rows={2}
                      value={values.internal_notes}
                      onChange={(e) => updateField('internal_notes', e.target.value)}
                      placeholder="Survey remarks visible only to admins."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown resize-y"
                    />
                    {errors.internal_notes && (
                      <p className="text-xs text-brown font-medium">
                        {errors.internal_notes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 px-4 sm:px-6 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-cream border-t border-brown/20">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-brown/35 text-sm font-medium text-dark-brown hover:bg-peach/65 transition-colors cursor-pointer disabled:opacity-50 min-h-[44px] sm:min-h-[40px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isCompressing}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer disabled:opacity-60 min-h-[44px] sm:min-h-[40px]"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>
                {isSaving
                  ? 'Saving…'
                  : mode === 'create'
                    ? 'Save house'
                    : 'Save changes'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
