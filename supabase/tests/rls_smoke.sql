-- =====================================================================
-- Uji RLS + trigger guard. Jalankan sebagai postgres (superuser) di database
-- UJI, bukan produksi. Urutan tes penting: beberapa tes mengubah data untuk
-- tes berikutnya.
--
-- Hasil: baris "PASS" / "FAIL" di output NOTICE.
-- =====================================================================

create or replace function public._t(label text, actor uuid, q text, expect text)
returns void language plpgsql as $fn$
declare
  n bigint := 0;
  err text := null;
  pass boolean;
  role_name text := case when actor is null then 'anon' else 'authenticated' end;
begin
  begin
    execute format('set local role %I', role_name);
    perform set_config('request.jwt.claim.sub', coalesce(actor::text, ''), true);
    perform set_config('request.jwt.claim.role', role_name, true);
    if lower(left(ltrim(q), 6)) = 'select' then
      execute 'select count(*) from (' || q || ') as s' into n;
    else
      execute q;
      get diagnostics n = row_count;
    end if;
  exception when others then
    err := sqlerrm;
  end;
  execute 'reset role';

  if expect = 'ok' then
    pass := err is null;
  elsif expect = 'fail' then
    pass := err is not null;
  else
    pass := err is null and expect = 'count=' || n;
  end if;

  raise notice '% % | harapan=% | hasil=% %',
    case when pass then 'PASS' else 'FAIL' end,
    label, expect,
    case when err is null then 'n=' || n else 'error' end,
    coalesce('(' || err || ')', '');
end $fn$;

-- ---------------------------------------------------------------------
-- Seed (postgres, melewati RLS & guard)
-- ---------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'super@test.local'),
  ('00000000-0000-4000-8000-000000000002', 'admin@test.local'),
  ('00000000-0000-4000-8000-000000000003', 'peng@test.local'),
  ('00000000-0000-4000-8000-000000000004', 'wb1@test.local'),
  ('00000000-0000-4000-8000-000000000005', 'wb2@test.local'),
  ('00000000-0000-4000-8000-000000000006', 'calon@test.local');

-- user migrasi: id = UID Firebase lama, auth_id = auth.users.id
insert into public.users (id, auth_id, role, kd_role, nama, email, status_aktif, username) values
  ('fbSuper', '00000000-0000-4000-8000-000000000001', 'superadmin', 99, 'Super Admin', 'super@test.local', true, 'super'),
  ('fbAdmin', '00000000-0000-4000-8000-000000000002', 'admin', 11, 'Admin Satu', 'admin@test.local', true, 'admin1'),
  ('fbPeng',  '00000000-0000-4000-8000-000000000003', 'pengajar', 33, 'Pengajar Satu', 'peng@test.local', true, null);
insert into public.users (id, auth_id, role, kd_role, nama, email, status_wb, nomor_induk, nik, paket) values
  ('fbWb1', '00000000-0000-4000-8000-000000000004', 'wb', 22, 'WB Satu', 'wb1@test.local', 'AKTIF', '20260001', '3271000000000001', 'Paket A'),
  ('fbWb2', '00000000-0000-4000-8000-000000000005', 'wb', 22, 'WB Dua',  'wb2@test.local', 'AKTIF', '20260002', '3271000000000002', 'Paket B');

insert into public.subjects (id, nama, paket) values ('mapelMtk', 'Matematika', 'Paket A');
insert into public.schedules (id, nama_mapel, hari, jam_mulai, jam_selesai, pengajar, paket)
  values ('jadMtk', 'Matematika', 'Senin', '08:00', '09:00', 'Pengajar Satu', 'Paket A');
insert into public.class_sessions
  (id, schedule_id, nama_mapel, paket, hari, tanggal, durasi_menit, pengajar_id, pengajar_nama,
   lokasi_lat, lokasi_lng, foto_base64, started_at)
values
  ('jadMtk_2026-11-23', 'jadMtk', 'Matematika', 'Paket A', 'Senin', '2026-11-23', 60,
   'fbPeng', 'Pengajar Satu', -8.3062, 113.6872, 'foto', now()),
  ('jadMtk_2026-11-01', 'jadMtk', 'Matematika', 'Paket A', 'Minggu', '2026-11-01', 60,
   'fbPeng', 'Pengajar Satu', -8.3062, 113.6872, 'foto', now() - interval '2 hours');
insert into public.invoices (id, wb_id, nama, keterangan, jumlah, jatuh_tempo, status) values
  ('inv1', 'fbWb1', 'WB Satu', 'SPP Nov', 150000, '2026-12-10', 'BELUM_LUNAS'),
  ('inv2', 'fbWb2', 'WB Dua',  'SPP Nov', 150000, '2026-12-10', 'BELUM_LUNAS');
insert into public.news (id, title, deskripsi, tipe_media, media_type, media_base64, author)
  values ('news1', 'Judul', 'Isi berita', 'gambar', 'upload', 'abc', 'Admin Satu');
insert into public.audit_logs (id, action, module, target_id, target_type, performed_by, occurred_at)
  values ('log1', 'LOGIN', 'AUTH', 'fbAdmin', 'USER', 'fbAdmin', now());

-- ---------------------------------------------------------------------
-- Tes
-- ---------------------------------------------------------------------
\echo '== publik / anon =='
select public._t('anon baca berita', null, $q$select * from public.news$q$, 'count=1');
select public._t('anon baca profil ditolak (0)', null, $q$select * from public.users$q$, 'count=0');
select public._t('anon tulis berita ditolak', null,
  $q$insert into public.news (id, title, deskripsi, tipe_media, media_type, media_base64, author)
     values ('x', 't', 'd', 'gambar', 'upload', 'b', 'a')$q$, 'fail');

\echo '== WB (fbWb1) =='
select public._t('wb1 baca profil sendiri', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.users$q$, 'count=1');
select public._t('wb1 baca profil wb2 (0)', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.users where id = 'fbWb2'$q$, 'count=0');
select public._t('wb1 ubah no_hp sendiri', '00000000-0000-4000-8000-000000000004',
  $q$update public.users set no_hp = '0812' where id = 'fbWb1'$q$, 'ok');
select public._t('wb1 ubah nik sendiri ditolak', '00000000-0000-4000-8000-000000000004',
  $q$update public.users set nik = '999' where id = 'fbWb1'$q$, 'fail');
select public._t('wb1 ubah role sendiri ditolak', '00000000-0000-4000-8000-000000000004',
  $q$update public.users set role = 'admin', kd_role = 11 where id = 'fbWb1'$q$, 'fail');
select public._t('wb1 ubah profil wb2 (0 baris)', '00000000-0000-4000-8000-000000000004',
  $q$update public.users set no_hp = '1' where id = 'fbWb2'$q$, 'count=0');
select public._t('wb1 baca presensi kosong', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.presensi$q$, 'count=0');
select public._t('wb1 baca tagihan sendiri', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.invoices$q$, 'count=1');
select public._t('wb1 tambah tagihan ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.invoices (id, wb_id, nama, keterangan, jumlah, jatuh_tempo, status)
     values ('x1', 'fbWb1', 'a', 'b', 1, '2026-12-01', 'LUNAS')$q$, 'fail');
select public._t('wb1 baca audit ditolak (0)', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.audit_logs$q$, 'count=0');
select public._t('wb1 tambah mapel ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.subjects (id, nama, paket) values ('mapelX', 'X', 'Paket A')$q$, 'fail');

\echo '== presensi WB =='
select public._t('wb1 check-in sesi aktif di area', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.presensi (id, wb_id, nama, status, tanggal, recorded_by, session_id, nama_mapel,
       lokasi_lat, lokasi_lng, foto_base64, mode)
     values ('pr1', 'fbWb1', 'WB Satu', 'Hadir', '2026-11-23', 'fbWb1', 'jadMtk_2026-11-23', 'Matematika',
       -8.3062, 113.6872, 'foto', 'luring')$q$, 'ok');
select public._t('wb1 check-in di luar area ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.presensi (id, wb_id, nama, status, tanggal, recorded_by, session_id, nama_mapel,
       lokasi_lat, lokasi_lng, foto_base64, mode)
     values ('pr2', 'fbWb1', 'WB Satu', 'Hadir', '2026-11-23', 'fbWb1', 'jadMtk_2026-11-23', 'Matematika',
       -8.0, 113.6872, 'foto', 'luring')$q$, 'fail');
select public._t('wb1 check-in sesi kedaluwarsa ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.presensi (id, wb_id, nama, status, tanggal, recorded_by, session_id, nama_mapel,
       lokasi_lat, lokasi_lng, foto_base64, mode)
     values ('pr3', 'fbWb1', 'WB Satu', 'Hadir', '2026-11-01', 'fbWb1', 'jadMtk_2026-11-01', 'Matematika',
       -8.3062, 113.6872, 'foto', 'luring')$q$, 'fail');
select public._t('wb1 check-in atas nama wb2 ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.presensi (id, wb_id, nama, status, tanggal, recorded_by, session_id, nama_mapel,
       lokasi_lat, lokasi_lng, foto_base64, mode)
     values ('pr4', 'fbWb2', 'WB Dua', 'Hadir', '2026-11-23', 'fbWb1', 'jadMtk_2026-11-23', 'Matematika',
       -8.3062, 113.6872, 'foto', 'luring')$q$, 'fail');
select public._t('wb1 hapus presensi ditolak (0)', '00000000-0000-4000-8000-000000000004',
  $q$delete from public.presensi where id = 'pr1'$q$, 'count=0');

\echo '== Pengajar (fbPeng) =='
select public._t('peng lihat presensi sesinya', '00000000-0000-4000-8000-000000000003',
  $q$select * from public.presensi$q$, 'count=1');
select public._t('peng tandai Alpa di sesi sendiri', '00000000-0000-4000-8000-000000000003',
  $q$insert into public.presensi (id, wb_id, nama, status, tanggal, recorded_by, session_id, nama_mapel)
     values ('pr5', 'fbWb2', 'WB Dua', 'Alpa', '2026-11-23', 'fbPeng', 'jadMtk_2026-11-23', 'Matematika')$q$, 'ok');
select public._t('peng buat sesi atas nama orang lain ditolak', '00000000-0000-4000-8000-000000000003',
  $q$insert into public.class_sessions (id, schedule_id, nama_mapel, paket, hari, tanggal, durasi_menit,
       pengajar_id, pengajar_nama, lokasi_lat, lokasi_lng, foto_base64, started_at)
     values ('jadMtk_2026-11-30', 'jadMtk', 'Matematika', 'Paket A', 'Senin', '2026-11-30', 60,
       'fbWb1', 'Pengajar Satu', -8.3062, 113.6872, 'foto', now())$q$, 'fail');
select public._t('peng buat sesi sendiri', '00000000-0000-4000-8000-000000000003',
  $q$insert into public.class_sessions (id, schedule_id, nama_mapel, paket, hari, tanggal, durasi_menit,
       pengajar_id, pengajar_nama, lokasi_lat, lokasi_lng, foto_base64, started_at)
     values ('jadMtk_2026-11-24', 'jadMtk', 'Matematika', 'Paket A', 'Selasa', '2026-11-24', 60,
       'fbPeng', 'Pengajar Satu', -8.3062, 113.6872, 'foto', now())$q$, 'ok');
select public._t('peng stop sesi sendiri', '00000000-0000-4000-8000-000000000003',
  $q$update public.class_sessions set stopped_at = now() where id = 'jadMtk_2026-11-24'$q$, 'ok');
select public._t('peng stop ulang ditolak', '00000000-0000-4000-8000-000000000003',
  $q$update public.class_sessions set stopped_at = now() where id = 'jadMtk_2026-11-24'$q$, 'fail');
select public._t('peng ubah durasi ditolak', '00000000-0000-4000-8000-000000000003',
  $q$update public.class_sessions set durasi_menit = 120 where id = 'jadMtk_2026-11-23'$q$, 'fail');
select public._t('peng baca WB (2)', '00000000-0000-4000-8000-000000000003',
  $q$select * from public.users where role = 'wb'$q$, 'count=2');
select public._t('peng baca admin (0)', '00000000-0000-4000-8000-000000000003',
  $q$select * from public.users where role = 'admin'$q$, 'count=0');
select public._t('peng baca foto WB', '00000000-0000-4000-8000-000000000003',
  $q$select * from public.wb_photos$q$, 'count=0');

\echo '== Admin (fbAdmin) =='
select public._t('admin baca semua presensi (2)', '00000000-0000-4000-8000-000000000002',
  $q$select * from public.presensi$q$, 'count=2');
select public._t('admin catat presensi manual Izin', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.presensi (id, wb_id, nama, status, tanggal, recorded_by)
     values ('pr6', 'fbWb1', 'WB Satu', 'Izin', '2026-11-20', 'fbAdmin')$q$, 'ok');
select public._t('admin ubah nama WB', '00000000-0000-4000-8000-000000000002',
  $q$update public.users set nama = 'WB Satu Edit' where id = 'fbWb1'$q$, 'ok');
select public._t('admin ubah role WB ditolak', '00000000-0000-4000-8000-000000000002',
  $q$update public.users set role = 'pengajar', kd_role = 33 where id = 'fbWb1'$q$, 'fail');
select public._t('admin tambah WB tanpa nomor induk ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.users (id, role, kd_role, nama, email, status_wb)
     values ('fbWb3', 'wb', 22, 'WB Tiga', 'wb3@test.local', 'AKTIF')$q$, 'fail');
select public._t('admin tambah WB dengan nomor induk', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.users (id, role, kd_role, nama, email, status_wb, nomor_induk)
     values ('fbWb3', 'wb', 22, 'WB Tiga', 'wb3@test.local', 'AKTIF', '20260003')$q$, 'ok');
select public._t('admin nonaktifkan superadmin ditolak', '00000000-0000-4000-8000-000000000002',
  $q$update public.users set status_aktif = false where id = 'fbSuper'$q$, 'fail');
select public._t('admin buat admin baru ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.users (id, role, kd_role, nama, email, status_aktif)
     values ('fbAdmin2', 'admin', 11, 'Admin Dua', 'admin2@test.local', true)$q$, 'fail');
select public._t('admin broadcast ke WB', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.notifications (id, category, title, body, audiences, created_by, created_by_name, created_by_role)
     values ('nt1', 'broadcast', 'Info', 'Libur', array['wb'], 'fbAdmin', 'Admin Satu', 'admin')$q$, 'ok');
select public._t('admin broadcast ke admin ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.notifications (id, category, title, body, audiences, created_by, created_by_name, created_by_role)
     values ('nt2', 'broadcast', 'Info', 'Rahasia', array['admin'], 'fbAdmin', 'Admin Satu', 'admin')$q$, 'fail');
select public._t('admin hapus audit (0)', '00000000-0000-4000-8000-000000000002',
  $q$delete from public.audit_logs where id = 'log1'$q$, 'count=0');
select public._t('admin ubah berita author ditolak', '00000000-0000-4000-8000-000000000002',
  $q$update public.news set author = 'Lain' where id = 'news1'$q$, 'fail');
select public._t('admin ubah isi berita', '00000000-0000-4000-8000-000000000002',
  $q$update public.news set title = 'Judul Baru' where id = 'news1'$q$, 'ok');
select public._t('admin tambah mapel', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.subjects (id, nama, paket) values ('mapelBio', 'Biologi', 'Paket A')$q$, 'ok');
select public._t('admin tugas link non-http ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.tugas (id, mapel_id, mapel_nama, paket, judul, link_file, author)
     values ('tgs0', 'mapelMtk', 'Matematika', 'Paket A', 'Tugas', 'ftp://x', 'Admin Satu')$q$, 'fail');
select public._t('admin tugas link https', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.tugas (id, mapel_id, mapel_nama, paket, judul, link_file, author)
     values ('tgs1', 'mapelMtk', 'Matematika', 'Paket A', 'Tugas', 'https://drive.google.com/x', 'Admin Satu')$q$, 'ok');
select public._t('admin antre email', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.mail_outbox (to_email, subject, html) values ('wb1@test.local', 'Tes', '<p>Halo</p>')$q$, 'ok');
select public._t('admin baca antrean email (0)', '00000000-0000-4000-8000-000000000002',
  $q$select * from public.mail_outbox$q$, 'count=0');
select public._t('admin lihat tagihan semua (2)', '00000000-0000-4000-8000-000000000002',
  $q$select * from public.invoices$q$, 'count=2');
select public._t('admin tambah tagihan', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.invoices (id, wb_id, nama, keterangan, jumlah, jatuh_tempo, status)
     values ('inv3', 'fbWb1', 'WB Satu', 'SPP Des', 150000, '2027-01-10', 'BELUM_LUNAS')$q$, 'ok');
select public._t('admin ubah status tagihan', '00000000-0000-4000-8000-000000000002',
  $q$update public.invoices set status = 'LUNAS' where id = 'inv3'$q$, 'ok');
select public._t('admin ubah created_at tagihan ditolak', '00000000-0000-4000-8000-000000000002',
  $q$update public.invoices set created_at = now() - interval '1 year' where id = 'inv3'$q$, 'fail');
select public._t('admin simpan foto WB lain', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.wb_photos (user_id, base64) values ('fbWb2', 'abc')$q$, 'ok');

\echo '== Superadmin (fbSuper) =='
select public._t('super baca audit (1)', '00000000-0000-4000-8000-000000000001',
  $q$select * from public.audit_logs$q$, 'count=1');
select public._t('super ubah role admin jadi superadmin', '00000000-0000-4000-8000-000000000001',
  $q$update public.users set role = 'superadmin', kd_role = 99 where id = 'fbAdmin'$q$, 'ok');
select public._t('super ubah role sendiri ditolak', '00000000-0000-4000-8000-000000000001',
  $q$update public.users set role = 'admin', kd_role = 11 where id = 'fbSuper'$q$, 'fail');
select public._t('super kembalikan admin', '00000000-0000-4000-8000-000000000001',
  $q$update public.users set role = 'admin', kd_role = 11 where id = 'fbAdmin'$q$, 'ok');
select public._t('super nonaktifkan admin', '00000000-0000-4000-8000-000000000001',
  $q$update public.users set status_aktif = false where id = 'fbAdmin'$q$, 'ok');
select public._t('super aktifkan admin lagi', '00000000-0000-4000-8000-000000000001',
  $q$update public.users set status_aktif = true where id = 'fbAdmin'$q$, 'ok');
select public._t('super ubah audit (0 baris, RLS)', '00000000-0000-4000-8000-000000000001',
  $q$update public.audit_logs set action = 'LOGOUT' where id = 'log1'$q$, 'count=0');

\echo '== Calon WB (uuid 006) =='
select public._t('calon buat profil sendiri', '00000000-0000-4000-8000-000000000006',
  $q$insert into public.users (id, auth_id, role, kd_role, nama, email, status_aktif, registration_id)
     values ('00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000006',
       'calon_wb', 21, 'Calon Satu', 'calon@test.local', true, '00000000-0000-4000-8000-000000000006')$q$, 'ok');
select public._t('calon daftar', '00000000-0000-4000-8000-000000000006',
  $q$insert into public.registrations (id, status, nama_lengkap, email, no_hp, nik, nisn, tempat_lahir,
       tanggal_lahir, jenis_kelamin, alamat, deadline_at)
     values ('00000000-0000-4000-8000-000000000006', 'MENUNGGU_PEMBAYARAN', 'Calon Satu', 'calon@test.local',
       '0812', '3271000000000009', '', 'Jember', '2000-01-01', 'L', 'Jl. Test', now() + interval '48 hours')$q$, 'ok');
select public._t('calon daftar atas nama WB lain ditolak', '00000000-0000-4000-8000-000000000006',
  $q$insert into public.registrations (id, status, nama_lengkap, email, no_hp, nik, tempat_lahir,
       tanggal_lahir, jenis_kelamin, alamat, deadline_at)
     values ('fbWb1', 'MENUNGGU_PEMBAYARAN', 'X', 'x@test.local', '0812', '1', 'J', '2000-01-01', 'L', 'J', now() + interval '1 day')$q$, 'fail');
select public._t('calon unggah bukti bayar', '00000000-0000-4000-8000-000000000006',
  $q$update public.registrations set status = 'MENUNGGU_VERIFIKASI', payment_proof = '{"base64":"abc"}'::jsonb
     where id = '00000000-0000-4000-8000-000000000006'$q$, 'ok');
select public._t('calon langsung LUNAS ditolak', '00000000-0000-4000-8000-000000000006',
  $q$update public.registrations set status = 'LUNAS' where id = '00000000-0000-4000-8000-000000000006'$q$, 'fail');
select public._t('admin verifikasi pembayaran', '00000000-0000-4000-8000-000000000002',
  $q$update public.registrations set status = 'LUNAS', payment_verified_by = 'fbAdmin', payment_verified_at = now()
     where id = '00000000-0000-4000-8000-000000000006'$q$, 'ok');
select public._t('calon lengkapi profil', '00000000-0000-4000-8000-000000000006',
  $q$update public.registrations set nama_wali = 'Wali', no_hp_wali = '0813', program = 'Paket A',
       dokumen = '{"pasFoto":{"base64":"x"}}'::jsonb, profile_completed_at = now()
     where id = '00000000-0000-4000-8000-000000000006'$q$, 'ok');
select public._t('admin aktifkan pendaftaran', '00000000-0000-4000-8000-000000000002',
  $q$update public.registrations set status = 'DIAKTIFKAN', activated_by = 'fbAdmin', activated_at = now()
     where id = '00000000-0000-4000-8000-000000000006'$q$, 'ok');
select public._t('calon ubah setelah aktif ditolak', '00000000-0000-4000-8000-000000000006',
  $q$update public.registrations set nama_wali = 'Lain' where id = '00000000-0000-4000-8000-000000000006'$q$, 'fail');
select public._t('admin jadikan calon WB', '00000000-0000-4000-8000-000000000002',
  $q$update public.users set role = 'wb', kd_role = 22, status_aktif = null, status_wb = 'AKTIF',
       nomor_induk = '20260009', paket = 'Paket A'
     where id = '00000000-0000-4000-8000-000000000006'$q$, 'ok');
select public._t('calon (sekarang WB) baca profil sendiri', '00000000-0000-4000-8000-000000000006',
  $q$select * from public.users$q$, 'count=1');
select public._t('calon (WB) ubah nama sendiri', '00000000-0000-4000-8000-000000000006',
  $q$update public.users set nama = 'Calon Satu Baru' where id = '00000000-0000-4000-8000-000000000006'$q$, 'ok');

\echo '== Notifikasi, baca, audit, foto =='
select public._t('wb1 lihat notifikasi (1)', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.notifications$q$, 'count=1');
select public._t('wb1 tandai dilihat sendiri', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.notification_reads (user_id, last_seen_at) values ('fbWb1', now())$q$, 'ok');
select public._t('wb1 tandai dilihat untuk wb2 ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.notification_reads (user_id, last_seen_at) values ('fbWb2', now())$q$, 'fail');
select public._t('wb1 simpan foto sendiri', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.wb_photos (user_id, base64) values ('fbWb1', 'abc')$q$, 'ok');
select public._t('wb1 simpan foto wb2 ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.wb_photos (user_id, base64) values ('fbWb2', 'abc')$q$, 'fail');
select public._t('wb1 antre email ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.mail_outbox (to_email, subject, html) values ('x@test.local', 'a', 'b')$q$, 'fail');
select public._t('wb1 catat audit sendiri', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.audit_logs (id, action, module, target_id, target_type, performed_by, occurred_at)
     values ('log2', 'LOGIN', 'AUTH', 'fbWb1', 'USER', 'fbWb1', now())$q$, 'ok');
select public._t('wb1 catat audit atas nama admin ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.audit_logs (id, action, module, target_id, target_type, performed_by, occurred_at)
     values ('log3', 'LOGIN', 'AUTH', 'fbAdmin', 'USER', 'fbAdmin', now())$q$, 'fail');

\echo '== wb_secrets (terenkripsi, hanya service role) =='
insert into public.wb_secrets (user_id, ciphertext, key_version) values ('fbWb1', 'Y2lwaGVydGV4dA==', 1);
select public._t('wb1 baca wb_secrets ditolak', '00000000-0000-4000-8000-000000000004',
  $q$select * from public.wb_secrets$q$, 'fail');
select public._t('admin baca wb_secrets ditolak (hanya Edge Function)', '00000000-0000-4000-8000-000000000002',
  $q$select * from public.wb_secrets$q$, 'fail');
select public._t('admin tulis wb_secrets ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.wb_secrets (user_id, ciphertext, key_version) values ('fbWb2', 'x', 1)$q$, 'fail');
select public._t('admin catat READ_SECRET', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.audit_logs (id, action, module, target_id, target_type, performed_by, occurred_at)
     values ('log4', 'READ_SECRET', 'MANAJEMEN_WB', 'fbWb1', 'USER', 'fbAdmin', now())$q$, 'ok');
select public._t('admin catat aksi tidak dikenal ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.audit_logs (id, action, module, target_id, target_type, performed_by, occurred_at)
     values ('log5', 'HAPUS_SEMUA', 'MANAJEMEN_WB', 'fbWb1', 'USER', 'fbAdmin', now())$q$, 'fail');

\echo '== tahap 1: roles, paket, pengajar_mapel =='
select public._t('anon baca paket (3)', null, $q$select * from public.paket$q$, 'count=3');
select public._t('anon baca roles (5)', null, $q$select * from public.roles$q$, 'count=5');
select public._t('admin tambah paket ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.paket (kode, setara, urutan) values ('Paket Z', 'X', 9)$q$, 'fail');
select public._t('admin tambah mapel dengan paket tak dikenal ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.subjects (id, nama, paket) values ('mapelX2', 'X', 'Paket Z')$q$, 'fail');
select public._t('admin hubungkan pengajar ke mapel', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.pengajar_mapel (pengajar_id, mapel_id) values ('fbPeng', 'mapelMtk')$q$, 'ok');
select public._t('admin hubungkan WB sebagai pengajar ditolak', '00000000-0000-4000-8000-000000000002',
  $q$insert into public.pengajar_mapel (pengajar_id, mapel_id) values ('fbWb1', 'mapelMtk')$q$, 'fail');
select public._t('WB tambah pengajar_mapel ditolak', '00000000-0000-4000-8000-000000000004',
  $q$insert into public.pengajar_mapel (pengajar_id, mapel_id) values ('fbPeng', 'mapelBio')$q$, 'fail');
select public._t('pengajar baca pengajar_mapel (1)', '00000000-0000-4000-8000-000000000003',
  $q$select * from public.pengajar_mapel$q$, 'count=1');

do $$
begin
  begin
    update public.users set kd_role = 11 where id = 'fbWb1';
    raise notice 'FAIL foreign key (role, kd_role): update lolos';
  exception when others then
    raise notice 'PASS foreign key (role, kd_role) menolak wb dengan kd_role 11 | %', sqlerrm;
  end;
end $$;

do $$
begin
  begin
    insert into public.pengajar_mapel (pengajar_id, mapel_id) values ('fbWb2', 'mapelMtk');
    raise notice 'FAIL trigger pengajar_mapel: insert lolos';
  exception when others then
    raise notice 'PASS trigger pengajar_mapel menolak pengajar_id bukan pengajar | %', sqlerrm;
  end;
end $$;

-- Trigger append-only berlaku juga untuk penulis tepercaya (postgres).
do $$
begin
  begin
    update public.audit_logs set action = 'LOGOUT' where id = 'log1';
    raise notice 'FAIL trigger append-only: update audit lolos';
  exception when others then
    raise notice 'PASS trigger append-only (postgres) | %', sqlerrm;
  end;
end $$;

drop function public._t(text, uuid, text, text);
