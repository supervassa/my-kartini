-- =====================================================================
-- Penghitung pengunjung website. Hanya menyimpan jumlah kunjungan per hari
-- (tanpa IP, tanpa identitas, tanpa cookie). Tabel tidak bisa dibaca atau
-- ditulis langsung oleh anon/authenticated; semua lewat fungsi
-- catat_kunjungan() yang hanya mengembalikan angka agregat.
-- Zona waktu mengikuti Jakarta supaya "hari ini" sesuai waktu lokal.
-- =====================================================================

create table if not exists public.kunjungan_harian (
  tanggal date primary key,
  jumlah bigint not null default 0 check (jumlah >= 0)
);

alter table public.kunjungan_harian enable row level security;
revoke all on public.kunjungan_harian from anon, authenticated;

create or replace function public.catat_kunjungan()
returns table (total bigint, hari_ini bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  insert into public.kunjungan_harian as k (tanggal, jumlah)
  values (v_hari, 1)
  on conflict (tanggal) do update set jumlah = k.jumlah + 1;

  return query
  select
    coalesce((select sum(h.jumlah) from public.kunjungan_harian h), 0)::bigint,
    coalesce((select h.jumlah from public.kunjungan_harian h where h.tanggal = v_hari), 0)::bigint;
end
$$;

revoke all on function public.catat_kunjungan() from public;
grant execute on function public.catat_kunjungan() to anon, authenticated;
