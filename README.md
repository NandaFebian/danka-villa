# Danka Villa

Website promosi & booking villa: kalender ketersediaan publik, tombol booking ke WhatsApp, dan dashboard sederhana untuk owner & pegawai. Spesifikasi lengkap ada di PRD v3; keputusan teknis dicatat di [`DECISIONS.md`](./DECISIONS.md).

**Status:** Milestone 6 (SEO, performa, aksesibilitas, pembersih catatan terjadwal, tes) selesai di kode. Tinggal deploy produksi oleh pemilik akun: ikuti [`docs/DEPLOY.md`](./docs/DEPLOY.md).

## Teknologi

- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (PostgreSQL, Auth, Storage, Realtime)

## Kebutuhan

- Node.js 20.9 atau lebih baru (disarankan 22)
- Salah satu:
  - **Supabase lokal:** Docker Desktop (atau Docker Engine) yang sedang berjalan. Supabase CLI sudah ikut terpasang lewat `npm install`.
  - **Supabase cloud:** project di [supabase.com](https://supabase.com) (paket Free cukup untuk pengembangan).

## Setup

```bash
npm install
cp .env.example .env.local
```

### Opsi A: Supabase lokal (disarankan)

```bash
npm run db:start      # menjalankan Supabase di Docker, lalu menampilkan URL & key
```

Isi `.env.local` dari output perintah di atas (atau `npx supabase status`):

- `NEXT_PUBLIC_SUPABASE_URL` → API URL (biasanya `http://127.0.0.1:54321`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` → anon key / publishable key
- `SUPABASE_SERVICE_ROLE_KEY` → service_role key / secret key
- `SEED_USER_PASSWORD` → password bebas (minimal 8 karakter) untuk akun contoh

Lalu siapkan database dari nol dan buat akun contoh:

```bash
npm run db:reset      # menjalankan semua migrasi + supabase/seed.sql
npm run seed:users    # membuat 1 owner + 2 pegawai
```

### Opsi B: Supabase cloud

1. Buat project baru di Supabase, lalu ambil URL dan key dari **Project Settings → API**. Isi `.env.local`.
2. Hubungkan dan jalankan migrasi:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --include-seed
   ```
3. Buat akun contoh: `npm run seed:users`.

Untuk **produksi** jangan pakai seed dan akun contoh; ikuti [`docs/DEPLOY.md`](./docs/DEPLOY.md).

### Menjalankan website

```bash
npm run dev
```

Buka http://localhost:3000 (diarahkan ke `/id`; versi Inggris di `/en`). Dashboard ada di http://localhost:3000/dashboard (login dengan akun contoh di bawah).

## Login & hak akses (M2)

- Login hanya untuk owner & pegawai di `/dashboard/login` (email + password). Tamu tidak pernah login; halaman publik tidak diperiksa sama sekali.
- `src/proxy.ts` (nama baru *middleware* di Next.js 16) berjalan hanya untuk `/dashboard/*`: memperbarui sesi, mengarahkan yang belum login ke halaman login, mengeluarkan akun nonaktif, dan mengarahkan pegawai yang membuka halaman owner kembali ke `/dashboard`. Aturannya ada di `src/lib/auth/access.ts`.
- Layout dashboard memeriksa ulang di server (`requireStaff()` / `requireOwner()` di `src/lib/auth/session.ts`).
- Database: hak per peran sesuai PRD 9.4 di `supabase/migrations/20261214000200_rls_policies.sql`. Tabel kalender, catatan, log, dan klik WhatsApp tidak bisa ditulis langsung; nanti hanya lewat RPC.
- Menonaktifkan pegawai: `setStaffActive()` di `src/lib/auth/staff-accounts.ts` (set `is_active = false` lalu ban lewat Admin API), dipakai di menu owner `/dashboard/pegawai`.

## Layar ubah status (M3)

`/dashboard` (owner & pegawai), satu layar, bahasa Indonesia:

1. Pilih villa dari baris kartu di atas.
2. Ketuk tanggal awal lalu tanggal akhir (atau satu tanggal saja; ketuk dua kali = satu tanggal). Yang dipilih adalah **malam**, inklusif kedua ujung.
3. Tekan **Tersedia**, **Sudah Dipesan**, atau **Tidak Tersedia** → konfirmasi singkat → tersimpan. Toast "Tersimpan" menampilkan tombol **Batalkan** selama 8 detik.

- Catatan (mis. nama tamu) diisi di panel bawah; sumber booking (Website/WA · OTA · Lainnya) dipilih di konfirmasi saat Sudah Dipesan. Keduanya tidak wajib.
- Tanggal yang sudah Sudah Dipesan memunculkan konfirmasi kedua berwarna merah sebelum ditimpa.
- Ketuk tanggal bertitik putih untuk melihat catatan, sumber, dan siapa yang terakhir mengubah.
- Batas kalender: awal bulan lalu sampai akhir bulan ke-24 ke depan (zona waktu `VILLA_TIMEZONE`).
- Database: RPC `set_availability`, `restore_availability`, dan `get_availability_notes` di `supabase/migrations/20261214000300_availability_rpc.sql`. Setiap perubahan status tercatat di `availability_log` (`action` = `set` atau `undo`).

## Halaman publik (M4)

Dua bahasa: Indonesia (`/id`, default) dan Inggris (`/en`), dengan tombol pindah bahasa di header. Tamu tidak pernah login.

| Halaman | Isi |
| --- | --- |
| `/id` | Hero + tombol Booking Sekarang, keunggulan, villa unggulan, lokasi, ulasan, FAQ singkat |
| `/id/villa` | Semua villa aktif + filter tanggal & jumlah tamu (hanya menampilkan yang tersedia, dengan estimasi) |
| `/id/villa/[slug]` | Galeri, deskripsi, fasilitas, kamar, aturan, lokasi, kalender ketersediaan, kotak booking |
| `/id/faq`, `/id/privasi` | FAQ & kebijakan, kebijakan privasi |

- **Kalender:** hari ini sampai 12 bulan ke depan. Tanggal Sudah Dipesan/Tidak Tersedia dan tanggal lampau tidak bisa dipilih. Perubahan dari dashboard masuk lewat Supabase Realtime tanpa reload (cadangan: ambil ulang tiap 5 detik jika Realtime terputus).
- **Estimasi harga:** harga dasar, harga weekend (malam Jumat & Sabtu), tarif musiman (menang atas keduanya), dan minimum menginap. Logikanya di `src/lib/pricing.ts` dan `src/lib/booking.ts`.
- **WhatsApp:** link `wa.me` dengan pesan dari template di `settings` (bahasa sesuai halaman). Tanpa tanggal, tombol menjadi "Tanya lewat WhatsApp". Setiap klik dicatat lewat RPC `log_wa_click` (migrasi `20261214000400`) tanpa menunda WhatsApp. Jika nomor WhatsApp kosong/tidak valid, tombol disembunyikan.
- **Konten yang diedit lewat file** (perlu deploy ulang): `content/faq.*.md`, `content/privacy.*.md`, `content/reviews.json`, `content/location.json`. Isinya masih contoh; isi `mapsQuery` di `location.json` untuk menampilkan peta.

## Menu owner (M5)

Hanya owner; bahasa Indonesia; ramah HP 360px (kartu, bukan tabel).

| Halaman | Isi |
| --- | --- |
| `/dashboard/villa` | Daftar villa. **Tambah villa** → isi data & harga → simpan → unggah foto → centang "Tampilkan villa ini di website" → simpan. Villa langsung tampil di `/id/villa/[slug]` tanpa deploy. |
| `/dashboard/villa/[id]` | Ubah data, harga biasa/weekend, minimal menginap, fasilitas, aturan, link Maps, urutan; foto (unggah, teks alternatif, urutan, hapus); tarif musiman (tambah/ubah/hapus, tanda jika bertumpuk) |
| `/dashboard/pengaturan` | Nama website, nomor WhatsApp, template pesan ID/EN dengan pratinjau langsung dan peringatan placeholder salah ketik |
| `/dashboard/pegawai` | Tambah pegawai (email + password dari owner), ganti password, nonaktifkan / aktifkan lagi |
| `/dashboard/riwayat` | Perubahan status: villa, tanggal, dari → ke, oleh siapa, kapan; filter villa & bulan (bulan saat diubah) |
| `/dashboard/ringkasan` | Per villa per bulan: malam Sudah Dipesan (total & per sumber) dan klik WhatsApp |

- **Foto** dikecilkan (sisi terpanjang 1920 px) dan dikompres ke WebP (JPEG jika browser tidak bisa WebP, ≤ 1,5 MB) di browser, lalu diunggah langsung ke bucket Storage `villa-photos`. Bucket publik untuk dibaca, batas 2 MB, hanya WebP/JPEG; hanya owner yang boleh mengunggah, mengubah, menghapus.
- **Ringkasan** dihitung di database oleh RPC `get_monthly_summary` (khusus owner) dari tabel yang sama dengan kalender dan `wa_clicks`, per bulan di zona `VILLA_TIMEZONE`.
- **Menu pegawai butuh `SUPABASE_SERVICE_ROLE_KEY`** di server (Admin API Supabase Auth). Tanpa itu halaman menampilkan peringatan dan tidak mengubah apa pun.
- Jika nomor WhatsApp belum diisi, owner melihat peringatan di atas setiap halaman dashboard.
- Database: migrasi `supabase/migrations/20261214000500_owner_menu.sql` (bucket & policy Storage, RPC ringkasan). Villa tidak bisa dihapus dari dashboard, hanya disembunyikan.

## SEO, performa & aksesibilitas (M6)

- **Metadata per halaman:** judul, deskripsi, canonical, `hreflang` id/en (+ `x-default` ke id), Open Graph & Twitter (foto villa untuk pratinjau link). Helper di `src/lib/seo.ts`.
- **`/sitemap.xml`** (dinamis: halaman statis + villa aktif, dua bahasa) dan **`/robots.txt`** (dashboard tidak diindeks). Domain diambil dari `NEXT_PUBLIC_SITE_URL`.
- **JSON-LD `LodgingBusiness`** di beranda (usaha + daftar villa + rentang harga) dan di setiap halaman villa (kamar, fasilitas, foto, telepon WhatsApp). Tanpa rating buatan.
- **404 sungguhan** untuk villa yang tidak ada atau dinonaktifkan: proxy mengecek slug ke Supabase sebelum halaman dirender (`src/lib/villa-route-check.ts`).
- **Lebih ringan:** pustaka Supabase di browser hanya dimuat di halaman detail villa (untuk kalender real-time), data halaman dibaca sekali per request, font mono tidak dimuat lebih dulu.
- **Aksesibilitas:** tautan "Langsung ke isi halaman" untuk keyboard, landmark `main`/`nav` berlabel, teks alternatif foto.
- **Header keamanan dasar** di `next.config.ts`; fungsi server di Singapura (`vercel.json`).
- **Pembersih catatan:** `pg_cron` menjalankan `purge_old_notes()` tanggal 1 tiap bulan pukul 03:00 UTC (migrasi `20261214000600`). Catatan lebih dari 12 bulan dikosongkan.
- **Deploy & UAT:** [`docs/DEPLOY.md`](./docs/DEPLOY.md).

## Tes

```bash
npm test          # unit & tes layar (Vitest): aturan akses, tanggal, harga, pesan WhatsApp, layar pegawai, kotak booking, form & kompres foto menu owner, SEO & sitemap, cek 404 villa
npm run test:db   # tes database (pgTAP): RLS + RPC kalender + RPC publik + menu owner (Storage, ringkasan) + jadwal pembersih catatan, butuh Supabase lokal berjalan
npm run test:e2e  # end-to-end (Playwright), lihat di bawah
```

`npm run test:db` menjalankan `supabase/tests/database/*.test.sql`. Data uji dibuat di dalam transaksi dan dibatalkan, jadi aman diulang.

`npm run test:e2e` butuh Supabase lokal yang sudah di-`db:reset`, akun contoh dari `npm run seed:users`, dan `SEED_USER_PASSWORD` di `.env.local`. Sekali saja, pasang browsernya: `npx playwright install chromium`. Uji E2E menu owner (`e2e/owner-villa.spec.ts`) membuat villa baru di database lokal setiap kali dijalankan. Skenario E2E PRD 9.7: `public-booking` (1, 2 & real-time), `dashboard-batalkan` (4), `staff-access` (3), `public-pages` (5, plus 404, sitemap & robots). Tes menyalakan `npm run dev` sendiri (atau pakai server yang sudah jalan di `E2E_BASE_URL`) dan berjalan di layar selebar 360px.

## Data contoh

- **3 villa:** Villa Kenanga (8 tamu), Villa Melati (2 tamu), Villa Cempaka (20 tamu, minimal 2 malam).
- **1 tarif musiman:** Libur Natal & Tahun Baru untuk Villa Kenanga, 24 Des 2026 – 1 Jan 2027.
- **Pengaturan:** nama website, nomor WhatsApp dummy (`6281234567890`), template pesan ID/EN.
- **Akun** (dari `npm run seed:users`, password = `SEED_USER_PASSWORD`):
  - `owner@example.com` (owner)
  - `pegawai1@example.com`, `pegawai2@example.com` (pegawai)

Data contoh hanya untuk pengembangan. Jangan jalankan `seed:users` di project produksi.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` / `npm start` | Build & jalankan versi produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | Cek TypeScript |
| `npm test` | Unit & tes layar (Vitest) |
| `npm run test:db` | Tes database: RLS & RPC (pgTAP, butuh Supabase lokal) |
| `npm run test:e2e` | Tes end-to-end (Playwright, butuh Supabase lokal + akun contoh) |
| `npm run db:start` / `db:stop` | Menyalakan / mematikan Supabase lokal |
| `npm run db:reset` | Hapus database lokal, jalankan ulang migrasi + seed |
| `npm run db:types` | Generate tipe dari database lokal ke `src/types/database.generated.ts` |
| `npm run seed:users` | Buat akun owner & pegawai contoh |

## Struktur

```
src/
  app/[lang]/           halaman publik dua bahasa (beranda, villa, detail, FAQ, privasi)
  app/dashboard/        login, layar pegawai, (app)/(owner)/ = halaman khusus owner
  components/ui/        komponen shadcn/ui
  components/dashboard/ layar ubah status (kartu villa, kalender, panel tombol, konfirmasi)
  components/public/    header, kartu villa, kalender publik, kotak booking, tombol WhatsApp
  components/owner/     form menu owner: villa, foto, tarif musiman, pengaturan, pegawai
  lib/auth/             aturan akses, sesi, akun pegawai (buat, ganti password, nonaktifkan)
  lib/owner/            validasi form owner, kompres foto, riwayat, ringkasan, waktu WITA
  lib/calendar/         tanggal & batas kalender, pilihan rentang, teks Indonesia, akses RPC kalender
  lib/config.ts         VILLA_TIMEZONE, SITE_URL, SITE_NAME
  lib/i18n/             bahasa (id/en), teks, format tanggal & Rupiah
  lib/pricing.ts        estimasi harga; lib/booking.ts validasi; lib/whatsapp.ts pesan & link WA
  lib/public-data.ts    data halaman publik (anon); lib/public-calendar.ts Realtime; lib/wa-click.ts catat klik WA
  lib/seo.ts            metadata, JSON-LD, sitemap; lib/villa-route-check.ts cek 404 villa di proxy
  lib/supabase/         klien Supabase: client.ts (browser), server.ts (server, ikut RLS), admin.ts (service role, server saja), proxy.ts (sesi di proxy)
  proxy.ts              proteksi /dashboard, 404 villa yang tidak ada
  app/sitemap.ts, app/robots.ts  sitemap.xml & robots.txt
  types/database.ts     tipe tabel Supabase
supabase/
  migrations/           semua perubahan database (SQL)
  tests/database/       tes RLS, RPC kalender, RPC publik, menu owner & jadwal pembersih (pgTAP)
  seed.sql              data contoh (villa, tarif musiman, pengaturan)
content/                FAQ, privasi, ulasan, lokasi (diedit lewat file)
scripts/seed-users.mjs  pembuat akun contoh
e2e/                    tes end-to-end (Playwright)
docs/DEPLOY.md          langkah deploy produksi & daftar UAT
vercel.json             region fungsi Vercel (Singapura)
```

## Aturan

- Jangan commit `.env.local` atau key apa pun. `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server.
- Semua perubahan database lewat file baru di `supabase/migrations/`.
- Tamu tidak pernah login; login hanya untuk `/dashboard`.
