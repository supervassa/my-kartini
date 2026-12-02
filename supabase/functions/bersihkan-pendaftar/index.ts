// Edge Function: bersihkan calon pendaftar yang sudah kedaluwarsa.
// Sasaran: status KEDALUWARSA, atau MENUNGGU_PEMBAYARAN dengan batas bayar yang sudah lewat.
// Tidak disentuh: yang sudah bayar (LUNAS, MENUNGGU_VERIFIKASI), ditolak (DITOLAK),
// yang masih dalam batas bayar, dan WB yang sudah diaktifkan (DIAKTIFKAN).
//
// Hanya admin dan superadmin yang boleh memanggil. Profil calon dan akun login-nya ikut dihapus.
// Hasilnya dicatat di audit_logs (jumlah saja, tanpa data pribadi).
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (disediakan Supabase),
//          APP_ORIGIN (opsional, CORS)
//
// Batas per panggilan: 500 calon. Kalau masih ada sisa, panggil lagi.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

const BATAS_PER_PANGGILAN = 500;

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'method-not-allowed' });

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'unauthorized' });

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

    // 3. Kumpulkan sasaran: kedaluwarsa, atau belum bayar tapi batasnya sudah lewat.
    const sekarang = new Date().toISOString();
    const { data: kedaluwarsa, error: errK } = await admin
      .from('registrations')
      .select('id')
      .eq('status', 'KEDALUWARSA')
      .limit(BATAS_PER_PANGGILAN);
    if (errK) return json(500, { error: 'db-error' });

    const { data: lewatBatas, error: errL } = await admin
      .from('registrations')
      .select('id')
      .eq('status', 'MENUNGGU_PEMBAYARAN')
      .lt('deadline_at', sekarang)
      .limit(BATAS_PER_PANGGILAN);
    if (errL) return json(500, { error: 'db-error' });

    const ids = [...new Set([...(kedaluwarsa ?? []), ...(lewatBatas ?? [])].map((r) => r.id as string))]
      .slice(0, BATAS_PER_PANGGILAN);

    // 4. Hapus per calon: pendaftaran, profil calon_wb, lalu akun login.
    let dihapus = 0;
    let gagal = 0;
    for (const id of ids) {
      const { data: profil } = await admin
        .from('users')
        .select('id, auth_id, role')
        .eq('id', id)
        .maybeSingle();

      const { error: regError } = await admin.from('registrations').delete().eq('id', id);
      if (regError) {
        gagal++;
        console.warn('hapus pendaftaran gagal:', regError.message);
        continue;
      }

      if (profil?.role === 'calon_wb') {
        const { error: userError } = await admin.from('users').delete().eq('id', profil.id);
        if (userError) console.warn('hapus profil calon gagal:', userError.message);
      }
      if (profil?.auth_id) {
        const { error: authDeleteError } = await admin.auth.admin.deleteUser(profil.auth_id);
        if (authDeleteError) console.warn('hapus akun Auth gagal:', authDeleteError.message);
      }
      dihapus++;
    }

    // 5. Catat di audit (jumlah saja).
    if (dihapus > 0) {
      const { error: auditError } = await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        action: 'DELETE',
        module: 'PENDAFTARAN',
        target_id: 'bulk',
        target_type: 'pendaftaran',
        performed_by: actor.id,
        performed_by_name: actor.nama,
        performed_by_email: actor.email,
        occurred_at: new Date().toISOString(),
        metadata: { aturan: 'kedaluwarsa', dihapus, gagal },
      });
      if (auditError) console.warn('audit gagal:', auditError.message);
    }

    return json(200, { deleted: dihapus, gagal, sisa: ids.length === BATAS_PER_PANGGILAN });
  } catch (err) {
    console.error('bersihkan-pendaftar error:', (err as Error).name);
    return json(500, { error: 'internal' });
  }
});
