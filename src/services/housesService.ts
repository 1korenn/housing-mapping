import { SAMPLE_ADDRESS_INDEX, SAMPLE_HOUSES } from '../data/sampleHouses';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { HouseDetail, HouseMapPoint } from '../types/house';
import { filterHousePoints, isValidCoordinate, type CategoryFilter } from '../utils/houseData';

export interface MapPointsResult {
  points: HouseMapPoint[];
  source: 'supabase' | 'sample';
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,()%*\\]/g, ' ').trim();
}

/**
 * Fetches ONLY the columns needed to draw the map layer (id, name, category, latitude, longitude).
 * Full details are fetched on demand via fetchHouseDetail() when a house is clicked.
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
}

/**
 * Fetches full public details for a single house when selected on the map.
 */
export async function fetchHouseDetail(id: string): Promise<HouseDetail> {
  if (!isSupabaseConfigured || !supabase) {
    const found = SAMPLE_HOUSES.find((house) => house.id === id);
    if (!found) {
      throw new Error('House details could not be found.');
    }
    return found;
  }

  const { data, error } = await supabase
    .from('houses')
    .select(
      'id, name, address, category, residents_count, latitude, longitude, photo_path, public_notes, updated_at',
    )
    .eq('id', id)
    .single();

  if (error || !data) {
    throw new Error('Could not load house details. Please try again.');
  }

  return data as HouseDetail;
}
