import { MAP_CONFIG } from '../config/map';
import type { HouseDetail } from '../types/house';
import {
  buildNeighborhoodTileUrls,
  type OfflineHouseSnapshot,
} from '../utils/offlineStore';

const DB_NAME = 'palao-house-map-offline';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const SNAPSHOT_KEY = 'public-houses-v1';

const TILE_CACHE_NAME = 'openfreemap-tiles-cache';
const PHOTO_CACHE_NAME = 'house-photos-cache';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open offline storage.'));
  });
}

export async function saveOfflineSnapshot(
  houses: HouseDetail[],
  syncedAt = new Date().toISOString(),
): Promise<OfflineHouseSnapshot> {
  const snapshot: OfflineHouseSnapshot = { houses, syncedAt };
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, SNAPSHOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save offline data.'));
    });
    db.close();
  } catch {
    // Gracefully skip if browser storage quota is restricted or unavailable
  }
  return snapshot;
}

export async function readOfflineSnapshot(): Promise<OfflineHouseSnapshot | null> {
  try {
    const db = await openOfflineDb();
    const result = await new Promise<OfflineHouseSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
      request.onsuccess = () => {
        const value = request.result as OfflineHouseSnapshot | undefined;
        resolve(value && Array.isArray(value.houses) ? value : null);
      };
      request.onerror = () => reject(request.error ?? new Error('Failed to read offline data.'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function upsertOfflineHouseDetail(house: HouseDetail): Promise<void> {
  const existing = await readOfflineSnapshot();
  if (!existing) {
    await saveOfflineSnapshot([house], new Date().toISOString());
    return;
  }
  const index = existing.houses.findIndex((item) => item.id === house.id);
  const nextHouses = [...existing.houses];
  if (index >= 0) {
    nextHouses[index] = house;
  } else {
    nextHouses.push(house);
  }
  await saveOfflineSnapshot(nextHouses, existing.syncedAt);
}

/**
 * Warms the Cache API with house photo URLs so photo albums display when offline.
 */
export async function cacheHousePhotos(photoUrls: string[]): Promise<number> {
  if (typeof caches === 'undefined' || photoUrls.length === 0) {
    return 0;
  }
  const uniqueUrls = Array.from(new Set(photoUrls.filter(Boolean)));
  let cachedCount = 0;

  try {
    const cache = await caches.open(PHOTO_CACHE_NAME);
    await Promise.all(
      uniqueUrls.map(async (url) => {
        try {
          const response = await fetch(url, { mode: 'cors' });
          if (response.ok) {
            await cache.put(url, response);
            cachedCount += 1;
          }
        } catch {
          // Ignore individual failed photo downloads without blocking the rest of the sync
        }
      }),
    );
  } catch {
    return cachedCount;
  }
  return cachedCount;
}

/**
 * Caches ONLY the OpenFreeMap style JSON, TileJSON, sprite files, and a compact
 * neighborhood grid of vector tiles around Barangay Pala-o (never the whole world map).
 */
export async function cacheNeighborhoodMapTiles(): Promise<number> {
  if (typeof caches === 'undefined') {
    return 0;
  }
  let cachedCount = 0;

  try {
    const cache = await caches.open(TILE_CACHE_NAME);
    const styleResponse = await fetch(MAP_CONFIG.styleUrl, { mode: 'cors' });
    if (!styleResponse.ok) {
      return 0;
    }

    const styleClone = styleResponse.clone();
    await cache.put(MAP_CONFIG.styleUrl, styleClone);
    cachedCount += 1;

    const styleJson = (await styleResponse.json()) as {
      sources?: Record<string, { url?: string; tiles?: string[] }>;
      sprite?: string;
    };

    // Cache sprite files (icons/patterns referenced by style)
    if (typeof styleJson.sprite === 'string') {
      for (const suffix of ['.json', '.png', '@2x.json', '@2x.png']) {
        const spriteUrl = `${styleJson.sprite}${suffix}`;
        try {
          const res = await fetch(spriteUrl, { mode: 'cors' });
          if (res.ok) {
            await cache.put(spriteUrl, res);
            cachedCount += 1;
          }
        } catch {
          // Ignore optional sprite variants
        }
      }
    }

    // Discover TileJSON template from style sources and cache compact Pala-o region (zoom 13–15)
    const sourceEntry = styleJson.sources?.openmaptiles;
    let tileTemplate: string | null = sourceEntry?.tiles?.[0] ?? null;

    if (!tileTemplate && typeof sourceEntry?.url === 'string') {
      const tileJsonRes = await fetch(sourceEntry.url, { mode: 'cors' });
      if (tileJsonRes.ok) {
        const tileJsonClone = tileJsonRes.clone();
        await cache.put(sourceEntry.url, tileJsonClone);
        cachedCount += 1;
        const tileJson = (await tileJsonRes.json()) as { tiles?: string[] };
        tileTemplate = tileJson.tiles?.[0] ?? null;
      }
    }

    if (tileTemplate) {
      const tileUrls = buildNeighborhoodTileUrls(
        tileTemplate,
        MAP_CONFIG.center,
        [13, 14, 15],
        1,
      );
      await Promise.all(
        tileUrls.map(async (url) => {
          try {
            const res = await fetch(url, { mode: 'cors' });
            if (res.ok) {
              await cache.put(url, res);
              cachedCount += 1;
            }
          } catch {
            // Skip individual tiles if request fails
          }
        }),
      );
    }
  } catch {
    return cachedCount;
  }

  return cachedCount;
}
