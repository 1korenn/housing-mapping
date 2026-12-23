import type { HouseCategory } from '../config/map';

/**
 * Minimal columns fetched for rendering points on the map layer.
 */
export interface HouseMapPoint {
  id: string;
  name: string;
  category: HouseCategory;
  latitude: number;
  longitude: number;
}

export interface HouseAlbumPhoto {
  id: string;
  house_id: string;
  photo_path: string;
  caption: string | null;
  sort_order: number;
}

/**
 * Full public columns fetched on demand when a user clicks a house point.
 */
export interface HouseDetail extends HouseMapPoint {
  address: string;
  residents_count: number;
  photo_path: string | null;
  public_notes: string | null;
  updated_at: string;
  album_photos?: HouseAlbumPhoto[];
}

/**
 * Admin-only record stored in public.house_private_details (used in Step 3).
 */
export interface HousePrivateDetails {
  house_id: string;
  owner_full_name: string | null;
  contact_number: string | null;
  internal_notes: string | null;
  verified_at: string | null;
}

export interface HouseGeoJsonProperties {
  id: string;
  name: string;
  category: HouseCategory;
}

export interface HouseFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: HouseGeoJsonProperties;
}

export interface HouseFeatureCollection {
  type: 'FeatureCollection';
  features: HouseFeature[];
}
