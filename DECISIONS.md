# Keputusan Teknis

Catatan keputusan yang tidak tertulis eksplisit di PRD v3 (aturan 9.1). Terbaru di atas.

## M1 — Setup project (14 Des 2026)

### Pertanyaan terbuka

- **Zona waktu villa belum pasti.** PRD memakai default `Asia/Jakarta` (WIB). Lokasi villa belum dikonfirmasi; jika villa ada di wilayah WITA (mis. Bali, NTB, Sulawesi), nilainya seharusnya `Asia/Makassar`. Untuk sekarang tetap `Asia/Jakarta` sesuai PRD, dan bisa diganti tanpa ubah kode lewat env `VILLA_TIMEZONE` (`src/lib/config.ts`). **Perlu dijawab owner sebelum M4** (kalender publik & "hari ini").

### Keputusan

1. **Versi:** Next.js 16 (App Router, Turbopack, `cacheComponents` aktif dari template), React 19, Tailwind CSS 4, Supabase CLI 3 (Postgres 17 lokal).
2. **shadcn/ui dipasang manual.** `components.json`, `src/lib/utils.ts`, token warna di `globals.css`, dan komponen `Button` ditulis mengikuti struktur shadcn (style new-york, warna neutral). Komponen lain ditambah saat dibutuhkan dengan `npx shadcn@latest add <nama>`.
3. **RLS sudah aktif di semua tabel sejak M1, tanpa policy.** Artinya anon & pengguna login belum bisa membaca/menulis apa pun lewat API (default menolak). Ini lebih aman daripada membiarkan tabel terbuka sampai M2. Policy per peran (9.4) ditambahkan di M2.
4. **Helper `is_staff()` dan `is_owner()` sudah dibuat di M1** karena tercantum sebagai "tambahan wajib di migrasi" (9.3). Keduanya `security definer` dengan `search_path` kosong.
5. **`purge_old_notes()` dibuat di M1, penjadwalannya dengan `pg_cron` di M6** (sesuai baris M6 di 9.7). Fungsi mengosongkan kolom `note` (bukan menghapus baris) untuk tanggal lebih dari 12 bulan lalu, berdasarkan `current_date` server (UTC); selisih beberapa jam tidak berpengaruh untuk retensi 12 bulan. Hanya bisa dipanggil job/service role, bukan anon atau pengguna login.
6. **Index tambahan** pada `villa_photos(villa_id, sort_order)` dan `seasonal_rates(villa_id, start_date)` untuk query per villa. Skema lain persis 9.3.
7. **Akun contoh dibuat lewat skrip, bukan `seed.sql`.** Membuat user Auth butuh password, dan PRD melarang password di repo. `scripts/seed-users.mjs` (`npm run seed:users`) memakai Admin API dengan password dari env `SEED_USER_PASSWORD`. `seed.sql` hanya berisi villa, tarif musiman, dan pengaturan.
8. **Nama env Supabase:** `NEXT_PUBLIC_SUPABASE_ANON_KEY` dan `SUPABASE_SERVICE_ROLE_KEY`. Kunci model baru (publishable / secret) juga bisa diisi ke variabel yang sama.
9. **Tipe database ditulis tangan** di `src/types/database.ts` agar typecheck jalan tanpa database. Bisa dibandingkan/diganti dengan hasil `npm run db:types`.
10. **`typecheck` = `next typegen && tsc --noEmit`**, supaya tipe route Next (mis. `LayoutProps`) tersedia di clone baru.
11. **Halaman `/` sementara** hanya placeholder "Segera hadir" berbahasa Indonesia. Routing dua bahasa (`/id`, `/en`, next-intl) dikerjakan di M4.
12. **Testing (Vitest & Playwright) dipasang mulai milestone yang punya logika untuk diuji** (M3/M4). M1 belum punya logika aplikasi selain skema database.
