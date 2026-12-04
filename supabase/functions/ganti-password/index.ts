// Edge Function: ganti password sendiri (WB dan pengajar). Perlu login.
// Alur: cek token -> cek password lama (sign-in ulang, sesi hasilnya dibuang) ->
// set password baru di Auth -> hapus salinan terenkripsi di wb_secrets, supaya admin
// tidak lagi melihat password lama.
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, APP_ORIGIN (opsional)

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { passwordMemenuhi } from '../_shared/password.ts';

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

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'bad-json' });
  }
  const passwordLama = typeof body.passwordLama === 'string' ? body.passwordLama : '';
  const passwordBaru = typeof body.passwordBaru === 'string' ? body.passwordBaru : '';

  if (!passwordLama) {
    return json(400, { error: 'bad-request', message: 'Password lama wajib diisi.' });
  }
  if (!passwordMemenuhi(passwordBaru)) {
    return json(400, {
      error: 'password-lemah',
      message:
        'Password baru belum memenuhi syarat: minimal 8 karakter, memuat huruf besar, huruf kecil, dan angka.',
    });
  }
  if (passwordBaru === passwordLama) {
    return json(400, {
      error: 'password-sama',
      message: 'Password baru tidak boleh sama dengan password lama.',
    });
  }

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, clientOptions);

    // 1. Siapa yang memanggil?
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user || !authData.user.email) {
      return json(401, { error: 'unauthorized' });
    }

    // 2. Hanya WB dan pengajar yang aktif.
    const { data: actor } = await admin
      .from('users')
      .select('id, nama, email, role, status_aktif')
      .eq('auth_id', authData.user.id)
      .maybeSingle();
    if (!actor || !['wb', 'pengajar'].includes(actor.role) || actor.status_aktif === false) {
      return json(403, { error: 'forbidden' });
    }

    // 3. Password lama harus benar: coba sign-in dengan kredensial itu, sesinya dibuang.
    const verifikasi = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
    const { error: loginError } = await verifikasi.auth.signInWithPassword({
      email: authData.user.email,
      password: passwordLama,
    });
    if (loginError) {
      return json(400, { error: 'password-lama-salah', message: 'Password lama tidak sesuai.' });
    }

    // 4. Ganti password di Auth.
    const { error: updateError } = await admin.auth.admin.updateUserById(authData.user.id, {
      password: passwordBaru,
    });
    if (updateError) {
      console.error('ganti-password update gagal:', updateError.name);
      return json(500, { error: 'update-failed', message: 'Password gagal diganti. Coba lagi.' });
    }

    // 5. Salinan password admin tidak berlaku lagi.
    const { error: secretError } = await admin.from('wb_secrets').delete().eq('user_id', actor.id);
    if (secretError) console.warn('hapus wb_secrets gagal:', secretError.message);

    const { error: auditError } = await admin.from('audit_logs').insert({
      id: crypto.randomUUID(),
      action: 'UPDATE',
      module: actor.role === 'wb' ? 'PROFIL_WB' : 'PROFIL_PENGAJAR',
      target_id: actor.id,
      target_type: actor.role,
      performed_by: actor.id,
      performed_by_name: actor.nama,
      performed_by_email: actor.email,
      occurred_at: new Date().toISOString(),
      metadata: { event: 'GANTI_PASSWORD' },
    });
    if (auditError) console.warn('audit gagal:', auditError.message);

    return json(200, { ok: true });
  } catch (err) {
    console.error('ganti-password error:', (err as Error).name);
    return json(500, { error: 'internal', message: 'Terjadi kesalahan. Coba lagi.' });
  }
});
