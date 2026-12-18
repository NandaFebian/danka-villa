// Mengunggah foto dari satu folder lokal ke bucket `villa-photos` dan
// mendaftarkannya di tabel `villa_photos` untuk satu villa.
//
// Foto dikecilkan (sisi terpanjang 1920 px) dan diubah ke WebP, sama seperti
// unggahan lewat dashboard, karena bucket hanya menerima JPEG/WebP ≤ 2 MB.
// Aman dijalankan berulang: file dengan path yang sama ditimpa, baris yang
// sudah terdaftar tidak dibuat ulang.
//
// Butuh NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (hanya di server).
// Pakai: npm run upload:photos -- <slug-villa> <folder>
//   mis. npm run upload:photos -- villa-dankalih images/dankalih
//
// Bila folder berisi manifest.json (`[{ "file": "...", "alt": "..." }]`), hanya
// file yang terdaftar yang diunggah, dengan urutan & alt dari manifest.
// Foto villa ini yang sudah ada tetapi tidak ikut diunggah hanya ditampilkan;
// tambahkan --prune untuk menghapus baris & file Storage-nya:
//   npm run upload:photos -- villa-dankalih images/dankalih --prune

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

import { planPhotos } from "./lib/photo-plan.mjs";

const BUCKET = "villa-photos";
const MAX_EDGE = 1920;
const MAX_BYTES = 1_500_000;

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Env ${name} belum diisi di .env.local.`);
    process.exit(1);
  }
  return value;
}

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const [slug, folder] = args.filter((a) => !a.startsWith("--"));
const prune = flags.includes("--prune");
const unknown = flags.filter((f) => f !== "--prune");
if (!slug || !folder || unknown.length > 0) {
  console.error("Pakai: npm run upload:photos -- <slug-villa> <folder> [--prune]");
  process.exit(1);
}

let manifest = null;
try {
  manifest = JSON.parse(await readFile(path.join(folder, "manifest.json"), "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") {
    console.error(`manifest.json tidak bisa dibaca: ${error.message}`);
    process.exit(1);
  }
}

let photos;
try {
  photos = planPhotos(await readdir(folder), manifest);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const supabaseUrl = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
console.log(`Target Supabase: ${new URL(supabaseUrl).host}`);
console.log(`${photos.length} foto ${manifest ? "dari manifest.json" : "dari isi folder"}${prune ? ", dengan --prune" : ""}.`);

const supabase = createClient(supabaseUrl, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

const { data: villa, error: villaError } = await supabase.from("villas").select("id, name").eq("slug", slug).maybeSingle();
if (villaError || !villa) {
  console.error(`Villa dengan slug "${slug}" tidak ditemukan.`, villaError?.message ?? "");
  process.exit(1);
}

const { data: existing, error: existingError } = await supabase
  .from("villa_photos")
  .select("id, storage_path")
  .eq("villa_id", villa.id);
if (existingError) {
  console.error(`Daftar foto villa gagal dibaca: ${existingError.message}`);
  process.exit(1);
}
const registered = new Set((existing ?? []).map((row) => row.storage_path));

async function toWebp(file) {
  for (let quality = 82; quality >= 50; quality -= 8) {
    const buffer = await sharp(path.join(folder, file))
      .rotate()
      .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    if (buffer.length <= MAX_BYTES) return buffer;
  }
  throw new Error(`${file} masih di atas ${MAX_BYTES} byte setelah dikompres.`);
}

let failed = 0;
for (const [index, { file, key, alt: manifestAlt }] of photos.entries()) {
  const base = path.parse(file).name;
  const storagePath = `${villa.id}/${key}.webp`;
  const alt = manifestAlt ?? `${villa.name}: ${base.replace(/\s+\d+$/, "").toLowerCase()}`;
  try {
    const body = await toWebp(file);
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, body, { contentType: "image/webp", upsert: true });
    if (uploadError) throw uploadError;

    if (registered.has(storagePath)) {
      const { error } = await supabase
        .from("villa_photos")
        .update(manifestAlt ? { sort_order: index, alt } : { sort_order: index })
        .eq("villa_id", villa.id)
        .eq("storage_path", storagePath);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("villa_photos")
        .insert({ villa_id: villa.id, storage_path: storagePath, alt, sort_order: index });
      if (error) throw error;
    }
    console.log(`OK  ${file} -> ${storagePath} (${Math.round(body.length / 1024)} KB)`);
  } catch (error) {
    failed++;
    console.error(`GAGAL ${file}: ${error.message ?? error}`);
  }
}

console.log(`${photos.length - failed}/${photos.length} foto terunggah untuk ${villa.name}.`);

// Foto lama di luar daftar unggahan (mis. sisa unggahan sebelumnya).
const keep = new Set(photos.map(({ key }) => `${villa.id}/${key}.webp`));
const staleRows = (existing ?? []).filter((row) => !keep.has(row.storage_path));
const staleRowPaths = staleRows.map((row) => row.storage_path);
const { data: objects, error: listError } = await supabase.storage.from(BUCKET).list(villa.id, { limit: 1000 });
if (listError) console.error(`Isi Storage gagal dibaca: ${listError.message}`);
const staleObjects = (objects ?? [])
  .filter((o) => o.id && !o.name.startsWith("."))
  .map((o) => `${villa.id}/${o.name}`)
  .filter((p) => !keep.has(p) && !staleRowPaths.includes(p));
const stale = [...staleRowPaths, ...staleObjects];

if (stale.length > 0) {
  console.log(`\n${stale.length} foto lama tidak ada di daftar unggahan:`);
  for (const p of staleRowPaths) console.log(`  baris + file  ${p}`);
  for (const p of staleObjects) console.log(`  file saja     ${p}`);
  if (!prune) {
    console.log("Tidak dihapus. Jalankan ulang dengan --prune untuk menghapusnya.");
  } else if (failed || listError) {
    console.error("--prune dilewati karena ada unggahan atau pembacaan yang gagal.");
    failed ||= 1;
  } else {
    if (staleRows.length > 0) {
      const { error } = await supabase
        .from("villa_photos")
        .delete()
        .in("id", staleRows.map((row) => row.id));
      if (error) {
        console.error(`GAGAL hapus baris: ${error.message}`);
        process.exit(1);
      }
    }
    const { error } = await supabase.storage.from(BUCKET).remove(stale);
    if (error) {
      console.error(`GAGAL hapus file Storage: ${error.message}`);
      process.exit(1);
    }
    console.log(`${stale.length} foto lama dihapus.`);
  }
}

process.exit(failed ? 1 : 0);
