-- =====================================================================
-- Periode pendaftaran calon WB.
-- Admin/superadmin mengatur tanggal buka dan tutup. Di luar rentang ini
-- formulir pendaftaran ditutup: UI (/daftar) dan Edge Function register-calon
-- sama-sama menolak. Rentang inklusif, dihitung menurut zona WIB (Asia/Jakarta).
-- Satu baris saja (id = 1). Tanpa baris = pendaftaran tertutup.
-- =====================================================================

create table public.registration_periods (
  id          smallint primary key default 1 check (id = 1),
  opens_on    date not null,
  closes_on   date not null,
  updated_by  text references public.users (id),
  updated_at  timestamptz not null default now(),
  constraint registration_periods_range check (closes_on >= opens_on)
);

create trigger trg_touch_registration_periods before update on public.registration_periods
  for each row execute function public.touch_updated_at();

alter table public.registration_periods enable row level security;

-- Jadwal boleh dibaca siapa saja (formulir publik perlu tahu apakah sedang buka).
create policy registration_periods_select on public.registration_periods
  for select to anon, authenticated using (true);

-- Hanya staf (admin/superadmin) yang bisa mengatur, dan pencatat harus dirinya sendiri.
create policy registration_periods_insert on public.registration_periods
  for insert to authenticated
  with check (public.is_staff() and updated_by = public.current_user_id());
create policy registration_periods_update on public.registration_periods
  for update to authenticated
  using (public.is_staff())
  with check (public.is_staff() and updated_by = public.current_user_id());
-- tanpa policy delete: periode hanya diubah, tidak dihapus.

-- Realtime: formulir publik langsung terbuka/tutup saat admin mengubah jadwal.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.registration_periods;
  end if;
end $$;
