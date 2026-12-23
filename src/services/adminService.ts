import { MAP_CONFIG } from '../config/map';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { HouseAlbumPhoto, HouseDetail, HousePrivateDetails } from '../types/house';
import type { ValidatedHousePayload } from '../utils/adminValidation';
import type { CompressedPhotoResult } from '../utils/imageCompression';

export interface AdminHouseRecord extends HouseDetail {
  privateDetails: Omit<HousePrivateDetails, 'house_id'> | null;
  albumPhotos: HouseAlbumPhoto[];
}

export interface AlbumPhotoDraftInput {
  id?: string;
  photo_path: string;
  caption: string | null;
  sort_order: number;
}

export type AdminSessionState =
  | { status: 'unconfigured' }
  | { status: 'unauthenticated' }
  | { status: 'not_admin'; email: string }
  | { status: 'admin'; userId: string; email: string };

async function checkIsAdminUser(userId: string): Promise<boolean> {
  if (!supabase) {
    return false;
  }
  const { data, error } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return false;
  }
  return Boolean(data?.user_id);
}

export async function getAdminSessionState(): Promise<AdminSessionState> {
  if (!isSupabaseConfigured || !supabase) {
    return { status: 'unconfigured' };
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) {
    return { status: 'unauthenticated' };
  }

  const user = data.session.user;
  const isAdmin = await checkIsAdminUser(user.id);
  if (!isAdmin) {
    return {
      status: 'not_admin',
      email: user.email ?? 'Unknown account',
    };
  }
  return {
    status: 'admin',
    userId: user.id,
    email: user.email ?? 'Admin',
  };
}

export async function signInAdmin(
  email: string,
  password: string,
): Promise<AdminSessionState> {
  if (!isSupabaseConfigured || !supabase) {
    return { status: 'unconfigured' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    throw new Error(error?.message ?? 'Invalid email or password.');
  }

  const isAdmin = await checkIsAdminUser(data.user.id);
  if (!isAdmin) {
    await supabase.auth.signOut();
    return {
      status: 'not_admin',
      email: data.user.email ?? email.trim(),
    };
  }

  return {
    status: 'admin',
    userId: data.user.id,
    email: data.user.email ?? email.trim(),
  };
}

export async function signOutAdmin(): Promise<void> {
  if (!supabase) {
    return;
  }
  await supabase.auth.signOut();
}

export async function fetchAllAdminHouses(): Promise<AdminHouseRecord[]> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const [publicRes, privateRes, albumRes] = await Promise.all([
    supabase
      .from('houses')
      .select(
        'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
      )
      .order('updated_at', { ascending: false }),
    supabase
      .from('house_private_details')
      .select('house_id, owner_full_name, contact_number, internal_notes, verified_at'),
    supabase
      .from('house_photos')
      .select('id, house_id, photo_path, caption, sort_order')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);

  if (publicRes.error) {
    throw new Error('Could not load houses table. Check your admin access and try again.');
  }

  const privateById = new Map<string, Omit<HousePrivateDetails, 'house_id'>>();
  if (!privateRes.error && privateRes.data) {
    for (const row of privateRes.data) {
      privateById.set(row.house_id, {
        owner_full_name: row.owner_full_name,
        contact_number: row.contact_number,
        internal_notes: row.internal_notes,
        verified_at: row.verified_at,
      });
    }
  }

  const albumByHouseId = new Map<string, HouseAlbumPhoto[]>();
  if (!albumRes.error && albumRes.data) {
    for (const row of albumRes.data as HouseAlbumPhoto[]) {
      const existing = albumByHouseId.get(row.house_id) ?? [];
      existing.push(row);
      albumByHouseId.set(row.house_id, existing);
    }
  }

  return (publicRes.data ?? []).map((house) => {
    const typedHouse = house as HouseDetail;
    const savedAlbum = albumByHouseId.get(typedHouse.id) ?? [];
    const albumPhotos =
      savedAlbum.length > 0
        ? savedAlbum
        : typedHouse.photo_path
          ? [
              {
                id: `${typedHouse.id}-cover`,
                house_id: typedHouse.id,
                photo_path: typedHouse.photo_path,
                caption: null,
                sort_order: 0,
              },
            ]
          : [];
    return {
      ...typedHouse,
      privateDetails: privateById.get(typedHouse.id) ?? null,
      albumPhotos,
    };
  });
}

export async function uploadCompressedHousePhoto(
  compressed: CompressedPhotoResult,
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const objectPath = `houses/${uniqueId}.${compressed.extension}`;

  const { error } = await supabase.storage
    .from(MAP_CONFIG.storageBucket)
    .upload(objectPath, compressed.blob, {
      contentType: compressed.mimeType,
      upsert: false,
      cacheControl: '31536000',
    });

  if (error) {
    throw new Error('Photo upload failed. Make sure your admin storage policy is active.');
  }
  return objectPath;
}

export async function removeHousePhoto(photoPath: string | null | undefined): Promise<void> {
  if (!supabase || !photoPath || photoPath.startsWith('/src/') || photoPath.startsWith('http')) {
    return;
  }
  await supabase.storage.from(MAP_CONFIG.storageBucket).remove([photoPath]);
}

async function savePrivateDetails(
  houseId: string,
  payload: ValidatedHousePayload,
): Promise<void> {
  if (!supabase) {
    return;
  }
  const hasAnyPrivateValue =
    Boolean(payload.owner_full_name) ||
    Boolean(payload.contact_number) ||
    Boolean(payload.internal_notes);

  if (!hasAnyPrivateValue) {
    await supabase.from('house_private_details').delete().eq('house_id', houseId);
    return;
  }

  const { error } = await supabase.from('house_private_details').upsert(
    {
      house_id: houseId,
      owner_full_name: payload.owner_full_name,
      contact_number: payload.contact_number,
      internal_notes: payload.internal_notes,
    },
    { onConflict: 'house_id' },
  );

  if (error) {
    throw new Error(
      'Public house record saved, but private details could not be updated. Check admin RLS policies.',
    );
  }
}

async function saveAlbumPhotos(
  houseId: string,
  albumDrafts: AlbumPhotoDraftInput[],
): Promise<{ photos: HouseAlbumPhoto[]; warning: string | null }> {
  if (!supabase) {
    return { photos: [], warning: null };
  }

  // Replace existing album rows cleanly in order (only runs if house_photos table exists)
  const deleteRes = await supabase
    .from('house_photos')
    .delete()
    .eq('house_id', houseId);

  if (deleteRes.error) {
    // Graceful fallback if the user hasn't run the house_photos SQL snippet yet
    return {
      photos: albumDrafts.map((item, idx) => ({
        id: item.id ?? `${houseId}-${idx}`,
        house_id: houseId,
        photo_path: item.photo_path,
        caption: item.caption,
        sort_order: idx,
      })),
      warning:
        'House saved with its cover photo. Run the house_photos SQL in Supabase SQL Editor to enable multi-photo albums.',
    };
  }

  if (albumDrafts.length === 0) {
    return { photos: [], warning: null };
  }

  const rowsToInsert = albumDrafts.map((item, idx) => ({
    house_id: houseId,
    photo_path: item.photo_path,
    caption: item.caption && item.caption.trim().length > 0
      ? item.caption.trim().slice(0, 180)
      : null,
    sort_order: idx,
  }));

  const { data, error } = await supabase
    .from('house_photos')
    .insert(rowsToInsert)
    .select('id, house_id, photo_path, caption, sort_order')
    .order('sort_order', { ascending: true });

  if (error || !data) {
    return {
      photos: rowsToInsert.map((item, idx) => ({
        id: `${houseId}-${idx}`,
        house_id: houseId,
        photo_path: item.photo_path,
        caption: item.caption,
        sort_order: idx,
      })),
      warning: 'House saved, but some album photo records could not be stored.',
    };
  }

  return { photos: data as HouseAlbumPhoto[], warning: null };
}

export async function createAdminHouse(
  payload: ValidatedHousePayload,
  albumDrafts: AlbumPhotoDraftInput[],
): Promise<{ record: AdminHouseRecord; warning: string | null }> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const coverPath = albumDrafts[0]?.photo_path ?? null;

  const { data, error } = await supabase
    .from('houses')
    .insert({
      name: payload.name,
      address: payload.address,
      category: payload.category,
      residents_count: payload.residents_count,
      latitude: payload.latitude,
      longitude: payload.longitude,
      photo_path: coverPath,
      public_notes: payload.public_notes,
    })
    .select(
      'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
    )
    .single();

  if (error || !data) {
    for (const draft of albumDrafts) {
      await removeHousePhoto(draft.photo_path);
    }
    throw new Error(error?.message ?? 'Could not save the house record.');
  }

  await savePrivateDetails(data.id, payload);
  const albumResult = await saveAlbumPhotos(data.id, albumDrafts);

  return {
    record: {
      ...(data as HouseDetail),
      privateDetails:
        payload.owner_full_name || payload.contact_number || payload.internal_notes
          ? {
              owner_full_name: payload.owner_full_name,
              contact_number: payload.contact_number,
              internal_notes: payload.internal_notes,
              verified_at: null,
            }
          : null,
      albumPhotos: albumResult.photos,
    },
    warning: albumResult.warning,
  };
}

export async function updateAdminHouse(
  id: string,
  payload: ValidatedHousePayload,
  albumDrafts: AlbumPhotoDraftInput[],
  previousPhotoPaths: string[],
): Promise<{ record: AdminHouseRecord; warning: string | null }> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const coverPath = albumDrafts[0]?.photo_path ?? null;

  const { data, error } = await supabase
    .from('houses')
    .update({
      name: payload.name,
      address: payload.address,
      category: payload.category,
      residents_count: payload.residents_count,
      latitude: payload.latitude,
      longitude: payload.longitude,
      photo_path: coverPath,
      public_notes: payload.public_notes,
    })
    .eq('id', id)
    .select(
      'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
    )
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Could not update the house record.');
  }

  await savePrivateDetails(id, payload);
  const albumResult = await saveAlbumPhotos(id, albumDrafts);

  const keptPaths = new Set(albumDrafts.map((item) => item.photo_path));
  for (const prevPath of previousPhotoPaths) {
    if (!keptPaths.has(prevPath)) {
      await removeHousePhoto(prevPath);
    }
  }

  return {
    record: {
      ...(data as HouseDetail),
      privateDetails:
        payload.owner_full_name || payload.contact_number || payload.internal_notes
          ? {
              owner_full_name: payload.owner_full_name,
              contact_number: payload.contact_number,
              internal_notes: payload.internal_notes,
              verified_at: null,
            }
          : null,
      albumPhotos: albumResult.photos,
    },
    warning: albumResult.warning,
  };
}

export async function deleteAdminHouse(
  id: string,
  photoPaths: string[],
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { error } = await supabase.from('houses').delete().eq('id', id);
  if (error) {
    throw new Error(error.message ?? 'Could not delete this house.');
  }

  const uniquePaths = Array.from(new Set(photoPaths.filter(Boolean)));
  for (const path of uniquePaths) {
    await removeHousePhoto(path);
  }
}
