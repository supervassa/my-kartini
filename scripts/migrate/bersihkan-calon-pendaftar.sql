-- =====================================================================
-- Bersihkan calon pendaftar WB (sekali jalan, jalankan setelah cek daftarnya).
--
-- DIHAPUS: pendaftaran yang bukan DIAKTIFKAN dan batas bayarnya sudah lewat
--          (status MENUNGGU_PEMBAYARAN dengan deadline_at < sekarang, atau KEDALUWARSA),
--          beserta profil calon_wb dan akun login-nya.
-- TIDAK DISENTUH: WB yang sudah DIAKTIFKAN, dan calon yang masih dalam batas bayar.
--
-- Cara jalan (contoh, lokal):
--   docker exec -i supabase_db_pkbm-kartini psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
--     < scripts/migrate/bersihkan-calon-pendaftar.sql
-- Untuk cloud: jalankan di SQL Editor Supabase setelah impor selesai, dengan pengecekan
-- hitungan di bawah dulu. Akun login dihapus langsung di auth.users.
-- =====================================================================

begin;

create temp table tgt on commit drop as
  select id from public.registrations
  where status <> 'DIAKTIFKAN'
    and not (status = 'MENUNGGU_PEMBAYARAN' and deadline_at >= now());

-- id users hasil impor (uid Firebase) tidak sama dengan auth.users.id; hubungkan lewat auth_id.
create temp table tgt_auth on commit drop as
  select auth_id from public.users
  where role = 'calon_wb' and id in (select id from tgt) and auth_id is not null;

-- Cek hitungan sebelum menghapus (lihat di output psql).
select count(*) as calon_dihapus from tgt;
select count(*) as akun_login_dihapus from tgt_auth;

delete from public.registrations where id in (select id from tgt);
delete from public.users where id in (select id from tgt) and role = 'calon_wb';
delete from auth.users where id in (select auth_id from tgt_auth);

select count(*) as sisa_registrations from public.registrations;

commit;
