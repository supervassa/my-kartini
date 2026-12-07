// Edge Function: minta tautan reset password (publik, tanpa login).
// WB memakai nomor induk, pengajar memakai username, staf memakai email login.
// Tautan dikirim ke email kontak. WB tanpa email kontak diarahkan hubungi admin.
// Untuk akun yang tidak ada atau nonaktif, balasannya sama dengan yang berhasil (tidak membocorkan akun).
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, APP_URL, APP_ORIGIN (opsional),
//          BREVO_API_KEY, MAIL_FROM
// Deploy: supabase functions deploy minta-reset-password --no-verify-jwt

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import {
  kirimTautanReset,
  kontakReset,
  MailNotConfiguredError,
} from '../_shared/resetPassword.ts';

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

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'bad-json' });
  }

  const tipe = str(body.tipe);
  const identifier = str(body.identifier).toLowerCase();
  if (!identifier || identifier.length > 254) return json(400, { error: 'bad-request' });
  // Isian berisi "@" dianggap email login staf. Selain itu: nomor induk (wb) atau username (pengajar).
  if (!identifier.includes('@') && tipe !== 'wb' && tipe !== 'pengajar') {
    return json(400, { error: 'bad-request' });
  }

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, clientOptions);

    let query = admin
      .from('users')
      .select('id, role, nama, email, email_kontak, status_aktif, status_wb');
    if (identifier.includes('@')) {
      query = query.eq('email', identifier).in('role', ['superadmin', 'admin', 'pengajar']);
    } else if (tipe === 'wb') {
      query = query.eq('nomor_induk', identifier).eq('role', 'wb');
    } else {
      query = query.eq('username', identifier).eq('role', 'pengajar');
    }
    const { data: target, error: dbError } = await query.maybeSingle();
    if (dbError) return json(500, { error: 'db-error' });

    const nonaktif = target?.status_aktif === false || target?.status_wb === 'NONAKTIF';
    // Akun tidak ada atau nonaktif: balasan sama dengan yang berhasil.
    if (!target || nonaktif || !target.email) return json(200, { ok: true });

    const kontak = kontakReset(target);
    if (!kontak) {
      return json(422, {
        error: 'email-kontak-kosong',
        message:
          'Akun ini belum punya email kontak. Hubungi admin PKBM KARTINI untuk mereset password.',
      });
    }

    await kirimTautanReset(admin, {
      authEmail: target.email,
      toEmail: kontak,
      nama: target.nama,
      appUrl: Deno.env.get('APP_URL') ?? '',
    });

    // Jejak audit: akun yang meminta reset (tidak ada aktor staf di alur publik).
    const { error: auditError } = await admin.from('audit_logs').insert({
      id: crypto.randomUUID(),
      action: 'UPDATE',
      module: 'RESET_PASSWORD',
      target_id: target.id,
      target_type: target.role,
      performed_by: target.id,
      performed_by_name: target.nama,
      performed_by_email: target.email,
      occurred_at: new Date().toISOString(),
      metadata: { event: 'MINTA_RESET_PUBLIK' },
    });
    if (auditError) console.warn('audit gagal:', auditError.message);

    return json(200, { ok: true });
  } catch (err) {
    if (err instanceof MailNotConfiguredError) {
      return json(503, {
        error: 'mail-not-configured',
        message: 'Pengiriman email belum aktif. Hubungi admin PKBM KARTINI.',
      });
    }
    // Pesan error sudah bebas data pribadi (lihat _shared/resetPassword.ts).
    console.error('minta-reset-password error:', (err as Error).name, (err as Error).message);
    return json(502, {
      error: 'reset-email-failed',
      message: 'Email reset gagal dikirim. Coba lagi beberapa saat lagi.',
    });
  }
});
