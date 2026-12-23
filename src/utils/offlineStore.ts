import type { HouseDetail, HouseMapPoint } from '../types/house';
import type { CategoryFilter } from './houseData';

export interface OfflineHouseSnapshot {
  houses: HouseDetail[];
  syncedAt: string;
}

export interface OfflineSyncResult {
  houseCount: number;
  photoCount: number;
  tileCount: number;
  syncedAt: string;
}

/**
 * Pure helper to convert cached HouseDetail records into lightweight map points
 * filtered by search query and category while offline.
 */
export function filterOfflineHouses(
  houses: HouseDetail[],
  searchQuery: string,
  category: CategoryFilter,
): HouseMapPoint[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return houses
    .filter((house) => {
      if (category !== 'All' && house.category !== category) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        house.name.toLowerCase().includes(normalizedQuery) ||
        house.address.toLowerCase().includes(normalizedQuery)
      );
    })
    .map((house) => ({
      id: house.id,
      name: house.name,
      category: house.category,
      latitude: house.latitude,
      longitude: house.longitude,
    }));
}

/**
 * Converts geographic coordinates (lng, lat) to Slippy Map tile coordinates (x, y) at zoom z.
 */
export function lngLatToTile(
  lng: number,
  lat: number,
  zoom: number,
): { x: number; y: number } {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return { x, y };
}

/**
 * Generates a small set of tile URLs covering a radius around [lng, lat] for the
 * given zoom levels using a TileJSON template (e.g. "https://.../{z}/{x}/{y}.pbf").
 */
export function buildNeighborhoodTileUrls(
  template: string,
  center: readonly [number, number],
  zoomLevels: number[] = [13, 14, 15],
  radiusTiles = 1,
): string[] {
  const [lng, lat] = center;
  const urls: string[] = [];

  for (const z of zoomLevels) {
    const { x: cx, y: cy } = lngLatToTile(lng, lat, z);
    for (let dx = -radiusTiles; dx <= radiusTiles; dx += 1) {
      for (let dy = -radiusTiles; dy <= radiusTiles; dy += 1) {
        const x = cx + dx;
        const y = cy + dy;
        urls.push(
          template
            .replace('{z}', String(z))
            .replace('{x}', String(x))
            .replace('{y}', String(y)),
        );
      }
    }
  }

  return Array.from(new Set(urls));
}

/**
 * Formats an ISO timestamp as a concise human-readable "last synced" string.
 */
export function formatLastSynced(isoTimestamp: string | null): string {
  if (!isoTimestamp) {
    return 'Not synced yet';
  }
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return 'Not synced yet';
  }
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
