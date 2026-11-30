#!/usr/bin/env bash
# Build di Mac, lalu salin dist/ ke Jetson lewat Tailscale SSH.
# Pola sama dengan sanada-jetson/absensi-app/deploy.sh (tar lewat tailscale ssh, tanpa rsync).
#
# Pakai (dari root repo, branch migrasi):
#   ./deploy/deploy-vm.sh
# Variabel opsional: KARTINI_HOST (default sanada@sanada), KARTINI_KEEP (default 3)
#
# Layout di Jetson (~/site/kartini):
#   releases/<waktu>/      isi dist/ per rilis
#   current -> releases/<waktu>   symlink relatif, dipindah atomik
# Container nginx "kartini" me-mount ~/site/kartini sebagai /srv/kartini.
set -euo pipefail

HOST="${KARTINI_HOST:-sanada@sanada}"
KEEP="${KARTINI_KEEP:-3}"
SSH="tailscale ssh"

cd "$(dirname "$0")/.."

echo "==> build"
npm ci
npm run build

STAMP="$(date +%Y%m%d-%H%M%S)"

echo "==> salin dist/ ke $HOST:~/site/kartini/releases/$STAMP"
$SSH "$HOST" "mkdir -p ~/site/kartini/releases/$STAMP"
COPYFILE_DISABLE=1 tar -C dist -cf - . | $SSH "$HOST" "tar -C ~/site/kartini/releases/$STAMP -xf -"

echo "==> aktifkan rilis dan bersihkan rilis lama (sisakan $KEEP)"
$SSH "$HOST" "bash -s -- '$STAMP' '$KEEP'" <<'REMOTE'
set -euo pipefail
cd ~/site/kartini
STAMP="$1"; KEEP="$2"
ln -sfn "releases/$STAMP" current.new
mv -Tf current.new current
ls -1dt releases/*/ | tail -n +$((KEEP + 1)) | xargs -r rm -rf
echo "aktif: $(readlink current)"
REMOTE

echo "==> selesai"
