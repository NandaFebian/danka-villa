# Keputusan Teknis

Catatan keputusan yang tidak tertulis eksplisit di PRD v3 (aturan 9.1). Terbaru di atas.

## M5 — Menu owner (14 Des 2026)

1. **Tanpa paket npm baru.** Validasi form ditulis sendiri (`lib/owner/*`) dan dijalankan di Server Action; kompres foto memakai canvas bawaan browser.
2. **Foto dikompres di browser, lalu diunggah langsung ke Storage** dengan sesi owner (bukan lewat server Next.js, agar tidak terkena batas ukuran body Server Action). Ukuran: sisi terpanjang 1920 px, WebP kualitas 0,82; jika browser tidak bisa membuat WebP, JPEG. Kualitas diturunkan bertahap sampai ≤ 1,5 MB. Orientasi EXIF diikuti. Server Action hanya mencatat path (`{villa_id}/{uuid}.webp|jpg`, dicek pola), urutan, dan teks alternatif. Maksimal 30 foto per villa.
3. **Bucket `villa-photos` dibuat lewat migrasi** (`20261214000500`): publik untuk dibaca (foto tampil di website tanpa URL bertanda tangan), batas 2 MB, hanya `image/webp` dan `image/jpeg`. Policy `storage.objects`: hanya owner yang boleh unggah, ubah, hapus. Saat foto dihapus, barisnya dihapus dulu baru file-nya.
4. **Villa tidak bisa dihapus dari dashboard**, hanya disembunyikan (centang "Tampilkan villa ini di website"), sesuai 9.2 "nonaktifkan". Riwayat & ringkasan villa itu tetap ada.
5. **Villa baru belum tampil sampai dicentang.** Setelah disimpan, owner diarahkan ke halaman ubah untuk mengunggah foto, lalu mencentang dan menyimpan. Slug dibuat otomatis dari nama jika dikosongkan; mengubah slug membuat link lama tidak berlaku (ada petunjuk di form).
6. **Tarif musiman boleh bertumpuk** (aturan 9.5: `start_date` paling akhir menang), tetapi kartunya diberi tanda "Bertumpuk dengan …" supaya owner sadar.
7. **Nomor WhatsApp dirapikan otomatis** ke format `62…` (mis. `0812-3456-7890` → `6281234567890`). Jika pengaturan belum pernah disimpan, form diisi template awal yang sama dengan seed. Peringatan "nomor WhatsApp belum diisi" (9.5) tampil untuk owner di atas setiap halaman dashboard.
8. **Pegawai dibuat owner dengan password langsung** (tanpa email undangan, email dianggap sudah terkonfirmasi), lewat Admin API dengan `SUPABASE_SERVICE_ROLE_KEY`. Kolom password sengaja terlihat (bukan titik-titik) karena owner harus memberitahukannya ke pegawai; password tidak pernah dikembalikan ke form. Jika profil gagal dibuat, user Auth dihapus lagi. Owner tidak bisa dinonaktifkan atau diganti password-nya dari halaman ini. Tanpa service role key, halaman menampilkan peringatan.
9. **Riwayat:** filter bulan memakai *waktu perubahan* (`changed_at`) di `VILLA_TIMEZONE`, bukan tanggal malam yang diubah. Baris log dari satu kali simpan (villa, orang, waktu, dari → ke sama) digabung jadi satu kartu dengan rentang tanggal. Maksimal 3.000 baris per tampilan; jika terpotong, ada pesan untuk memilih satu villa.
10. **Ringkasan dihitung di database** oleh RPC `get_monthly_summary(p_month, p_tz)` (khusus owner, `security invoker`), supaya angkanya persis sama dengan `availability` dan `wa_clicks`. Malam = baris `booked` dengan tanggal di bulan itu; sumber dari `availability_notes` (malam tanpa catatan masuk "Tanpa sumber"). Klik = `created_at` di bulan itu menurut zona villa. Klik tombol mengambang (tanpa villa) ditampilkan terpisah dan ikut dalam total. Villa nonaktif tetap muncul.
11. **Tes:** form, waktu WITA, riwayat, ringkasan di `src/lib/owner/owner.test.ts`; kompres foto (canvas dipalsukan) di `photo-compress.test.ts`; buat/ganti password pegawai di `staff-accounts.test.ts`; bucket, policy Storage, hak owner vs pegawai, dan angka ringkasan di `supabase/tests/database/owner_menu.test.sql`; alur owner menambah villa sampai tampil di website di `e2e/owner-villa.spec.ts`.

## M4 — Halaman publik, kalender, estimasi harga, tombol WhatsApp (14 Des 2026)

1. **Tanpa paket npm baru.** Dua bahasa dibuat dengan segmen `app/[lang]` (`id` default, `en`) + kamus TypeScript (`lib/i18n/`), bukan next-intl. Kalender publik, validasi form, dan pengubah Markdown juga ditulis sendiri. Alasannya: kebutuhannya kecil dan tidak perlu menambah dependensi.
2. **Dua root layout:** `app/[lang]/layout.tsx` (publik, `<html lang>` sesuai bahasa) dan `app/dashboard/layout.tsx` (Indonesia saja). Halaman 404 di luar keduanya memakai `app/global-not-found.tsx` (dua bahasa). `/` dialihkan ke `/id` lewat `redirects()` di `next.config.ts`.
3. **Data publik dibaca saat permintaan** (anon, tunduk RLS) di dalam `<Suspense>`, bukan di-cache. Build tidak butuh Supabase dan perubahan owner langsung tampil. File konten (FAQ, privasi, ulasan, lokasi) di-cache dengan `"use cache"`.
4. **Kalender di halaman detail dibaca dari browser** lalu didengarkan lewat Realtime (`postgres_changes` di tabel `availability`). Event DELETE tidak bisa difilter per villa, jadi disaring di klien. Cadangan: jika saluran Realtime belum/tidak tersambung, kalender diambil ulang tiap 5 detik; juga saat tersambung ulang, saat tab kembali aktif, dan saat sinyal kembali.
5. **Pilihan tamu yang bentrok dengan perubahan baru** tidak dihapus diam-diam: kotak booking menampilkan "Kalender baru saja berubah." + "Ada tanggal yang sudah tidak tersedia" dan tombol WhatsApp nonaktif sampai tanggal dipilih ulang.
6. **Batas kalender publik:** hari ini sampai 12 bulan ke depan (malam terakhir = hari ini + 12 bulan − 1), dihitung di `VILLA_TIMEZONE`. Hari check-out boleh jatuh di tanggal yang sudah terisi (malam itu tidak ikut dihitung).
7. **Tarif musiman tumpang tindih:** yang `start_date`-nya paling akhir menang (9.5); jika sama, id terbesar, supaya hasilnya selalu sama. Harga "mulai dari" di kartu = terendah dari harga dasar dan weekend (tarif musiman tidak ikut).
8. **Klik WhatsApp dicatat lewat RPC baru `log_wa_click`** (migrasi `20261214000400`), `security definer`, boleh dipanggil anon. Dikirim dengan `fetch(..., { keepalive: true })` tanpa menunggu dan error diabaikan, sehingga WhatsApp selalu terbuka. Tombol mengambang mencatat `villa_id = null`.
9. **"Diperbarui … lalu" (B-06) lewat RPC `get_villa_last_updated`.** `availability_log` hanya boleh dibaca owner (9.4), jadi fungsi ini hanya mengembalikan satu waktu (perubahan terakhir villa aktif), tanpa isi log.
10. **Pesan tanpa tanggal** memakai teks tetap (bukan template owner): "Halo {nama_website}, saya ingin bertanya tentang {nama_villa}." / versi EN; tombol mengambang tanpa nama villa. Pesan dengan tanggal memakai template owner sesuai bahasa halaman; placeholder tak dikenal dibiarkan apa adanya.
11. **Nama situs:** judul tab & header memakai env `NEXT_PUBLIC_SITE_NAME` (default "Danka Villa") agar halaman bisa dibangun tanpa database; `{nama_website}` di pesan WhatsApp tetap dari `settings.site_name`.
12. **Villa nonaktif / slug tidak ada:** halaman "tidak ditemukan" dengan `noindex`. Karena isi halaman dialirkan (streaming), kode HTTP-nya bisa tetap 200 (*soft 404*). Dicek lagi saat SEO di M6.
13. **Filter "cek semua villa" (B-05)** ada di `/[lang]/villa` sebagai form GET (`?checkin=&checkout=&tamu=`), memakai validasi yang sama dengan kotak booking; link kartu membawa pilihan itu ke halaman detail.
14. **Konten statis:** `content/faq.{id,en}.md`, `content/privacy.{id,en}.md`, `content/reviews.json` (ulasan contoh), dan tambahan `content/location.json` (alamat, akses, wisata terdekat untuk F-04, tidak disebut di daftar file PRD). Isinya contoh; `mapsQuery` sengaja kosong sehingga peta disembunyikan sampai owner mengisinya. FAQ tidak mengarang angka DP atau aturan pembatalan.
15. **Link Google Maps villa** hanya dipakai jika `http(s)`; nilai lain diabaikan.
16. **Tes:** logika harga, validasi, pilihan tanggal, pesan WhatsApp, format, dan payload Realtime di `src/lib/public-site.test.ts`; kotak booking dengan API palsu di `booking-panel.test.tsx`; RPC baru di `supabase/tests/database/public_rpc.test.sql`; E2E tamu (pilih tanggal → link WA, tanggal terisi tidak bisa dipilih, perubahan dashboard tampil ≤ 5 detik) di `e2e/public-booking.spec.ts`.

## M3 — Dashboard pegawai & RPC ubah status (14 Des 2026)

1. **Konfirmasi kedua berlaku untuk semua status tujuan.** 9.5 menyebut `ALREADY_BOOKED` saat `p_status = 'booked'`; 4.4 dan kriteria M3 ("menimpa booking butuh konfirmasi kedua") meminta peringatan setiap kali tanggal Sudah Dipesan akan diganti. `set_availability` memunculkan `ALREADY_BOOKED` jika ada tanggal `booked` di pilihan dan `p_force = false`, apa pun status tujuannya (termasuk mengubah ke Tersedia, yang menghapus booking). Kasus di 9.5 tetap tercakup.
2. **Kode error RPC** dikirim sebagai `message` (mis. `ALREADY_BOOKED`, `NOT_STAFF`, `DATE_OUT_OF_RANGE`); untuk `ALREADY_BOOKED`, `detail` berisi JSON array tanggal. Daftar lengkap di kepala migrasi `20261214000300`.
3. **Sumber booking hanya untuk Sudah Dipesan.** Sumber yang dikirim untuk status lain diabaikan. Mengubah tanggal ke Tidak Tersedia menghapus sumbernya tetapi mempertahankan catatan. Tersedia menghapus baris beserta catatan (9.3).
4. **Catatan & sumber:** jika salah satu diisi, keduanya ditulis ulang apa adanya untuk semua tanggal terpilih; jika keduanya kosong, catatan lama tetap. Saat satu tanggal bercatatan diketuk, kolom catatan terisi catatan lamanya supaya tidak terhapus tanpa sengaja. Catatan maksimal 500 karakter; satu panggilan maksimal 800 tanggal.
5. **Letak isian:** kolom catatan ada di panel bawah (9.6). Pilihan sumber muncul di dialog konfirmasi ketika tombol Sudah Dipesan ditekan, supaya benar-benar hanya tampil saat Sudah Dipesan dan panel tetap ringkas.
6. **Batas tanggal dashboard:** awal bulan lalu sampai akhir bulan ke-24 setelah bulan ini, dihitung di `VILLA_TIMEZONE` (`lib/calendar/dates.ts`). Database tidak tahu env itu, jadi `dashboard_date_in_range()` memakai tanggal UTC dengan kelonggaran satu hari di kedua sisi sebagai pagar pengaman.
7. **Satu perubahan per villa pada satu waktu:** RPC mengambil `pg_advisory_xact_lock` per villa sehingga dua pegawai yang menyimpan bersamaan tidak saling menimpa tanpa peringatan `ALREADY_BOOKED`.
8. **Nama pengubah terakhir lewat RPC `get_availability_notes`.** Pegawai hanya boleh membaca profilnya sendiri (9.4), padahal 9.6 meminta nama yang terakhir mengubah. Fungsi `security definer` ini (khusus pegawai/owner aktif) hanya mengembalikan catatan, sumber, waktu, dan nama.
9. **Batalkan:** `restore_availability` selalu mengembalikan tanggal ke keadaan yang dikirim, walaupun ada perubahan lain di antara simpan dan Batalkan (jendelanya hanya 8 detik). `updated_by` catatan menjadi orang yang menekan Batalkan. Log `undo` hanya untuk tanggal yang statusnya benar-benar berubah. Jika Batalkan gagal, tombolnya tetap ada sampai berhasil atau ditutup.
10. **Data dashboard dibaca langsung dari browser** (supabase-js, tunduk RLS) dan ditulis hanya lewat RPC. Kalender diambil ulang setelah simpan/Batalkan, saat tab kembali aktif, dan saat sinyal kembali. Realtime belum dipakai di dashboard (dipakai halaman publik di M4).
11. **Villa nonaktif tetap muncul di dashboard** (setelah villa aktif, dengan label "Belum tampil di website") supaya owner bisa mengisi kalender sebelum villa ditampilkan.
12. **Foto villa:** path di `villa_photos` dianggap relatif ke bucket Storage `villa-photos` (`lib/villa-photos.ts`). Bucket & policy-nya dibuat bersama upload foto di M5; sampai itu kartu villa memakai placeholder.
13. **Kalender dimulai hari Senin.** Panel tombol menempel di bawah layar (sticky) saat ada pilihan; tombol status setinggi minimal 64px.
14. **Tes:** tes layar memakai Vitest + jsdom + Testing Library dengan API palsu di memori (`staff-calendar.test.tsx`). Playwright dipasang dengan uji E2E Batalkan dan lebar 360px di `e2e/`; menjalankannya butuh Supabase lokal, akun contoh, dan browser Playwright (lihat README).

## M2 — Login, peran, proteksi route, RLS (14 Des 2026)

1. **Proteksi halaman memakai `src/proxy.ts`.** Next.js 16 mengganti nama *middleware* menjadi *proxy*; fungsinya sama. Matcher hanya `/dashboard/:path*`, jadi halaman publik tidak pernah memanggil Supabase Auth dan tamu tidak pernah diarahkan ke login.
2. **Dua lapis pemeriksaan di aplikasi.** Proxy (cepat, mengarahkan) + `requireStaff()`/`requireOwner()` di layout dashboard (di dekat data). Logika keputusan dipisah ke fungsi murni `lib/auth/access.ts` agar bisa diuji.
3. **Sesi diperiksa dengan `auth.getUser()`** (bertanya ke server Auth), bukan hanya membaca cookie, lalu profil dibaca untuk peran & `is_active`. Jika pembacaan profil gagal karena gangguan, proxy membalas 503 tanpa mengeluarkan pengguna, supaya pegawai tidak ter-logout karena sinyal buruk.
4. **Akun nonaktif atau tanpa profil** yang masih punya sesi langsung dikeluarkan (cookie dihapus) dan diarahkan ke `/dashboard/login?error=nonaktif` dengan pesan "Akun ini sudah dinonaktifkan. Hubungi owner." Login dengan akun seperti itu juga ditolak di Server Action.
5. **Hak tulis dicabut di level GRANT, bukan hanya RLS.** Migrasi M2 mencabut semua hak `anon`/`authenticated` lalu memberi ulang hanya yang dibutuhkan. Akibatnya: anon membaca `availability_notes`, `profiles`, `availability_log`, `wa_clicks` mendapat *permission denied*; tulis langsung ke `availability`, `availability_notes`, `availability_log`, `wa_clicks` ditolak untuk semua peran (nanti lewat RPC `security definer` di M3/M4). Baris `settings` tidak bisa dihapus.
6. **Pegawai menulis ke `villas`:** INSERT ditolak database dengan error RLS. UPDATE/DELETE oleh pegawai tidak error tetapi tidak mengubah satu baris pun (perilaku standar PostgreSQL untuk baris yang disaring RLS). Keduanya diuji di `supabase/tests/database/rls.test.sql`.
7. **Pengguna login yang bukan pegawai aktif** (mis. pegawai nonaktif) melihat data seperti publik: hanya villa aktif, tanpa catatan.
8. **Menonaktifkan pegawai** disiapkan sebagai `setStaffActive()` (`lib/auth/staff-accounts.ts`): `is_active = false` dulu, lalu ban Admin API (`ban_duration = 876000h`); mengaktifkan lagi kebalikannya. Urutan ini memastikan kegagalan di tengah selalu menyisakan akun tertutup. Akun owner tidak bisa dinonaktifkan. Tombolnya dibuat di menu owner (M5).
9. **Halaman owner (`/dashboard/villa`, `/pengaturan`, `/pegawai`, `/riwayat`, `/ringkasan`) dibuat sebagai penanda kosong** agar proteksinya bisa diuji; isinya dikerjakan di M5. Layar `/dashboard` juga masih penanda sampai M3.
10. **Vitest dipasang di M2** (bukan M3/M4 seperti catatan M1) karena M2 sudah punya logika yang perlu diuji. Tes RLS memakai pgTAP lewat `supabase test db`. Playwright tetap dipasang saat ada alur end-to-end (M3/M4).
11. **Storage (foto villa) belum diberi policy.** Bucket & policy-nya dibuat bersama upload foto di M5.

## M1 — Setup project (14 Des 2026)

### Pertanyaan terjawab

- **Zona waktu villa: WITA (`Asia/Makassar`).** Dikonfirmasi owner pada 14 Des 2026. PRD memakai default `Asia/Jakarta` (WIB); default di kode (`src/lib/config.ts`) dan `.env.example` sudah diganti ke `Asia/Makassar`. Tetap bisa diubah lewat env `VILLA_TIMEZONE`.

### Keputusan

1. **Versi:** Next.js 16 (App Router, Turbopack, `cacheComponents` aktif dari template), React 19, Tailwind CSS 4, Supabase CLI 3 (Postgres 17 lokal).
2. **shadcn/ui dipasang manual.** `components.json`, `src/lib/utils.ts`, token warna di `globals.css`, dan komponen `Button` ditulis mengikuti struktur shadcn (style new-york, warna neutral). Komponen lain ditambah saat dibutuhkan dengan `npx shadcn@latest add <nama>`.
3. **RLS sudah aktif di semua tabel sejak M1, tanpa policy.** Artinya anon & pengguna login belum bisa membaca/menulis apa pun lewat API (default menolak). Ini lebih aman daripada membiarkan tabel terbuka sampai M2. Policy per peran (9.4) ditambahkan di M2 (lihat di atas).
4. **Helper `is_staff()` dan `is_owner()` sudah dibuat di M1** karena tercantum sebagai "tambahan wajib di migrasi" (9.3). Keduanya `security definer` dengan `search_path` kosong.
5. **`purge_old_notes()` dibuat di M1, penjadwalannya dengan `pg_cron` di M6** (sesuai baris M6 di 9.7). Fungsi mengosongkan kolom `note` (bukan menghapus baris) untuk tanggal lebih dari 12 bulan lalu, berdasarkan `current_date` server (UTC); selisih beberapa jam tidak berpengaruh untuk retensi 12 bulan. Hanya bisa dipanggil job/service role, bukan anon atau pengguna login.
6. **Index tambahan** pada `villa_photos(villa_id, sort_order)` dan `seasonal_rates(villa_id, start_date)` untuk query per villa. Skema lain persis 9.3.
7. **Akun contoh dibuat lewat skrip, bukan `seed.sql`.** Membuat user Auth butuh password, dan PRD melarang password di repo. `scripts/seed-users.mjs` (`npm run seed:users`) memakai Admin API dengan password dari env `SEED_USER_PASSWORD`. `seed.sql` hanya berisi villa, tarif musiman, dan pengaturan.
8. **Nama env Supabase:** `NEXT_PUBLIC_SUPABASE_ANON_KEY` dan `SUPABASE_SERVICE_ROLE_KEY`. Kunci model baru (publishable / secret) juga bisa diisi ke variabel yang sama.
9. **Tipe database ditulis tangan** di `src/types/database.ts` agar typecheck jalan tanpa database. Bisa dibandingkan/diganti dengan hasil `npm run db:types`.
10. **`typecheck` = `next typegen && tsc --noEmit`**, supaya tipe route Next (mis. `LayoutProps`) tersedia di clone baru.
11. **Halaman `/` sementara** hanya placeholder "Segera hadir" berbahasa Indonesia. Routing dua bahasa (`/id`, `/en`, next-intl) dikerjakan di M4.
12. **Testing (Vitest & Playwright) dipasang mulai milestone yang punya logika untuk diuji** (M3/M4). M1 belum punya logika aplikasi selain skema database.
