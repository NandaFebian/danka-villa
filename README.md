# Danka Villa

Website promosi & booking villa: kalender ketersediaan publik, tombol booking ke WhatsApp, dan dashboard sederhana untuk owner & pegawai. Spesifikasi lengkap ada di PRD v3; keputusan teknis dicatat di [`DECISIONS.md`](./DECISIONS.md).

**Status:** Milestone 1 (setup project) selesai. Belum ada halaman publik, login, atau dashboard; itu dikerjakan di M2–M5.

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

### Menjalankan website

```bash
npm run dev
```

Buka http://localhost:3000.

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
| `npm run db:start` / `db:stop` | Menyalakan / mematikan Supabase lokal |
| `npm run db:reset` | Hapus database lokal, jalankan ulang migrasi + seed |
| `npm run db:types` | Generate tipe dari database lokal ke `src/types/database.generated.ts` |
| `npm run seed:users` | Buat akun owner & pegawai contoh |

## Struktur

```
src/
  app/                  halaman (App Router)
  components/ui/        komponen shadcn/ui
  lib/config.ts         VILLA_TIMEZONE, SITE_URL
  lib/supabase/         klien Supabase: client.ts (browser), server.ts (server, ikut RLS), admin.ts (service role, server saja)
  types/database.ts     tipe tabel Supabase
supabase/
  migrations/           semua perubahan database (SQL)
  seed.sql              data contoh (villa, tarif musiman, pengaturan)
scripts/seed-users.mjs  pembuat akun contoh
```

## Aturan

- Jangan commit `.env.local` atau key apa pun. `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server.
- Semua perubahan database lewat file baru di `supabase/migrations/`.
- Tamu tidak pernah login; login hanya untuk `/dashboard`.
