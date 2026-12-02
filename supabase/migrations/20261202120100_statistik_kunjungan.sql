-- =====================================================================
-- Baca total kunjungan tanpa menambah hitungan. Dipakai saat halaman dibuka
-- lagi dalam sesi yang sama (kunjungan sudah tercatat di sesi itu).
-- Hanya mengembalikan angka agregat.
-- =====================================================================

create or replace function public.statistik_kunjungan()
returns table (total bigint, hari_ini bigint)
language sql stable security definer set search_path = public as $$
  select
    coalesce(sum(h.jumlah), 0)::bigint,
    coalesce(sum(h.jumlah) filter (
      where h.tanggal = (now() at time zone 'Asia/Jakarta')::date
    ), 0)::bigint
  from public.kunjungan_harian h
$$;

revoke all on function public.statistik_kunjungan() from public;
grant execute on function public.statistik_kunjungan() to anon, authenticated;
