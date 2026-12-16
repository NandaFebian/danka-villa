# Danka Villa

Website promosi dan booking villa. Tamu melihat tanggal kosong secara langsung, memilih tanggal, lalu mengirim pesan booking lewat WhatsApp tanpa membuat akun. Owner dan pegawai mengelola kalender, villa, dan pengaturan dari dashboard.

## Fitur

**Website publik** (Indonesia di `/id`, Inggris di `/en`)

- Daftar villa dengan filter tanggal dan jumlah tamu. Hanya villa yang tersedia yang tampil, lengkap dengan estimasi harga.
- Halaman villa: galeri foto, fasilitas, aturan, lokasi, dan kalender ketersediaan yang ikut berubah tanpa reload (Supabase Realtime).
- Estimasi harga: harga biasa, harga weekend, tarif musiman, dan minimal menginap.
- Tombol booking membuka WhatsApp dengan pesan yang sudah terisi villa, tanggal, jumlah tamu, dan estimasi harga.
- SEO: metadata per halaman, `hreflang`, Open Graph, JSON-LD `LodgingBusiness`, `sitemap.xml`, dan `robots.txt`.

**Dashboard** (`/dashboard`, khusus owner dan pegawai)

- Pegawai: pilih villa, pilih rentang malam, lalu tandai **Tersedia**, **Sudah Dipesan**, atau **Tidak Tersedia**. Setiap perubahan bisa dibatalkan selama 8 detik.
- Owner, tambahan:
  - **Villa:** data, harga, tarif musiman, dan foto. Foto dikompres ke WebP di browser sebelum diunggah.
  - **Pengaturan:** nama website, nomor WhatsApp, dan template pesan ID/EN dengan pratinjau.
  - **Pegawai:** tambah, ganti password, nonaktifkan.
  - **Riwayat:** semua perubahan status kalender.
  - **Ringkasan bulanan:** malam terpesan per sumber dan jumlah klik WhatsApp.

## Teknologi

- [Next.js 16](https://nextjs.org) (App Router, Cache Components) + TypeScript
- Tailwind CSS 4 + shadcn/ui
- [Supabase](https://supabase.com): PostgreSQL, Auth, Storage, Realtime
- Deploy di Vercel (region Singapura)
