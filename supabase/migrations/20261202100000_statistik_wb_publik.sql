-- =====================================================================
-- Statistik publik: jumlah warga belajar (WB) aktif per paket.
-- Dipakai di landing page (anonim boleh melihat). Tabel users tidak bisa
-- dibaca anon (RLS), jadi akses lewat fungsi yang hanya mengembalikan angka
-- agregat. Tidak ada data pribadi (nama, NIK, email) yang ikut keluar.
-- "Aktif" = role 'wb' dengan status_wb 'AKTIF'.
-- =====================================================================

create or replace function public.jumlah_wb_aktif_per_paket()
returns table (paket text, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select p.kode, count(u.id)
  from public.paket p
  left join public.users u
    on u.paket = p.kode
   and u.role = 'wb'
   and u.status_wb = 'AKTIF'
  group by p.kode, p.urutan
  order by p.urutan
$$;

revoke all on function public.jumlah_wb_aktif_per_paket() from public;
grant execute on function public.jumlah_wb_aktif_per_paket() to anon, authenticated;
