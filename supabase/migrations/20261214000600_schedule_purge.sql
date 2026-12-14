-- M6 (PRD v3, 6.3 & 9.7): jadwalkan purge_old_notes() bulanan dengan pg_cron.
-- Catatan berisi data pribadi dikosongkan 12 bulan setelah tanggal menginap.
-- Jadwal: tanggal 1 tiap bulan pukul 03:00 UTC (11:00 WITA).

create extension if not exists pg_cron;

-- Aman dijalankan ulang: hapus job lama dengan nama yang sama lebih dulu.
do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'purge-old-notes';
  perform cron.schedule('purge-old-notes', '0 3 1 * *', 'select public.purge_old_notes()');
end;
$$;

-- Perbaikan: Supabase memberi hak EXECUTE fungsi baru ke anon & authenticated
-- lewat default privileges, jadi `revoke ... from public` di M1 belum cukup.
-- Fungsi ini hanya untuk job terjadwal (postgres) dan service role.
revoke execute on function public.purge_old_notes() from anon, authenticated;
