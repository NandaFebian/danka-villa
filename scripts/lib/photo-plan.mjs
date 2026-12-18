// Logika murni untuk upload-villa-photos.mjs: memilih & mengurutkan foto
// dari isi folder (dan manifest.json bila ada). Tanpa I/O agar mudah diuji.

export const MAX_ALT = 160;

// Urutan tampil tanpa manifest: foto pertama jadi sampul di kartu villa & beranda.
const ORDER = ["dankalih building", "pool", "villa entrance", "living room", "bedroom", "kitchen", "bathroom", "upstairs"];

const IMAGE = /\.(jpe?g|png|webp)$/i;

/** Nama objek di bucket (tanpa ekstensi), mis. "Pool 1.jpeg" -> "pool-1". */
export function photoKey(file) {
  return file
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function rank(name) {
  const lower = name.toLowerCase();
  const i = ORDER.findIndex((key) => lower.startsWith(key));
  return i === -1 ? ORDER.length : i;
}

/**
 * Daftar foto yang diunggah, urut tampil: `[{ file, key, alt }]`.
 * `alt` hanya terisi dari manifest; tanpa manifest `alt` = null (skrip
 * membuat alt bawaan dari nama file). Melempar Error bila manifest tidak valid
 * atau dua file menghasilkan key yang sama (akan saling menimpa di bucket).
 */
export function planPhotos(folderFiles, manifest = null) {
  let entries;
  if (manifest == null) {
    entries = folderFiles
      .filter((f) => IMAGE.test(f))
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "en", { numeric: true }))
      .map((file) => ({ file, alt: null }));
  } else {
    if (!Array.isArray(manifest)) throw new Error("manifest.json harus berupa array.");
    const present = new Set(folderFiles);
    entries = manifest.map((item, i) => {
      const file = item?.file;
      const alt = typeof item?.alt === "string" ? item.alt.trim() : "";
      if (typeof file !== "string" || !IMAGE.test(file)) {
        throw new Error(`manifest.json entri #${i + 1}: "file" harus nama file JPEG/PNG/WebP.`);
      }
      if (!present.has(file)) throw new Error(`manifest.json entri #${i + 1}: file "${file}" tidak ada di folder.`);
      if (!alt) throw new Error(`manifest.json entri #${i + 1}: "alt" wajib diisi.`);
      if (alt.length > MAX_ALT) throw new Error(`manifest.json entri #${i + 1}: "alt" lebih dari ${MAX_ALT} karakter.`);
      return { file, alt };
    });
  }

  const seen = new Map();
  return entries.map(({ file, alt }) => {
    const key = photoKey(file);
    if (seen.has(key)) throw new Error(`"${seen.get(key)}" dan "${file}" sama-sama jadi ${key}.webp; ganti nama salah satunya.`);
    seen.set(key, file);
    return { file, key, alt };
  });
}
