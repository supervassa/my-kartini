# Deploy aplikasi (branch migrasi) ke Jetson

Tujuan: aplikasi baru jalan di Jetson pada subdomain `kartini.edukasilab.my.id`, tanpa mengganggu layanan yang sudah jalan.

- Master tetap di Firebase Hosting. Jangan deploy branch `migrasi` ke Firebase.
- Pakai tunnel **jetson** yang sudah ada. Tidak perlu tunnel atau token baru.
- Nginx jalan sebagai container Docker di `127.0.0.1:8100`, mengikuti pola `api-docs` dan `absensi` di `sanada-jetson/`.
- Deploy lewat `tailscale ssh`, dari Mac yang sudah ada di tailnet.

## 0. Cek port dan container (di Jetson)

```bash
ss -tlnp | grep -E ':8100\s' || echo "port 8100 bebas"
docker ps --format 'table {{.Names}}\t{{.Ports}}'
```

Port yang sudah dipakai menurut dokumen DevOps: 8080, 8081, 8090, 3001, 3002. Kalau 8100 ternyata terpakai, ganti angkanya di langkah 1 dan 2.

## 1. Container nginx (sekali)

Dari Mac, buat folder dan salin config ke Jetson:

```bash
tailscale ssh sanada@sanada 'mkdir -p ~/site/kartini/releases'
tailscale ssh sanada@sanada 'cat > ~/site/kartini-nginx.conf' < deploy/nginx/kartini.conf
```

Di Jetson, jalankan container:

```bash
docker run -d --name kartini --restart unless-stopped \
  -p 127.0.0.1:8100:80 \
  -v ~/site/kartini:/srv/kartini:ro \
  -v ~/site/kartini-nginx.conf:/etc/nginx/conf.d/default.conf:ro \
  nginx:stable
```

- Bind `127.0.0.1`, bukan `0.0.0.0`. Catatan item 3 di dokumen DevOps juga menyarankan ini.
- Sebelum rilis pertama, container hidup tapi menjawab 404. Itu normal.
- Setelah `kartini-nginx.conf` berubah, jalankan `docker restart kartini`.

## 2. Tunnel: tambah public hostname

Dashboard Cloudflare → Zero Trust → Networks → Tunnels → klik tunnel **jetson** → tab **Public Hostname** → **Add a public hostname**:

| Kolom | Isi |
| --- | --- |
| Subdomain | `kartini` |
| Domain | `edukasilab.my.id` |
| Path | (kosong) |
| Service Type | `HTTP` |
| URL | `localhost:8100` |

Klik **Save**. DNS record dibuat otomatis. Tidak ada file yang diubah di Jetson.

## 3. Supabase Auth: izinkan domain baru

Login memakai Supabase Auth. Tanpa langkah ini, tautan reset password dan login Google dari subdomain baru tidak berfungsi.

Supabase Dashboard → Authentication → URL Configuration:
- **Site URL**: `https://kartini.edukasilab.my.id`
- **Redirect URLs**: tambahkan `https://kartini.edukasilab.my.id/login` dan `https://kartini.edukasilab.my.id/reset-password`. Tautan reset password dan login Google kembali ke salah satu dari dua URL ini.

Login Google juga perlu provider Google diaktifkan di Authentication → Providers, dengan Client ID dan Secret dari Google Cloud Console. Redirect URI di Google Cloud adalah `https://<project-ref>.supabase.co/auth/v1/callback`.

## 4. Deploy

Dari root repo, di branch `migrasi`, dengan Mac yang tersambung ke tailnet:

```bash
./deploy/deploy-vm.sh
```

Skrip ini build di Mac, lalu salin `dist/` ke `~/site/kartini/releases/<waktu>` lewat `tar` di atas `tailscale ssh`. Symlink `current` berpindah setelah salinan selesai. Hanya 3 rilis terakhir yang disimpan. Variabel opsional: `KARTINI_HOST`, `KARTINI_KEEP`.

## 5. Verifikasi

Di Jetson:

```bash
curl -sI http://127.0.0.1:8100 | head -1      # harus HTTP/1.1 200 OK
```

Dari luar (Mac atau data seluler):

```bash
curl -sI https://kartini.edukasilab.my.id | head -1
```

Buka di browser dan cek: halaman utama muncul, sub-halaman seperti `/admin/keuangan` tidak 404, dan login berhasil.

## Rollback

Dari Mac:

```bash
tailscale ssh sanada@sanada 'cd ~/site/kartini && ls -1dt releases/*/'
tailscale ssh sanada@sanada 'cd ~/site/kartini && ln -sfn releases/<rilis-lama> current.new && mv -Tf current.new current'
```

## Cek kesehatan

```bash
tailscale ssh sanada@sanada 'docker ps --filter name=kartini && docker logs --tail 20 kartini'
```

## Catatan Jetson

- RAM 3,9 GB dengan sekitar 3,2 GB tersedia. Container nginx kecil dan tidak menambah beban berarti.
- Build hanya di Mac. Jetson hanya menerima `dist/`.
- Kartu SD 32 GB. Rilis hanya beberapa MB dan `KARTINI_KEEP=3` membatasi jumlahnya. Jangan simpan log besar.
- Supabase memakai **Supabase Cloud**, bukan self-host. Self-host tidak realistis di Jetson 4 GB dengan kartu SD.

## Yang belum ada

- Project Supabase Cloud: belum dibuat. Setelah dibuat, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env` lokal. Service role key tidak pernah masuk frontend.
- Edge Function (`wb-secret`, `admin-users`, `register-calon`): belum di-deploy. Perlu secrets `WB_SECRET_KEY_V1`, `WB_SECRET_CURRENT_VERSION`, dan `APP_URL` (lihat `migrasi-postgres.md`).
- Migrasi database: `supabase db push` ke project Supabase, lalu impor data dari Firestore.
