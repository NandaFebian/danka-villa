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

import { readdir } from "node:fs/promises";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const BUCKET = "villa-photos";
const MAX_EDGE = 1920;
const MAX_BYTES = 1_500_000;

// Urutan tampil: foto pertama jadi sampul di kartu villa & beranda.
const ORDER = ["dankalih building", "pool", "villa entrance", "living room", "bedroom", "kitchen", "bathroom", "upstairs"];

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Env ${name} belum diisi di .env.local.`);
    process.exit(1);
  }
  return value;
}

const [slug, folder] = process.argv.slice(2);
if (!slug || !folder) {
  console.error("Pakai: npm run upload:photos -- <slug-villa> <folder>");
  process.exit(1);
}

const supabase = createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

const { data: villa, error: villaError } = await supabase.from("villas").select("id, name").eq("slug", slug).maybeSingle();
if (villaError || !villa) {
  console.error(`Villa dengan slug "${slug}" tidak ditemukan.`, villaError?.message ?? "");
  process.exit(1);
}

const rank = (name) => {
  const lower = name.toLowerCase();
  const i = ORDER.findIndex((key) => lower.startsWith(key));
  return i === -1 ? ORDER.length : i;
};
const files = (await readdir(folder))
  .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "en", { numeric: true }));

const { data: existing } = await supabase.from("villa_photos").select("storage_path").eq("villa_id", villa.id);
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
for (const [index, file] of files.entries()) {
  const base = path.parse(file).name;
  const key = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const storagePath = `${villa.id}/${key}.webp`;
  const alt = `${villa.name}: ${base.replace(/\s+\d+$/, "").toLowerCase()}`;
  try {
    const body = await toWebp(file);
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, body, { contentType: "image/webp", upsert: true });
    if (uploadError) throw uploadError;

    if (registered.has(storagePath)) {
      const { error } = await supabase
        .from("villa_photos")
        .update({ sort_order: index })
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

console.log(`${files.length - failed}/${files.length} foto terunggah untuk ${villa.name}.`);
process.exit(failed ? 1 : 0);
