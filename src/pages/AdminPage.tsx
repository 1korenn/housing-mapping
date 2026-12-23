import {
  CheckCircle2,
  Home,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLoginForm } from '../components/admin/AdminLoginForm';
import { DeleteHouseDialog } from '../components/admin/DeleteHouseDialog';
import {
  HouseFormModal,
  type AlbumDraftItem,
} from '../components/admin/HouseFormModal';
import { CATEGORY_STYLES, MAP_CONFIG } from '../config/map';
import { SUPABASE_URL } from '../lib/supabase';
import {
  createAdminHouse,
  deleteAdminHouse,
  fetchAllAdminHouses,
  getAdminSessionState,
  signInAdmin,
  signOutAdmin,
  updateAdminHouse,
  uploadCompressedHousePhoto,
  type AdminHouseRecord,
  type AdminSessionState,
  type AlbumPhotoDraftInput,
} from '../services/adminService';
import type { ValidatedHousePayload } from '../utils/adminValidation';
import {
  buildPhotoUrl,
  formatCoordinates,
  formatUpdatedDate,
} from '../utils/houseData';

function HouseThumb({ name, photoPath }: { name: string; photoPath: string | null }) {
  const [failed, setFailed] = useState(false);
  const url = buildPhotoUrl(photoPath, SUPABASE_URL, MAP_CONFIG.storageBucket);

  if (!url || failed) {
    return (
      <div className="w-12 h-9 rounded-lg bg-peach/40 border border-brown/20 flex items-center justify-center text-brown shrink-0">
        <Home className="w-4 h-4" aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={`${name} thumbnail`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-12 h-9 rounded-lg object-cover border border-brown/20 shrink-0"
    />
  );
}

export default function AdminPage() {
  const [sessionState, setSessionState] = useState<AdminSessionState | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [houses, setHouses] = useState<AdminHouseRecord[]>([]);
  const [isLoadingHouses, setIsLoadingHouses] = useState(false);
  const [housesError, setHousesError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    house: AdminHouseRecord | null;
  }>({ open: false, mode: 'create', house: null });
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminHouseRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [bannerState, setBannerState] = useState<{
    message: string;
    tone: 'success' | 'warning';
  } | null>(null);

  const loadHouses = useCallback(async () => {
    setIsLoadingHouses(true);
    setHousesError(null);
    try {
      const records = await fetchAllAdminHouses();
      setHouses(records);
    } catch (err: unknown) {
      setHousesError(
        err instanceof Error ? err.message : 'Could not load houses.',
      );
    } finally {
      setIsLoadingHouses(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAdminSessionState()
      .then((state) => {
        if (!active) {
          return;
        }
        setSessionState(state);
        setAuthLoading(false);
        if (state.status === 'admin') {
          void loadHouses();
        }
      })
      .catch(() => {
        if (active) {
          setSessionState({ status: 'unauthenticated' });
          setAuthLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadHouses]);

  useEffect(() => {
    if (!bannerState || bannerState.tone === 'warning') {
      return;
    }
    const timer = window.setTimeout(() => setBannerState(null), 5000);
    return () => window.clearTimeout(timer);
  }, [bannerState]);

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      setIsSigningIn(true);
      setAuthError(null);
      try {
        const result = await signInAdmin(email, password);
        setSessionState(result);
        if (result.status === 'admin') {
          await loadHouses();
        } else if (result.status === 'not_admin') {
          setAuthError(
            `${result.email} is not listed in public.admins. Ask a database owner to add your user ID.`,
          );
        }
      } catch (err: unknown) {
        setAuthError(
          err instanceof Error ? err.message : 'Sign-in failed. Check your credentials.',
        );
      } finally {
        setIsSigningIn(false);
      }
    },
    [loadHouses],
  );

  const handleSignOut = useCallback(async () => {
    await signOutAdmin();
    setHouses([]);
    setSelectedRowId(null);
    setSessionState({ status: 'unauthenticated' });
  }, []);

  const filteredHouses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return houses;
    }
    return houses.filter((house) => {
      const owner = house.privateDetails?.owner_full_name ?? '';
      return (
        house.name.toLowerCase().includes(q) ||
        house.address.toLowerCase().includes(q) ||
        house.category.toLowerCase().includes(q) ||
        owner.toLowerCase().includes(q)
      );
    });
  }, [houses, searchQuery]);

  const existingPoints = useMemo(
    () =>
      houses.map((house) => ({
        id: house.id,
        name: house.name,
        category: house.category,
        latitude: house.latitude,
        longitude: house.longitude,
      })),
    [houses],
  );

  const handleSaveHouse = useCallback(
    async ({
      payload,
      albumItems,
    }: {
      payload: ValidatedHousePayload;
      albumItems: AlbumDraftItem[];
    }) => {
      setIsSaving(true);
      setSaveError(null);
      try {
        const albumDrafts: AlbumPhotoDraftInput[] = [];
        for (let i = 0; i < albumItems.length; i += 1) {
          const item = albumItems[i];
          let photoPath = item.photo_path ?? null;
          if (item.compressed) {
            photoPath = await uploadCompressedHousePhoto(item.compressed);
          }
          if (photoPath) {
            albumDrafts.push({
              id: item.id,
              photo_path: photoPath,
              caption: item.caption.trim() || null,
              sort_order: i,
            });
          }
        }

        if (formModalState.mode === 'create') {
          const { record: created, warning } = await createAdminHouse(payload, albumDrafts);
          setHouses((prev) => [created, ...prev]);
          setSelectedRowId(created.id);
          setBannerState(
            warning
              ? { message: warning, tone: 'warning' }
              : {
                  message: `Added "${created.name}" to the public map.`,
                  tone: 'success',
                },
          );
        } else if (formModalState.house) {
          const existing = formModalState.house;
          const previousPhotoPaths = Array.from(
            new Set(
              [
                existing.photo_path,
                ...existing.albumPhotos.map((photo) => photo.photo_path),
              ].filter((path): path is string => Boolean(path)),
            ),
          );

          const { record: updated, warning } = await updateAdminHouse(
            existing.id,
            payload,
            albumDrafts,
            previousPhotoPaths,
          );
          setHouses((prev) =>
            prev.map((row) => (row.id === updated.id ? updated : row)),
          );
          setSelectedRowId(updated.id);
          setBannerState(
            warning
              ? { message: warning, tone: 'warning' }
              : {
                  message: `Saved changes to "${updated.name}".`,
                  tone: 'success',
                },
          );
        }

        setFormModalState({ open: false, mode: 'create', house: null });
      } catch (err: unknown) {
        setSaveError(
          err instanceof Error ? err.message : 'Could not save house record.',
        );
      } finally {
        setIsSaving(false);
      }
    },
    [formModalState],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const allPhotoPaths = [
        deleteTarget.photo_path,
        ...deleteTarget.albumPhotos.map((photo) => photo.photo_path),
      ].filter((path): path is string => Boolean(path));

      await deleteAdminHouse(deleteTarget.id, allPhotoPaths);
      setHouses((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      if (selectedRowId === deleteTarget.id) {
        setSelectedRowId(null);
      }
      setBannerState({
        message: `Deleted "${deleteTarget.name}".`,
        tone: 'success',
      });
      setDeleteTarget(null);
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : 'Could not delete this house.',
      );
    } finally {
      setIsDeleting(false);
    }
  }, [deleteTarget, selectedRowId]);

  if (authLoading || !sessionState) {
    return (
      <main className="flex-1 flex items-center justify-center bg-cream text-sm font-medium text-brown">
        Checking admin session…
      </main>
    );
  }

  if (sessionState.status === 'unconfigured') {
    return (
      <main className="flex-1 flex items-center justify-center p-6 bg-cream">
        <div className="max-w-md w-full rounded-2xl bg-cream border border-brown/35 p-6 shadow-md space-y-3">
          <div className="w-10 h-10 rounded-xl bg-peach flex items-center justify-center text-dark-brown">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-dark-brown">Supabase Setup Required</h1>
          <p className="text-sm text-dark-brown/80 leading-relaxed">
            Add <code className="font-medium text-brown">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-medium text-brown">VITE_SUPABASE_ANON_KEY</code> in AI Studio Secrets (or <code className="font-medium text-brown">.env.local</code>) to enable admin sign-in and database editing.
          </p>
        </div>
      </main>
    );
  }

  if (sessionState.status === 'unauthenticated') {
    return (
      <AdminLoginForm
        onSubmit={handleSignIn}
        errorMessage={authError}
        isSubmitting={isSigningIn}
      />
    );
  }

  if (sessionState.status === 'not_admin') {
    return (
      <main className="flex-1 flex items-center justify-center p-6 bg-cream">
        <div className="max-w-md w-full rounded-2xl bg-cream border border-brown/40 p-6 shadow-md space-y-4">
          <div className="w-10 h-10 rounded-xl bg-orange/35 flex items-center justify-center text-dark-brown">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-dark-brown">Access Restricted</h1>
            <p className="text-sm text-dark-brown/80 leading-relaxed">
              Signed in as <span className="font-medium text-dark-brown">{sessionState.email}</span>, but this account is not listed in <code className="font-medium text-brown">public.admins</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto bg-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Top admin action bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-brown/20 pb-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-dark-brown tracking-tight">
              Manage Houses
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-dark-brown/75">
              <span>{MAP_CONFIG.areaName}</span>
              <span aria-hidden="true">·</span>
              <span>{sessionState.email}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium text-brown">
                {houses.length} {houses.length === 1 ? 'record' : 'records'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSaveError(null);
                setFormModalState({ open: true, mode: 'create', house: null });
              }}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-brown text-cream text-sm font-medium hover:bg-dark-brown transition-colors cursor-pointer min-h-[44px] sm:min-h-[40px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add house</span>
            </button>

            <button
              type="button"
              onClick={() => void loadHouses()}
              disabled={isLoadingHouses}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-brown/35 bg-cream text-dark-brown text-sm font-medium hover:bg-peach/65 transition-colors cursor-pointer disabled:opacity-50 min-h-[44px] sm:min-h-[40px] whitespace-nowrap"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingHouses ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-brown/35 bg-cream text-dark-brown text-sm font-medium hover:bg-peach/65 transition-colors cursor-pointer min-h-[44px] sm:min-h-[40px] whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Success or setup warning notification */}
        {bannerState && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium text-dark-brown ${
              bannerState.tone === 'warning'
                ? 'bg-orange/25 border-brown/45'
                : 'bg-peach/65 border-brown/35'
            }`}
          >
            <span className="flex items-center gap-2">
              {bannerState.tone === 'warning' ? (
                <ShieldAlert className="w-4 h-4 text-brown shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-brown shrink-0" aria-hidden="true" />
              )}
              <span>{bannerState.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setBannerState(null)}
              aria-label="Dismiss notification"
              className="p-1.5 rounded-md hover:bg-orange/40 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Search toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="admin-house-search" className="sr-only">
              Search houses table
            </label>
            <Search
              className="w-4 h-4 text-brown absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-house-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, address, type, or owner"
              className="w-full h-11 sm:h-10 pl-10 pr-9 rounded-xl bg-cream border border-brown/35 text-sm text-dark-brown placeholder:text-dark-brown/45 focus:outline-none focus:ring-2 focus:ring-orange focus:border-brown"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-md text-brown hover:bg-peach/65 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <span className="text-xs text-dark-brown/70 tabular-nums">
            Showing {filteredHouses.length} of {houses.length}
          </span>
        </div>

        {/* Error state */}
        {housesError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-orange/25 border border-brown/45 px-4 py-3 text-sm text-dark-brown"
          >
            <span className="font-medium">{housesError}</span>
            <button
              type="button"
              onClick={() => void loadHouses()}
              className="px-3 py-1.5 rounded-lg bg-brown text-cream text-xs font-medium hover:bg-dark-brown transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Mobile stacked cards (no sideways table scroll on phones) */}
        <div className="md:hidden space-y-3">
          {isLoadingHouses && houses.length === 0 && (
            <>
              {[0, 1, 2].map((card) => (
                <div
                  key={card}
                  className="rounded-2xl border border-brown/25 bg-cream p-4 space-y-3 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-9 rounded-lg bg-peach/45" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-4 w-2/3 rounded bg-peach/50" />
                      <div className="h-3 w-full rounded bg-peach/35" />
                    </div>
                  </div>
                  <div className="h-10 w-full rounded-xl bg-peach/35" />
                </div>
              ))}
            </>
          )}

          {!isLoadingHouses && filteredHouses.length === 0 && (
            <div className="rounded-2xl border border-brown/30 bg-cream p-6 text-center space-y-2.5">
              <p className="text-base font-bold text-dark-brown">
                {houses.length === 0 ? 'No houses added yet' : 'No matching houses'}
              </p>
              <p className="text-xs text-dark-brown/75">
                {houses.length === 0
                  ? 'Tap "Add house" to drop a pin on the map and save your first record.'
                  : 'Try clearing your search filter to see all saved records.'}
              </p>
              {houses.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSaveError(null);
                    setFormModalState({ open: true, mode: 'create', house: null });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brown text-cream text-sm font-medium min-h-[44px] cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add first house</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-brown/35 text-xs font-medium text-dark-brown hover:bg-peach/65 min-h-[40px] cursor-pointer"
                >
                  Clear search
                </button>
              )}
            </div>
          )}

          {filteredHouses.map((house) => {
            const style = CATEGORY_STYLES[house.category];
            const isSelected = selectedRowId === house.id;
            return (
              <article
                key={house.id}
                onClick={() => setSelectedRowId(house.id)}
                className={`rounded-2xl border border-brown/30 p-3.5 space-y-3 transition-colors shadow-[0_4px_14px_rgba(70,54,42,0.06)] ${
                  isSelected ? 'bg-peach/50' : 'bg-cream'
                }`}
              >
                <div className="flex items-start gap-3">
                  <HouseThumb name={house.name} photoPath={house.photo_path} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h2 className="text-sm font-bold text-dark-brown truncate">
                      {house.name}
                    </h2>
                    <p className="text-xs text-dark-brown/75 line-clamp-1">
                      {house.address}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 text-[11px] text-dark-brown/80">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full border border-dark-brown/60"
                          style={{ backgroundColor: style.fill }}
                        />
                        {style.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{house.residents_count} res.</span>
                      {house.albumPhotos.length > 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-brown font-medium">
                            {house.albumPhotos.length} photos
                          </span>
                        </>
                      )}
                      {house.privateDetails?.owner_full_name && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[120px]">
                            {house.privateDetails.owner_full_name}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-brown/15">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSaveError(null);
                      setFormModalState({ open: true, mode: 'edit', house });
                    }}
                    aria-label={`Edit ${house.name}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-peach/55 text-dark-brown text-xs font-medium min-h-[42px] hover:bg-peach transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteError(null);
                      setDeleteTarget(house);
                    }}
                    aria-label={`Delete ${house.name}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brown/30 text-dark-brown text-xs font-medium min-h-[42px] hover:bg-orange/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Desktop & tablet table */}
        <div className="hidden md:block rounded-2xl border border-brown/30 bg-cream shadow-[0_8px_24px_rgba(70,54,42,0.08)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-peach/45 border-b border-brown/25 text-xs font-medium text-dark-brown">
                  <th className="py-3 px-4">House</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Residents</th>
                  <th className="py-3 px-4">Coordinates</th>
                  <th className="py-3 px-4">Private Owner</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brown/15 text-sm">
                {isLoadingHouses && houses.length === 0 && (
                  <>
                    {[0, 1, 2, 3].map((row) => (
                      <tr key={row} className="animate-pulse">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 rounded-lg bg-peach/45" />
                            <div className="space-y-1.5">
                              <div className="h-3.5 w-36 rounded bg-peach/50" />
                              <div className="h-3 w-48 rounded bg-peach/35" />
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4"><div className="h-3.5 w-20 rounded bg-peach/35" /></td>
                        <td className="py-3.5 px-4"><div className="h-3.5 w-8 ml-auto rounded bg-peach/35" /></td>
                        <td className="py-3.5 px-4"><div className="h-3.5 w-28 rounded bg-peach/35" /></td>
                        <td className="py-3.5 px-4"><div className="h-3.5 w-24 rounded bg-peach/35" /></td>
                        <td className="py-3.5 px-4"><div className="h-3.5 w-20 rounded bg-peach/35" /></td>
                        <td className="py-3.5 px-4"><div className="h-7 w-20 ml-auto rounded bg-peach/35" /></td>
                      </tr>
                    ))}
                  </>
                )}

                {!isLoadingHouses && filteredHouses.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 px-4 text-center">
                      <div className="space-y-2 max-w-sm mx-auto">
                        <p className="text-base font-bold text-dark-brown">
                          {houses.length === 0 ? 'No houses added yet' : 'No matching houses'}
                        </p>
                        <p className="text-xs text-dark-brown/75">
                          {houses.length === 0
                            ? 'Click "Add house" to place a pin on the map and save your first record.'
                            : 'Try clearing your search filter to see all saved records.'}
                        </p>
                        {houses.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSaveError(null);
                              setFormModalState({ open: true, mode: 'create', house: null });
                            }}
                            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brown text-cream text-xs font-medium hover:bg-dark-brown transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Add first house</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="mt-2 inline-flex items-center px-3.5 py-1.5 rounded-lg border border-brown/35 text-xs font-medium text-dark-brown hover:bg-peach/65 cursor-pointer"
                          >
                            Clear search
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}

                {filteredHouses.map((house) => {
                  const style = CATEGORY_STYLES[house.category];
                  const isSelected = selectedRowId === house.id;
                  return (
                    <tr
                      key={house.id}
                      onClick={() => setSelectedRowId(house.id)}
                      className={`transition-colors ${
                        isSelected ? 'bg-peach/60' : 'hover:bg-peach/35'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <HouseThumb name={house.name} photoPath={house.photo_path} />
                          <div className="min-w-0">
                            <p className="font-semibold text-dark-brown truncate max-w-[220px]">
                              {house.name}
                            </p>
                            <p className="text-xs text-dark-brown/70 truncate max-w-[220px]">
                              {house.address}
                              {house.albumPhotos.length > 1
                                ? ` · ${house.albumPhotos.length} photos`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-dark-brown">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full border border-dark-brown/60 shrink-0"
                            style={{ backgroundColor: style.fill }}
                          />
                          <span>{style.label}</span>
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right tabular-nums font-medium text-dark-brown">
                        {house.residents_count}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs tabular-nums text-dark-brown/80">
                        {formatCoordinates(house.latitude, house.longitude)}
                      </td>

                      <td className="py-3 px-4 text-xs text-dark-brown/80 max-w-[160px] truncate">
                        {house.privateDetails?.owner_full_name ?? '—'}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs text-dark-brown/70">
                        {formatUpdatedDate(house.updated_at)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSaveError(null);
                              setFormModalState({ open: true, mode: 'edit', house });
                            }}
                            aria-label={`Edit ${house.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-brown hover:bg-peach hover:text-dark-brown transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteError(null);
                              setDeleteTarget(house);
                            }}
                            aria-label={`Delete ${house.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-dark-brown/80 hover:bg-orange/45 hover:text-dark-brown transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {formModalState.open && (
        <HouseFormModal
          mode={formModalState.mode}
          initialHouse={formModalState.house}
          existingHouses={existingPoints}
          isSaving={isSaving}
          saveError={saveError}
          onClose={() => {
            if (!isSaving) {
              setFormModalState({ open: false, mode: 'create', house: null });
            }
          }}
          onSave={handleSaveHouse}
        />
      )}

      <DeleteHouseDialog
        house={deleteTarget}
        isDeleting={isDeleting}
        errorMessage={deleteError}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </main>
  );
}
