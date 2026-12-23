import { MAP_CONFIG } from '../config/map';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { HouseDetail, HousePrivateDetails } from '../types/house';
import type { ValidatedHousePayload } from '../utils/adminValidation';
import type { CompressedPhotoResult } from '../utils/imageCompression';

export interface AdminHouseRecord extends HouseDetail {
  privateDetails: Omit<HousePrivateDetails, 'house_id'> | null;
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

  const [publicRes, privateRes] = await Promise.all([
    supabase
      .from('houses')
      .select(
        'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
      )
      .order('updated_at', { ascending: false }),
    supabase
      .from('house_private_details')
      .select('house_id, owner_full_name, contact_number, internal_notes, verified_at'),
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

  return (publicRes.data ?? []).map((house) => ({
    ...(house as HouseDetail),
    privateDetails: privateById.get(house.id) ?? null,
  }));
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

export async function createAdminHouse(
  payload: ValidatedHousePayload,
  photoPath: string | null,
): Promise<AdminHouseRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { data, error } = await supabase
    .from('houses')
    .insert({
      name: payload.name,
      address: payload.address,
      category: payload.category,
      residents_count: payload.residents_count,
      latitude: payload.latitude,
      longitude: payload.longitude,
      photo_path: photoPath,
      public_notes: payload.public_notes,
    })
    .select(
      'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
    )
    .single();

  if (error || !data) {
    if (photoPath) {
      await removeHousePhoto(photoPath);
    }
    throw new Error(error?.message ?? 'Could not save the house record.');
  }

  await savePrivateDetails(data.id, payload);

  return {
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
  };
}

export async function updateAdminHouse(
  id: string,
  payload: ValidatedHousePayload,
  photoPath: string | null,
  previousPhotoPath: string | null,
): Promise<AdminHouseRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { data, error } = await supabase
    .from('houses')
    .update({
      name: payload.name,
      address: payload.address,
      category: payload.category,
      residents_count: payload.residents_count,
      latitude: payload.latitude,
      longitude: payload.longitude,
      photo_path: photoPath,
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

  if (previousPhotoPath && previousPhotoPath !== photoPath) {
    await removeHousePhoto(previousPhotoPath);
  }

  return {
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
  };
}

export async function deleteAdminHouse(
  id: string,
  photoPath: string | null,
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { error } = await supabase.from('houses').delete().eq('id', id);
  if (error) {
    throw new Error(error.message ?? 'Could not delete this house.');
  }

  if (photoPath) {
    await removeHousePhoto(photoPath);
  }
}
