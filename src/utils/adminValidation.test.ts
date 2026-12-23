import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatFileSize,
  validateHouseForm,
  validatePhotoFile,
  type HouseFormValues,
} from './adminValidation';

const validValues: HouseFormValues = {
  name: 'Acacia Porch House',
  address: '14 Acacia Lane, Pala-o',
  category: 'Bungalow',
  residents_count: '4',
  latitude: '8.2294',
  longitude: '124.2442',
  public_notes: 'Corner bungalow with terracotta roof.',
  owner_full_name: 'Maria Santos',
  contact_number: '+63 917 555 0101',
  internal_notes: 'Verified during field survey.',
};

test('validateHouseForm accepts valid inputs and trims optional fields to null when empty', () => {
  const result = validateHouseForm({
    ...validValues,
    name: '  Acacia Porch House  ',
    public_notes: '   ',
    owner_full_name: '',
    contact_number: '',
    internal_notes: '',
  });
  assert.equal(result.valid, true);
  assert.equal(result.data?.name, 'Acacia Porch House');
  assert.equal(result.data?.residents_count, 4);
  assert.equal(result.data?.public_notes, null);
  assert.equal(result.data?.owner_full_name, null);
});

test('validateHouseForm catches missing required fields and out-of-range values', () => {
  const result = validateHouseForm({
    ...validValues,
    name: '   ',
    address: '',
    residents_count: '2.5',
    latitude: '95',
    longitude: '-185',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.address);
  assert.ok(result.errors.residents_count);
  assert.ok(result.errors.latitude);
  assert.ok(result.errors.longitude);
});

test('validatePhotoFile accepts JPEG/PNG/WebP under limit and rejects unsupported files', () => {
  assert.equal(validatePhotoFile({ type: 'image/webp', size: 250_000 }), null);
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 1_200_000 }), null);
  assert.ok(validatePhotoFile({ type: 'image/gif', size: 100_000 }));
  assert.ok(validatePhotoFile({ type: 'image/png', size: 20 * 1024 * 1024 }));
  assert.ok(validatePhotoFile({ type: 'image/jpeg', size: 0 }));
});

test('formatFileSize displays KB and MB cleanly', () => {
  assert.equal(formatFileSize(8192), '8 KB');
  assert.equal(formatFileSize(1_572_864), '1.50 MB');
});
