# Deploy aplikasi (branch migrasi) ke Jetson

Tujuan: aplikasi baru jalan di Jetson, tanpa mengganggu layanan yang sudah jalan. Domainnya dipisah:

- `kartini.sch.id`: landing publik (beranda, profil, berita, kontak). Boleh diindeks Google. Tanpa service worker.
- `app.kartini.sch.id`: PWA (login, admin, warga belajar, pengajar, pendaftaran). Tidak boleh diindeks, dan PWA hanya dipasang di sini.

Keduanya memakai satu build yang sama. Route dipilih dari hostname (lihat `src/config/siteHosts.js`). Path aplikasi yang dibuka di `kartini.sch.id` dialihkan ke `app.kartini.sch.id`, dan sebaliknya.

- Master tetap di Firebase Hosting. Jangan deploy branch `migrasi` ke Firebase.
- Pakai tunnel **pkbm-kartini**. Tunnel ini khusus untuk kartini dan terpisah dari `sanada-tunnel` (yang melayani `edukasilab.my.id`). Tidak perlu tunnel atau token baru.
- Nginx jalan sebagai container Docker `kartini-web` di `127.0.0.1:8100`, mengikuti pola `api-docs` dan `absensi` di `sanada-jetson/`.
- Deploy lewat `tailscale ssh`, dari Mac yang sudah ada di tailnet.

## 0. Cek port dan container (di Jetson)

```bash
ss -tlnp | grep -E ':8100\s' || echo "port 8100 bebas"
docker ps --format 'table {{.Names}}\t{{.Ports}}'
```

Port yang sudah dipakai menurut dokumen DevOps: 8080, 8081, 8090, 3001, 3002. Kalau 8100 ternyata terpakai, ganti angkanya di langkah 1 dan 2.

## 1. Container nginx (sekali, sudah dibuat)

Container ini sudah jalan di Jetson dengan nama `kartini-web`. Nama `kartini` dipakai oleh tunnel, jadi jangan dipakai untuk nginx.

Dari Mac, buat folder dan salin config ke Jetson:

```bash
tailscale ssh sanada@sanada 'mkdir -p ~/site/kartini/releases'
tailscale ssh sanada@sanada 'cat > ~/site/kartini-nginx.conf' < deploy/nginx/kartini.conf
```

Di Jetson, jalankan container. Lakukan hanya jika membangun ulang dari nol:

```bash
docker run -d --name kartini-web --restart unless-stopped \
  -p 127.0.0.1:8100:80 \
  -v ~/site/kartini:/srv/kartini:ro \
  -v ~/site/kartini-nginx.conf:/etc/nginx/conf.d/default.conf:ro \
  nginx:stable
```

- Bind `127.0.0.1`, bukan `0.0.0.0`. Catatan item 3 di dokumen DevOps juga menyarankan ini.
- Sebelum rilis pertama, container hidup tapi menjawab 404. Itu normal.
- Setelah `kartini-nginx.conf` berubah, cek dulu lalu restart:

```bash
tailscale ssh sanada@sanada 'docker exec kartini-web nginx -t && docker restart kartini-web'
```

- Config sekarang punya dua server block: `kartini.sch.id` dan `app.kartini.sch.id`. Server `app` mengirim `X-Robots-Tag: noindex` dan `robots.txt` yang melarang semua.

## 2. Tunnel: public hostname (sudah dibuat)

Dashboard Cloudflare → Zero Trust → Networks → Tunnels → klik tunnel **pkbm-kartini** → tab **Routes** → bagian **Published application routes**. Harus ada baris:

| Hostname | Service |
| --- | --- |
| `kartini.sch.id` | `http://localhost:8100` |
| `app.kartini.sch.id` | `http://localhost:8100` |

Kalau belum ada, klik **Add route** dan isi. Lakukan dua kali, sekali untuk `kartini.sch.id` dan sekali untuk `app.kartini.sch.id`:

| Kolom | Isi |
| --- | --- |
| Subdomain | (kosong) untuk `kartini.sch.id`, `app` untuk `app.kartini.sch.id` |
| Domain | `kartini.sch.id` |
| Path | (kosong) |
| Service URL | `http://localhost:8100` (pakai `http://`, bukan `https://`, karena nginx di port 8100 hanya HTTP) |

Klik **Save**. DNS record dibuat otomatis. Jangan tambah record A atau AAAA manual. Tidak ada file yang diubah di Jetson. Kedua hostname memakai port 8100 yang sama, karena nginx memilih server dari header Host.

Route untuk `edukasilab.my.id` tidak dimasukkan ke tunnel ini. Itu milik `sanada-tunnel`.

## 3. Supabase Auth: izinkan domain baru

Login memakai Supabase Auth. Tanpa langkah ini, tautan reset password dan login Google dari domain baru tidak berfungsi. Langkah ini dilakukan setelah project Supabase production dibuat (lihat "Yang belum ada").

Supabase Dashboard → Authentication → URL Configuration:
- **Site URL**: `https://app.kartini.sch.id`
- **Redirect URLs**: tambahkan `https://app.kartini.sch.id/login` dan `https://app.kartini.sch.id/reset-password`. Tautan reset password dan login Google kembali ke salah satu dari dua URL ini. Login hanya ada di `app.kartini.sch.id`, jadi URL `kartini.sch.id` tidak perlu.

Login Google juga perlu provider Google diaktifkan di Authentication → Providers, dengan Client ID dan Secret dari Google Cloud Console. Redirect URI di Google Cloud adalah `https://<project-ref>.supabase.co/auth/v1/callback`.

## 4. Deploy

Dari root repo, di branch `migrasi`, dengan Mac yang tersambung ke tailnet:

```bash
./deploy/deploy-vm.sh
```

Skrip ini build di Mac, lalu salin `dist/` ke `~/site/kartini/releases/<waktu>` lewat `tar` di atas `tailscale ssh`. Symlink `current` berpindah setelah salinan selesai. Hanya 3 rilis terakhir yang disimpan. Variabel opsional: `KARTINI_HOST`, `KARTINI_KEEP`.

Skrip membangun dari isi folder saat ini, termasuk perubahan yang belum di-commit. Pastikan itu memang yang mau dirilis.

## 5. Verifikasi

Di Jetson:

```bash
curl -sI http://127.0.0.1:8100 | head -1      # harus HTTP/1.1 200 OK
```

Dari luar (Mac atau data seluler):

```bash
curl -sI https://kartini.sch.id | head -1
```

Domain app:

```bash
curl -sI https://app.kartini.sch.id | grep -i x-robots-tag   # harus: noindex, nofollow
curl -s https://app.kartini.sch.id/robots.txt                 # harus: Disallow: /
curl -sI https://kartini.sch.id/admin | head -1               # harus 200 (SPA), lalu redirect ke app di browser
```

Buka di browser dan cek:
- `https://kartini.sch.id`: beranda muncul. Klik "Masuk" atau "Daftar": pindah ke `app.kartini.sch.id`.
- `https://app.kartini.sch.id`: langsung ke halaman login. Sub-halaman seperti `/admin/keuangan` tidak 404. Login berhasil setelah project Supabase production dibuat.
- Tidak ada PWA di `kartini.sch.id`. Pasang PWA dari `app.kartini.sch.id`.

## Rollback

Dari Mac:

```bash
tailscale ssh sanada@sanada 'cd ~/site/kartini && ls -1dt releases/*/'
tailscale ssh sanada@sanada 'cd ~/site/kartini && ln -sfn releases/<rilis-lama> current.new && mv -Tf current.new current'
```

## Cek kesehatan

```bash
tailscale ssh sanada@sanada 'docker ps --filter name=kartini && docker logs --tail 20 kartini-web'
```

```bash
tailscale ssh sanada@sanada 'docker logs --tail 20 kartini'
```

Log `kartini-web` berasal dari nginx. Log `kartini` berasal dari tunnel.

## Catatan Jetson

- RAM 3,9 GB dengan sekitar 3,2 GB tersedia. Container nginx kecil dan tidak menambah beban berarti.
- Build hanya di Mac. Jetson hanya menerima `dist/`.
- Kartu SD 32 GB. Rilis hanya beberapa MB dan `KARTINI_KEEP=3` membatasi jumlahnya. Jangan simpan log besar.
- Supabase memakai **Supabase Cloud**, bukan self-host. Self-host tidak realistis di Jetson 4 GB dengan kartu SD.

## Yang belum ada

- Project Supabase Cloud: belum dibuat. Setelah dibuat, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env` lokal. Service role key tidak pernah masuk frontend.
- Edge Function (`wb-secret`, `admin-users`, `register-calon`, `minta-reset-password`, `ganti-password`): belum di-deploy. Perlu secrets `WB_SECRET_KEY_V1`, `WB_SECRET_CURRENT_VERSION`, `APP_URL`, dan `APP_ORIGIN`. Isi `APP_URL` dan `APP_ORIGIN` dengan `https://app.kartini.sch.id`, karena tautan reset password di email dan CORS mengarah ke app (lihat `migrasi-postgres.md`).
- Kirim email reset (`minta-reset-password`, `admin-users` aksi `sendResetEmail`): perlu secrets `BREVO_API_KEY` (API key Brevo, dibuat di Brevo → SMTP & API → API Keys) dan `MAIL_FROM` (format `PKBM KARTINI <email>`, email harus pengirim yang sudah diverifikasi di Brevo). Alamat tujuan tidak perlu diverifikasi. Tanpa secrets ini, reset dibalas "Pengiriman email belum aktif". Secrets lama `CF_ACCOUNT_ID` dan `CF_API_TOKEN` tidak dipakai lagi.- Migrasi database: `supabase db push` ke project Supabase, lalu impor data dari Firestore.
