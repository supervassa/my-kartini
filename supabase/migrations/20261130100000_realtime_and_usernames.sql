-- =====================================================================
-- 1. Username pengajar/admin harus unik (dulu dijaga oleh email login Firebase).
-- 2. Tabel yang dipantau realtime oleh UI (pengganti onSnapshot).
--    Tidak ikut realtime: wb_secrets (rahasia), mail_outbox (antrean worker),
--    wb_photos (base64 besar, dibaca on-demand).
-- =====================================================================

create unique index users_username_key on public.users (username) where username is not null;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.users,
      public.subjects,
      public.schedules,
      public.tugas,
      public.news,
      public.class_sessions,
      public.presensi,
      public.invoices,
      public.registrations,
      public.notifications,
      public.notification_reads,
      public.audit_logs;
  end if;
end $$;
