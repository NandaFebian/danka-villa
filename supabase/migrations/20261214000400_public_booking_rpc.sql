-- M4: RPC untuk halaman publik (PRD v3, 9.5 & 4.2).
--
-- Tamu tidak pernah login, jadi kedua fungsi boleh dipanggil `anon`.
-- Keduanya `security definer` dengan `search_path` kosong dan hanya bekerja
-- untuk villa aktif.
--
-- Kode error:
--   INVALID_LANG       22023  bahasa bukan 'id' atau 'en'
--   INVALID_HAS_DATES  22023  p_has_dates kosong
--   VILLA_NOT_FOUND    P0002  villa tidak ada atau nonaktif

-- ---------------------------------------------------------------------------
-- log_wa_click: catat satu klik tombol "Booking via WhatsApp" (B-04, 7.1).
-- Tanpa data pribadi: hanya villa, bahasa, sudah pilih tanggal atau belum.
-- p_villa_id = null untuk tombol WhatsApp mengambang (umum).
-- ---------------------------------------------------------------------------

create function public.log_wa_click(
  p_villa_id  uuid,
  p_lang      text,
  p_has_dates boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_lang is null or p_lang not in ('id', 'en') then
    raise exception 'INVALID_LANG' using errcode = '22023';
  end if;

  if p_has_dates is null then
    raise exception 'INVALID_HAS_DATES' using errcode = '22023';
  end if;

  if p_villa_id is not null and not exists (
    select 1 from public.villas v where v.id = p_villa_id and v.is_active
  ) then
    raise exception 'VILLA_NOT_FOUND' using errcode = 'P0002';
  end if;

  insert into public.wa_clicks (villa_id, lang, has_dates)
  values (p_villa_id, p_lang, p_has_dates);
end;
$$;

revoke execute on function public.log_wa_click(uuid, text, boolean) from public;
grant execute on function public.log_wa_click(uuid, text, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- get_villa_last_updated: waktu perubahan status terakhir satu villa (B-06),
-- diambil dari `availability_log`. Tabel log hanya boleh dibaca owner (9.4),
-- jadi fungsi ini hanya mengembalikan satu waktu, tanpa isi log.
-- Null jika villa nonaktif/tidak ada atau belum pernah diubah.
-- ---------------------------------------------------------------------------

create function public.get_villa_last_updated(p_villa_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(l.changed_at)
    from public.availability_log l
    join public.villas v on v.id = l.villa_id
   where l.villa_id = p_villa_id
     and v.is_active;
$$;

revoke execute on function public.get_villa_last_updated(uuid) from public;
grant execute on function public.get_villa_last_updated(uuid) to anon, authenticated;
