-- Fasilitas dalam Bahasa Inggris untuk halaman /en.
-- Kolom baru boleh kosong: jika null atau kosong, halaman /en memakai `amenities`
-- (Indonesia). Hak akses mengikuti grant tingkat tabel di M1, jadi tidak ada
-- grant, policy, view, atau RPC yang perlu diubah.

alter table public.villas add column if not exists amenities_en text[];
