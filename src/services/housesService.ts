import { MAP_CONFIG } from '../config/map';
import { SAMPLE_ADDRESS_INDEX, SAMPLE_HOUSES } from '../data/sampleHouses';
import { isSupabaseConfigured, SUPABASE_URL, supabase } from '../lib/supabase';
import type { HouseAlbumPhoto, HouseDetail, HouseMapPoint } from '../types/house';
import {
  buildPhotoUrl,
  filterHousePoints,
  isValidCoordinate,
  type CategoryFilter,
} from '../utils/houseData';
import {
  filterOfflineHouses,
  type OfflineSyncResult,
} from '../utils/offlineStore';
import {
  cacheHousePhotos,
  cacheNeighborhoodMapTiles,
  readOfflineSnapshot,
  saveOfflineSnapshot,
  upsertOfflineHouseDetail,
} from './offlineCache';

export interface MapPointsResult {
  points: HouseMapPoint[];
  source: 'supabase' | 'sample' | 'offline';
  syncedAt?: string | null;
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,()%*\\]/g, ' ').trim();
}

function attachFallbackAlbum(
  house: HouseDetail,
  albumByHouseId: Map<string, HouseAlbumPhoto[]>,
): HouseDetail {
  const savedAlbum = albumByHouseId.get(house.id) ?? [];
  const albumPhotos: HouseAlbumPhoto[] =
    savedAlbum.length > 0
      ? savedAlbum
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
  return {
    ...house,
    album_photos: albumPhotos,
  };
}

/**
 * Fetches lightweight columns needed for the map layer when online,
 * and falls back seamlessly to the local IndexedDB snapshot when offline.
 */
export async function fetchHouseMapPoints(
  searchQuery: string,
  category: CategoryFilter,
): Promise<MapPointsResult> {
  if (!isSupabaseConfigured || !supabase) {
    const basePoints: HouseMapPoint[] = SAMPLE_HOUSES.map((house) => ({
      id: house.id,
      name: house.name,
      category: house.category,
      latitude: house.latitude,
      longitude: house.longitude,
    }));
    return {
      points: filterHousePoints(basePoints, searchQuery, category, SAMPLE_ADDRESS_INDEX),
      source: 'sample',
    };
  }

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!isOnline) {
    const snapshot = await readOfflineSnapshot();
    if (snapshot) {
      return {
        points: filterOfflineHouses(snapshot.houses, searchQuery, category),
        source: 'offline',
        syncedAt: snapshot.syncedAt,
      };
    }
    throw new Error('You are offline and no house data has been synced on this device yet.');
  }

  try {
    let query = supabase
      .from('houses')
      .select('id, name, category, latitude, longitude')
      .order('name', { ascending: true });

    if (category !== 'All') {
      query = query.eq('category', category);
    }

    const cleanedSearch = sanitizePostgrestSearch(searchQuery);
    if (cleanedSearch.length > 0) {
      query = query.or(`name.ilike.%${cleanedSearch}%,address.ilike.%${cleanedSearch}%`);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error('Could not load houses from the database. Please try again.');
    }

    const validPoints = (data ?? []).filter((row): row is HouseMapPoint =>
      isValidCoordinate(Number(row.latitude), Number(row.longitude)),
    );

    return {
      points: validPoints,
      source: 'supabase',
    };
  } catch (err) {
    const snapshot = await readOfflineSnapshot();
    if (snapshot) {
      return {
        points: filterOfflineHouses(snapshot.houses, searchQuery, category),
        source: 'offline',
        syncedAt: snapshot.syncedAt,
      };
    }
    throw err instanceof Error
      ? err
      : new Error('Could not load houses from the database. Please try again.');
  }
}

/**
 * Fetches full public details and album showcase photos for a single house.
 * Falls back to the cached IndexedDB record when offline.
 */
export async function fetchHouseDetail(id: string): Promise<HouseDetail> {
  if (!isSupabaseConfigured || !supabase) {
    const found = SAMPLE_HOUSES.find((house) => house.id === id);
    if (!found) {
      throw new Error('House details could not be found.');
    }
    return {
      ...found,
      album_photos: found.photo_path
        ? [
            {
              id: `${found.id}-cover`,
              house_id: found.id,
              photo_path: found.photo_path,
              caption: found.name,
              sort_order: 0,
            },
          ]
        : [],
    };
  }

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!isOnline) {
    const snapshot = await readOfflineSnapshot();
    const cachedHouse = snapshot?.houses.find((item) => item.id === id);
    if (cachedHouse) {
      return cachedHouse;
    }
    throw new Error('Offline — this house has not been synced to this device yet.');
  }

  try {
    const [houseRes, albumRes] = await Promise.all([
      supabase
        .from('houses')
        .select(
          'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
        )
        .eq('id', id)
        .single(),
      supabase
        .from('house_photos')
        .select('id, house_id, photo_path, caption, sort_order')
        .eq('house_id', id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

    if (houseRes.error || !houseRes.data) {
      throw new Error('Could not load house details. Please try again.');
    }

    const house = houseRes.data as HouseDetail;
    const albumByHouseId = new Map<string, HouseAlbumPhoto[]>();
    if (!albumRes.error && albumRes.data) {
      albumByHouseId.set(house.id, albumRes.data as HouseAlbumPhoto[]);
    }

    const hydrated = attachFallbackAlbum(house, albumByHouseId);
    void upsertOfflineHouseDetail(hydrated);
    return hydrated;
  } catch (err) {
    const snapshot = await readOfflineSnapshot();
    const cachedHouse = snapshot?.houses.find((item) => item.id === id);
    if (cachedHouse) {
      return cachedHouse;
    }
    throw err instanceof Error
      ? err
      : new Error('Could not load house details. Please try again.');
  }
}

/**
 * Downloads all public house records, photo albums, house photo images,
 * and the compact Barangay Pala-o OpenFreeMap vector tiles into local device caches
 * so the map works offline without internet.
 */
export async function syncOfflineHouseData(): Promise<OfflineSyncResult> {
  if (!isSupabaseConfigured || !supabase) {
    const syncedAt = new Date().toISOString();
    const sampleDetails: HouseDetail[] = SAMPLE_HOUSES.map((house) => ({
      ...house,
      album_photos: house.photo_path
        ? [
            {
              id: `${house.id}-cover`,
              house_id: house.id,
              photo_path: house.photo_path,
              caption: house.name,
              sort_order: 0,
            },
          ]
        : [],
    }));
    await saveOfflineSnapshot(sampleDetails, syncedAt);
    const tileCount = await cacheNeighborhoodMapTiles();
    return {
      houseCount: sampleDetails.length,
      photoCount: 0,
      tileCount,
      syncedAt,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Connect to Wi-Fi or mobile data to sync new house updates.');
  }

  const [housesRes, albumRes] = await Promise.all([
    supabase
      .from('houses')
      .select(
        'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
      )
      .order('name', { ascending: true }),
    supabase
      .from('house_photos')
      .select('id, house_id, photo_path, caption, sort_order')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);

  if (housesRes.error) {
    throw new Error('Could not download house updates. Please check your connection.');
  }

  const albumByHouseId = new Map<string, HouseAlbumPhoto[]>();
  if (!albumRes.error && albumRes.data) {
    for (const row of albumRes.data as HouseAlbumPhoto[]) {
      const existing = albumByHouseId.get(row.house_id) ?? [];
      existing.push(row);
      albumByHouseId.set(row.house_id, existing);
    }
  }

  const validHouses = (housesRes.data ?? [])
    .filter((row): row is HouseDetail =>
      isValidCoordinate(Number(row.latitude), Number(row.longitude)),
    )
    .map((house) => attachFallbackAlbum(house, albumByHouseId));

  const syncedAt = new Date().toISOString();
  await saveOfflineSnapshot(validHouses, syncedAt);

  const photoUrls: string[] = [];
  for (const house of validHouses) {
    const paths = [
      house.photo_path,
      ...(house.album_photos?.map((photo) => photo.photo_path) ?? []),
    ];
    for (const path of paths) {
      const url = buildPhotoUrl(path, SUPABASE_URL, MAP_CONFIG.storageBucket);
      if (url) {
        photoUrls.push(url);
      }
    }
  }

  const [photoCount, tileCount] = await Promise.all([
    cacheHousePhotos(photoUrls),
    cacheNeighborhoodMapTiles(),
  ]);

  return {
    houseCount: validHouses.length,
    photoCount,
    tileCount,
    syncedAt,
  };
}
