-- =====================================================================
-- Mapel unik per paket (nama tanpa memperhatikan huruf besar/kecil).
--
-- Data lama punya "BAHASA INDONESIA" Paket C dua kali. Keputusan pemilik data: pertahankan C02.
-- Baris C11 dihapus di database lokal, dan di impor (scripts/migrate/transform.mjs) dibuang.
-- Migrasi ini dijalankan sebelum impor data, jadi tabel masih kosong saat index dibuat.
-- =====================================================================

create unique index subjects_nama_paket_key on public.subjects (lower(nama), paket);
