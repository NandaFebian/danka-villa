-- M5: menu owner (PRD v3, 4.4, 9.2 & 9.7).
--
-- 1. Bucket Storage `villa-photos` untuk foto villa + policy: siapa pun boleh
--    melihat foto (bucket publik), hanya owner aktif yang boleh mengunggah,
--    mengganti, dan menghapus.
-- 2. RPC `get_monthly_summary`: ringkasan per villa per bulan untuk halaman
--    /dashboard/ringkasan (malam Sudah Dipesan per sumber + klik WhatsApp).
--
-- Tabel villa, foto, tarif musiman, pengaturan, dan profil sudah bisa ditulis
-- owner lewat RLS (migrasi M2). Akun pegawai dibuat/di-reset/dinonaktifkan
-- lewat Server Action dengan service role key (hanya di server).
--
-- Kode error:
--   NOT_OWNER         42501  pemanggil bukan owner aktif
--   INVALID_MONTH     22023  bulan kosong
--   INVALID_TIMEZONE  22023  nama zona waktu tidak dikenal

-- ---------------------------------------------------------------------------
-- 1. Storage: foto villa
-- ---------------------------------------------------------------------------

-- Foto dikompres di browser (WebP, atau JPEG jika browser tidak bisa membuat
-- WebP) sebelum diunggah, jadi batas 2 MB cukup longgar.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('villa-photos', 'villa-photos', true, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Bucket publik: foto dibuka lewat URL publik tanpa policy baca. Policy baca
-- di bawah hanya untuk owner (dibutuhkan Storage saat menghapus/menimpa file).
create policy "villa-photos: owner baca"
  on storage.objects for select to authenticated
  using (bucket_id = 'villa-photos' and (select public.is_owner()));

create policy "villa-photos: owner unggah"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'villa-photos' and (select public.is_owner()));

create policy "villa-photos: owner ubah"
  on storage.objects for update to authenticated
  using (bucket_id = 'villa-photos' and (select public.is_owner()))
  with check (bucket_id = 'villa-photos' and (select public.is_owner()));

create policy "villa-photos: owner hapus"
  on storage.objects for delete to authenticated
  using (bucket_id = 'villa-photos' and (select public.is_owner()));

-- ---------------------------------------------------------------------------
-- 2. Ringkasan bulanan (/dashboard/ringkasan)
-- ---------------------------------------------------------------------------
-- Satu baris per villa (termasuk villa nonaktif), ditambah satu baris dengan
-- villa_id = null untuk klik tombol WhatsApp mengambang (umum).
--
-- * Malam Sudah Dipesan = baris `availability` berstatus booked yang tanggalnya
--   ada di bulan itu (tanggal = malam, 9.5), dikelompokkan per sumber di
--   `availability_notes`. Tanpa catatan/sumber = "Tanpa sumber".
-- * Klik WhatsApp = baris `wa_clicks` yang `created_at`-nya jatuh di bulan itu
--   menurut zona waktu villa (`p_tz`, dari env VILLA_TIMEZONE di aplikasi).
--
-- `security invoker`: data dibaca dengan hak owner sendiri (RLS tetap berlaku).

create function public.get_monthly_summary(
  p_month date,
  p_tz    text default 'Asia/Makassar'
)
returns table (
  villa_id             uuid,
  villa_name           text,
  is_active            boolean,
  booked_nights        int,
  nights_direct        int,
  nights_ota           int,
  nights_other         int,
  nights_no_source     int,
  wa_clicks            int,
  wa_clicks_with_dates int
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_start date;
  v_end   date;
  v_t0    timestamptz;
  v_t1    timestamptz;
begin
  if not public.is_owner() then
    raise exception 'NOT_OWNER' using errcode = '42501';
  end if;
  if p_month is null then
    raise exception 'INVALID_MONTH' using errcode = '22023';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'INVALID_TIMEZONE' using errcode = '22023';
  end if;

  v_start := date_trunc('month', p_month)::date;
  v_end   := (v_start + interval '1 month')::date;
  -- Awal & akhir bulan sebagai waktu lokal villa.
  v_t0 := v_start::timestamp at time zone p_tz;
  v_t1 := v_end::timestamp at time zone p_tz;

  return query
  with nights as (
    select
      a.villa_id,
      count(*)::int                                            as booked,
      (count(*) filter (where n.source = 'direct'))::int       as direct,
      (count(*) filter (where n.source = 'ota'))::int          as ota,
      (count(*) filter (where n.source = 'other'))::int        as other,
      (count(*) filter (where n.source is null))::int          as no_source
    from public.availability a
    left join public.availability_notes n
      on n.villa_id = a.villa_id and n.date = a.date
    where a.status = 'booked' and a.date >= v_start and a.date < v_end
    group by a.villa_id
  ),
  clicks as (
    select
      c.villa_id,
      count(*)::int                                   as total,
      (count(*) filter (where c.has_dates))::int      as with_dates
    from public.wa_clicks c
    where c.created_at >= v_t0 and c.created_at < v_t1
    group by c.villa_id
  )
  select * from (
    select
      v.id,
      v.name,
      v.is_active,
      coalesce(n.booked, 0),
      coalesce(n.direct, 0),
      coalesce(n.ota, 0),
      coalesce(n.other, 0),
      coalesce(n.no_source, 0),
      coalesce(c.total, 0),
      coalesce(c.with_dates, 0)
    from public.villas v
    left join nights n on n.villa_id = v.id
    left join clicks c on c.villa_id = v.id
    order by v.sort_order, v.name
  ) per_villa
  union all
  select
    null::uuid, null::text, null::boolean, 0, 0, 0, 0, 0,
    coalesce((select c.total from clicks c where c.villa_id is null), 0),
    coalesce((select c.with_dates from clicks c where c.villa_id is null), 0);
end;
$$;

revoke execute on function public.get_monthly_summary(date, text) from public, anon;
grant execute on function public.get_monthly_summary(date, text) to authenticated;
