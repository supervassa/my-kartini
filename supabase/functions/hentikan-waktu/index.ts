// Edge Function: hentikan waktu pembayaran seorang calon WB sekarang juga.
// Status MENUNGGU_PEMBAYARAN langsung menjadi KEDALUWARSA, sehingga hitung mundur berhenti
// dan calon tidak bisa lagi mengunggah bukti bayar.
//
// Hanya status MENUNGGU_PEMBAYARAN yang bisa dihentikan. Calon yang sudah mengunggah bukti
// (MENUNGGU_VERIFIKASI) atau sudah bayar (LUNAS) tidak disentuh.
// Hanya admin dan superadmin yang boleh memanggil. Dicatat di audit_logs.
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (disediakan Supabase),
//          APP_ORIGIN (opsional, CORS)
//
// Body (POST JSON): { registrationId }

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'method-not-allowed' });

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'unauthorized' });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'bad-json' });
  }
  const registrationId = str(body.registrationId);
  if (!registrationId) return json(400, { error: 'bad-request' });

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, clientOptions);

    // 1. Siapa yang memanggil?
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) return json(401, { error: 'unauthorized' });

    // 2. Staff aktif (admin/superadmin)?
    const { data: actor } = await admin
      .from('users')
      .select('id, nama, email, role, status_aktif')
      .eq('auth_id', authData.user.id)
      .maybeSingle();
    if (!actor || !['admin', 'superadmin'].includes(actor.role) || actor.status_aktif === false) {
      return json(403, { error: 'forbidden' });
    }

    // 3. Pendaftaran harus ada dan masih menunggu pembayaran.
    const { data: reg, error: regError } = await admin
      .from('registrations')
      .select('id, status')
      .eq('id', registrationId)
      .maybeSingle();
    if (regError) return json(500, { error: 'db-error' });
    if (!reg) return json(404, { error: 'not-found', message: 'Pendaftaran tidak ditemukan.' });
    if (reg.status !== 'MENUNGGU_PEMBAYARAN') {
      return json(409, {
        error: 'status-tidak-sesuai',
        message: 'Waktu hanya bisa dihentikan untuk calon yang belum membayar.',
      });
    }

    // 4. Ubah status. Filter status lagi supaya tidak menimpa perubahan yang baru masuk.
    const { data: updated, error: updError } = await admin
      .from('registrations')
      .update({ status: 'KEDALUWARSA' })
      .eq('id', registrationId)
      .eq('status', 'MENUNGGU_PEMBAYARAN')
      .select('id');
    if (updError) return json(500, { error: 'db-error' });
    if (!updated || updated.length === 0) {
      return json(409, {
        error: 'status-tidak-sesuai',
        message: 'Status pendaftaran sudah berubah. Muat ulang halaman.',
      });
    }

    // 5. Catat di audit (id calon, tanpa data pribadi).
    const { error: auditError } = await admin.from('audit_logs').insert({
      id: crypto.randomUUID(),
      action: 'UPDATE_STATUS',
      module: 'PENDAFTARAN',
      target_id: registrationId,
      target_type: 'pendaftaran',
      performed_by: actor.id,
      performed_by_name: actor.nama,
      performed_by_email: actor.email,
      occurred_at: new Date().toISOString(),
      metadata: { status: 'KEDALUWARSA', aturan: 'hentikan-waktu' },
    });
    if (auditError) console.warn('audit gagal:', auditError.message);

    return json(200, { ok: true, status: 'KEDALUWARSA' });
  } catch (err) {
    console.error('hentikan-waktu error:', (err as Error).name);
    return json(500, { error: 'internal' });
  }
});
