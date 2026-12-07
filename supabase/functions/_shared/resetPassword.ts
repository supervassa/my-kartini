// Tautan reset password untuk WB, pengajar, dan staf.
//
// Alur: Supabase Auth membuat tautan (generateLink, tanpa mengirim email), lalu tautan
// dikirim lewat Brevo (API email transaksional) ke email kontak. Tidak memakai resetPasswordForEmail:
// email login WB dan pengajar alamat sintetis (*.local) yang tidak bisa menerima email,
// jadi tautan harus dikirim ke email kontak yang diisi pengguna.
//
// Secrets: BREVO_API_KEY, MAIL_FROM (format "Nama <email>"; email harus pengirim yang sudah
// diverifikasi di Brevo, contoh "PKBM KARTINI <nama@contoh.com>").

import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

type Admin = ReturnType<typeof createClient>;

export class MailNotConfiguredError extends Error {}

const SINTETIS = /\.local$/i;

export function alamatNyata(email: string | null | undefined): email is string {
  return !!email && email.includes('@') && !SINTETIS.test(email);
}

// Alamat tujuan tautan. WB hanya lewat email kontak. Staf dan pengajar boleh memakai
// email login kalau itu alamat sungguhan (akun lama yang login dengan email).
export function kontakReset(target: {
  role: string;
  email?: string | null;
  email_kontak?: string | null;
}): string | null {
  const kontak = (target.email_kontak ?? '').trim();
  if (kontak) return kontak;
  if (target.role === 'wb') return null;
  return alamatNyata(target.email) ? target.email : null;
}

const escapeHtml = (teks: string): string =>
  teks
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// "PKBM KARTINI <nama@contoh.com>" -> { name, email }. Format tanpa nama juga diterima.
function parseFrom(from: string): { name: string; email: string } | null {
  const cocok = /^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(from);
  if (cocok) return { name: cocok[1] || 'PKBM KARTINI', email: cocok[2] };
  const polos = from.trim();
  if (/^[^\s@]+@[^\s@]+$/.test(polos)) return { name: 'PKBM KARTINI', email: polos };
  return null;
}

export async function kirimEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const apiKey = Deno.env.get('BREVO_API_KEY');
  const from = Deno.env.get('MAIL_FROM');
  if (!apiKey || !from) throw new MailNotConfiguredError('mail-secrets-missing');
  const pengirim = parseFrom(from);
  if (!pengirim) throw new MailNotConfiguredError('mail-from-invalid');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: pengirim,
      to: [{ email: opts.to }],
      subject: opts.subject,
      htmlContent: opts.html,
      textContent: opts.text,
    }),
  });
  if (!res.ok) {
    // Catat status HTTP dan kode error Brevo saja. Alamat tujuan dan isi email tidak dicatat.
    let kode = '-';
    try {
      const data = (await res.json()) as { code?: string };
      kode = data.code ?? '-';
    } catch {
      kode = '-';
    }
    throw new Error(`brevo-mail status ${res.status} kode ${kode}`);
  }
}

export async function kirimTautanReset(
  admin: Admin,
  opts: { authEmail: string; toEmail: string; nama: string; appUrl: string },
): Promise<void> {
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: opts.authEmail,
    options: { redirectTo: `${opts.appUrl}/reset-password` },
  });
  const link = data?.properties?.action_link;
  if (error || !link) throw new Error(`generate-link-failed: ${error?.message ?? 'tanpa tautan'}`);

  const nama = escapeHtml(opts.nama || 'Pengguna');
  const linkAman = escapeHtml(link);
  await kirimEmail({
    to: opts.toEmail,
    subject: 'Reset password akun mykartini',
    html: `<p>Halo ${nama},</p>
<p>Kami menerima permintaan reset password untuk akun mykartini Anda. Tekan tautan berikut untuk membuat password baru:</p>
<p><a href="${linkAman}">Buat password baru</a></p>
<p>Jika Anda tidak meminta reset, abaikan email ini. Password Anda tidak berubah.</p>
<p>PKBM KARTINI Jember</p>`,
    text: `Halo ${opts.nama || 'Pengguna'},\n\nKami menerima permintaan reset password untuk akun mykartini Anda. Buka tautan ini untuk membuat password baru:\n${link}\n\nJika Anda tidak meminta reset, abaikan email ini. Password Anda tidak berubah.\n\nPKBM KARTINI Jember`,
  });
}
