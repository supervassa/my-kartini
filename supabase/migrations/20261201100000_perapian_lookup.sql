-- =====================================================================
-- Tahap 1 perapian skema:
-- 1. roles  : tabel lookup role (menggantikan check role + check kd_role di users)
-- 2. paket  : tabel lookup paket (menggantikan check paket di tiap tabel)
-- 3. pengajar_mapel : relasi pengajar -> mapel (pengganti users.mapel_diampu yang berupa teks)
--
-- Nilai kolom tetap teks yang sama ("Paket A", "pengajar", ...), jadi kode aplikasi tidak perlu diubah.
-- Belum ditambahkan: unik (nama, paket) di subjects, karena ada mapel ganda di data lama
-- ("BAHASA INDONESIA" Paket C). Keputusan ada di tangan pemilik data.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. roles
-- ---------------------------------------------------------------------
create table public.roles (
  kode     text primary key check (kode in ('superadmin', 'admin', 'pengajar', 'wb', 'calon_wb')),
  kd_role  smallint not null,
  label    text not null,
  constraint roles_kode_kd_key unique (kode, kd_role)
);

insert into public.roles (kode, kd_role, label) values
  ('superadmin', 99, 'Superadmin'),
  ('admin', 11, 'Admin'),
  ('pengajar', 33, 'Pengajar'),
  ('wb', 22, 'Warga Belajar'),
  ('calon_wb', 21, 'Calon Warga Belajar');

-- Pasangan (role, kd_role) sekarang dijaga foreign key, menggantikan dua check lama.
alter table public.users drop constraint users_role_check;
alter table public.users drop constraint users_role_kd;
alter table public.users
  add constraint users_role_fkey foreign key (role, kd_role) references public.roles (kode, kd_role);

alter table public.roles enable row level security;
create policy roles_select on public.roles for select to anon, authenticated using (true);
-- Tanpa policy tulis: hanya penulis tepercaya (migrasi, service role) yang bisa mengubah daftar role.

-- ---------------------------------------------------------------------
-- 2. paket
-- ---------------------------------------------------------------------
create table public.paket (
  kode    text primary key check (kode in ('Paket A', 'Paket B', 'Paket C')),
  setara  text not null,              -- jenjang padanan: SD, SMP, SMA
  urutan  smallint not null unique
);

insert into public.paket (kode, setara, urutan) values
  ('Paket A', 'SD', 1),
  ('Paket B', 'SMP', 2),
  ('Paket C', 'SMA', 3);

alter table public.paket enable row level security;
create policy paket_select on public.paket for select to anon, authenticated using (true);

-- Check "paket in (...)" lama diganti foreign key ke tabel paket.
alter table public.users drop constraint if exists users_paket_check;
alter table public.users add constraint users_paket_fkey foreign key (paket) references public.paket (kode);

alter table public.subjects drop constraint if exists subjects_paket_check;
alter table public.subjects add constraint subjects_paket_fkey foreign key (paket) references public.paket (kode);

alter table public.schedules drop constraint if exists schedules_paket_check;
alter table public.schedules add constraint schedules_paket_fkey foreign key (paket) references public.paket (kode);

alter table public.tugas drop constraint if exists tugas_paket_check;
alter table public.tugas add constraint tugas_paket_fkey foreign key (paket) references public.paket (kode);

alter table public.class_sessions drop constraint if exists class_sessions_paket_check;
alter table public.class_sessions add constraint class_sessions_paket_fkey foreign key (paket) references public.paket (kode);

alter table public.registrations drop constraint if exists registrations_program_check;
alter table public.registrations add constraint registrations_program_fkey foreign key (program) references public.paket (kode);

-- ---------------------------------------------------------------------
-- 3. pengajar_mapel
-- ---------------------------------------------------------------------
create table public.pengajar_mapel (
  pengajar_id  text not null references public.users (id) on delete cascade,
  mapel_id     text not null references public.subjects (id) on delete cascade,
  primary key (pengajar_id, mapel_id)
);

create index pengajar_mapel_mapel_idx on public.pengajar_mapel (mapel_id);

-- Hanya user dengan role pengajar yang boleh punya mapel ajar.
create or replace function public.pengajar_mapel_guard()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.users where id = new.pengajar_id and role = 'pengajar') then
    raise exception 'pengajar_id harus user dengan role pengajar' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger trg_pengajar_mapel_guard before insert or update on public.pengajar_mapel
  for each row execute function public.pengajar_mapel_guard();

alter table public.pengajar_mapel enable row level security;
create policy pengajar_mapel_select on public.pengajar_mapel for select to authenticated using (true);
create policy pengajar_mapel_insert on public.pengajar_mapel for insert to authenticated
  with check (public.is_staff());
create policy pengajar_mapel_update on public.pengajar_mapel for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy pengajar_mapel_delete on public.pengajar_mapel for delete to authenticated
  using (public.is_staff());

-- Isi awal dari users.mapel_diampu (teks): cocokkan nama mapel tanpa memperhatikan huruf besar,
-- lalu hubungkan ke semua baris mapel dengan nama itu (semua paket).
-- Nilai yang tidak cocok (mis. "PJOK") tidak masuk; daftarnya ada di hasil pengecekan setelah migrasi.
insert into public.pengajar_mapel (pengajar_id, mapel_id)
select distinct u.id, s.id
from public.users u
join public.subjects s on lower(s.nama) = lower(trim(u.mapel_diampu))
where u.role = 'pengajar' and u.mapel_diampu is not null
on conflict do nothing;

-- Kolom users.mapel_diampu sengaja belum dihapus. Dihapus setelah pemetaan diverifikasi.
