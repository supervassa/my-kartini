# Migrasi data Firestore ke Supabase (runbook)

Dokumen ini menjelaskan urutan kerja untuk memindahkan data dari Firestore ke Supabase production (project `murvmhqmlikseawpsarn`). Semua perintah dijalankan dari folder repo di Mac, kecuali disebut lain.

## Status saat ini

- Kode aplikasi sudah memakai Supabase. Firestore tidak lagi ditulis oleh aplikasi, jadi data di Firestore sekarang statis.
- Ekspor pernah dijalankan pada 30 November 2026. Hasilnya ada di `scripts/migrate/out/`.
- Dry run terakhir pada 1 Desember 2026 menghasilkan satu isu: username ganda. Lihat langkah 4.
- Impor dengan `--apply` belum pernah dijalankan.
- Keputusan pemilik data: **presensi (143 baris) dan sesi kelas (3 baris) tidak diimpor**. Tabel itu sengaja dikosongkan.

## Prasyarat

1. Migrasi database sudah diterapkan ke project production. Cek dengan `supabase migration list`. Semua file harus berstatus Applied.
2. Edge Functions dan secrets sudah terpasang (sudah dikerjakan).
3. Akun admin di production sudah ada (sudah dikerjakan).
4. Node.js 22.6 atau lebih baru. Di Mac sudah tersedia v22.23.5.
5. Service account Firebase (file JSON). Ambil dari Firebase Console → Project settings → Service accounts → Generate new private key. Simpan di luar folder repo, misalnya `~/secrets/firebase-sa.json`. Hapus setelah migrasi selesai.
6. Kunci enkripsi `WB_SECRET_KEY_V1` dari password manager. Harus sama dengan yang sudah dipasang di Supabase secrets. Kalau tidak cocok, password WB tidak bisa dibuka.

## Langkah 0: amankan file rahasia

File `.env.migrasi` berisi service role key dan kunci enkripsi. Tambahkan baris ini ke `.gitignore`:
```
.env.migrasi
```
Cek:
```bash
git check-ignore -v .env.migrasi
```
Harus muncul aturan yang mengabaikan file itu.

Catatan: `.env` di root repo masih tercatat di git (`git ls-files .env` menampilkannya). Sebaiknya dilepas dari git dengan `git rm --cached .env` dan ditambahkan ke `.gitignore`. Ini perbaikan terpisah dari migrasi.

## Langkah 1: buat `.env.migrasi`

Buat file di root repo. Jangan di-commit.
```
SUPABASE_URL=https://murvmhqmlikseawpsarn.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service role key>
VITE_SUPABASE_ANON_KEY=<anon key>
APP_URL=https://kartini.sch.id
WB_SECRET_KEY_V1=<kunci enkripsi>
WB_SECRET_CURRENT_VERSION=1
```

- Service role key ada di Supabase → Project Settings → API Keys.
- Service role key hanya untuk skrip ini. Jangan pernah masuk ke frontend.

## Langkah 2: ekspor ulang dari Firestore

Wajib dilakukan sebelum `--apply`, karena aplikasi sudah tidak menulis ke Firestore. Ekspor 30 November bisa sudah tidak sesuai dengan data terbaru.

```bash
GOOGLE_APPLICATION_CREDENTIALS=$HOME/secrets/firebase-sa.json node scripts/migrate/export-firestore.mjs
```
```bash
GOOGLE_APPLICATION_CREDENTIALS=$HOME/secrets/firebase-sa.json node --experimental-strip-types --env-file=.env.migrasi scripts/migrate/export-wb-secrets.ts
```

Hasil:
- `scripts/migrate/out/*.json` dan `_report.json` untuk data biasa.
- `scripts/migrate/out/wb_secrets.json` berisi password WB dalam bentuk terenkripsi.

Periksa jumlah baris di `scripts/migrate/out/_report.json`.

## Langkah 3: dry run (aman, tidak menulis ke Supabase)

```bash
node --experimental-strip-types --env-file=.env.migrasi scripts/migrate/import-supabase.mjs --wb-passwords=carry
```

Hasil ada di `scripts/migrate/out/import-report.json`. Periksa:
- `counts` harus sesuai dengan `_report.json`.
- `wb_secrets` harus sesuai dengan jumlah WB.
- `issues` harus dibaca satu per satu.

## Langkah 4: selesaikan isu

Dry run terakhir menemukan satu isu: username ganda. Entri itu dicatat di `issues` dengan UID Firebase-nya. Tentukan dengan admin username mana yang benar. Kalau perlu, perbaiki data di Firestore lalu ulangi langkah 2 dan 3.

## Langkah 5: keputusan sebelum `--apply`

Pastikan tiga hal ini sudah diputuskan:

1. **Password WB.** `--wb-passwords=carry` berarti password lama tetap berlaku. Ini yang direkomendasikan. `--wb-passwords=reset` berarti password acak, dan admin harus mereset satu per satu.
2. **Email set-password untuk staf, pengajar, dan calon.** Tambahkan `--send-reset` kalau ingin email terkirim otomatis. Email bawaan Supabase dibatasi jumlahnya. Untuk puluhan email, kemungkinan perlu SMTP sendiri.
3. **Presensi dan sesi kelas tidak diimpor.** Ini keputusan pemilik data. Kalau berubah pikiran, diskusikan dulu sebelum langkah 6.

Pastikan juga production belum berisi data lain. Di SQL Editor:
```sql
select count(*) from public.users;
```
Hasilnya seharusnya `1`, yaitu superadmin pertama. Kalau lebih dari itu, berhenti dan periksa dulu.

## Langkah 6: impor sungguhan

```bash
node --experimental-strip-types --env-file=.env.migrasi scripts/migrate/import-supabase.mjs --wb-passwords=carry --apply
```

Tambahkan `--send-reset` di akhir perintah hanya kalau sudah diputuskan di langkah 5.

Urutan yang dikerjakan skrip:
1. Membuat akun Auth lebih dulu, untuk mendapatkan `auth_id`.
2. Mengisi tabel sesuai urutan dependensi.
3. Mengisi `wb_secrets`.

Impor bisa diulang. Skrip mengenali akun yang sudah ada berdasarkan email.

## Langkah 7: verifikasi

Di SQL Editor, bandingkan jumlah baris dengan `import-report.json`:
```sql
select 'users' as tabel, count(*) from public.users
union all select 'subjects', count(*) from public.subjects
union all select 'registrations', count(*) from public.registrations
union all select 'invoices', count(*) from public.invoices
union all select 'audit_logs', count(*) from public.audit_logs;
```

Lalu cek di aplikasi:
- Login WB dengan Nomor Induk dan password lama, sesuai `--wb-passwords=carry`.
- Login staf dengan akun yang sudah ada.
- Beberapa data dibuka acak: nama, tagihan, dan pendaftaran cocok dengan Firestore.

## Langkah 8: bersihkan

Setelah verifikasi selesai dan disetujui:
- Hapus `scripts/migrate/out/`. Folder ini berisi data pribadi, termasuk foto WB dan file `kredensial-pengajar-migrasi-*.csv` yang memuat password dalam bentuk teks biasa.
- Hapus `.env.migrasi`.
- Hapus service account Firebase dari `~/secrets/`.
- Simpan kunci `WB_SECRET_KEY_V1` di password manager. Jangan dihapus.
- Firestore tetap disimpan sebagai arsip rollback sampai sistem stabil.

## Jika ada masalah

- `ERR_UNKNOWN_FILE_EXTENSION` atau error soal `.ts`: pastikan memakai `--experimental-strip-types` dan Node 22.6 atau lebih baru.
- Isu "tidak bisa didekripsi": `WB_SECRET_KEY_V1` di `.env.migrasi` tidak sama dengan yang dipasang di Supabase.
- Error saat `--apply`: simpan `scripts/migrate/out/import-report.json` dan kirim isinya. Jangan kirim isi `.env.migrasi`.
