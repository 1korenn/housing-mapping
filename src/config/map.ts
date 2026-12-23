export const HOUSE_CATEGORIES = [
  'Bungalow',
  'Two-Storey',
  'Ancestral',
  'Apartment',
] as const;

export type HouseCategory = (typeof HOUSE_CATEGORIES)[number];

export interface CategoryStyle {
  label: HouseCategory;
  fill: string;
  stroke: string;
  description: string;
}

export const CATEGORY_STYLES: Record<HouseCategory, CategoryStyle> = {
  Bungalow: {
    label: 'Bungalow',
    fill: '#ffd08d',
    stroke: '#46362a',
    description: 'Single-storey residences',
  },
  'Two-Storey': {
    label: 'Two-Storey',
    fill: '#ffb070',
    stroke: '#46362a',
    description: 'Modern two-level family homes',
  },
  Ancestral: {
    label: 'Ancestral',
    fill: '#9c5e33',
    stroke: '#fffad8',
    description: 'Heritage timber and stone homes',
  },
  Apartment: {
    label: 'Apartment',
    fill: '#46362a',
    stroke: '#fffad8',
    description: 'Multi-unit residential buildings',
  },
};

export const MAP_CONFIG = {
  areaName: 'Barangay Pala-o, Iligan City',
  shortTitle: 'Pala-o House Map',
  center: [124.2452, 8.228] as [number, number], // [lng, lat]
  defaultZoom: 14.4,
  minZoom: 11,
  maxZoom: 19,
  styleUrl: 'https://tiles.openfreemap.org/styles/positron',
  clusterMaxZoom: 15,
  clusterRadius: 48,
  storageBucket: 'house-photos',
} as const;
