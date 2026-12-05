import { fitWithin, MAX_PHOTO_BYTES } from '../domain/photos';

const LONG_SIDE = 1600;

/**
 * Redraws a picture as a smaller JPEG. Redrawing also leaves behind the original file's
 * metadata, including where it was taken.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = document.createElement('canvas');
  Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, LONG_SIDE));
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency, which would otherwise come out black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.85, 0.6]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  throw new Error('That picture is too large.');
}
