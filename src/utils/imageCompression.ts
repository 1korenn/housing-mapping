import { MAX_COMPRESSED_PHOTO_BYTES, validatePhotoFile } from './adminValidation';

export interface CompressedPhotoResult {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  extension: 'webp' | 'jpg';
  originalBytes: number;
  compressedBytes: number;
}

const MAX_DIMENSION = 1280;

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Resizes and compresses a house photo on the client before uploading to Supabase Storage.
 * Targets WebP (with JPEG fallback) under the 2 MB bucket limit.
 */
export async function compressHousePhoto(file: File): Promise<CompressedPhotoResult> {
  const validationError = validatePhotoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const image = await loadImageFromFile(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is not supported in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);

  let targetMime: 'image/webp' | 'image/jpeg' = 'image/webp';
  let extension: 'webp' | 'jpg' = 'webp';
  let quality = 0.82;
  let blob = await canvasToBlob(canvas, targetMime, quality);

  if (!blob || blob.type !== 'image/webp') {
    targetMime = 'image/jpeg';
    extension = 'jpg';
    blob = await canvasToBlob(canvas, targetMime, quality);
  }

  while (blob && blob.size > MAX_COMPRESSED_PHOTO_BYTES && quality > 0.42) {
    quality -= 0.12;
    blob = await canvasToBlob(canvas, targetMime, quality);
  }

  if (!blob) {
    throw new Error('Failed to compress the image. Please try another photo.');
  }

  if (blob.size > MAX_COMPRESSED_PHOTO_BYTES) {
    throw new Error('Compressed image is still larger than 2 MB. Choose a smaller photo.');
  }

  return {
    blob,
    mimeType: targetMime,
    extension,
    originalBytes: file.size,
    compressedBytes: blob.size,
  };
}
