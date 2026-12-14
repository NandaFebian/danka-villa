-- Data contoh untuk pengembangan (PRD 9.7 M1, 9.8).
-- Isi: 3 villa, 1 tarif musiman, 1 baris pengaturan.
-- Akun owner & pegawai TIDAK dibuat di sini karena butuh password;
-- jalankan `npm run seed:users` (lihat README).
-- Teks & nomor WhatsApp di bawah adalah dummy.

insert into public.villas
  (id, slug, name, description_id, description_en, rules_id, rules_en,
   capacity, bedrooms, bathrooms, amenities, base_price, weekend_price, min_nights,
   maps_url, is_active, sort_order)
values
  ('11111111-1111-4111-8111-111111111111', 'villa-kenanga', 'Villa Kenanga',
   'Villa keluarga dengan kolam renang pribadi dan dapur lengkap.',
   'Family villa with a private pool and a full kitchen.',
   'Check-in 14.00, check-out 12.00. Dilarang merokok di dalam ruangan.',
   'Check-in 2 PM, check-out 12 PM. No smoking indoors.',
   8, 3, 2, array['Kolam renang pribadi','Dapur lengkap','Wi-Fi','Parkir','AC'],
   1500000, 1800000, 1, null, true, 1),

  ('22222222-2222-4222-8222-222222222222', 'villa-melati', 'Villa Melati',
   'Villa mungil yang tenang, cocok untuk pasangan.',
   'A quiet, cozy villa for couples.',
   'Check-in 14.00, check-out 12.00. Maksimal 2 tamu.',
   'Check-in 2 PM, check-out 12 PM. Maximum 2 guests.',
   2, 1, 1, array['Bathtub','Wi-Fi','Sarapan (opsional)','AC'],
   900000, 1100000, 1, null, true, 2),

  ('33333333-3333-4333-8333-333333333333', 'villa-cempaka', 'Villa Cempaka',
   'Villa besar untuk rombongan dan gathering, dengan ruang pertemuan.',
   'A large villa for groups and gatherings, with a meeting room.',
   'Check-in 14.00, check-out 12.00. Minimal menginap 2 malam.',
   'Check-in 2 PM, check-out 12 PM. Minimum stay of 2 nights.',
   20, 6, 5, array['Kolam renang','Ruang pertemuan','Dapur lengkap','Wi-Fi','Parkir luas','Karaoke'],
   3500000, 4200000, 2, null, true, 3);

insert into public.seasonal_rates (villa_id, label, start_date, end_date, price, min_nights)
values
  ('11111111-1111-4111-8111-111111111111', 'Libur Natal & Tahun Baru',
   '2026-12-24', '2027-01-01', 2500000, 2);

insert into public.settings (id, site_name, whatsapp_number, template_id, template_en)
values (
  1,
  'Danka Villa',
  '6281234567890',
  E'Halo {nama_website}, saya ingin booking:\n\nVilla: {nama_villa}\nCheck-in: {tanggal_checkin}\nCheck-out: {tanggal_checkout} ({jumlah_malam} malam)\nJumlah tamu: {jumlah_tamu}\nEstimasi harga: {total_harga}\n\n{link_villa}\n\nMohon konfirmasi ketersediaannya. Terima kasih.',
  E'Hello {nama_website}, I would like to book:\n\nVilla: {nama_villa}\nCheck-in: {tanggal_checkin}\nCheck-out: {tanggal_checkout} ({jumlah_malam} nights)\nGuests: {jumlah_tamu}\nEstimated price: {total_harga}\n\n{link_villa}\n\nPlease confirm availability. Thank you.'
);
