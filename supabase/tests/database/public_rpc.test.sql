-- Uji RPC halaman publik M4 (PRD v3, 9.5 & 9.7):
--   log_wa_click bisa dipanggil tamu (anon) dan mencatat klik;
--   menolak villa nonaktif dan bahasa tidak valid;
--   get_villa_last_updated hanya memberi satu waktu, bukan isi log.
-- Jalankan: npm run test:db   (butuh Supabase lokal berjalan)
-- Semua data uji dibuat di dalam transaksi dan dibatalkan di akhir.

begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

delete from public.wa_clicks;
delete from public.villas;
insert into public.villas (id, slug, name, capacity, base_price, is_active) values
  ('eeeeeeee-0000-4000-8000-000000000001', 'uji-aktif', 'Villa Aktif', 4, 1000000, true),
  ('eeeeeeee-0000-4000-8000-000000000002', 'uji-nonaktif', 'Villa Nonaktif', 4, 1000000, false);

insert into public.availability_log (villa_id, date, old_status, new_status, changed_at) values
  ('eeeeeeee-0000-4000-8000-000000000001', current_date + 3, 'available', 'booked', '2026-12-01 10:00+08'),
  ('eeeeeeee-0000-4000-8000-000000000001', current_date + 4, 'available', 'blocked', '2026-12-02 10:00+08'),
  ('eeeeeeee-0000-4000-8000-000000000002', current_date + 3, 'available', 'booked', '2026-12-03 10:00+08');

-- ---------------------------------------------------------------------------
-- Sebagai tamu (anon)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select lives_ok(
  $$select public.log_wa_click('eeeeeeee-0000-4000-8000-000000000001', 'id', true)$$,
  'anon bisa mencatat klik villa dengan tanggal');
select lives_ok(
  $$select public.log_wa_click('eeeeeeee-0000-4000-8000-000000000001', 'en', false)$$,
  'anon bisa mencatat klik villa tanpa tanggal');
select lives_ok(
  $$select public.log_wa_click(null, 'id', false)$$,
  'anon bisa mencatat klik tombol mengambang (tanpa villa)');
select throws_ok(
  $$select public.log_wa_click('eeeeeeee-0000-4000-8000-000000000002', 'id', true)$$,
  'P0002', 'VILLA_NOT_FOUND', 'villa nonaktif ditolak');
select throws_ok(
  $$select public.log_wa_click('eeeeeeee-0000-4000-8000-000000000001', 'fr', true)$$,
  '22023', 'INVALID_LANG', 'bahasa selain id/en ditolak');
select throws_ok(
  $$select public.log_wa_click('eeeeeeee-0000-4000-8000-000000000001', 'id', null)$$,
  '22023', 'INVALID_HAS_DATES', 'has_dates wajib diisi');
select throws_ok(
  $$insert into public.wa_clicks (villa_id, lang, has_dates) values (null, 'id', true)$$,
  '42501', null, 'anon tidak bisa menulis langsung ke wa_clicks');
select throws_ok(
  $$select count(*) from public.wa_clicks$$,
  '42501', null, 'anon tidak bisa membaca wa_clicks');

select is(
  public.get_villa_last_updated('eeeeeeee-0000-4000-8000-000000000001'),
  '2026-12-02 10:00+08'::timestamptz,
  'waktu perubahan terakhir villa aktif');
select is(
  public.get_villa_last_updated('eeeeeeee-0000-4000-8000-000000000002'),
  null::timestamptz,
  'villa nonaktif tidak memberi waktu');
select throws_ok(
  $$select count(*) from public.availability_log$$,
  '42501', null, 'anon tetap tidak bisa membaca availability_log');
reset role;

-- ---------------------------------------------------------------------------
-- Hasil di tabel
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from public.wa_clicks), 3, 'tiga klik tercatat');
select results_eq(
  $$select villa_id, lang, has_dates from public.wa_clicks order by id$$,
  $$values ('eeeeeeee-0000-4000-8000-000000000001'::uuid, 'id'::text, true),
           ('eeeeeeee-0000-4000-8000-000000000001'::uuid, 'en'::text, false),
           (null::uuid, 'id'::text, false)$$,
  'isi klik sesuai (tanpa data pribadi)');
select is(
  (select prosecdef from pg_proc where proname = 'log_wa_click'), true,
  'log_wa_click berjalan sebagai security definer');

select * from finish();
rollback;
