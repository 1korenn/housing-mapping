import assert from 'node:assert/strict';
import test from 'node:test';
import type { HouseDetail } from '../types/house';
import {
  buildNeighborhoodTileUrls,
  filterOfflineHouses,
  formatLastSynced,
  lngLatToTile,
} from './offlineStore';

const SAMPLE: HouseDetail[] = [
  {
    id: 'h1',
    name: 'Acacia Porch House',
    address: '14 Acacia Lane, Purok 2, Pala-o',
    category: 'Bungalow',
    residents_count: 4,
    latitude: 8.2294,
    longitude: 124.2442,
    photo_path: null,
    public_notes: null,
    updated_at: '2026-12-23T00:00:00Z',
  },
  {
    id: 'h2',
    name: 'Narra Heritage Villa',
    address: '88 Mabini St, Pala-o',
    category: 'Ancestral',
    residents_count: 6,
    latitude: 8.2275,
    longitude: 124.2461,
    photo_path: null,
    public_notes: null,
    updated_at: '2026-12-23T00:00:00Z',
  },
];

test('filterOfflineHouses filters by category and matches name or address', () => {
  assert.equal(filterOfflineHouses(SAMPLE, '', 'All').length, 2);
  assert.deepEqual(
    filterOfflineHouses(SAMPLE, '', 'Bungalow').map((h) => h.id),
    ['h1'],
  );
  assert.deepEqual(
    filterOfflineHouses(SAMPLE, 'mabini', 'All').map((h) => h.id),
    ['h2'],
  );
  assert.equal(filterOfflineHouses(SAMPLE, 'acacia', 'Ancestral').length, 0);
});

test('lngLatToTile converts Pala-o coordinates into expected Slippy tile indices', () => {
  const tile = lngLatToTile(124.2452, 8.228, 14);
  assert.equal(typeof tile.x, 'number');
  assert.equal(typeof tile.y, 'number');
  assert.ok(tile.x > 0 && tile.x < 2 ** 14);
  assert.ok(tile.y > 0 && tile.y < 2 ** 14);
});

test('buildNeighborhoodTileUrls builds bounded unique tile URLs around center', () => {
  const urls = buildNeighborhoodTileUrls(
    'https://tiles.example.com/{z}/{x}/{y}.pbf',
    [124.2452, 8.228],
    [14, 15],
    1,
  );
  // 2 zoom levels * (3x3 tiles) = 18 unique neighborhood tiles
  assert.equal(urls.length, 18);
  assert.ok(urls.every((url) => url.startsWith('https://tiles.example.com/')));
  assert.ok(urls.every((url) => !url.includes('{z}') && !url.includes('{x}') && !url.includes('{y}')));
});

test('formatLastSynced handles missing, invalid, and valid ISO timestamps', () => {
  assert.equal(formatLastSynced(null), 'Not synced yet');
  assert.equal(formatLastSynced('not-a-date'), 'Not synced yet');
  const formatted = formatLastSynced('2026-12-23T12:00:00Z');
  assert.ok(formatted.includes('Dec') && formatted.includes('23'));
});
