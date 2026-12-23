import type { HouseCategory } from '../config/map';
import { isHouseCategory, isValidCoordinate } from './houseData';

export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_RAW_PHOTO_BYTES = 15 * 1024 * 1024; // 15 MB before compression
export const MAX_COMPRESSED_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB bucket limit

export interface HouseFormValues {
  name: string;
  address: string;
  category: HouseCategory;
  residents_count: string;
  latitude: string;
  longitude: string;
  public_notes: string;
  owner_full_name: string;
  contact_number: string;
  internal_notes: string;
}

export type HouseFormErrors = Partial<Record<keyof HouseFormValues, string>>;

export interface ValidatedHousePayload {
  name: string;
  address: string;
  category: HouseCategory;
  residents_count: number;
  latitude: number;
  longitude: number;
  public_notes: string | null;
  owner_full_name: string | null;
  contact_number: string | null;
  internal_notes: string | null;
}

export function validateHouseForm(values: HouseFormValues): {
  valid: boolean;
  errors: HouseFormErrors;
  data?: ValidatedHousePayload;
} {
  const errors: HouseFormErrors = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = 'House name is required.';
  } else if (name.length > 140) {
    errors.name = 'House name must be 140 characters or fewer.';
  }

  const address = values.address.trim();
  if (!address) {
    errors.address = 'Address is required.';
  } else if (address.length > 260) {
    errors.address = 'Address must be 260 characters or fewer.';
  }

  if (!isHouseCategory(values.category)) {
    errors.category = 'Choose a valid house category.';
  }

  const rawResidents = values.residents_count.trim();
  const residents = Number(rawResidents);
  if (rawResidents === '' || !Number.isInteger(residents)) {
    errors.residents_count = 'Enter a whole number of residents.';
  } else if (residents < 0 || residents > 200) {
    errors.residents_count = 'Residents must be between 0 and 200.';
  }

  const rawLat = values.latitude.trim();
  const latitude = Number(rawLat);
  if (rawLat === '' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    errors.latitude = 'Latitude must be a number between -90 and 90.';
  }

  const rawLng = values.longitude.trim();
  const longitude = Number(rawLng);
  if (rawLng === '' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    errors.longitude = 'Longitude must be a number between -180 and 180.';
  }

  if (!errors.latitude && !errors.longitude && !isValidCoordinate(latitude, longitude)) {
    errors.latitude = 'Coordinates are invalid.';
  }

  const publicNotes = values.public_notes.trim();
  if (publicNotes.length > 1000) {
    errors.public_notes = 'Public notes must be 1,000 characters or fewer.';
  }

  const ownerName = values.owner_full_name.trim();
  if (ownerName.length > 160) {
    errors.owner_full_name = 'Owner name must be 160 characters or fewer.';
  }

  const contactNumber = values.contact_number.trim();
  if (contactNumber.length > 60) {
    errors.contact_number = 'Contact number must be 60 characters or fewer.';
  }

  const internalNotes = values.internal_notes.trim();
  if (internalNotes.length > 2000) {
    errors.internal_notes = 'Internal notes must be 2,000 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name,
      address,
      category: values.category,
      residents_count: residents,
      latitude,
      longitude,
      public_notes: publicNotes.length > 0 ? publicNotes : null,
      owner_full_name: ownerName.length > 0 ? ownerName : null,
      contact_number: contactNumber.length > 0 ? contactNumber : null,
      internal_notes: internalNotes.length > 0 ? internalNotes : null,
    },
  };
}

export function validatePhotoFile(file: { type: string; size: number }): string | null {
  if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
    return 'Upload a JPEG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > MAX_RAW_PHOTO_BYTES) {
    return 'Image must be smaller than 15 MB before compression.';
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 KB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
