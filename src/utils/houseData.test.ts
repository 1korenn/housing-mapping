import assert from 'node:assert/strict';
import test from 'node:test';
import type { HouseMapPoint } from '../types/house';
import {
  buildPhotoUrl,
  countHousesByCategory,
  filterHousePoints,
  formatCoordinates,
  formatResidentLabel,
  isValidCoordinate,
  toGeoJsonFeatureCollection,
} from './houseData';

const sample: HouseMapPoint[] = [
  { id: '1', name: 'Acacia Cottage', category: 'Bungalow', latitude: 8.2281, longitude: 124.2451 },
  { id: '2', name: 'Mendoza Residence', category: 'Two-Storey', latitude: 8.2292, longitude: 124.2462 },
  { id: '3', name: 'Casa Villareal', category: 'Ancestral', latitude: 8.2275, longitude: 124.2439 },
  { id: '4', name: 'Invalid Point', category: 'Apartment', latitude: 95, longitude: 124.2439 },
];

test('isValidCoordinate accepts in-range values and rejects NaN or out-of-range', () => {
  assert.equal(isValidCoordinate(8.228, 124.2452), true);
  assert.equal(isValidCoordinate(-90, 180), true);
  assert.equal(isValidCoordinate(90.01, 0), false);
  assert.equal(isValidCoordinate(0, -181), false);
  assert.equal(isValidCoordinate(Number.NaN, 124), false);
});

test('filterHousePoints matches category, name, and optional address lookup', () => {
  const addresses = { '2': '18 Molave Street, Pala-o' };
  assert.equal(filterHousePoints(sample, '', 'Bungalow').length, 1);
  assert.equal(filterHousePoints(sample, 'molave', 'All', addresses)[0]?.id, '2');
  assert.equal(filterHousePoints(sample, 'acacia', 'Two-Storey').length, 0);
  assert.equal(filterHousePoints(sample, '  VILLAREAL ', 'All')[0]?.id, '3');
});

test('countHousesByCategory aggregates counts cleanly', () => {
  const counts = countHousesByCategory(sample);
  assert.equal(counts.All, 4);
  assert.equal(counts.Bungalow, 1);
  assert.equal(counts['Two-Storey'], 1);
  assert.equal(counts.Ancestral, 1);
  assert.equal(counts.Apartment, 1);
});

test('toGeoJsonFeatureCollection drops invalid coordinates and outputs [lng, lat]', () => {
  const fc = toGeoJsonFeatureCollection(sample);
  assert.equal(fc.type, 'FeatureCollection');
  assert.equal(fc.features.length, 3);
  assert.deepEqual(fc.features[0]?.geometry.coordinates, [124.2451, 8.2281]);
  assert.equal(fc.features[0]?.properties.name, 'Acacia Cottage');
});

test('buildPhotoUrl constructs safe public storage URLs and blocks unsafe schemes/traversal', () => {
  assert.equal(
    buildPhotoUrl('houses/photo 1.webp', 'https://demo.supabase.co/'),
    'https://demo.supabase.co/storage/v1/object/public/house-photos/houses/photo%201.webp',
  );
  assert.equal(
    buildPhotoUrl('/src/assets/images/house_bungalow_123.jpg', ''),
    '/src/assets/images/house_bungalow_123.jpg',
  );
  assert.equal(buildPhotoUrl('../secret.png', 'https://demo.supabase.co'), null);
  assert.equal(buildPhotoUrl('javascript:alert(1)', 'https://demo.supabase.co'), null);
  assert.equal(buildPhotoUrl('data:image/png;base64,abc', 'https://demo.supabase.co'), null);
  assert.equal(buildPhotoUrl('https://evil.example/x.jpg', 'https://demo.supabase.co'), null);
});

test('format helpers output readable singular/plural labels and fixed coordinates', () => {
  assert.equal(formatResidentLabel(1), '1 resident');
  assert.equal(formatResidentLabel(6), '6 residents');
  assert.equal(formatCoordinates(8.228, 124.2452), '8.22800, 124.24520');
  assert.equal(formatCoordinates(200, 124), 'Invalid coordinates');
});
