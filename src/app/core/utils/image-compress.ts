// core/utils/image-compress.ts
// Shrinks a photo in the browser before upload: at most 1600 px on the long side, JPEG ~80%.
// A 6 MB phone photo usually becomes 200–400 KB, so 15 photos fit in one upload
// (Vercel accepts about 4.5 MB per request) and pages load faster.

export interface CompressOptions {
  maxSide?: number;   // default 1600
  quality?: number;   // 0..1, default 0.8
  skipBelowBytes?: number; // leave small files alone, default 300 KB
}

export async function compressImage(file: File, opts: CompressOptions = {}): Promise<File> {
  const maxSide = opts.maxSide ?? 1600;
  const quality = opts.quality ?? 0.8;
  const skipBelow = opts.skipBelowBytes ?? 300 * 1024;
  if (typeof document === 'undefined' || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) return file;

  let bitmap: ImageBitmap | HTMLImageElement;
  try {
    bitmap = typeof createImageBitmap === 'function'
      ? await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      : await loadImage(file);
  } catch {
    return file; // unreadable: let the server decide
  }

  const w = (bitmap as any).width as number;
  const h = (bitmap as any).height as number;
  if (file.size <= skipBelow && Math.max(w, h) <= maxSide) return file;

  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#fff'; // PNG transparency → white instead of black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  if ('close' in bitmap && typeof bitmap.close === 'function') bitmap.close();

  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
