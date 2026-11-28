-- =====================================================================
-- Simpan password WB terenkripsi (pengganti collection wbSecrets).
--
-- * Nilai di kolom ciphertext = AES-256-GCM, dienkripsi di Edge Function
--   (supabase/functions/wb-secret) memakai kunci dari Supabase secrets.
--   Kunci TIDAK pernah disimpan di database.
-- * Tabel ini tidak punya policy dan hak akses klien dicabut. Hanya service
--   role (Edge Function) yang bisa membaca atau menulis.
-- * Audit baru: READ_SECRET (admin membuka password) dan RESET_SECRET.
-- =====================================================================

create table public.wb_secrets (
  user_id      text primary key references public.users (id) on delete cascade,
  ciphertext   text not null check (char_length(ciphertext) between 1 and 1000),
  key_version  smallint not null check (key_version >= 1),
  updated_at   timestamptz not null default now()
);

create trigger trg_touch_wb_secrets before update on public.wb_secrets
  for each row execute function public.touch_updated_at();

alter table public.wb_secrets enable row level security;
revoke all on public.wb_secrets from anon, authenticated;
-- Sengaja tanpa policy: klien tidak bisa membaca maupun menulis.

alter table public.audit_logs drop constraint audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (action in (
  'CREATE', 'UPDATE', 'DELETE', 'ACTIVATE', 'DEACTIVATE', 'UPDATE_STATUS',
  'LOGIN', 'LOGOUT', 'READ_SECRET', 'RESET_SECRET'));
