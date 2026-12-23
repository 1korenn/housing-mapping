import { HOUSE_CATEGORIES, type HouseCategory } from '../config/map';
import type { HouseFeatureCollection, HouseMapPoint } from '../types/house';

export type CategoryFilter = 'All' | HouseCategory;

export function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function isHouseCategory(value: string): value is HouseCategory {
  return (HOUSE_CATEGORIES as readonly string[]).includes(value);
}

export function filterHousePoints(
  points: readonly HouseMapPoint[],
  query: string,
  category: CategoryFilter,
  addressById?: Readonly<Record<string, string>>,
): HouseMapPoint[] {
  const normalizedQuery = query.trim().toLowerCase();

  return points.filter((point) => {
    if (category !== 'All' && point.category !== category) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const matchesName = point.name.toLowerCase().includes(normalizedQuery);
    const address = addressById?.[point.id] ?? '';
    const matchesAddress = address.toLowerCase().includes(normalizedQuery);
    return matchesName || matchesAddress;
  });
}

export function countHousesByCategory(
  points: readonly HouseMapPoint[],
): Record<CategoryFilter, number> {
  const counts: Record<CategoryFilter, number> = {
    All: points.length,
    Bungalow: 0,
    'Two-Storey': 0,
    Ancestral: 0,
    Apartment: 0,
  };

  for (const point of points) {
    if (isHouseCategory(point.category)) {
      counts[point.category] += 1;
    }
  }
  return counts;
}

export function toGeoJsonFeatureCollection(
  points: readonly HouseMapPoint[],
): HouseFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: points
      .filter((point) => isValidCoordinate(point.latitude, point.longitude))
      .map((point) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [point.longitude, point.latitude],
        },
        properties: {
          id: point.id,
          name: point.name,
          category: point.category,
        },
      })),
  };
}

/**
 * Safely resolves either a local preview asset path (/src/assets/images/...)
 * or a Supabase Storage relative object path (e.g. houses/abc.webp).
 * Blocks directory traversal, javascript:, and data: schemes.
 */
export function buildPhotoUrl(
  photoPath: string | null | undefined,
  supabaseUrl: string,
  bucket = 'house-photos',
): string | null {
  if (!photoPath) {
    return null;
  }
  const trimmed = photoPath.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\')) {
    return null;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return null;
  }
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    return null;
  }
  const cleanBase = supabaseUrl.trim().replace(/\/+$/, '');
  if (!cleanBase || !/^https?:\/\//i.test(cleanBase)) {
    return null;
  }
  const encodedPath = trimmed
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${cleanBase}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
}

export function formatCoordinates(latitude: number, longitude: number): string {
  if (!isValidCoordinate(latitude, longitude)) {
    return 'Invalid coordinates';
  }
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export function formatResidentLabel(count: number): string {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  return safeCount === 1 ? '1 resident' : `${safeCount} residents`;
}

export function formatUpdatedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Recently updated';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
