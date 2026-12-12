/** Re-encodes an image as JPEG, at most `maxSide` pixels on the long side. Behind a function so tests replace it (jsdom has no canvas). */
export type Reencode = (file: Blob, maxSide: number, quality: number) => Promise<Blob>;

export const reencodeWithCanvas: Reencode = async (file, maxSide, quality) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('the browser gave no 2D canvas');
  }
  // JPEG has no transparency: paint a white background first, else transparent pixels turn black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob === null ? reject(new Error('the browser could not encode the image')) : resolve(blob)), 'image/jpeg', quality));
};
