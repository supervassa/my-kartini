# Rencana migrasi Firestore ke PostgreSQL

Status: **berjalan**. Stack sudah dikonfirmasi (Supabase). Lihat "Status (2026-11-22)" di bawah. Kode aplikasi belum diubah.

Tujuan: pindah penuh data dan akses dari Firestore ke PostgreSQL, termasuk realtime, autentikasi, dan aturan akses.

## Inventaris

### Collection (dari `firestore.rules`)

| Collection | Isi | Catatan migrasi |
| --- | --- | --- |
| `users` | Profil per uid: email, role, kd_role, status, lastLogin | Email privat. Hanya pemilik yang boleh baca. |
| `admins` | Data admin per uid, status aktif | Dibuat oleh superadmin. |
| `wbNik` | Index NIK ke uid (doc id = NIK) | Jadi `UNIQUE` constraint. |
| `wbSecrets` | `pwd` (password plaintext), `nomorInduk` | Lihat "Catatan keamanan". |
| `wbPhotos` | Foto WB, base64, per uid | Pindah ke Storage, atau kolom biner. |
| `registrations` | Pendaftaran calon WB | |
| `subjects` | Mata pelajaran | |
| `schedules` | Jadwal | |
| `classSessions` | Sesi kelas, dipakai `isClassSessionActive` | |
| `presensi` | Kehadiran WB, menerima `fotoBase64` dan lokasi | |
| `tugas` | Tugas | |
| `invoices` | Tagihan keuangan | |
| `news` | Berita dan pengumuman | Dipakai halaman `/admin/konten`. |
| `konten` | Konten publik untuk guest | Ada di rules, belum ditemukan di kode service. Cek apakah masih dipakai. |
| `notifications` | Notifikasi | |
| `notificationReads` | Status baca per uid | |
| `auditLogs` | Log aksi, append-only | Bisa dibuat tidak bisa diubah di Postgres. |
| `mail` | Antrian email `{to, message:{subject, html}}` | Format cocok dengan Firebase Trigger Email extension. Perlu pengganti pengirim email. |

Firebase Storage sudah di-init di `src/config/firebase.js`, tapi tidak ditemukan pemanggilan upload. Jadi belum dipakai.

### File terdampak (jumlah operasi Firestore per file)

- `src/services/adminServices.js`: 52
- `src/services/wbServices.js`: 11
- `src/services/pengajarServices.js`: 9
- `src/context/AuthContext.jsx`: 9
- `src/services/registrationServices.js`: 7
- `src/services/adminManagement.js`: 6
- `src/pages/admin/DashboardOverviewPage.jsx`: 6
- Sekitar 30 file lain: 1 sampai 5 operasi

Total 40 file import `firebase/firestore`. 30 file memakai `onSnapshot` (84 pemanggilan).

Ada 6 `runTransaction` atau `writeBatch`. Ada 77 `serverTimestamp`.

## Catatan keamanan (temuan saat inventaris)

**`wbSecrets` menyimpan password WB dalam bentuk plaintext** (`src/services/adminServices.js:279-283`, field `pwd: password`). Staff bisa membacanya lagi lewat `getWBPassword`. Ini risiko besar jika database bocor.

Saran untuk migrasi: jangan bawa field `pwd` ke Postgres. Ganti dengan reset password lewat email. Ini mengubah fitur "admin bisa membacakan password WB yang lupa", jadi perlu keputusan (lihat di bawah).

## Keputusan yang perlu dikonfirmasi

1. **Stack.** Rekomendasi: **Supabase** (Postgres + Auth + Realtime + RLS + Storage). Alternatif: Postgres sendiri + API Express/NestJS.
2. **Autentikasi.** Rekomendasi: pindah ke Supabase Auth, mengikuti stack. Alternatif: tetap Firebase Auth, dan backend memverifikasi token pakai `firebase-admin`.
3. **Password WB.** Rekomendasi: hentikan penyimpanan `pwd`. Migrasi user dengan reset password lewat email. Hash password Firebase tidak bisa langsung dipakai di sistem auth lain.
4. **Email (`mail`).** Pengganti pengirim email: fungsi server atau worker yang membaca tabel antrian.
5. **Foto (`wbPhotos`, `presensi`).** Rekomendasi: Storage, simpan URL di Postgres.

## Alasan rekomendasi Supabase

- Postgres asli. Data bisa diekspor kapan saja.
- Realtime bawaan, pengganti `onSnapshot`.
- RLS menggantikan sebagian besar `firestore.rules`.
- Auth dan Storage dalam satu layanan, jadi tidak perlu membangun banyak komponen sendiri.

Risiko: ketergantungan pada fitur Supabase (Auth, Realtime, RLS). Biaya paket perlu dihitung. Policy RLS harus diuji ketat.

## Pemetaan konsep

| Firestore | PostgreSQL |
| --- | --- |
| collection / document | tabel / baris |
| doc id (uid, NIK) | primary key |
| subcollection | foreign key |
| field array / map | `jsonb` atau tabel relasi |
| `onSnapshot` | Realtime (channel per tabel) |
| `serverTimestamp()` | `timestamptz DEFAULT now()` |
| `runTransaction` / `writeBatch` | transaction SQL |
| `firestore.rules` | RLS policy dan pengecekan di server |
| doc `wbNik` sebagai index unik | `UNIQUE` constraint |

## Hal yang perlu dipikirkan

- `firestore-security-review.md` menulis bahwa admin provisioning dan perubahan role dilakukan lewat "trusted backend". Di repo sekarang backend itu belum ada, dan tidak ada folder `functions`. Migrasi jadi kesempatan membuat operasi privileged (buat user, ubah role, tulis audit log) di sisi server.
- Pengecekan akses per fitur (misalnya presensi hanya saat sesi aktif) harus dipindah ke policy atau server. Jangan hanya dicek di frontend.

## Tahapan

0. Konfirmasi keputusan di atas.
1. **Skema SQL.** Buat tabel, FK, `UNIQUE`, index, dan tipe data dari inventaris. Simpan di `supabase/migrations/` atau `db/schema.sql`.
2. **Ekspor Firestore.** Skrip Admin SDK menulis JSON per collection. Perhatikan tipe `Timestamp`, array, map, dan `GeoPoint`.
3. **Impor.** Skrip memasukkan data ke Postgres. Validasi jumlah baris per tabel dan cek sampel data.
4. **Autentikasi.** Migrasi user sesuai keputusan nomor 2 dan 3.
5. **Data layer.** Ganti `src/services/*.js` satu per satu. Urutan:
   1. `users`, `wbNik`, `AuthContext`
   2. `registrations`
   3. Akademik: `subjects`, `schedules`, `classSessions`, `presensi`, `tugas`
   4. Keuangan: `invoices`
   5. Notifikasi: `notifications`, `notificationReads`
   6. `news`, `konten`
   7. Admin dan `auditLogs`
6. **Realtime.** Ganti 30 file yang memakai `onSnapshot`. Mulai dari hook pusat seperti `useNotifications`.
7. **Akses.** Tulis RLS policy per tabel dari setiap blok `match` di `firestore.rules`. Uji dengan role admin, superadmin, pengajar, WB, calon, dan guest.
8. **Foto dan email.** Pindahkan foto ke Storage dan ganti pengirim email.
9. **Cutover.** Hentikan penulisan ke Firestore, ekspor terakhir, impor, ganti env, pantau. Firestore tetap ada sampai sistem stabil, sebagai rollback.
10. **Bersih-bersih.** Hapus `firebase/firestore`, `firebase/storage`, dan `firestore.rules` setelah stabil.

## Yang belum dicek

- Isi lengkap `classSessions` dan `presensi` (apakah foto disimpan di dokumen).
- Apakah `konten` masih dipakai.
- Apakah ekstensi Trigger Email benar-benar terpasang di project Firebase (cek di console).
- Skrip di folder `scripts/` yang memakai Admin SDK.

## Status (2026-11-22)

Sudah dibuat:
- Skema: `supabase/migrations/20261122100000_init_schema.sql`
- RLS dan trigger guard: `supabase/migrations/20261122100100_rls.sql`
- Uji akses: `supabase/tests/rls_smoke.sql`. Hasil: 80 tes lulus di PostgreSQL 18 lokal. Shim auth untuk uji lokal ada di `supabase/tests/local_shim.sql`.
- Skrip ekspor: `scripts/migrate/export-firestore.mjs`. Belum dijalankan, butuh service account. Folder hasil `scripts/migrate/out/` sudah di `.gitignore`.

Default yang saya pakai (bisa diubah):
- Auth pindah ke Supabase Auth. `users.id` tetap UID Firebase untuk user lama, supaya referensi (`wbId`, `pengajarId`, dan lain-lain) tidak perlu diubah. `users.auth_id` = `auth.users.id`.
- `wbSecrets` dimigrasi dalam bentuk terenkripsi (AES-256-GCM). Detail di "Password WB (terenkripsi)" di bawah.
- `admins` digabung ke `users` (role `admin` dan `superadmin`).
- `wbNik` jadi `UNIQUE` pada `users.nik`.
- `mail` jadi `mail_outbox`. Worker pengirim email belum dibuat.
- Foto base64 tetap teks di tabel. Pindah ke Storage jadi tahap berikutnya.
- `konten` tidak dimigrasi karena tidak dipakai di kode.

Perubahan perilaku dibanding Firestore:
- Hapus WB atau pengajar yang punya presensi, tagihan, atau sesi akan ditolak FK. Pakai nonaktif (`status_wb` atau `status_aktif`).
- Tagihan: staff bebas mengubah field selain `created_at`. Pembedaan rules antara "ubah status" dan "edit detail" tidak dipertahankan.
- Pembuatan akun (admin, WB, pengajar) tidak bisa lagi dilakukan dari klien. Perlu service role, jadi lewat Edge Function.
- Notifikasi tetap bisa dibaca semua user login, seperti di rules. Filter kanal masih di klien.

Belum dikerjakan:
1. Skrip impor JSON ke SQL. Tanpa `konten`. Baris `wb_secrets` dari `wb_secrets.json` (sudah terenkripsi) ikut diimpor.
2. Migrasi user ke Supabase Auth.
3. Ganti data layer di 40 file, termasuk 30 file `onSnapshot` ke Realtime.
4. Edge Function: buat akun, catat audit, kirim email dari `mail_outbox`.
5. Storage untuk foto.
6. Cutover.

Butuh dari Anda:
- Project Supabase: URL dan anon key. Service role hanya di server.
- Service account Firebase, untuk menjalankan ekspor di mesin Anda.
- Kunci enkripsi `WB_SECRET_KEY_V1` yang dipasang di Supabase secrets dan di mesin ekspor. Simpan cadangan di tempat aman. Kunci hilang berarti password WB tidak bisa dibuka lagi.
- Strategi password user: reset massal lewat email, atau migrasi bertahap saat login pertama.

## Password WB (terenkripsi)

Dipilih: simpan terenkripsi, bukan dihapus. Admin tetap bisa membuka password WB yang lupa.

Komponen:
- Tabel `wb_secrets` (`supabase/migrations/20261122100200_wb_secrets.sql`): kolom `ciphertext` dan `key_version`. Tanpa policy, dan hak akses klien dicabut. Hanya service role yang bisa akses.
- Modul enkripsi `supabase/functions/_shared/wbSecret.ts`: AES-256-GCM, kunci 32 byte. AAD = `wb_secrets:<userId>`, jadi ciphertext tidak bisa disalin ke user lain. Tes: `node --experimental-strip-types supabase/functions/_shared/wbSecret.test.ts` (10 tes lulus).
- Edge Function `supabase/functions/wb-secret/index.ts`, dengan dua aksi:
  - `reveal`: admin/superadmin aktif membuka password tersimpan. Audit `READ_SECRET` dicatat dulu. Kalau audit gagal, password tidak ditampilkan.
  - `reset`: password baru dibuat (format sama dengan `generateWbPassword` di aplikasi), diganti lewat Admin API Auth, lalu disimpan terenkripsi. Audit `RESET_SECRET`. Tidak perlu password lama, jadi alur login sekunder di aplikasi bisa dihapus.
- Ekspor data lama: `scripts/migrate/export-wb-secrets.ts`. Plaintext hanya di memori, output langsung ciphertext di `scripts/migrate/out/wb_secrets.json`. Uji: `scripts/migrate/sealWbSecrets.test.ts`.

Setup kunci (sekali, lalu simpan cadangan):
```bash
openssl rand -base64 32                          # hasilkan kunci, simpan di password manager
supabase secrets set WB_SECRET_KEY_V1=<kunci>
supabase secrets set WB_SECRET_CURRENT_VERSION=1
```
Rotasi kunci: tambah `WB_SECRET_KEY_V2`, lalu set `WB_SECRET_CURRENT_VERSION=2`. Data versi 1 tetap terbaca selama `WB_SECRET_KEY_V1` masih ada. Re-enkripsi massal belum dibuat.

Catatan:
- WB tidak bisa membaca `wb_secrets`, termasuk miliknya sendiri. Akses hanya lewat Edge Function, dan hanya untuk admin atau superadmin yang aktif.
- Password generator memakai 1 kata dari 15 dan 3 digit (2..9). Entropinya sekitar 13 bit. Itu disengaja supaya mudah dibacakan lewat telepon, tapi lemah terhadap tebakan. Mitigasi: rate limit Auth Supabase dan minta WB ganti password saat login pertama.
- Kalau reset gagal setelah password Auth berubah tapi sebelum tersimpan, respons `store-failed` dikembalikan tanpa password. Admin harus reset ulang.
- Password WB sekarang bisa ikut dipindah ke Supabase Auth (dibuka dari `wb_secrets` lewat impor). Ini opsi untuk strategi password WB. Pengajar, admin, dan calon tidak punya password tersimpan, jadi tetap perlu reset email.

## Status (2026-11-30): kode aplikasi sudah pindah ke Supabase

Sudah selesai (kode, belum diuji terhadap project Supabase):
- Klien dan lapisan data: `src/config/supabase.js`, `src/lib/db/` (mapper, crud, realtime), `src/lib/edge.js`, `src/lib/authErrors.js`.
- Auth: `src/context/AuthContext.jsx` memakai Supabase Auth. Login Google sekarang redirect.
- Semua services dan semua halaman (admin, WB, pengajar, calon, guest, superadmin, login) sudah tidak mengimpor Firebase. `src/config/firebase.js` dan paket `firebase` sudah dihapus. `firebase-admin` tetap dipakai skrip ekspor.
- Halaman reset password baru: `src/pages/auth/ResetPasswordPage.jsx` di `/reset-password`. Semua tautan reset mengarah ke sana.
- Edge Functions (belum di-deploy): `wb-secret` (reveal dan reset password WB dan pengajar), `admin-users` (buat akun WB, pengajar, admin; hapus akun; kirim email reset), `register-calon` (pendaftaran calon).
- Migrasi database: `supabase/migrations/` (4 file). Tes RLS lokal: 85 lulus.
- Pipeline impor: `scripts/migrate/transform.mjs` (17 tes lulus) dan `scripts/migrate/import-supabase.mjs` (dry run saja; `--apply` belum dijalankan).
- `vite build` lolos. Lint hanya menyisakan error `React is defined but never used` yang sudah ada sebelum migrasi.

Belum diuji:
- Tidak ada project Supabase, jadi tidak ada uji runtime: query RLS dari klien, realtime end-to-end, Edge Functions, dan login.

Perlu dilakukan (urutan):
1. Buat project Supabase Cloud. Jalankan `supabase db push` untuk 4 migrasi.
2. Set secrets: `WB_SECRET_KEY_V1`, `WB_SECRET_CURRENT_VERSION`, `APP_URL`, `APP_ORIGIN` (opsional). Deploy `wb-secret`, `admin-users`, `register-calon`.
3. Auth: Site URL dan Redirect URLs (`/login`, `/reset-password`). Aktifkan provider Google bila dipakai.
4. Uji WB pertama: domain sintetis `wb.pkbm-kartini.local` dan `pengajar.pkbm-kartini.local` harus diterima GoTrue. Bila ditolak, ganti domain di `src/utils/wbLogin.js` dan di `admin-users` (keduanya harus sama).
5. Ekspor Firestore: `export-firestore.mjs` dan `export-wb-secrets.ts` (perlu service account dan `WB_SECRET_KEY_V1` yang sama dengan secrets Supabase).
6. Impor: dry run dulu, periksa `out/import-report.json`, lalu `--apply`. Pilih `--wb-passwords=carry` (password lama tetap berlaku) atau `reset`. Non-WB: `--send-reset` bila ingin kirim email set-password.

Risiko dan catatan:
- `liveQuery` memuat ulang seluruh hasil setiap ada perubahan. Halaman berita, pendaftaran, dan presensi membawa kolom base64 besar. Perbaikan: pindahkan foto ke Supabase Storage dan pisahkan daftar dari media.
- Foto WB tidak realtime lintas pengguna (`wb_photos` tidak di publikasi realtime). Ini disengaja.
- Kartu "Pendaftar Menunggu" di dashboard mencari status `PENDING`, padahal status yang dipakai sistem `MENUNGGU_VERIFIKASI`. Bug ini sudah ada sebelum migrasi dan belum diubah.
- Hari "Minggu" di Akademik sekarang `Minggu` (sesuai constraint database).
- Email antrean lama (`mail`) tidak dikirim ulang saat impor. Status `failed` dengan catatan.
- Menghapus sesi kelas yang sudah punya presensi ditolak FK. Pesan minta hapus presensi dulu.
- Pengajar: rules Firestore lama tidak punya aturan untuk `pengajarSecrets`, jadi penyimpanan password pengajar kemungkinan gagal di produksi lama. Sekarang masuk `wb_secrets`.
- `register-calon` bersifat publik dan belum ada rate limit.
- `scripts/cleanup-wb.mjs` masih menargetkan Firebase. Jangan dijalankan terhadap Supabase.
