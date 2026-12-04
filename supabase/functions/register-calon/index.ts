// Edge Function: pendaftaran calon WB (formulir publik).
// Membuat akun Auth, profil users (calon_wb), dan registrations dalam satu alur.
// Kalau salah satu gagal, yang sudah dibuat dihapus lagi.
//
// Tidak butuh login: dipanggil dari halaman pendaftaran dengan anon key.
// Deadline pembayaran (48 jam) dihitung di server.
// Formulir hanya diterima di dalam periode pendaftaran (tabel registration_periods, lihat
// ../_shared/periodePendaftaran.js). Di luar periode dibalas 403.
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, APP_URL, APP_ORIGIN (opsional)

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { hariIniWib, statusPendaftaran } from '../_shared/periodePendaftaran.js';

const DEADLINE_HOURS = 48;
const JENIS_KELAMIN = ['L', 'P'];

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

// Cari WB aktif (role wb, status_wb AKTIF) yang punya salah satu nilai ini.
// Pencocokan `eq` per kolom, bukan filter .or(), supaya isi email tidak bisa mengubah filter.
async function cariWbAktif(
  admin: ReturnType<typeof createClient>,
  pasangan: [string, string][],
): Promise<boolean> {
  for (const [kolom, nilai] of pasangan) {
    if (!nilai) continue;
    const { data, error } = await admin
      .from('users')
      .select('id')
      .eq('role', 'wb')
      .eq('status_wb', 'AKTIF')
      .eq(kolom, nilai)
      .limit(1);
    if (error) throw error;
    if (data && data.length > 0) return true;
  }
  return false;
}

// "2026-12-01" -> "1 Desember 2026" untuk pesan ke calon.
const tanggalIndonesia = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'method-not-allowed' });

  let f: Record<string, unknown>;
  try {
    f = await req.json();
  } catch {
    return json(400, { error: 'bad-json' });
  }

  const namaLengkap = str(f.namaLengkap);
  const email = str(f.email).toLowerCase();
  const noHp = str(f.noHp);
  const nik = str(f.nik);
  const nisn = str(f.nisn);
  const tempatLahir = str(f.tempatLahir);
  const tanggalLahir = str(f.tanggalLahir);
  const jenisKelamin = str(f.jenisKelamin);
  const alamat = str(f.alamat);

  if (namaLengkap.length < 2 || namaLengkap.length > 100) return json(400, { error: 'nama' });
  if (email.length < 5 || email.length > 254 || !email.includes('@')) return json(400, { error: 'email' });
  if (!noHp || noHp.length > 30) return json(400, { error: 'no-hp' });
  if (!/^\d{16}$/.test(nik)) return json(400, { error: 'nik', message: 'NIK harus 16 digit angka.' });
  if (nisn.length > 30) return json(400, { error: 'nisn' });
  if (!tempatLahir || tempatLahir.length > 100) return json(400, { error: 'tempat-lahir' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir)) return json(400, { error: 'tanggal-lahir' });
  if (!JENIS_KELAMIN.includes(jenisKelamin)) return json(400, { error: 'jenis-kelamin' });
  if (!alamat || alamat.length > 500) return json(400, { error: 'alamat' });

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, clientOptions);

    // Cek jadwal dulu, sebelum ada akun yang dibuat.
    const { data: periodeRow, error: periodeError } = await admin
      .from('registration_periods')
      .select('opens_on, closes_on')
      .eq('id', 1)
      .maybeSingle();
    if (periodeError) return json(500, { error: 'db-error' });
    const periode = periodeRow
      ? { opensOn: periodeRow.opens_on, closesOn: periodeRow.closes_on }
      : null;
    const status = statusPendaftaran(periode, hariIniWib());
    if (status === 'belum-buka') {
      return json(403, {
        error: 'pendaftaran-belum-dibuka',
        message: `Pendaftaran belum dibuka. Dibuka mulai ${tanggalIndonesia(periode!.opensOn)}.`,
      });
    }
    if (status !== 'buka') {
      return json(403, { error: 'pendaftaran-ditutup', message: 'Pendaftaran sedang ditutup.' });
    }

    // WB yang sudah aktif tidak boleh mendaftar lagi. Dicek lewat NIK atau email
    // (email akun dan email kontak) terhadap WB dengan status AKTIF.
    const cocok = await cariWbAktif(admin, [
      ['nik', nik],
      ['email', email],
      ['email_kontak', email],
    ]);
    if (cocok) {
      return json(409, {
        error: 'wb-aktif',
        message: 'NIK atau email ini sudah terdaftar sebagai Warga Belajar aktif. Tidak perlu mendaftar lagi.',
      });
    }

    // Password acak sekali pakai. Calon membuat password asli lewat tautan email.
    const password = `Tmp-${crypto.randomUUID()}`;
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError || !created.user) {
      if (/already|registered|exists/i.test(createError?.message ?? '')) {
        return json(409, { error: 'email-taken', message: 'Email sudah terdaftar. Gunakan email lain atau login.' });
      }
      return json(500, { error: 'auth-create-failed' });
    }
    const uid = created.user.id;
    const rollback = async () => {
      await admin.from('registrations').delete().eq('id', uid);
      await admin.from('users').delete().eq('id', uid);
      await admin.auth.admin.deleteUser(uid).catch(() => {});
    };

    const { error: userError } = await admin.from('users').insert({
      id: uid,
      auth_id: uid,
      role: 'calon_wb',
      kd_role: 21,
      nama: namaLengkap,
      email,
      status_aktif: true,
      registration_id: uid,
    });
    if (userError) {
      await rollback();
      return json(500, { error: 'db-error' });
    }

    const deadlineAt = new Date(Date.now() + DEADLINE_HOURS * 3600 * 1000).toISOString();
    const { error: regError } = await admin.from('registrations').insert({
      id: uid,
      status: 'MENUNGGU_PEMBAYARAN',
      nama_lengkap: namaLengkap,
      email,
      no_hp: noHp,
      nik,
      nisn,
      tempat_lahir: tempatLahir,
      tanggal_lahir: tanggalLahir,
      jenis_kelamin: jenisKelamin,
      alamat,
      deadline_at: deadlineAt,
    });
    if (regError) {
      await rollback();
      return json(500, { error: 'db-error' });
    }

    // Tautan set password. Kegagalan kirim email tidak membatalkan pendaftaran.
    const appUrl = Deno.env.get('APP_URL') ?? '';
    const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
    await anon.auth.resetPasswordForEmail(email, { redirectTo: `${appUrl}/reset-password` });

    return json(200, { uid, email, deadlineAt });
  } catch (err) {
    console.error('register-calon error:', (err as Error).name);
    return json(500, { error: 'internal' });
  }
});
