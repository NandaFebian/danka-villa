-- Uji M6 (PRD v3, 6.3): catatan lama dikosongkan dan job pg_cron terjadwal.
-- Jalankan: npm run test:db   (butuh Supabase lokal berjalan)
-- Semua data uji dibuat di dalam transaksi dan dibatalkan di akhir.

begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- Job terjadwal
select is(
  (select count(*)::int from cron.job where jobname = 'purge-old-notes'),
  1,
  'tepat satu job purge-old-notes'
);
select is(
  (select schedule from cron.job where jobname = 'purge-old-notes'),
  '0 3 1 * *',
  'job berjalan bulanan (tanggal 1, 03:00 UTC)'
);
select is(
  (select command from cron.job where jobname = 'purge-old-notes'),
  'select public.purge_old_notes()',
  'job memanggil purge_old_notes()'
);

-- Data uji
delete from public.availability_notes;
delete from public.villas;
insert into public.villas (id, slug, name, capacity, base_price) values
  ('dddddddd-0000-4000-8000-000000000001', 'villa-purge', 'Villa Purge', 4, 1000000);

insert into public.availability (villa_id, date, status) values
  ('dddddddd-0000-4000-8000-000000000001', (current_date - interval '13 months')::date, 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', (current_date - interval '12 months' - interval '1 day')::date, 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', (current_date - interval '11 months')::date, 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', (current_date + 10), 'booked');

insert into public.availability_notes (villa_id, date, note) values
  ('dddddddd-0000-4000-8000-000000000001', (current_date - interval '13 months')::date, 'Tamu lama'),
  ('dddddddd-0000-4000-8000-000000000001', (current_date - interval '12 months' - interval '1 day')::date, 'Tamu batas'),
  ('dddddddd-0000-4000-8000-000000000001', (current_date - interval '11 months')::date, 'Tamu baru'),
  ('dddddddd-0000-4000-8000-000000000001', (current_date + 10), 'Tamu mendatang');

select is(public.purge_old_notes(), 2, 'dua catatan lebih dari 12 bulan dikosongkan');
select is(
  (select count(*)::int from public.availability_notes where note is null),
  2,
  'catatan lama kini kosong'
);
select is(
  (select array_agg(note order by date) from public.availability_notes where note is not null),
  array['Tamu baru', 'Tamu mendatang'],
  'catatan 12 bulan terakhir dan mendatang tetap ada'
);
select is(public.purge_old_notes(), 0, 'dijalankan ulang tidak mengubah apa pun');

-- Hanya job/service role yang boleh memanggil.
set local role anon;
select throws_ok('select public.purge_old_notes()', '42501', null, 'anon tidak bisa memanggil purge');
reset role;
set local role authenticated;
select throws_ok('select public.purge_old_notes()', '42501', null, 'pengguna login tidak bisa memanggil purge');
reset role;

select * from finish();
rollback;
