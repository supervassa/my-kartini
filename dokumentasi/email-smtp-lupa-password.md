# Email SMTP dan Lupa Password

Dokumen ini mencatat pengaturan email Supabase Auth (SMTP) dan rencana lupa password untuk Warga Belajar (WB) dan pengajar. Status terakhir: 2 Desember 2026.

**Jangan tulis token, password, atau kredensial apa pun di dokumen ini.** Simpan hanya di Dashboard Supabase atau password manager.

---

## 1. Ringkasan

- Email yang dikirim Supabase Auth (reset password, tautan pembuatan password calon) memakai SMTP kustom.
- Penyedia SMTP: **Cloudflare Email Sending** (beta), domain pengirim `mail.kartini.sch.id`.
- Email dikirim lewat Supabase Auth. Aplikasi tidak mengirim email reset sendiri.
- Email notifikasi lain (tagihan, berita) masuk tabel `mail_outbox` dan **belum punya pengirim**. Belum terkirim sama sekali.

## 2. Pengaturan saat ini

### Cloudflare

| Item | Nilai |
| --- | --- |
| Menu | Compute → Email Service → Email Sending |
| Domain pengirim | `mail.kartini.sch.id` (onboarded 2 Desember 2026) |
| DNS | MX `cf-bounce.mail…`, SPF `cf-bounce.mail…`, DKIM `cf-bounce._domainkey.mail…`, DMARC `_dmarc.mail…` (sudah terbaca dari DNS) |
| DMARC | `p=reject` (sebaiknya `p=none` dulu selama tes, lalu naik) |
| Token SMTP | API token Cloudflare dengan izin Email Sending (Edit). Dibuat ulang (roll) 2 Desember 2026 setelah sempat tampil di chat |

Akun masih **Workers Free**. Pada paket ini email hanya terkirim ke **alamat yang sudah diverifikasi** (verified destination address). Untuk mengirim ke calon dan pengajar sungguhan, perlu upgrade ke **Workers Paid**. Upgrade adalah pembelian dan dilakukan oleh pemilik akun.

### Supabase (Authentication → SMTP Settings)

| Item | Nilai |
| --- | --- |
| Enable custom SMTP | Aktif |
| Sender email | `noreply@mail.kartini.sch.id` |
| Sender name | `PKBM KARTINI` |
| Host | `smtp.mx.cloudflare.net` |
| Port | `465` (implicit TLS) |
| Username | `api_token` (teks tetap, bukan nama akun) |
| Password | API token Cloudflare (hanya di form ini) |
| Rate limit | 30 email per jam dengan SMTP kustom. Atur di Authentication → Rate Limits |

Pengaturan ini juga perlu dicek:
- Site URL: `https://kartini.sch.id`
- Redirect URLs: `https://kartini.sch.id/login`, `https://kartini.sch.id/reset-password`
- Link tracking: matikan

## 3. Status tes

- **2 Desember 2026**: tes lupa password dari halaman login calon ke `vjivandro77@gmail.com` **belum berhasil**. Di database, `recovery_sent_at` untuk akun itu kosong, artinya email reset belum tercatat terkirim.
- Kemungkinan penyebab yang perlu dicek:
  1. Alamat tujuan belum diverifikasi di Cloudflare (akun Free).
  2. Penyimpanan SMTP di Supabase belum berhasil, atau password kosong.
  3. Domain `mail.kartini.sch.id` belum berstatus aktif di Cloudflare.
- Cara cek: Supabase Dashboard → Logs → Auth, dan Cloudflare → Email Sending → `mail.kartini.sch.id` → Activity log.
- Pesan "sudah dikirim" di layar selalu tampil, jadi tidak bisa dijadikan patokan keberhasilan.

## 4. Alur lupa password yang sudah ada

| Pengguna | Halaman | Pemanggilan | Catatan |
| --- | --- | --- | --- |
| Calon WB | `/pendaftaran/login` (CalonLoginPage) | `resetPasswordForEmail` ke email yang diisi | Email calon adalah email asli |
| Pengajar / admin | `/login` (LoginPage) | `resetPasswordForEmail` ke email yang diisi | Login pengajar memakai username |
| Pengajar profil | ProfilPengajar | `resetPasswordForEmail(currentUser.email)` | |
| Admin mengirim ulang | Manajemen (Edge `admin-users`, aksi `sendResetEmail`) | `resetPasswordForEmail(target.email)` | Memakai `users.email` |

Tautan reset selalu mengarah ke `${APP_URL}/reset-password`.

## 5. Yang perlu dikerjakan untuk WB dan pengajar

### WB (belum bisa lupa password lewat email)

- WB login dengan **Nomor Induk**. Email login WB dibuat otomatis: `<nomor induk>@wb.pkbm-kartini.local` (lihat `src/utils/wbLogin.js`). Domain ini **fiktif** dan tidak bisa menerima email.
- Akibatnya, `resetPasswordForEmail` untuk WB tidak sampai ke siapa pun.
- Rencana perbaikan:
  1. Reset password WB dikirim ke **email kontak** WB (`users.email_kontak`), bukan email login.
  2. Kolom email kontak wajib diisi untuk WB yang ingin bisa reset lewat email. Tambahkan di form WB dan validasi bahwa itu alamat yang nyata.
  3. Untuk WB tanpa email kontak, admin tetap bisa reset password lewat halaman WB (sudah ada aksi reset di admin).
  4. Aksi `sendResetEmail` di `admin-users` perlu memilih alamat: email kontak untuk WB, email login untuk pengajar.
  5. Halaman reset untuk WB perlu login lewat Nomor Induk, bukan email. Halaman login calon belum mendukung ini.

### Pengajar

- Login memakai username atau email. Cek apakah `users.email` pengajar adalah alamat nyata. Kalau pengajar memakai domain fiktif `pengajar.pkbm-kartini.local`, terapkan aturan yang sama seperti WB.
- Halaman reset di LoginPage dan ProfilPengajar sudah ada. Yang perlu dicek: alamat yang dikirim harus alamat yang bisa menerima email.

### Umum

- **Pesan error**: halaman reset sekarang menampilkan pesan sukses walau pengiriman gagal. Ubah supaya kegagalan terlihat, minimal di log.
- **Rate limit**: naikkan batas email kalau banyak pengguna minta reset dalam satu jam.
- **Template email**: ganti kalimat "Reset password" di Supabase agar jelas untuk WB dan pengajar bahwa itu tautan membuat atau mengganti password.
- **Keamanan**: tautan reset berlaku terbatas. Tidak ada password yang dikirim lewat email.

## 6. Checklist sebelum dipakai untuk WB dan pengajar

- [ ] Tes lupa password calon berhasil ke alamat terverifikasi.
- [ ] Workers Paid aktif (untuk alamat umum).
- [ ] Site URL dan Redirect URLs Supabase sudah sesuai domain produksi.
- [ ] Email kontak WB tersimpan dan diverifikasi formatnya.
- [ ] Aksi `sendResetEmail` memakai alamat yang benar per peran.
- [ ] Rate limit sudah dinaikkan sesuai kebutuhan.
- [ ] Pengirim untuk `mail_outbox` (tagihan, berita) sudah dibuat, atau fitur itu dinyatakan belum aktif.

## 7. Hal yang belum ada

- Pengirim untuk tabel `mail_outbox`. Email tagihan dan berita belum terkirim.
- Reset password WB lewat Nomor Induk dan email kontak.
- Template email Supabase yang sudah disesuaikan untuk WB dan pengajar.
