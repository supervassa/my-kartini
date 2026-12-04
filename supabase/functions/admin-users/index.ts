// Edge Function: operasi akun yang butuh service role (Admin API Auth).
// Pengganti pembuatan akun lewat app Firebase kedua di browser.
//
// Hanya staff aktif yang boleh memanggil. Superadmin dibutuhkan untuk membuat admin.
// Setiap aksi dicatat di audit_logs.
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (disediakan Supabase),
//          WB_SECRET_KEY_V<n>, WB_SECRET_CURRENT_VERSION (lihat _shared/secretKeys.ts),
//          APP_URL (untuk tautan di email reset, mis. https://kartini.edukasilab.my.id),
//          APP_ORIGIN (opsional, CORS)
//
// Aksi (POST JSON):
//   createWb       { nama, nik, nomorInduk, paket, tahunAngkatan, nisn?, ...profil }
//   createStaff    { role: "pengajar" | "admin", nama, email, username?, emailKontak?, noHp? }
//   deleteAccount  { userId }
//   sendResetEmail { userId }

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { encryptWbSecret, generateWbPassword } from '../_shared/wbSecret.ts';
import { loadKeys } from '../_shared/secretKeys.ts';
import {
  kirimTautanReset,
  kontakReset,
  MailNotConfiguredError,
} from '../_shared/resetPassword.ts';

const WB_EMAIL_DOMAIN = 'wb.pkbm-kartini.local'; // sama dengan src/utils/wbLogin.js
const PAKET = ['Paket A', 'Paket B', 'Paket C'];
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;

// Field profil WB yang boleh dikirim saat membuat akun (camelCase -> kolom).
const WB_PROFILE_COLUMNS: Record<string, string> = {
  noHp: 'no_hp',
  emailKontak: 'email_kontak',
  jenisKelamin: 'jenis_kelamin',
  agama: 'agama',
  tempatLahir: 'tempat_lahir',
  tanggalLahir: 'tanggal_lahir',
  alamat: 'alamat',
  sekolahAsal: 'sekolah_asal',
  namaAyah: 'nama_ayah',
  namaIbu: 'nama_ibu',
  tingkat: 'tingkat',
  nis: 'nis',
};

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

// Kode error Postgres -> respons HTTP yang bisa dibaca UI.
function dbFailure(error: { code?: string; message?: string }): Response {
  if (error.code === '23505') {
    const msg = error.message ?? '';
    if (msg.includes('users_nik_key')) {
      return json(409, { error: 'nik-taken', message: 'NIK sudah terdaftar atas nama Warga Belajar lain.' });
    }
    if (msg.includes('users_nomor_induk_key')) {
      return json(409, { error: 'nomor-induk-taken', message: 'Nomor Induk sudah dipakai Warga Belajar lain.' });
    }
    if (msg.includes('users_username_key')) {
      return json(409, { error: 'username-taken', message: 'Username sudah dipakai pengajar lain.' });
    }
    return json(409, { error: 'duplicate', message: 'Data sudah ada.' });
  }
  if (error.code === '23503') {
    return json(409, {
      error: 'has-history',
      message: 'Akun ini masih punya riwayat (presensi, tagihan, atau sesi). Nonaktifkan saja.',
    });
  }
  return json(500, { error: 'db-error' });
}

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

    // 2. Staff aktif?
    const { data: actor } = await admin
      .from('users')
      .select('id, nama, email, role, status_aktif')
      .eq('auth_id', authData.user.id)
      .maybeSingle();
    if (!actor || !['admin', 'superadmin'].includes(actor.role) || actor.status_aktif === false) {
      return json(403, { error: 'forbidden' });
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'bad-json' });
    }

    const writeAudit = async (
      action: string,
      moduleName: string,
      targetId: string,
      targetType: string,
      metadata: Record<string, unknown> = {},
    ) => {
      const { error } = await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        action,
        module: moduleName,
        target_id: targetId,
        target_type: targetType,
        performed_by: actor.id,
        performed_by_name: actor.nama,
        performed_by_email: actor.email,
        occurred_at: new Date().toISOString(),
        metadata,
      });
      if (error) console.warn('audit gagal:', error.message);
    };

    // Simpan password terenkripsi untuk user (WB atau pengajar).
    const storeSecret = async (userId: string, password: string) => {
      const { keys, current } = loadKeys();
      const sealed = await encryptWbSecret(password, userId, current, keys);
      const { error } = await admin.from('wb_secrets').insert({
        user_id: userId,
        ciphertext: sealed.ciphertext,
        key_version: sealed.keyVersion,
      });
      if (error) throw error;
    };

    // Buang akun Auth yang sudah dibuat tapi profilnya gagal ditulis.
    const rollbackAuth = async (userId: string) => {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
    };

    switch (body.action) {
      // ---------------------------------------------------------------
      case 'createWb': {
        if (!['admin', 'superadmin'].includes(actor.role)) return json(403, { error: 'forbidden' });
        const nama = str(body.nama);
        const nik = str(body.nik);
        const ni = str(body.nomorInduk);
        const paket = str(body.paket);
        const tahunAngkatan = str(body.tahunAngkatan);
        if (nama.length < 2 || nama.length > 100) return json(400, { error: 'nama' });
        if (!/^\d{16}$/.test(nik)) {
          return json(400, { error: 'nik', message: 'NIK wajib diisi dan harus 16 digit angka.' });
        }
        if (!/^\d{6,20}$/.test(ni)) return json(400, { error: 'nomor-induk' });
        if (!PAKET.includes(paket)) return json(400, { error: 'paket' });
        if (!tahunAngkatan || tahunAngkatan.length > 20) return json(400, { error: 'tahun-angkatan' });

        const profile: Record<string, string> = {};
        for (const [camel, column] of Object.entries(WB_PROFILE_COLUMNS)) {
          const v = str(body[camel]);
          if (v) profile[column] = camel === 'emailKontak' ? v.toLowerCase() : v;
        }

        const password = generateWbPassword();
        const email = `${ni}@${WB_EMAIL_DOMAIN}`;
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        });
        if (createError || !created.user) {
          const msg = createError?.message ?? '';
          if (/already|registered|exists/i.test(msg)) {
            return json(409, { error: 'nomor-induk-taken', message: 'Nomor Induk sudah dipakai Warga Belajar lain.' });
          }
          return json(500, { error: 'auth-create-failed' });
        }
        const uid = created.user.id;

        const { error: insertError } = await admin.from('users').insert({
          id: uid,
          auth_id: uid,
          role: 'wb',
          kd_role: 22,
          nama,
          email,
          status_aktif: null,
          status_wb: 'AKTIF',
          nomor_induk: ni,
          nik,
          paket,
          tahun_angkatan: tahunAngkatan,
          nisn: str(body.nisn) || 'NISN belum ada',
          ...profile,
        });
        if (insertError) {
          await rollbackAuth(uid);
          return dbFailure(insertError);
        }

        try {
          await storeSecret(uid, password);
        } catch (err) {
          console.error('simpan password WB gagal:', (err as Error).name);
          await admin.from('users').delete().eq('id', uid);
          await rollbackAuth(uid);
          return json(500, { error: 'secret-store-failed' });
        }

        await writeAudit('CREATE', 'MANAJEMEN_WB', uid, 'wb', { nama, nomorInduk: ni });
        return json(200, { uid, nomorInduk: ni, password });
      }

      // ---------------------------------------------------------------
      case 'createStaff': {
        const role = str(body.role);
        if (role !== 'pengajar' && role !== 'admin') return json(400, { error: 'role' });
        if (role === 'admin' && actor.role !== 'superadmin') return json(403, { error: 'forbidden' });

        const nama = str(body.nama);
        if (nama.length < 2 || nama.length > 100) return json(400, { error: 'nama' });
        const emailLogin = str(body.email).toLowerCase();
        if (emailLogin.length < 5 || emailLogin.length > 254) return json(400, { error: 'email' });

        const username = str(body.username).toLowerCase();
        if (role === 'pengajar' && !USERNAME_RE.test(username)) {
          return json(400, {
            error: 'username',
            message: 'Username 3–30 karakter: huruf kecil, angka, titik, strip, atau garis bawah.',
          });
        }
        if (role === 'admin' && (username.length < 2 || username.length > 50)) {
          return json(400, { error: 'username', message: 'Username admin 2–50 karakter.' });
        }
        const emailKontak = str(body.emailKontak).toLowerCase();
        const noHp = str(body.noHp);

        // Pengajar: password acak yang bisa dibacakan admin (disimpan terenkripsi).
        // Admin: password dari superadmin bila diisi (8–72 karakter, tanpa tautan reset).
        // Bila kosong, dibuat acak dan pemiliknya memakai tautan reset.
        const givenPassword = typeof body.password === 'string' ? body.password : '';
        if (role === 'admin' && givenPassword && (givenPassword.length < 8 || givenPassword.length > 72)) {
          return json(400, { error: 'password', message: 'Password minimal 8 karakter.' });
        }
        const usePassword = role === 'admin' && givenPassword !== '';
        const password = role === 'pengajar'
          ? generateWbPassword()
          : usePassword ? givenPassword : `Tmp-${crypto.randomUUID()}`;
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email: emailLogin,
          password,
          email_confirm: true,
        });
        if (createError || !created.user) {
          const msg = createError?.message ?? '';
          if (/already|registered|exists/i.test(msg)) {
            return json(409, {
              error: 'email-taken',
              message: role === 'pengajar'
                ? 'Username sudah dipakai pengajar lain.'
                : 'Email sudah terdaftar.',
            });
          }
          return json(500, { error: 'auth-create-failed' });
        }
        const uid = created.user.id;

        const { error: insertError } = await admin.from('users').insert({
          id: uid,
          auth_id: uid,
          role,
          kd_role: role === 'admin' ? 11 : 33,
          nama,
          email: emailLogin,
          status_aktif: true,
          username,
          ...(emailKontak ? { email_kontak: emailKontak } : {}),
          ...(noHp ? { no_hp: noHp } : {}),
        });
        if (insertError) {
          await rollbackAuth(uid);
          return dbFailure(insertError);
        }

        if (role === 'pengajar') {
          try {
            await storeSecret(uid, password);
          } catch (err) {
            console.error('simpan password pengajar gagal:', (err as Error).name);
            await admin.from('users').delete().eq('id', uid);
            await rollbackAuth(uid);
            return json(500, { error: 'secret-store-failed' });
          }
        } else if (!usePassword) {
          const appUrl = Deno.env.get('APP_URL') ?? '';
          const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
          await anon.auth.resetPasswordForEmail(emailLogin, { redirectTo: `${appUrl}/reset-password` });
        }

        await writeAudit(
          'CREATE',
          role === 'pengajar' ? 'MANAJEMEN_PENGAJAR' : 'MANAJEMEN_ADMIN',
          uid,
          role,
          { nama, ...(username ? { username } : {}) },
        );
        return json(200, {
          uid,
          ...(role === 'pengajar' ? { username, password } : {}),
        });
      }

      // ---------------------------------------------------------------
      case 'deleteAccount': {
        const userId = str(body.userId);
        if (!userId || userId === actor.id) return json(400, { error: 'bad-request' });

        const { data: target } = await admin
          .from('users')
          .select('id, auth_id, role, nama, email')
          .eq('id', userId)
          .maybeSingle();
        if (!target) return json(404, { error: 'user-not-found' });
        // Sama dengan aturan RLS users_delete: hanya wb dan pengajar.
        if (!['wb', 'pengajar'].includes(target.role)) return json(403, { error: 'forbidden' });

        // Profil dulu. Kalau gagal (riwayat tercatat), akun Auth tetap utuh.
        const { error: deleteError } = await admin.from('users').delete().eq('id', target.id);
        if (deleteError) return dbFailure(deleteError);

        if (target.auth_id) {
          const { error: authDeleteError } = await admin.auth.admin.deleteUser(target.auth_id);
          if (authDeleteError) console.warn('hapus akun Auth gagal:', authDeleteError.message);
        }

        await writeAudit(
          'DELETE',
          target.role === 'wb' ? 'MANAJEMEN_WB' : 'MANAJEMEN_PENGAJAR',
          target.id,
          target.role,
          { nama: target.nama, email: target.email },
        );
        return json(200, { ok: true });
      }

      // ---------------------------------------------------------------
      case 'sendResetEmail': {
        const userId = str(body.userId);
        const { data: target } = await admin
          .from('users')
          .select('id, role, nama, email, email_kontak')
          .eq('id', userId)
          .maybeSingle();
        if (!target?.email) return json(404, { error: 'user-not-found' });

        // Email login WB dan pengajar alamat sintetis, jadi tautan dikirim ke email kontak.
        const kontak = kontakReset(target);
        if (!kontak) {
          return json(422, {
            error: 'email-kontak-kosong',
            message: 'Akun ini belum punya email kontak. Minta pengguna mengisinya di profil.',
          });
        }
        try {
          await kirimTautanReset(admin, {
            authEmail: target.email,
            toEmail: kontak,
            nama: target.nama,
            appUrl: Deno.env.get('APP_URL') ?? '',
          });
        } catch (err) {
          if (err instanceof MailNotConfiguredError) {
            return json(503, { error: 'mail-not-configured', message: 'Pengiriman email belum aktif.' });
          }
          return json(502, { error: 'reset-email-failed', message: 'Email reset gagal dikirim.' });
        }

        await writeAudit('UPDATE', 'MANAJEMEN_' + target.role.toUpperCase(), target.id, target.role, {
          event: 'RESET_PASSWORD',
        });
        return json(200, { ok: true });
      }

      default:
        return json(400, { error: 'unknown-action' });
    }
  } catch (err) {
    // Jangan bocorkan detail (bisa memuat kunci atau data). Catat nama error saja.
    console.error('admin-users error:', (err as Error).name);
    return json(500, { error: 'internal' });
  }
});
