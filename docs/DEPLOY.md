# Deploy ke produksi & UAT

Panduan menayangkan website untuk pertama kali (PRD v3, 7.2 & M6). Langkah ini dilakukan pemilik akun sendiri, karena butuh login dan pembayaran paket.

Produksi memakai **Vercel Pro + Supabase Pro** (PRD 7.2: paket gratis tidak untuk penggunaan komersial dan tanpa backup harian). Cek ulang harga resmi sebelum membayar.

## 1. Variabel lingkungan

| Nama | Di mana | Isi |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel (Production & Preview) | URL project Supabase produksi, mis. `https://abcd.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel (Production & Preview) | Anon / publishable key project produksi |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (Production saja), **Sensitive** | Service role / secret key. Dipakai menu Pegawai. Jangan pernah diberi awalan `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | Vercel (Production) | Domain final, mis. `https://www.namavilla.com` (tanpa `/` di akhir). Dipakai canonical, sitemap, JSON-LD, dan `{link_villa}` di pesan WhatsApp |
| `NEXT_PUBLIC_SITE_NAME` | Vercel | Nama website, mis. `Danka Villa` |
| `VILLA_TIMEZONE` | Vercel | `Asia/Makassar` (WITA) |

`SEED_USER_PASSWORD` **tidak** dipakai di produksi.

Variabel `NEXT_PUBLIC_*` dibaca saat build, jadi setelah mengubahnya jalankan **Redeploy**.

## 2. Supabase (project produksi)

1. Buat project baru di plan **Pro**, region **Southeast Asia (Singapore)**. Simpan password database di pengelola password.
2. Dari laptop (repo ini), jalankan migrasi **tanpa** data contoh:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
   Ini membuat tabel, RLS, RPC, bucket foto `villa-photos`, dan job `pg_cron` pembersih catatan bulanan. Jangan pakai `--include-seed` (villa & nomor WhatsApp contoh).
3. **Authentication → Sign In / Providers:** matikan **Allow new users to sign up**. Akun hanya dibuat owner dari menu Pegawai.
4. **Authentication → URL Configuration:** Site URL = domain final. Tambahkan domain itu dan URL preview Vercel (`https://*-<tim>.vercel.app/**`) ke Redirect URLs.
5. **Buat akun owner:** Authentication → Users → **Add user** (email asli owner, password kuat, centang Auto Confirm). Lalu di SQL Editor:
   ```sql
   insert into public.profiles (id, full_name, role, is_active)
   select id, 'Nama Owner', 'owner', true from auth.users where email = 'email-owner@contoh.com';
   ```
6. Cek job pembersih: `select jobname, schedule from cron.job;` harus menampilkan `purge-old-notes | 0 3 1 * *`.
7. Pastikan **backup harian** aktif (Database → Backups, termasuk di Pro).

## 3. Vercel

1. **Add New → Project →** impor repo GitHub `danka-villa`. Framework terdeteksi otomatis (Next.js). Region fungsi sudah diatur ke Singapura (`sin1`) lewat `vercel.json`, dekat dengan Supabase.
2. Isi variabel lingkungan dari tabel di atas, lalu **Deploy**.
3. **Settings → Domains:** tambahkan domain, ikuti petunjuk DNS. Arahkan domain tanpa `www` ke versi `www` (atau sebaliknya) supaya hanya ada satu alamat. Samakan dengan `NEXT_PUBLIC_SITE_URL`, lalu Redeploy.
4. Setiap push ke `main` akan ter-deploy otomatis.

## 4. Isi konten sebelum tayang

- Login owner → **Pengaturan**: nomor WhatsApp asli (format `62…`) dan template pesan. Banner kuning di dashboard hilang jika sudah benar.
- **Villa**: tambah villa, harga, tarif musiman, foto (teks alternatif diisi), lalu centang "Tampilkan villa ini di website".
- **Pegawai**: buat akun pegawai.
- File konten (perlu commit & deploy ulang): `content/faq.id.md`, `content/faq.en.md`, `content/privacy.*.md`, `content/reviews.json`, `content/location.json` (alamat dan `mapsQuery` untuk peta). Semua masih contoh.

## 5. Cek setelah deploy

- [ ] `https://<domain>/robots.txt` dan `/sitemap.xml` terbuka, isinya memakai domain final.
- [ ] Villa yang tidak ada (mis. `/id/villa/tidak-ada`) menampilkan halaman tidak ditemukan.
- [ ] **Lighthouse mobile ≥ 90** untuk Performance dan SEO (kriteria M6): buka [PageSpeed Insights](https://pagespeed.web.dev/) untuk `/id`, `/id/villa`, dan satu halaman villa.
- [ ] [Rich Results Test](https://search.google.com/test/rich-results) untuk satu halaman villa: `LodgingBusiness` terbaca tanpa error.
- [ ] Daftarkan domain di Google Search Console dan kirim `sitemap.xml`.
- [ ] Bagikan link villa ke WhatsApp: pratinjau menampilkan judul dan foto.

## 6. UAT bersama pegawai (PRD 9.7)

Lakukan di HP (lebar ±360 px) dan laptop (1280 px).

- [ ] Tamu tanpa login membuka semua halaman publik (ID & EN) dan menekan tombol booking, tidak diarahkan ke login.
- [ ] Tamu memilih tanggal & jumlah tamu → tombol WhatsApp membuka chat dengan pesan berisi villa, tanggal, malam, tamu, estimasi harga, dan link villa.
- [ ] Pegawai login → tandai tanggal **Sudah Dipesan** → di HP lain halaman villa yang sudah terbuka menampilkan tanggal itu tidak bisa dipilih dalam ±5 detik, tanpa reload.
- [ ] Pegawai menekan **Batalkan** setelah menyimpan → status kembali seperti semula.
- [ ] Pegawai membuka `/dashboard/pengaturan` → dialihkan ke kalender.
- [ ] Owner melihat **Riwayat** dan **Ringkasan** bulan ini sesuai perubahan di atas.
- [ ] Pegawai yang dinonaktifkan owner tidak bisa login lagi.
- [ ] Tidak ada teks yang terpotong atau tombol yang keluar layar di 360 px.

Jika semua tercentang, website siap diumumkan.
