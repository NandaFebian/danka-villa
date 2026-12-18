-- Data awal untuk pengembangan lokal (PRD 9.7 M1, 9.8), dipakai `db:reset`.
-- Isi: 4 villa (3 unit Danka & Dankalih, teks dari dankavilla.id), 1 baris pengaturan.
-- Akun owner & pegawai TIDAK dibuat di sini karena butuh password;
-- jalankan `npm run seed:users` (lihat README).
-- Harga, kapasitas, dan jumlah kamar mandi Dankalih masih SEMENTARA: tunggu
-- konfirmasi owner, lalu ubah lewat dashboard (lihat images/IMPORT-NOTES.md).
-- Danka punya 3 unit identik; masing-masing villa sendiri (kalender sendiri).
-- Unit 2 dan 3 disalin dari unit 1 di bawah.

insert into public.villas
  (id, slug, name, description_id, description_en, rules_id, rules_en,
   capacity, bedrooms, bathrooms, amenities, amenities_en, base_price, weekend_price, min_nights,
   maps_url, is_active, sort_order)
values
  ('da000001-0000-4000-8000-000000000001', 'villa-danka', 'Danka Romantic Villa 1',
   E'Danka Villa adalah villa tropis modern bernuansa Bali dengan interior kayu yang sederhana dan elegan, kamar mandi semi-terbuka, serta ruang hijau. Kami mulai menyambut tamu sejak akhir Februari 2020. Tersedia 3 unit identik bertipe One Bedroom Private Pool Villa.\n\nTerletak di kawasan pinggiran yang tenang di pesisir timur Sanur, Danka Villa hanya 30 menit berkendara dari Bandara Ngurah Rai dan 7 menit berjalan kaki ke Pantai Semawang. Di sekitarnya ada banyak kafe dan restoran yang menyajikan beragam masakan Indonesia dan Barat.',
   E'Danka Villa is a modern tropical villa with a Balinese concept, designed with simple, elegant wooden interiors, a semi-outdoor bathroom and green spaces. We began welcoming guests at the end of February 2020. There are 3 identical One Bedroom Private Pool Villa units.\n\nLocated in a suburban area on the east coast of Sanur, Danka Villa is just a 30-minute drive from Ngurah Rai Airport and a 7-minute walk from Semawang Beach, surrounded by cafés and restaurants serving a variety of Indonesian and Western food.',
   null, null,
   2, 1, 1,
   array[
     'Kolam renang pribadi (panjang 5 m, lebar 2,5 m, kedalaman 1,5 m)',
     'Wi-Fi gratis',
     'Tempat tidur king size',
     'Brankas (safety deposit box)',
     'TV LCD 43 inci dengan saluran internasional',
     'AC',
     'Stopkontak di samping tempat tidur',
     'Kamar mandi semi-terbuka dengan bathtub',
     'Jubah mandi',
     'Setrika dan papan setrika (atas permintaan)',
     'Ruang tamu',
     'Dek kolam dengan kursi santai',
     'Dapur kecil dengan kompor dan peralatan masak',
     'Peralatan makan',
     'Area makan dengan meja dan kursi',
     'Microwave',
     'Minibar',
     'Ketel listrik',
     'Staf 24 jam'
   ],
   array[
     'Private pool (5 m long, 2.5 m wide, 1.5 m deep)',
     'Free Wi-Fi',
     'King-size bed',
     'Safety deposit box',
     '43-inch LCD TV with international channels',
     'Air conditioning',
     'Bedside power outlet',
     'Semi-outdoor bathroom with bathtub',
     'Bathrobe',
     'Iron and ironing board (on request)',
     'Living room',
     'Pool deck with sun loungers',
     'Kitchenette with stove and utensils',
     'Cutlery',
     'Dining area with table and chairs',
     'Microwave',
     'Minibar',
     'Electric kettle',
     '24-hour staff'
   ],
   1000000, 1200000, 1,
   'https://www.google.com/maps/search/?api=1&query=Danka+Villa+Sanur', true, 1),

  ('da000002-0000-4000-8000-000000000002', 'villa-dankalih', 'Dankalih Family Villa',
   E'Villa tiga kamar tidur dengan kolam renang pribadi, bergaya modern minimalis, lengkap dengan perabot, dan dikelilingi taman hijau mungil. Cocok untuk keluarga yang ingin berlibur di Bali!\n\nBerlokasi di Sanur, villa ini hanya 10 menit berkendara ke pantai dan 30 menit dari Bandara Internasional Ngurah Rai. Lingkungannya yang tenang membuat Dankalih Villa nyaman untuk menginap lama. Kami melayani sewa harian, mingguan, dan bulanan.',
   E'A three-bedroom villa with a private pool, designed in a modern minimalist style, fully furnished and surrounded by a small green garden. Perfect for families who want to spend a holiday in Bali!\n\nLocated in Sanur, the villa is only a 10-minute drive from the beach and 30 minutes from Ngurah Rai International Airport. Its quiet neighbourhood makes Dankalih Villa a good place for longer stays. We offer daily, weekly and monthly stays.',
   null, null,
   6, 3, 3,
   array[
     'Kolam renang pribadi (panjang 5,5 m, lebar 2,5 m, kedalaman 1,5 m)',
     'Wi-Fi gratis',
     'Tempat tidur king size',
     'Brankas (hanya di kamar utama)',
     'TV LCD 43 inci dengan saluran internasional',
     'AC',
     'Stopkontak di samping tempat tidur',
     'Kamar mandi dengan shower',
     'Jubah mandi',
     'Setrika dan papan setrika (atas permintaan)',
     'Rak jemuran lipat',
     'Ruang keluarga dengan sofa',
     'Kulkas dengan freezer',
     'Dapur kecil dengan kompor dan peralatan masak',
     'Peralatan makan',
     'Dispenser air (panas & dingin)',
     'Microwave',
     'Rice cooker',
     'Ketel listrik',
     'Staf 24 jam'
   ],
   array[
     'Private pool (5.5 m long, 2.5 m wide, 1.5 m deep)',
     'Free Wi-Fi',
     'King-size bed',
     'Safety deposit box (master bedroom only)',
     '43-inch LCD TV with international channels',
     'Air conditioning',
     'Bedside power outlet',
     'Bathroom with shower',
     'Bathrobe',
     'Iron and ironing board (on request)',
     'Folding clothes rack',
     'Living room with sofa',
     'Refrigerator with freezer',
     'Kitchenette with stove and utensils',
     'Cutlery',
     'Water dispenser (hot & cold)',
     'Microwave',
     'Rice cooker',
     'Electric kettle',
     '24-hour staff'
   ],
   2500000, 3000000, 1,
   'https://www.google.com/maps/search/?api=1&query=Dankalih+Villa+Sanur', true, 4);

insert into public.villas
  (id, slug, name, description_id, description_en, rules_id, rules_en,
   capacity, bedrooms, bathrooms, amenities, amenities_en, base_price, weekend_price, min_nights,
   maps_url, is_active, sort_order)
select u.id, u.slug, u.name, v.description_id, v.description_en, v.rules_id, v.rules_en,
       v.capacity, v.bedrooms, v.bathrooms, v.amenities, v.amenities_en, v.base_price,
       v.weekend_price, v.min_nights, v.maps_url, v.is_active, u.sort_order
from public.villas v
cross join (values
  ('da000003-0000-4000-8000-000000000003'::uuid, 'villa-danka-2', 'Danka Romantic Villa 2', 2),
  ('da000004-0000-4000-8000-000000000004'::uuid, 'villa-danka-3', 'Danka Romantic Villa 3', 3)
) as u(id, slug, name, sort_order)
where v.slug = 'villa-danka';

insert into public.settings (id, site_name, whatsapp_number, template_id, template_en)
values (
  1,
  'Danka Villa',
  '6281237049075',
  E'Halo {nama_website}, saya ingin booking:\n\nVilla: {nama_villa}\nCheck-in: {tanggal_checkin}\nCheck-out: {tanggal_checkout} ({jumlah_malam} malam)\nJumlah tamu: {jumlah_tamu}\nEstimasi harga: {total_harga}\n\n{link_villa}\n\nMohon konfirmasi ketersediaannya. Terima kasih.',
  E'Hello {nama_website}, I would like to book:\n\nVilla: {nama_villa}\nCheck-in: {tanggal_checkin}\nCheck-out: {tanggal_checkout} ({jumlah_malam} nights)\nGuests: {jumlah_tamu}\nEstimated price: {total_harga}\n\n{link_villa}\n\nPlease confirm availability. Thank you.'
);
