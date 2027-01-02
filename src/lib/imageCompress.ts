export interface CompressedImage {
  dataUrl: string;
  base64: string;
  contentType: 'image/webp' | 'image/jpeg';
}

const MAX_DIMENSION = 1080;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.addEventListener(
      'load',
      () => {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      },
      { once: true }
    );
    img.addEventListener(
      'error',
      () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not decode image file'));
      },
      { once: true }
    );
    img.src = objectUrl;
  });
}

export async function compressProgressPhoto(file: File): Promise<CompressedImage> {
  const img = await loadImage(file);
  const longest = Math.max(img.naturalWidth || 1, img.naturalHeight || 1);
  const scale = longest > MAX_DIMENSION ? MAX_DIMENSION / longest : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0, width, height);

  let dataUrl = canvas.toDataURL('image/webp', 0.78);
  let contentType: 'image/webp' | 'image/jpeg' = 'image/webp';
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    contentType = 'image/jpeg';
  }
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return { dataUrl, base64, contentType };
}
