-- =====================================================================
-- Skema awal hasil migrasi Firestore -> PostgreSQL (Supabase).
--
-- Prinsip:
-- * id teks = id dokumen Firestore asli, supaya impor tidak perlu mapping ulang.
-- * users.id = UID Firebase (user lama) atau auth.uid() (user baru).
--   users.auth_id = auth.users.id, dipakai RLS untuk mengenali user yang login.
-- * admins digabung ke users (role admin/superadmin).
-- * wbNik jadi kolom UNIQUE users.nik.
-- * wbSecrets TIDAK dimigrasi (menyimpan password plaintext).
-- * konten TIDAK dimigrasi (tidak dipakai di kode).
-- * Kolom base64 (foto, bukti bayar) masih teks. Pindah ke Storage = tahap lanjut.
-- Aturan akses ada di 20261122100100_rls.sql.
-- =====================================================================

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  if new.updated_at is not distinct from old.updated_at then
    new.updated_at := now();
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- users: profil semua role (superadmin, admin, pengajar, wb, calon_wb)
-- ---------------------------------------------------------------------
create table public.users (
  id                text primary key,
  auth_id           uuid unique references auth.users (id) on delete set null,
  role              text not null check (role in ('superadmin','admin','pengajar','wb','calon_wb')),
  kd_role           smallint not null,
  nama              text not null check (char_length(nama) between 2 and 100),
  email             text not null check (char_length(email) between 5 and 254),
  -- Firestore memakai dua bentuk status: boolean (staff, pengajar, calon) dan teks (WB).
  status_aktif      boolean,
  status_wb         text check (status_wb in ('AKTIF','NONAKTIF','LULUS')),
  username          text check (char_length(username) between 2 and 50),
  nomor_induk       text unique check (char_length(nomor_induk) between 6 and 20),
  nik               text unique check (char_length(nik) <= 30),
  nisn              text check (char_length(nisn) <= 30),
  paket             text check (paket in ('Paket A','Paket B','Paket C')),
  tahun_angkatan    text check (char_length(tahun_angkatan) <= 20),
  tahun_lulus       text check (char_length(tahun_lulus) <= 20),
  terakhir_aktif    text check (char_length(terakhir_aktif) <= 20),
  tingkat           text check (char_length(tingkat) <= 10),
  nis               text check (char_length(nis) <= 30),
  no_hp             text check (char_length(no_hp) <= 30),
  email_kontak      text check (char_length(email_kontak) <= 254),
  jenis_kelamin     text check (char_length(jenis_kelamin) <= 20),
  agama             text check (char_length(agama) <= 20),
  tempat_lahir      text check (char_length(tempat_lahir) <= 60),
  tanggal_lahir     text check (char_length(tanggal_lahir) <= 20),
  alamat            text check (char_length(alamat) <= 300),
  sekolah_asal      text check (char_length(sekolah_asal) <= 120),
  nama_ayah         text check (char_length(nama_ayah) <= 100),
  nama_ibu          text check (char_length(nama_ibu) <= 100),
  mapel_diampu      text check (char_length(mapel_diampu) <= 100),
  registration_id   text,
  last_login        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint users_role_kd check (
       (role = 'superadmin' and kd_role = 99)
    or (role = 'admin'      and kd_role = 11)
    or (role = 'pengajar'   and kd_role = 33)
    or (role = 'wb'         and kd_role = 22)
    or (role = 'calon_wb'   and kd_role = 21)),
  constraint users_status_by_role check (
       (role = 'wb' and status_wb is not null and status_aktif is null)
    or (role <> 'wb' and status_aktif is not null and status_wb is null)),
  constraint users_calon_registration check (role <> 'calon_wb' or registration_id is not null)
);
create index users_role_idx on public.users (role);
create trigger trg_touch_users before update on public.users
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Mapel, jadwal, tugas
-- ---------------------------------------------------------------------
create table public.subjects (
  id          text primary key,
  nama        text not null check (char_length(nama) between 1 and 100),
  paket       text not null check (paket in ('Paket A','Paket B','Paket C')),
  kode        text check (char_length(kode) between 1 and 12),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger trg_touch_subjects before update on public.subjects
  for each row execute function public.touch_updated_at();

create table public.schedules (
  id           text primary key,
  nama_mapel   text not null check (char_length(nama_mapel) between 1 and 100),
  hari         text not null check (hari in ('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu')),
  jam_mulai    text not null check (char_length(jam_mulai) <= 8),
  jam_selesai  text not null check (char_length(jam_selesai) <= 8),
  pengajar     text not null check (char_length(pengajar) <= 100), -- nama pengajar (teks), sesuai kode sekarang
  paket        text not null check (paket in ('Paket A','Paket B','Paket C')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger trg_touch_schedules before update on public.schedules
  for each row execute function public.touch_updated_at();

create table public.tugas (
  id          text primary key,
  mapel_id    text not null references public.subjects (id),
  mapel_nama  text not null check (char_length(mapel_nama) between 1 and 100),
  paket       text not null check (paket in ('Paket A','Paket B','Paket C')),
  judul       text not null check (char_length(judul) between 1 and 200),
  link_file   text not null check (char_length(link_file) between 1 and 500 and link_file ~ '^https?://'),
  author      text not null default '' check (char_length(author) <= 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index tugas_mapel_idx on public.tugas (mapel_id);
create trigger trg_touch_tugas before update on public.tugas
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Sesi kelas dan presensi
-- ---------------------------------------------------------------------
create table public.class_sessions (
  id              text primary key,                 -- {scheduleId}_{tanggal}
  schedule_id     text not null references public.schedules (id),
  nama_mapel      text not null check (char_length(nama_mapel) between 1 and 100),
  paket           text not null check (paket in ('Paket A','Paket B','Paket C')),
  hari            text not null check (hari in ('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu')),
  tanggal         date not null,
  durasi_menit    integer not null check (durasi_menit between 1 and 600),
  pengajar_id     text not null references public.users (id),
  pengajar_nama   text not null check (char_length(pengajar_nama) between 1 and 100),
  lokasi_lat      double precision not null check (lokasi_lat between -90 and 90),
  lokasi_lng      double precision not null check (lokasi_lng between -180 and 180),
  foto_base64     text not null check (char_length(foto_base64) between 1 and 900000),
  started_at      timestamptz not null,
  stopped_at      timestamptz,
  finalized_at    timestamptz
);
create index class_sessions_pengajar_idx on public.class_sessions (pengajar_id);
create index class_sessions_tanggal_idx on public.class_sessions (tanggal);

create table public.presensi (
  id              text primary key,
  wb_id           text not null references public.users (id),
  nama            text not null check (char_length(nama) between 1 and 100),
  status          text not null check (status in ('Hadir','Izin','Sakit','Alpa')),
  tanggal         date not null,
  recorded_by     text not null references public.users (id),
  session_id      text references public.class_sessions (id),
  nama_mapel      text check (char_length(nama_mapel) between 1 and 100),
  lokasi_lat      double precision check (lokasi_lat between -90 and 90),
  lokasi_lng      double precision check (lokasi_lng between -180 and 180),
  foto_base64     text check (char_length(foto_base64) between 1 and 900000),
  mode            text check (mode in ('luring','daring')),
  created_at      timestamptz not null default now(),
  constraint presensi_lokasi_pair check ((lokasi_lat is null) = (lokasi_lng is null))
);
create index presensi_wb_tanggal_idx on public.presensi (wb_id, tanggal);
create index presensi_session_idx on public.presensi (session_id);
create index presensi_tanggal_idx on public.presensi (tanggal);

-- ---------------------------------------------------------------------
-- Keuangan
-- ---------------------------------------------------------------------
create table public.invoices (
  id            text primary key,
  wb_id         text not null references public.users (id),
  nama          text not null check (char_length(nama) between 1 and 100),
  keterangan    text not null check (char_length(keterangan) between 1 and 200),
  jumlah        numeric not null check (jumlah >= 0),
  jatuh_tempo   date not null,
  status        text not null check (status in ('LUNAS','BELUM_LUNAS')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index invoices_wb_idx on public.invoices (wb_id);
create trigger trg_touch_invoices before update on public.invoices
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Pendaftaran calon WB. id = auth uid calon.
-- ---------------------------------------------------------------------
create table public.registrations (
  id                    text primary key,
  status                text not null check (status in ('MENUNGGU_PEMBAYARAN','MENUNGGU_VERIFIKASI','LUNAS','KEDALUWARSA','DITOLAK','DIAKTIFKAN')),
  nama_lengkap          text not null check (char_length(nama_lengkap) between 2 and 100),
  email                 text not null check (char_length(email) between 5 and 254),
  no_hp                 text not null check (char_length(no_hp) between 1 and 30),
  nik                   text not null check (char_length(nik) between 1 and 30),
  nisn                  text not null default '' check (char_length(nisn) <= 30),
  tempat_lahir          text not null check (char_length(tempat_lahir) between 1 and 100),
  tanggal_lahir         date not null,
  jenis_kelamin         text not null check (jenis_kelamin in ('L','P')),
  alamat                text not null check (char_length(alamat) between 1 and 500),
  deadline_at           timestamptz not null,
  payment_proof         jsonb,                       -- {base64, ...}
  payment_verified_by   text references public.users (id),
  payment_verified_at   timestamptz,
  rejection_reason      text check (char_length(rejection_reason) <= 300),
  nama_wali             text check (char_length(nama_wali) between 2 and 100),
  no_hp_wali            text check (char_length(no_hp_wali) between 1 and 30),
  program               text check (program in ('Paket A','Paket B','Paket C')),
  dokumen               jsonb,                       -- {pasFoto: {base64}, dokumenPendukung: {base64}}
  profile_completed_at  timestamptz,
  activated_by          text references public.users (id),
  activated_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index registrations_status_idx on public.registrations (status);
create trigger trg_touch_registrations before update on public.registrations
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Berita, notifikasi
-- ---------------------------------------------------------------------
create table public.news (
  id           text primary key,
  title        text not null check (char_length(title) between 1 and 200),
  deskripsi    text not null check (char_length(deskripsi) between 1 and 3000),
  tipe_media   text not null check (tipe_media in ('gambar','video')),
  media_type   text check (media_type in ('upload','url')),
  media_url    text check (char_length(media_url) between 1 and 500),
  media_base64 text check (char_length(media_base64) between 1 and 900000),
  author       text not null check (char_length(author) <= 100),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint news_media_shape check (
       (tipe_media = 'video' and media_url is not null and media_base64 is null and media_type is null)
    or (tipe_media = 'gambar' and media_type = 'url' and media_url is not null and media_base64 is null)
    or (tipe_media = 'gambar' and media_type = 'upload' and media_base64 is not null and media_url is null))
);
create trigger trg_touch_news before update on public.news
  for each row execute function public.touch_updated_at();

create table public.notifications (
  id                text primary key,
  category          text not null check (category in ('tugas','tagihan','berita','broadcast')),
  title             text not null check (char_length(title) between 1 and 150),
  body              text not null check (char_length(body) between 1 and 1000),
  link              text check (char_length(link) between 1 and 200 and link ~ '^/'),
  audiences         text[] not null check (cardinality(audiences) between 1 and 6),
  created_at        timestamptz not null default now(),
  created_by        text not null references public.users (id),
  created_by_name   text not null default '' check (char_length(created_by_name) <= 100),
  created_by_role   text not null check (created_by_role in ('admin','superadmin'))
);
create index notifications_audiences_idx on public.notifications using gin (audiences);
create index notifications_created_at_idx on public.notifications (created_at desc);

create table public.notification_reads (
  user_id       text primary key references public.users (id) on delete cascade,
  last_seen_at  timestamptz not null
);

-- ---------------------------------------------------------------------
-- Log audit: append-only. performed_by sengaja tanpa FK supaya log tetap ada
-- walaupun user dihapus.
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id                  text primary key,
  action              text not null check (action in ('CREATE','UPDATE','DELETE','ACTIVATE','DEACTIVATE','UPDATE_STATUS','LOGIN','LOGOUT')),
  module              text not null check (char_length(module) between 1 and 40),
  target_id           text not null check (char_length(target_id) between 1 and 128),
  target_type         text not null check (char_length(target_type) between 1 and 40),
  performed_by        text not null,
  performed_by_name   text not null default '' check (char_length(performed_by_name) <= 100),
  performed_by_email  text not null default '' check (char_length(performed_by_email) <= 254),
  occurred_at         timestamptz not null,
  metadata            jsonb not null default '{}'::jsonb
);
create index audit_logs_occurred_idx on public.audit_logs (occurred_at desc);
create index audit_logs_performed_by_idx on public.audit_logs (performed_by);

-- ---------------------------------------------------------------------
-- Foto WB (base64) dipisah dari users supaya daftar WB tetap ringan.
-- ---------------------------------------------------------------------
create table public.wb_photos (
  user_id     text primary key references public.users (id) on delete cascade,
  base64      text not null check (char_length(base64) between 1 and 900000),
  updated_at  timestamptz not null default now()
);
create trigger trg_touch_wb_photos before update on public.wb_photos
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Antrean email (pengganti Firebase Trigger Email). Dibaca & diperbarui worker
-- memakai service role.
-- ---------------------------------------------------------------------
create table public.mail_outbox (
  id          uuid primary key default gen_random_uuid(),
  to_email    text not null check (char_length(to_email) between 5 and 254),
  subject     text not null check (char_length(subject) <= 200),
  html        text not null check (char_length(html) <= 20000),
  status      text not null default 'pending' check (status in ('pending','sent','failed')),
  attempts    integer not null default 0,
  last_error  text,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);
