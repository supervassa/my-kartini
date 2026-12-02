-- =====================================================================
-- Daftar staf publik: admin dan pengajar aktif, untuk halaman
-- Sumber Daya Manusia. Anonim boleh melihat, tetapi hanya nama, peran, dan
-- mata pelajaran (untuk pengajar). Email, nomor HP, NIK, dan data lain tidak ikut.
-- Tabel users tetap tertutup untuk anonim (RLS), jadi akses lewat fungsi ini.
-- =====================================================================

create or replace function public.daftar_staf_publik()
returns table (nama text, role text, mapel text[])
language sql stable security definer set search_path = public as $$
  select
    u.nama,
    u.role,
    case when u.role = 'pengajar' then coalesce((
      select array_agg(distinct s.nama order by s.nama)
      from public.pengajar_mapel pm
      join public.subjects s on s.id = pm.mapel_id
      where pm.pengajar_id = u.id
    ), '{}'::text[]) end
  from public.users u
  where u.role in ('admin', 'pengajar')
    and u.status_aktif is true
  order by case u.role when 'admin' then 1 else 2 end, u.nama
$$;

revoke all on function public.daftar_staf_publik() from public;
grant execute on function public.daftar_staf_publik() to anon, authenticated;
