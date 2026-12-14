-- M3: ubah status tanggal dari dashboard (PRD v3, 9.5 "Ganti status di dashboard").
--
-- Semua tulis ke `availability`, `availability_notes`, dan `availability_log`
-- hanya lewat fungsi di bawah (migrasi M2 tidak memberi hak tulis langsung).
-- Fungsi `security definer` dengan `search_path` kosong; semuanya memeriksa
-- `is_staff()` sendiri (profil aktif, peran owner/staff).
--
-- Kode error (dibaca dashboard, lihat src/lib/calendar/errors.ts):
--   NOT_STAFF          42501  pemanggil bukan pegawai/owner aktif
--   ALREADY_BOOKED     P0001  ada tanggal yang sudah Sudah Dipesan; `detail` = JSON array tanggal
--   VILLA_NOT_FOUND    P0002
--   INVALID_STATUS     22023
--   INVALID_SOURCE     22023
--   INVALID_DATES      22023
--   DATE_OUT_OF_RANGE  22023
--   NOTE_TOO_LONG      22023
--   INVALID_CHANGES    22023

-- ---------------------------------------------------------------------------
-- Helper internal
-- ---------------------------------------------------------------------------

-- Batas tanggal yang boleh diubah dari dashboard (9.5 "Batas kalender"):
-- mulai awal bulan lalu sampai akhir bulan ke-24 ke depan.
-- Dashboard menghitung batas persis di zona waktu villa (VILLA_TIMEZONE).
-- Database tidak tahu env itu, jadi di sini dihitung dari tanggal UTC dengan
-- kelonggaran satu hari di kedua sisi; hanya pagar pengaman, bukan aturan utama.
create function public.dashboard_date_in_range(p_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_date >= (date_trunc('month', current_date - 1) - interval '1 month')::date
     and p_date <= (date_trunc('month', current_date + 1) + interval '25 months' - interval '1 day')::date;
$$;

revoke execute on function public.dashboard_date_in_range(date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- set_availability
-- ---------------------------------------------------------------------------

create function public.set_availability(
  p_villa_id uuid,
  p_dates    date[],
  p_status   text,
  p_note     text    default null,
  p_source   text    default null,
  p_force    boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_dates  date[];
  v_note   text := nullif(btrim(p_note), '');
  v_source text := nullif(btrim(p_source), '');
  v_booked jsonb;
  v_old    jsonb;
begin
  -- 1. Hanya pegawai/owner aktif.
  if not public.is_staff() then
    raise exception using errcode = '42501', message = 'NOT_STAFF';
  end if;

  if p_status is null or p_status not in ('available', 'booked', 'blocked') then
    raise exception using errcode = '22023', message = 'INVALID_STATUS';
  end if;

  if v_source is not null and v_source not in ('direct', 'ota', 'other') then
    raise exception using errcode = '22023', message = 'INVALID_SOURCE';
  end if;
  -- Sumber hanya untuk Sudah Dipesan (9.3).
  if p_status <> 'booked' then
    v_source := null;
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception using errcode = '22023', message = 'NOTE_TOO_LONG';
  end if;

  select coalesce(array_agg(distinct d order by d), '{}')
    into v_dates
    from unnest(p_dates) as d
   where d is not null;

  if cardinality(v_dates) = 0 or cardinality(v_dates) > 800 then
    raise exception using errcode = '22023', message = 'INVALID_DATES';
  end if;

  if exists (select 1 from unnest(v_dates) d where not public.dashboard_date_in_range(d)) then
    raise exception using errcode = '22023', message = 'DATE_OUT_OF_RANGE';
  end if;

  if not exists (select 1 from public.villas where id = p_villa_id) then
    raise exception using errcode = 'P0002', message = 'VILLA_NOT_FOUND';
  end if;

  -- Satu perubahan per villa pada satu waktu, supaya dua pegawai yang menyimpan
  -- bersamaan tidak saling menimpa tanpa peringatan.
  perform pg_advisory_xact_lock(hashtextextended('availability:' || p_villa_id::text, 0));

  -- 2. Menimpa tanggal yang sudah Sudah Dipesan butuh konfirmasi kedua.
  --    (Berlaku untuk status tujuan apa pun, lihat DECISIONS.md M3.)
  if not coalesce(p_force, false) then
    select jsonb_agg(to_jsonb(a.date) order by a.date)
      into v_booked
      from public.availability a
     where a.villa_id = p_villa_id
       and a.date = any (v_dates)
       and a.status = 'booked';

    if v_booked is not null then
      raise exception using
        errcode = 'P0001',
        message = 'ALREADY_BOOKED',
        detail  = v_booked::text,
        hint    = 'Panggil ulang dengan p_force = true setelah pengguna setuju.';
    end if;
  end if;

  -- 5. (dihitung sebelum mengubah) keadaan lama per tanggal.
  select jsonb_agg(
           jsonb_build_object(
             'date',   d,
             'status', coalesce(a.status, 'available'),
             'note',   n.note,
             'source', n.source
           ) order by d)
    into v_old
    from unnest(v_dates) as d
    left join public.availability a
           on a.villa_id = p_villa_id and a.date = d
    left join public.availability_notes n
           on n.villa_id = p_villa_id and n.date = d;

  -- 3. Terapkan status baru.
  if p_status = 'available' then
    -- Tanggal tanpa baris = Tersedia. Catatan ikut terhapus (on delete cascade).
    delete from public.availability
     where villa_id = p_villa_id
       and date = any (v_dates);
  else
    insert into public.availability (villa_id, date, status, updated_at)
    select p_villa_id, d, p_status, now()
      from unnest(v_dates) as d
    on conflict (villa_id, date) do update
       set status = excluded.status,
           updated_at = excluded.updated_at
     where public.availability.status is distinct from excluded.status;

    if p_status = 'blocked' then
      -- Sumber booking tidak berlaku lagi untuk Tidak Tersedia; catatan tetap.
      update public.availability_notes
         set source = null,
             updated_by = v_uid,
             updated_at = now()
       where villa_id = p_villa_id
         and date = any (v_dates)
         and source is not null;

      delete from public.availability_notes
       where villa_id = p_villa_id
         and date = any (v_dates)
         and note is null
         and source is null;
    end if;

    if v_note is not null or v_source is not null then
      insert into public.availability_notes (villa_id, date, note, source, updated_by, updated_at)
      select p_villa_id, d, v_note, v_source, v_uid, now()
        from unnest(v_dates) as d
      on conflict (villa_id, date) do update
         set note = excluded.note,
             source = excluded.source,
             updated_by = excluded.updated_by,
             updated_at = excluded.updated_at;
    end if;
  end if;

  -- 4. Satu baris log per tanggal yang statusnya benar-benar berubah.
  insert into public.availability_log (villa_id, date, old_status, new_status, action, changed_by)
  select p_villa_id, (o->>'date')::date, o->>'status', p_status, 'set', v_uid
    from jsonb_array_elements(v_old) as o
   where o->>'status' <> p_status;

  return v_old;
end;
$$;

revoke execute on function public.set_availability(uuid, date[], text, text, text, boolean)
  from public, anon;
grant execute on function public.set_availability(uuid, date[], text, text, text, boolean)
  to authenticated;

-- ---------------------------------------------------------------------------
-- restore_availability (tombol Batalkan)
-- ---------------------------------------------------------------------------

-- Menerima hasil set_availability dan mengembalikan setiap tanggal persis ke
-- status, catatan, dan sumber lamanya. Log ditulis dengan action = 'undo'.
create function public.restore_availability(p_villa_id uuid, p_changes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_item    jsonb;
  v_date    date;
  v_status  text;
  v_note    text;
  v_source  text;
  v_current text;
begin
  if not public.is_staff() then
    raise exception using errcode = '42501', message = 'NOT_STAFF';
  end if;

  if p_changes is null
     or jsonb_typeof(p_changes) <> 'array'
     or jsonb_array_length(p_changes) = 0
     or jsonb_array_length(p_changes) > 800 then
    raise exception using errcode = '22023', message = 'INVALID_CHANGES';
  end if;

  if not exists (select 1 from public.villas where id = p_villa_id) then
    raise exception using errcode = 'P0002', message = 'VILLA_NOT_FOUND';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('availability:' || p_villa_id::text, 0));

  for v_item in select value from jsonb_array_elements(p_changes)
  loop
    begin
      v_date   := (v_item->>'date')::date;
      v_status := v_item->>'status';
      v_note   := nullif(v_item->>'note', '');
      v_source := nullif(v_item->>'source', '');
    exception when others then
      raise exception using errcode = '22023', message = 'INVALID_CHANGES';
    end;

    if v_date is null
       or v_status is null
       or v_status not in ('available', 'booked', 'blocked')
       or (v_source is not null and (v_source not in ('direct', 'ota', 'other') or v_status <> 'booked'))
       or (v_note is not null and char_length(v_note) > 500)
       or (v_status = 'available' and (v_note is not null or v_source is not null)) then
      raise exception using errcode = '22023', message = 'INVALID_CHANGES';
    end if;

    if not public.dashboard_date_in_range(v_date) then
      raise exception using errcode = '22023', message = 'DATE_OUT_OF_RANGE';
    end if;

    select coalesce(
             (select a.status from public.availability a
               where a.villa_id = p_villa_id and a.date = v_date),
             'available')
      into v_current;

    if v_status = 'available' then
      delete from public.availability
       where villa_id = p_villa_id and date = v_date;
    else
      insert into public.availability (villa_id, date, status, updated_at)
      values (p_villa_id, v_date, v_status, now())
      on conflict (villa_id, date) do update
         set status = excluded.status,
             updated_at = excluded.updated_at
       where public.availability.status is distinct from excluded.status;

      if v_note is not null or v_source is not null then
        insert into public.availability_notes (villa_id, date, note, source, updated_by, updated_at)
        values (p_villa_id, v_date, v_note, v_source, v_uid, now())
        on conflict (villa_id, date) do update
           set note = excluded.note,
               source = excluded.source,
               updated_by = excluded.updated_by,
               updated_at = excluded.updated_at
         where public.availability_notes.note is distinct from excluded.note
            or public.availability_notes.source is distinct from excluded.source;
      else
        delete from public.availability_notes
         where villa_id = p_villa_id and date = v_date;
      end if;
    end if;

    if v_current <> v_status then
      insert into public.availability_log (villa_id, date, old_status, new_status, action, changed_by)
      values (p_villa_id, v_date, v_current, v_status, 'undo', v_uid);
    end if;
  end loop;
end;
$$;

revoke execute on function public.restore_availability(uuid, jsonb) from public, anon;
grant execute on function public.restore_availability(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- get_availability_notes (detail catatan di dashboard)
-- ---------------------------------------------------------------------------

-- Catatan, sumber, dan siapa yang terakhir mengubah untuk satu villa dalam
-- rentang tanggal. Lewat fungsi karena pegawai hanya boleh membaca profilnya
-- sendiri (9.4), padahal nama pengubah terakhir perlu ditampilkan (9.6).
-- Hanya mengembalikan nama, bukan data profil lain.
create function public.get_availability_notes(p_villa_id uuid, p_from date, p_to date)
returns table (
  date            date,
  note            text,
  source          text,
  updated_at      timestamptz,
  updated_by_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception using errcode = '42501', message = 'NOT_STAFF';
  end if;

  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception using errcode = '22023', message = 'INVALID_DATES';
  end if;

  return query
    select n.date, n.note, n.source, n.updated_at, p.full_name
      from public.availability_notes n
      left join public.profiles p on p.id = n.updated_by
     where n.villa_id = p_villa_id
       and n.date between p_from and p_to
     order by n.date;
end;
$$;

revoke execute on function public.get_availability_notes(uuid, date, date) from public, anon;
grant execute on function public.get_availability_notes(uuid, date, date) to authenticated;
