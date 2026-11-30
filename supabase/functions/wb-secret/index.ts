// Edge Function: lihat dan reset password WB atau pengajar.
// Pengganti getWBPassword/resetWBPassword dan getPengajarPassword/resetPengajarPassword.
//
// Hanya admin/superadmin yang masih aktif. Setiap aksi dicatat di audit_logs.
// Secrets yang perlu diatur (lihat deploy/README.md dan migrasi-postgres.md):
//   WB_SECRET_KEY_V1, WB_SECRET_CURRENT_VERSION, APP_ORIGIN (opsional, CORS)
//
// Request: POST { action: "reveal" | "reset", userId: "<id users>" }
// (wbId tetap diterima sebagai alias untuk klien lama)

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { decryptWbSecret, encryptWbSecret, generateWbPassword } from '../_shared/wbSecret.ts';
import { loadKeys } from '../_shared/secretKeys.ts';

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

    // 2. Apakah staff yang masih aktif?
    const { data: actor } = await admin
      .from('users')
      .select('id, nama, email, role, status_aktif')
      .eq('auth_id', authData.user.id)
      .maybeSingle();
    if (!actor || !['admin', 'superadmin'].includes(actor.role) || actor.status_aktif === false) {
      return json(403, { error: 'forbidden' });
    }

    // 3. Input.
    let body: { action?: unknown; userId?: unknown; wbId?: unknown };
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'bad-json' });
    }
    const rawId = typeof body.userId === 'string' ? body.userId : body.wbId;
    const userId = typeof rawId === 'string' ? rawId.trim() : '';
    if (!userId || (body.action !== 'reveal' && body.action !== 'reset')) {
      return json(400, { error: 'bad-request' });
    }

    const { data: target } = await admin
      .from('users')
      .select('id, auth_id, role, nama, email')
      .eq('id', userId)
      .maybeSingle();
    if (!target || !['wb', 'pengajar'].includes(target.role)) {
      return json(404, { error: 'user-not-found' });
    }

    // Audit dicatat lebih dulu. Kalau gagal, aksi dibatalkan.
    const writeAudit = async (action: 'READ_SECRET' | 'RESET_SECRET') => {
      const { error } = await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        action,
        module: 'MANAJEMEN_' + (target.role === 'wb' ? 'WB' : 'PENGAJAR'),
        target_id: target.id,
        target_type: 'USER',
        performed_by: actor.id,
        performed_by_name: actor.nama,
        performed_by_email: actor.email,
        occurred_at: new Date().toISOString(),
        metadata: {},
      });
      return error;
    };

    // 4a. Lihat password yang tersimpan.
    if (body.action === 'reveal') {
      const { data: secret, error: secretError } = await admin
        .from('wb_secrets')
        .select('ciphertext, key_version')
        .eq('user_id', target.id)
        .maybeSingle();
      if (secretError) return json(500, { error: 'db-error' });
      if (!secret) return json(404, { error: 'secret-not-found' });
      if (await writeAudit('READ_SECRET')) return json(500, { error: 'audit-failed' });

      const { keys } = loadKeys();
      const password = await decryptWbSecret(secret.ciphertext, target.id, secret.key_version, keys);
      return json(200, { password });
    }

    // 4b. Reset: password baru, diganti di Auth, lalu disimpan terenkripsi.
    if (!target.auth_id) return json(409, { error: 'no-auth-account' });
    if (await writeAudit('RESET_SECRET')) return json(500, { error: 'audit-failed' });

    const password = generateWbPassword();
    const { error: updateError } = await admin.auth.admin.updateUserById(target.auth_id, { password });
    if (updateError) return json(500, { error: 'auth-update-failed' });

    const { keys, current } = loadKeys();
    const sealed = await encryptWbSecret(password, target.id, current, keys);
    const { error: storeError } = await admin.from('wb_secrets').upsert({
      user_id: target.id,
      ciphertext: sealed.ciphertext,
      key_version: sealed.keyVersion,
      updated_at: new Date().toISOString(),
    });
    if (storeError) {
      // Password di Auth sudah berubah tapi belum tersimpan. Password tidak dikembalikan.
      return json(500, {
        error: 'store-failed',
        message: 'Password sudah diubah tapi belum tersimpan. Ulangi reset.',
      });
    }
    return json(200, { password });
  } catch (err) {
    // Jangan bocorkan detail (bisa memuat kunci atau data). Catat ke log server saja.
    console.error('wb-secret error:', (err as Error).name);
    return json(500, { error: 'internal' });
  }
});
