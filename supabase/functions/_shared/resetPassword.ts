// Tautan reset password untuk WB, pengajar, dan staf.
//
// Alur: Supabase Auth membuat tautan (generateLink, tanpa mengirim email), lalu tautan
// dikirim lewat Cloudflare Email Sending ke email kontak. Tidak memakai resetPasswordForEmail:
// email login WB dan pengajar alamat sintetis (*.local) yang tidak bisa menerima email,
// jadi tautan harus dikirim ke email kontak yang diisi pengguna.
//
// Secrets: CF_ACCOUNT_ID, CF_API_TOKEN, MAIL_FROM (contoh: "PKBM KARTINI <no-reply@kartini.sch.id>").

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

export async function kirimEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const accountId = Deno.env.get('CF_ACCOUNT_ID');
  const token = Deno.env.get('CF_API_TOKEN');
  const from = Deno.env.get('MAIL_FROM');
  if (!accountId || !token || !from) throw new MailNotConfiguredError('mail-secrets-missing');

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/email/sending/send`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: opts.to, subject: opts.subject, html: opts.html, text: opts.text }),
    },
  );
  let data: { success?: boolean } | null = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok || data?.success === false) {
    // Jangan catat alamat tujuan atau isi email. Cukup status HTTP.
    throw new Error(`cloudflare-mail ${res.status}`);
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
  if (error || !link) throw new Error('generate-link-failed');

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
