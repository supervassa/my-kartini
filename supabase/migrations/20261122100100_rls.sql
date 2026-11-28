-- =====================================================================
-- Keamanan Supabase: RLS + trigger guard. Setara firestore.rules.
-- Dijalankan setelah 20261122100000_init_schema.sql.
--
-- Pola:
-- * RLS (policy) menentukan baris mana yang boleh dibaca/ditulis.
-- * Trigger guard menjaga kolom mana yang boleh berubah (perubahan role,
--   kolom identitas, transisi status pendaftaran, dst). Trigger guard
--   berjalan sebagai SECURITY INVOKER supaya current_user = pengguna asli.
-- * Penulis tepercaya (postgres, supabase_admin, service_role) melewati guard.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper
-- ---------------------------------------------------------------------
create or replace function public.is_trusted_writer()
returns boolean language sql stable as $$
  select current_user in ('postgres', 'supabase_admin', 'service_role')
$$;

-- Role user aktif yang sedang login (null = bukan user aktif).
create or replace function public.app_role()
returns text language sql stable security definer set search_path = public as $$
  select u.role from public.users u
  where u.auth_id = auth.uid() and u.status_aktif is distinct from false
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('admin', 'superadmin'), false)
$$;

create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'superadmin', false)
$$;

create or replace function public.is_pengajar()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'pengajar', false)
$$;

-- Id user di tabel users. User baru: id = auth uid. User lama: UID Firebase.
-- Fallback ke auth uid saat baris users belum ada (alur pendaftaran calon).
create or replace function public.current_user_id()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select u.id from public.users u where u.auth_id = auth.uid()),
    auth.uid()::text)
$$;

create or replace function public.is_class_session_active(sid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.class_sessions s
    where s.id = sid
      and s.stopped_at is null
      and now() < s.started_at + make_interval(mins => s.durasi_menit))
$$;

create or replace function public.is_pengajar_of_session(sid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.class_sessions s
    where s.id = sid and s.pengajar_id = public.current_user_id())
$$;

-- Kolom yang berubah antara OLD dan NEW (dalam bentuk jsonb).
create or replace function public.row_changed_columns(o jsonb, n jsonb)
returns text[] language sql immutable as $$
  select coalesce(array_agg(k order by k), '{}'::text[])
  from (select jsonb_object_keys(n) as k union select jsonb_object_keys(o)) keys
  where n -> k is distinct from o -> k
$$;

-- Guard generik: kolom yang disebut di argumen trigger tidak boleh berubah.
create or replace function public.forbid_column_change()
returns trigger language plpgsql as $$
declare c text;
begin
  if public.is_trusted_writer() then return new; end if;
  foreach c in array tg_argv loop
    if (to_jsonb(new) -> c) is distinct from (to_jsonb(old) -> c) then
      raise exception 'kolom "%" tidak boleh diubah', c using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Guard: users
-- ---------------------------------------------------------------------
create or replace function public.users_guard()
returns trigger language plpgsql as $$
declare
  changed text[];
  allowed text[];
  me_role text := public.app_role();
  me_id   text := public.current_user_id();
  self_row boolean := (old.auth_id is not null and old.auth_id = auth.uid());
  activation boolean := (old.role = 'calon_wb' and new.role = 'wb');
begin
  if public.is_trusted_writer() then return new; end if;

  changed := public.row_changed_columns(to_jsonb(old), to_jsonb(new));

  if changed && array['id', 'auth_id', 'created_at'] then
    raise exception 'kolom identitas tidak boleh diubah' using errcode = '42501';
  end if;

  -- role / kd_role: superadmin mengatur admin<->superadmin (bukan diri sendiri),
  -- atau staff mengaktifkan calon jadi WB.
  if changed && array['role', 'kd_role'] then
    if me_role = 'superadmin'
       and old.role in ('admin', 'superadmin') and new.role in ('admin', 'superadmin')
       and old.id <> me_id
       and changed <@ array['role', 'kd_role', 'updated_at'] then
      null;
    elsif me_role in ('admin', 'superadmin') and activation then
      null;
    else
      raise exception 'perubahan role tidak diizinkan' using errcode = '42501';
    end if;
  end if;

  -- status_aktif: hanya untuk admin/superadmin/pengajar. Admin hanya bisa diubah superadmin.
  if changed && array['status_aktif'] and not activation then
    if old.role in ('admin', 'superadmin') then
      if not (me_role = 'superadmin' and changed <@ array['status_aktif', 'updated_at']) then
        raise exception 'hanya superadmin yang boleh mengubah status admin' using errcode = '42501';
      end if;
    elsif old.role = 'pengajar' then
      if not public.is_staff() then
        raise exception 'hanya staff yang boleh mengubah status pengajar' using errcode = '42501';
      end if;
    else
      raise exception 'status_aktif tidak bisa diubah untuk role ini' using errcode = '42501';
    end if;
  end if;

  -- status_wb: hanya staff, dan hanya untuk WB (atau saat aktivasi calon).
  if changed && array['status_wb'] and not activation then
    if not (old.role = 'wb' and public.is_staff()) then
      raise exception 'status WB hanya bisa diubah staff' using errcode = '42501';
    end if;
  end if;

  -- Pemilik baris (bukan staff yang mengedit orang lain): kolom terbatas.
  if self_row then
    allowed := array['last_login', 'updated_at'];
    if old.role in ('wb', 'pengajar') then
      allowed := allowed || array['no_hp'];
    end if;
    if old.role = 'wb' then
      allowed := allowed || array['nama', 'email_kontak', 'jenis_kelamin', 'agama',
                                  'tempat_lahir', 'tanggal_lahir', 'alamat',
                                  'sekolah_asal', 'nama_ayah', 'nama_ibu'];
    end if;
    if not (changed <@ allowed) then
      raise exception 'kolom ini tidak boleh diubah sendiri' using errcode = '42501';
    end if;
  end if;

  return new;
end $$;

create trigger trg_users_guard before update on public.users
  for each row execute function public.users_guard();

-- ---------------------------------------------------------------------
-- Guard: registrations (mesin status pendaftaran)
-- ---------------------------------------------------------------------
create or replace function public.registrations_guard()
returns trigger language plpgsql as $$
declare
  changed text[];
  me_id text := public.current_user_id();
  staff boolean := public.is_staff();
  owner boolean := (old.id = public.current_user_id());
begin
  if public.is_trusted_writer() then return new; end if;

  changed := public.row_changed_columns(to_jsonb(old), to_jsonb(new));

  if changed && array['id', 'created_at', 'deadline_at'] then
    raise exception 'kolom pendaftaran tidak boleh diubah' using errcode = '42501';
  end if;

  -- Status sama: hanya calon (LUNAS) yang melengkapi profil.
  if old.status = new.status then
    if owner and old.status = 'LUNAS' and changed <@ array[
         'nama_lengkap', 'no_hp', 'nik', 'nisn', 'tempat_lahir', 'tanggal_lahir',
         'jenis_kelamin', 'alamat', 'nama_wali', 'no_hp_wali', 'program', 'dokumen',
         'profile_completed_at', 'updated_at'] then
      return new;
    end if;
    raise exception 'perubahan pendaftaran tidak diizinkan' using errcode = '42501';
  end if;

  if not (
       (old.status = 'MENUNGGU_PEMBAYARAN' and new.status = 'MENUNGGU_VERIFIKASI'
          and owner and now() < old.deadline_at
          and changed <@ array['payment_proof', 'rejection_reason', 'status', 'updated_at']
          and coalesce(new.payment_proof ->> 'base64', '') <> '')
    or (old.status = 'MENUNGGU_PEMBAYARAN' and new.status = 'KEDALUWARSA'
          and owner and now() >= old.deadline_at
          and changed <@ array['status', 'updated_at'])
    or (old.status = 'MENUNGGU_VERIFIKASI' and new.status = 'LUNAS'
          and staff and new.payment_verified_by = me_id and new.payment_verified_at is not null
          and changed <@ array['status', 'payment_verified_by', 'payment_verified_at', 'updated_at'])
    or (old.status = 'MENUNGGU_VERIFIKASI' and new.status = 'MENUNGGU_PEMBAYARAN'
          and staff and new.payment_proof is null and new.rejection_reason is not null
          and changed <@ array['status', 'payment_proof', 'rejection_reason', 'updated_at'])
    or (old.status in ('MENUNGGU_PEMBAYARAN', 'MENUNGGU_VERIFIKASI', 'LUNAS', 'KEDALUWARSA')
          and new.status = 'DITOLAK'
          and staff and new.rejection_reason is not null
          and changed <@ array['status', 'rejection_reason', 'updated_at'])
    or (old.status = 'LUNAS' and new.status = 'DIAKTIFKAN'
          and staff and old.profile_completed_at is not null
          and new.activated_by = me_id and new.activated_at is not null
          and changed <@ array['status', 'activated_by', 'activated_at', 'updated_at'])
  ) then
    raise exception 'transisi status pendaftaran tidak diizinkan (% -> %)', old.status, new.status
      using errcode = '42501';
  end if;

  return new;
end $$;

create trigger trg_registrations_guard before update on public.registrations
  for each row execute function public.registrations_guard();

-- ---------------------------------------------------------------------
-- Guard: class_sessions (hanya stop atau finalisasi, sekali)
-- ---------------------------------------------------------------------
create or replace function public.class_sessions_guard()
returns trigger language plpgsql as $$
declare changed text[];
begin
  if public.is_trusted_writer() then return new; end if;

  changed := public.row_changed_columns(to_jsonb(old), to_jsonb(new));
  if cardinality(changed) <> 1 or not (changed <@ array['stopped_at', 'finalized_at']) then
    raise exception 'hanya stopped_at atau finalized_at yang boleh diubah' using errcode = '42501';
  end if;

  if changed = array['stopped_at'] then
    if old.stopped_at is not null or new.stopped_at is null then
      raise exception 'sesi hanya bisa distop sekali' using errcode = '42501';
    end if;
  else
    if old.finalized_at is not null or new.finalized_at is null then
      raise exception 'sesi hanya bisa difinalisasi sekali' using errcode = '42501';
    end if;
    if old.stopped_at is null and now() < old.started_at + make_interval(mins => old.durasi_menit) then
      raise exception 'sesi belum berakhir' using errcode = '42501';
    end if;
  end if;

  return new;
end $$;

create trigger trg_class_sessions_guard before update on public.class_sessions
  for each row execute function public.class_sessions_guard();

-- ---------------------------------------------------------------------
-- Guard kolom tetap & append-only
-- ---------------------------------------------------------------------
create trigger trg_subjects_immutable before update on public.subjects
  for each row execute function public.forbid_column_change('created_at');
create trigger trg_schedules_immutable before update on public.schedules
  for each row execute function public.forbid_column_change('created_at');
create trigger trg_tugas_immutable before update on public.tugas
  for each row execute function public.forbid_column_change('created_at', 'author');
create trigger trg_news_immutable before update on public.news
  for each row execute function public.forbid_column_change('created_at', 'author');
create trigger trg_invoices_immutable before update on public.invoices
  for each row execute function public.forbid_column_change('created_at');

create or replace function public.prevent_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'tabel % bersifat append-only', tg_table_name using errcode = '42501';
end $$;

create trigger trg_audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.prevent_mutation();

-- ---------------------------------------------------------------------
-- Hak akses dasar. RLS tetap yang memfilter baris, tapi TRUNCATE tidak
-- kena RLS, jadi dicabut dari peran klien.
-- ---------------------------------------------------------------------
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS per tabel
-- ---------------------------------------------------------------------

-- users
alter table public.users enable row level security;
create policy users_select on public.users for select to authenticated
  using (auth_id = auth.uid() or public.is_staff() or (public.is_pengajar() and role = 'wb'));
create policy users_insert on public.users for insert to authenticated
  with check (
       (public.is_superadmin() and role = 'admin' and status_aktif is not null)
    or (public.is_staff() and role = 'wb' and nomor_induk is not null)
    or (public.is_staff() and role = 'pengajar')
    or (auth_id = auth.uid() and role = 'calon_wb' and id = auth.uid()::text and registration_id = id));
create policy users_update on public.users for update to authenticated
  using (auth_id = auth.uid() or public.is_staff())
  with check (auth_id = auth.uid() or public.is_staff());
create policy users_delete on public.users for delete to authenticated
  using (public.is_staff() and role in ('wb', 'pengajar'));

-- subjects, schedules, tugas: dibaca semua user login, ditulis staff
alter table public.subjects enable row level security;
create policy subjects_select on public.subjects for select to authenticated using (true);
create policy subjects_insert on public.subjects for insert to authenticated with check (public.is_staff());
create policy subjects_update on public.subjects for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy subjects_delete on public.subjects for delete to authenticated using (public.is_staff());

alter table public.schedules enable row level security;
create policy schedules_select on public.schedules for select to authenticated using (true);
create policy schedules_insert on public.schedules for insert to authenticated with check (public.is_staff());
create policy schedules_update on public.schedules for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy schedules_delete on public.schedules for delete to authenticated using (public.is_staff());

alter table public.tugas enable row level security;
create policy tugas_select on public.tugas for select to authenticated using (true);
create policy tugas_insert on public.tugas for insert to authenticated with check (public.is_staff());
create policy tugas_update on public.tugas for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy tugas_delete on public.tugas for delete to authenticated using (public.is_staff());

-- news: publik (termasuk guest)
alter table public.news enable row level security;
create policy news_select on public.news for select to anon, authenticated using (true);
create policy news_insert on public.news for insert to authenticated with check (public.is_staff());
create policy news_update on public.news for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy news_delete on public.news for delete to authenticated using (public.is_staff());

-- class_sessions
alter table public.class_sessions enable row level security;
create policy class_sessions_select on public.class_sessions for select to authenticated using (true);
create policy class_sessions_insert on public.class_sessions for insert to authenticated
  with check (public.is_pengajar() and pengajar_id = public.current_user_id());
create policy class_sessions_update on public.class_sessions for update to authenticated
  using (public.is_pengajar() and pengajar_id = public.current_user_id())
  with check (public.is_pengajar() and pengajar_id = public.current_user_id());
create policy class_sessions_delete on public.class_sessions for delete to authenticated
  using (public.is_staff());

-- presensi
alter table public.presensi enable row level security;
create policy presensi_select on public.presensi for select to authenticated
  using (public.is_staff()
      or wb_id = public.current_user_id()
      or (session_id is not null and public.is_pengajar_of_session(session_id)));
create policy presensi_insert on public.presensi for insert to authenticated
  with check (
       -- staff: catat manual (tanpa sesi/foto)
       (public.is_staff() and recorded_by = public.current_user_id()
          and session_id is null and nama_mapel is null
          and lokasi_lat is null and foto_base64 is null and mode is null)
       -- WB: check-in mandiri, hadir, sesi aktif, foto+lokasi, luring harus di area PKBM
    or (wb_id = public.current_user_id() and recorded_by = public.current_user_id()
          and status = 'Hadir' and session_id is not null and nama_mapel is not null
          and lokasi_lat is not null and lokasi_lng is not null and foto_base64 is not null
          and mode in ('luring', 'daring')
          and public.is_class_session_active(session_id)
          and (mode <> 'luring' or (
                lokasi_lat between -8.3067194 and -8.3058528
            and lokasi_lng between 113.68685 and 113.68765)))
       -- pengajar: tandai Alpa untuk sesi miliknya
    or (public.is_pengajar() and recorded_by = public.current_user_id()
          and status = 'Alpa' and session_id is not null and nama_mapel is not null
          and public.is_pengajar_of_session(session_id)));
create policy presensi_delete on public.presensi for delete to authenticated using (public.is_staff());

-- invoices
alter table public.invoices enable row level security;
create policy invoices_select on public.invoices for select to authenticated
  using (public.is_staff() or wb_id = public.current_user_id());
create policy invoices_insert on public.invoices for insert to authenticated with check (public.is_staff());
create policy invoices_update on public.invoices for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy invoices_delete on public.invoices for delete to authenticated using (public.is_staff());

-- registrations
alter table public.registrations enable row level security;
create policy registrations_select on public.registrations for select to authenticated
  using (public.is_staff() or id = public.current_user_id());
create policy registrations_insert on public.registrations for insert to authenticated
  with check (id = public.current_user_id() and status = 'MENUNGGU_PEMBAYARAN' and deadline_at > now());
create policy registrations_update on public.registrations for update to authenticated
  using (public.is_staff() or id = public.current_user_id())
  with check (public.is_staff() or id = public.current_user_id());
-- tanpa policy delete: sesuai firestore.rules (allow delete: if false)

-- notifications: dibaca semua user login (filter kanal di klien, seperti sekarang)
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (true);
create policy notifications_insert on public.notifications for insert to authenticated
  with check (
       public.is_staff()
   and created_by = public.current_user_id()
   and created_by_role = public.app_role()
   and (
         audiences <@ array['all', 'wb', 'wb:Paket A', 'wb:Paket B', 'wb:Paket C', 'pengajar']::text[]
      or (cardinality(audiences) = 1 and audiences[1] ~ '^u:.{1,120}$')));
create policy notifications_update on public.notifications for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy notifications_delete on public.notifications for delete to authenticated using (public.is_staff());

alter table public.notification_reads enable row level security;
create policy notification_reads_select on public.notification_reads for select to authenticated
  using (user_id = public.current_user_id());
create policy notification_reads_insert on public.notification_reads for insert to authenticated
  with check (user_id = public.current_user_id());
create policy notification_reads_update on public.notification_reads for update to authenticated
  using (user_id = public.current_user_id()) with check (user_id = public.current_user_id());

-- audit_logs: hanya superadmin membaca; siapa pun yang login boleh mencatat atas nama sendiri
alter table public.audit_logs enable row level security;
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.is_superadmin());
create policy audit_logs_insert on public.audit_logs for insert to authenticated
  with check (performed_by = public.current_user_id());

-- wb_photos
alter table public.wb_photos enable row level security;
create policy wb_photos_select on public.wb_photos for select to authenticated
  using (user_id = public.current_user_id() or public.is_staff() or public.is_pengajar());
create policy wb_photos_insert on public.wb_photos for insert to authenticated
  with check (user_id = public.current_user_id() or public.is_staff());
create policy wb_photos_update on public.wb_photos for update to authenticated
  using (user_id = public.current_user_id() or public.is_staff())
  with check (user_id = public.current_user_id() or public.is_staff());
create policy wb_photos_delete on public.wb_photos for delete to authenticated
  using (user_id = public.current_user_id() or public.is_staff());

-- mail_outbox: staff menulis. Tidak ada select/update/delete untuk klien.
alter table public.mail_outbox enable row level security;
create policy mail_outbox_insert on public.mail_outbox for insert to authenticated
  with check (public.is_staff());
