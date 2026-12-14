// Kompres foto di browser (canvas). Hanya dipanggil dari Client Component.

import { MAX_PHOTO_BYTES, fitWithin, nextQuality } from "./photos";

export class PhotoError extends Error {}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      // Ikuti orientasi EXIF (foto HP yang diputar).
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // jatuh ke <img> di bawah
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } catch {
    throw new PhotoError("File ini tidak bisa dibuka sebagai foto.");
  } finally {
    // Gambar yang sudah dimuat tetap bisa digambar setelah URL dilepas.
    URL.revokeObjectURL(url);
  }
}

/**
 * Kecilkan (sisi terpanjang 1920px) dan kompres ke WebP; jika browser tidak
 * bisa membuat WebP (mis. Safari lama), pakai JPEG. Kualitas diturunkan
 * bertahap sampai ≤ 1,5 MB.
 */
export async function compressPhoto(file: File): Promise<Blob> {
  const image = await decode(file);
  try {
    const size = fitWithin(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("Browser ini tidak bisa memproses foto.");
    ctx.fillStyle = "#ffffff"; // latar putih untuk PNG transparan → JPEG
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(image.source, 0, 0, size.width, size.height);

    let type = "image/webp";
    let quality: number | null = 0.82;
    while (quality !== null) {
      let blob = await toBlob(canvas, type, quality);
      if (blob && blob.type !== type) {
        // Browser mengabaikan WebP dan memberi PNG: ganti ke JPEG.
        type = "image/jpeg";
        blob = await toBlob(canvas, type, quality);
      }
      if (!blob) throw new PhotoError("Foto gagal dikompres.");
      if (blob.size <= MAX_PHOTO_BYTES) return blob;
      quality = nextQuality(quality);
    }
    throw new PhotoError("Foto terlalu besar meski sudah dikompres. Coba foto lain.");
  } finally {
    image.close();
  }
}
