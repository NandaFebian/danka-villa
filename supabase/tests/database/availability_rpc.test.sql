-- Uji RPC ubah status tanggal M3 (PRD v3, 9.5 & test minimum 9.7):
--   set_availability menolak non-staff; ALREADY_BOOKED muncul tanpa p_force;
--   restore_availability mengembalikan keadaan persis.
-- Jalankan: npm run test:db   (butuh Supabase lokal berjalan)
-- Semua data uji dibuat di dalam transaksi dan dibatalkan di akhir.

begin;
create extension if not exists pgtap with schema extensions;

select plan(45);

-- ---------------------------------------------------------------------------
-- Data uji
-- ---------------------------------------------------------------------------

delete from public.profiles;

insert into auth.users (id, email) values
  ('cccccccc-0000-4000-8000-000000000001', 'uji-owner@example.com'),
  ('cccccccc-0000-4000-8000-000000000002', 'uji-pegawai@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'uji-nonaktif@example.com'),
  ('cccccccc-0000-4000-8000-000000000004', 'uji-tanpa-profil@example.com');

insert into public.profiles (id, full_name, role, is_active) values
  ('cccccccc-0000-4000-8000-000000000001', 'Owner Uji', 'owner', true),
  ('cccccccc-0000-4000-8000-000000000002', 'Pegawai Uji', 'staff', true),
  ('cccccccc-0000-4000-8000-000000000003', 'Pegawai Nonaktif', 'staff', false);

delete from public.villas;
insert into public.villas (id, slug, name, capacity, base_price) values
  ('dddddddd-0000-4000-8000-000000000001', 'uji-a', 'Villa A', 4, 1000000),
  ('dddddddd-0000-4000-8000-000000000002', 'uji-b', 'Villa B', 4, 1000000);

create schema rpc_test;
grant usage on schema rpc_test to anon, authenticated;

-- Tanggal relatif terhadap hari ini, supaya selalu di dalam batas dashboard.
create function rpc_test.d(n integer) returns date
language sql stable as $$ select current_date + n $$;
grant execute on function rpc_test.d(integer) to anon, authenticated;

-- Masuk sebagai pengguna tertentu (meniru JWT yang dikirim PostgREST).
create function rpc_test.login_as(uid uuid) returns void
language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', uid::text, true),
         set_config('request.jwt.claims',
           json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Jalankan perintah dan kembalikan `detail` dari error-nya (null jika tidak error).
create function rpc_test.error_detail(cmd text) returns text
language plpgsql as $$
declare v text;
begin
  execute cmd;
  return null;
exception when others then
  get stacked diagnostics v = pg_exception_detail;
  return v;
end $$;
grant execute on function rpc_test.error_detail(text) to authenticated;

-- Keadaan kalender villa A (status + catatan + sumber), untuk dibandingkan persis.
create function rpc_test.snapshot() returns table (date date, status text, note text, source text)
language sql security definer as $$
  select a.date, a.status, n.note, n.source
    from public.availability a
    left join public.availability_notes n using (villa_id, date)
   where a.villa_id = 'dddddddd-0000-4000-8000-000000000001'
   order by a.date
$$;
grant execute on function rpc_test.snapshot() to authenticated;

-- Hasil set_availability terakhir, untuk dikirim ke restore_availability.
create table rpc_test.saved (k text primary key, v jsonb);
grant all on table rpc_test.saved to authenticated;

-- ---------------------------------------------------------------------------
-- Ditolak untuk selain pegawai/owner aktif
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(10)], 'booked')$$,
  '42501', null, 'anon tidak bisa memanggil set_availability');
select throws_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001', '[]'::jsonb)$$,
  '42501', null, 'anon tidak bisa memanggil restore_availability');
select throws_ok(
  $$select * from public.get_availability_notes('dddddddd-0000-4000-8000-000000000001', rpc_test.d(0), rpc_test.d(30))$$,
  '42501', null, 'anon tidak bisa membaca catatan lewat RPC');
reset role;

select rpc_test.login_as('cccccccc-0000-4000-8000-000000000003');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(10)], 'booked')$$,
  '42501', 'NOT_STAFF', 'pegawai nonaktif: set_availability ditolak');
select throws_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001',
      jsonb_build_array(jsonb_build_object('date', rpc_test.d(10), 'status', 'blocked')))$$,
  '42501', 'NOT_STAFF', 'pegawai nonaktif: restore_availability ditolak');
reset role;

select rpc_test.login_as('cccccccc-0000-4000-8000-000000000004');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(10)], 'blocked')$$,
  '42501', 'NOT_STAFF', 'pengguna tanpa profil: set_availability ditolak');
reset role;

select is((select count(*)::int from public.availability), 0, 'penolakan tidak mengubah kalender');
select is((select count(*)::int from public.availability_log), 0, 'penolakan tidak menulis log');

-- ---------------------------------------------------------------------------
-- Pegawai: ubah status rentang tanggal
-- ---------------------------------------------------------------------------
select rpc_test.login_as('cccccccc-0000-4000-8000-000000000002');

select is(
  public.set_availability('dddddddd-0000-4000-8000-000000000001',
    array[rpc_test.d(12), rpc_test.d(10), rpc_test.d(11), rpc_test.d(11)],
    'booked', '  Tamu: Budi  ', 'ota'),
  jsonb_build_array(
    jsonb_build_object('date', rpc_test.d(10), 'status', 'available', 'note', null, 'source', null),
    jsonb_build_object('date', rpc_test.d(11), 'status', 'available', 'note', null, 'source', null),
    jsonb_build_object('date', rpc_test.d(12), 'status', 'available', 'note', null, 'source', null)),
  'set_availability mengembalikan keadaan lama per tanggal (urut, tanpa duplikat)');

select results_eq(
  'select date, status, note, source from rpc_test.snapshot()',
  $$values (rpc_test.d(10), 'booked', 'Tamu: Budi', 'ota'),
           (rpc_test.d(11), 'booked', 'Tamu: Budi', 'ota'),
           (rpc_test.d(12), 'booked', 'Tamu: Budi', 'ota')$$,
  'tiga malam menjadi Sudah Dipesan dengan catatan & sumber');

select is(
  (select count(*)::int from public.availability where villa_id = 'dddddddd-0000-4000-8000-000000000002'),
  0, 'villa lain tidak ikut berubah');

select results_eq(
  $$select note, source, updated_by_name from public.get_availability_notes(
      'dddddddd-0000-4000-8000-000000000001', rpc_test.d(10), rpc_test.d(10))$$,
  $$values ('Tamu: Budi'::text, 'ota'::text, 'Pegawai Uji'::text)$$,
  'detail catatan menampilkan siapa yang terakhir mengubah');

-- ALREADY_BOOKED tanpa p_force.
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001',
      array[rpc_test.d(11), rpc_test.d(13)], 'booked')$$,
  'P0001', 'ALREADY_BOOKED', 'menimpa Sudah Dipesan tanpa p_force: ALREADY_BOOKED');
select is(
  rpc_test.error_detail($$select public.set_availability('dddddddd-0000-4000-8000-000000000001',
      array[rpc_test.d(9), rpc_test.d(11), rpc_test.d(12)], 'booked')$$)::jsonb,
  jsonb_build_array(rpc_test.d(11), rpc_test.d(12)),
  'ALREADY_BOOKED menyebut daftar tanggal yang sudah dipesan');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(12)], 'available')$$,
  'P0001', 'ALREADY_BOOKED', 'mengubah Sudah Dipesan menjadi Tersedia juga butuh konfirmasi kedua');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(12)], 'blocked')$$,
  'P0001', 'ALREADY_BOOKED', 'mengubah Sudah Dipesan menjadi Tidak Tersedia juga butuh konfirmasi kedua');
reset role;
select is((select count(*)::int from public.availability_log), 3,
  'ALREADY_BOOKED tidak mengubah apa pun (log tetap 3)');
select rpc_test.login_as('cccccccc-0000-4000-8000-000000000002');
select is((select count(*)::int from rpc_test.snapshot() where date = rpc_test.d(13)), 0,
  'ALREADY_BOOKED tidak menyimpan tanggal lain dalam pilihan');

-- Dengan p_force: tersimpan; hanya tanggal yang berubah yang dicatat.
insert into rpc_test.saved values ('force',
  public.set_availability('dddddddd-0000-4000-8000-000000000001',
    array[rpc_test.d(12), rpc_test.d(13)], 'booked', 'Tamu: Sari', 'direct', true));
select is((select v from rpc_test.saved where k = 'force'),
  jsonb_build_array(
    jsonb_build_object('date', rpc_test.d(12), 'status', 'booked', 'note', 'Tamu: Budi', 'source', 'ota'),
    jsonb_build_object('date', rpc_test.d(13), 'status', 'available', 'note', null, 'source', null)),
  'dengan p_force: keadaan lama termasuk catatan & sumber lama');
select results_eq(
  'select date, status, note, source from rpc_test.snapshot() where date >= rpc_test.d(12)',
  $$values (rpc_test.d(12), 'booked', 'Tamu: Sari', 'direct'),
           (rpc_test.d(13), 'booked', 'Tamu: Sari', 'direct')$$,
  'dengan p_force: tersimpan');
reset role;

select results_eq(
  $$select date, old_status, new_status, action, changed_by from public.availability_log order by id$$,
  $$values (rpc_test.d(10), 'available', 'booked', 'set', 'cccccccc-0000-4000-8000-000000000002'::uuid),
           (rpc_test.d(11), 'available', 'booked', 'set', 'cccccccc-0000-4000-8000-000000000002'::uuid),
           (rpc_test.d(12), 'available', 'booked', 'set', 'cccccccc-0000-4000-8000-000000000002'::uuid),
           (rpc_test.d(13), 'available', 'booked', 'set', 'cccccccc-0000-4000-8000-000000000002'::uuid)$$,
  'log: satu baris per tanggal yang statusnya benar-benar berubah, dengan pengubahnya');

-- ---------------------------------------------------------------------------
-- Batalkan: restore_availability mengembalikan keadaan persis
-- ---------------------------------------------------------------------------
select rpc_test.login_as('cccccccc-0000-4000-8000-000000000002');

select lives_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001',
      (select v from rpc_test.saved where k = 'force'))$$,
  'restore_availability berjalan');
select results_eq(
  'select date, status, note, source from rpc_test.snapshot()',
  $$values (rpc_test.d(10), 'booked', 'Tamu: Budi', 'ota'),
           (rpc_test.d(11), 'booked', 'Tamu: Budi', 'ota'),
           (rpc_test.d(12), 'booked', 'Tamu: Budi', 'ota')$$,
  'Batalkan: status, catatan, dan sumber kembali persis; tanggal baru kembali Tersedia');

-- Keadaan awal campuran, lalu ubah ke Tersedia dan kembalikan.
select public.set_availability('dddddddd-0000-4000-8000-000000000001',
  array[rpc_test.d(20)], 'blocked', 'Renovasi');
select public.set_availability('dddddddd-0000-4000-8000-000000000001',
  array[rpc_test.d(21)], 'blocked');
create temp table before_mixed as select * from rpc_test.snapshot();
grant select on before_mixed to authenticated;

insert into rpc_test.saved values ('mixed',
  public.set_availability('dddddddd-0000-4000-8000-000000000001',
    array[rpc_test.d(10), rpc_test.d(11), rpc_test.d(19), rpc_test.d(20), rpc_test.d(21)],
    'available', null, null, true));
select is((select count(*)::int from rpc_test.snapshot()
            where date in (rpc_test.d(10), rpc_test.d(11), rpc_test.d(19), rpc_test.d(20), rpc_test.d(21))),
  0, 'Tersedia: baris dihapus');
select is((select count(*)::int from public.availability_notes
            where date in (rpc_test.d(10), rpc_test.d(11), rpc_test.d(20))),
  0, 'Tersedia: catatan ikut terhapus');

select lives_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001',
      (select v from rpc_test.saved where k = 'mixed'))$$,
  'restore setelah Tersedia berjalan');
select results_eq(
  'select * from rpc_test.snapshot()',
  'select * from before_mixed',
  'Batalkan dari keadaan campuran (Sudah Dipesan+catatan, Tidak Tersedia+catatan, Tidak Tersedia, Tersedia) kembali persis');

-- Ubah ke Tidak Tersedia: sumber hilang, catatan tetap; Batalkan mengembalikan sumber.
insert into rpc_test.saved values ('blocked',
  public.set_availability('dddddddd-0000-4000-8000-000000000001',
    array[rpc_test.d(10)], 'blocked', null, 'ota', true));
select results_eq(
  'select status, note, source from rpc_test.snapshot() where date = rpc_test.d(10)',
  $$values ('blocked'::text, 'Tamu: Budi'::text, null::text)$$,
  'Tidak Tersedia: sumber booking dihapus, catatan tetap, sumber yang dikirim diabaikan');
select public.restore_availability('dddddddd-0000-4000-8000-000000000001',
  (select v from rpc_test.saved where k = 'blocked'));
select results_eq(
  'select * from rpc_test.snapshot()',
  'select * from before_mixed',
  'Batalkan dari Tidak Tersedia kembali persis');
reset role;

-- Undo yang benar-benar mengubah status: 1 (force) + 4 (mixed) + 1 (blocked).
select is(
  (select count(*)::int from public.availability_log where action = 'undo'),
  6, 'log undo: satu baris per tanggal yang statusnya dikembalikan');
select is(
  (select count(*)::int from public.availability_log where action = 'undo'
     and changed_by = 'cccccccc-0000-4000-8000-000000000002'),
  (select count(*)::int from public.availability_log where action = 'undo'),
  'log undo mencatat siapa yang membatalkan');

-- ---------------------------------------------------------------------------
-- Validasi & batas tanggal
-- ---------------------------------------------------------------------------
select rpc_test.login_as('cccccccc-0000-4000-8000-000000000002');

select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(10)], 'held')$$,
  '22023', 'INVALID_STATUS', 'status tidak dikenal ditolak');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(30)], 'booked', null, 'airbnb')$$,
  '22023', 'INVALID_SOURCE', 'sumber tidak dikenal ditolak');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', '{}'::date[], 'booked')$$,
  '22023', 'INVALID_DATES', 'tanpa tanggal ditolak');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[current_date + interval '26 months']::date[], 'blocked')$$,
  '22023', 'DATE_OUT_OF_RANGE', 'lebih dari 24 bulan ke depan ditolak');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[current_date - interval '3 months']::date[], 'blocked')$$,
  '22023', 'DATE_OUT_OF_RANGE', 'sebelum bulan lalu ditolak');
select lives_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001',
      array[date_trunc('month', current_date - interval '1 month')::date], 'blocked')$$,
  'awal bulan lalu masih boleh diubah (agar ringkasan akurat)');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000001', array[rpc_test.d(30)], 'booked', repeat('x', 501))$$,
  '22023', 'NOTE_TOO_LONG', 'catatan lebih dari 500 karakter ditolak');
select throws_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-0000000000ff', array[rpc_test.d(30)], 'booked')$$,
  'P0002', 'VILLA_NOT_FOUND', 'villa tidak dikenal ditolak');
select throws_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001', '{"date":"x"}'::jsonb)$$,
  '22023', 'INVALID_CHANGES', 'restore: bukan array ditolak');
select throws_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001',
      '[{"date":"bukan-tanggal","status":"booked"}]'::jsonb)$$,
  '22023', 'INVALID_CHANGES', 'restore: tanggal tidak valid ditolak');
select throws_ok(
  $$select public.restore_availability('dddddddd-0000-4000-8000-000000000001',
      jsonb_build_array(jsonb_build_object('date', rpc_test.d(40), 'status', 'available', 'note', 'x')))$$,
  '22023', 'INVALID_CHANGES', 'restore: catatan pada Tersedia ditolak');
select throws_ok(
  $$select public.dashboard_date_in_range(current_date)$$,
  '42501', null, 'helper batas tanggal tidak bisa dipanggil langsung');
select throws_ok(
  $$insert into public.availability (villa_id, date, status) values ('dddddddd-0000-4000-8000-000000000001', rpc_test.d(50), 'booked')$$,
  '42501', null, 'tulis langsung ke availability tetap ditolak');
reset role;

-- Owner juga bisa mengubah status.
select rpc_test.login_as('cccccccc-0000-4000-8000-000000000001');
select lives_ok(
  $$select public.set_availability('dddddddd-0000-4000-8000-000000000002', array[rpc_test.d(5)], 'blocked')$$,
  'owner bisa mengubah status');
reset role;

select * from finish();
rollback;
