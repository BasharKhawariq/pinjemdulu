-- =====================================================================
-- 10_bersihkan_data_operasional.sql
-- Pembersihan data operasional: MENYISAKAN HANYA data OKI (tabel
-- `organisasi`). Seluruh data lain dikosongkan agar dapat diisi ulang
-- secara terkontrol (anggota pertama setiap OKI ditambahkan manual).
--
-- PRASYARAT WAJIB:
--   Sudah membuat backup data sebelum menjalankan file ini.
--   Contoh: scratch/backup_data/pinjemdulu_backup_<timestamp>.sql
--
-- Yang DIKOSONGKAN (TRUNCATE + reset IDENTITY):
--   pengguna, anggota_organisasi, kategori, inventaris,
--   peminjaman, pengembalian, request_pj, request_password,
--   log_aktivitas
--
-- Yang DIPERTAHANKAN:
--   organisasi (beserta id_organisasi dan identitas OKI)
--
-- Catatan:
--   * Seluruh tabel anak mereferensikan `organisasi` dengan
--     ON DELETE RESTRICT; daftar TRUNCATE sengaja TIDAK menyertakan
--     organisasi sehingga data OKI aman.
--   * CASCADE hanya sebagai pengaman: tidak ada tabel lain (selain
--     organisasi yang tidak ikut di-truncate) yang mereferensikan
--     tabel-tabel di daftar.
--   * Tidak ada trigger TRUNCATE/DELETE pada skema ini, jadi proses ini
--     tidak memicu validasi/rotasi status apa pun.
--   * Bila riwayat audit ingin disimpan, hapus `log_aktivitas` dari
--     daftar TRUNCATE di bawah.
--
-- Dijalankan sebagai transaksi tunggal (BEGIN ... COMMIT).
-- =====================================================================

BEGIN;

-- Snapshot jumlah baris SEBELUM pembersihan (opsional, untuk catatan).
SELECT 'sebelum' AS fase, 'organisasi' AS tabel,         count(*) AS jumlah FROM public.organisasi
UNION ALL SELECT 'sebelum', 'kategori',                  count(*) FROM public.kategori
UNION ALL SELECT 'sebelum', 'pengguna',                  count(*) FROM public.pengguna
UNION ALL SELECT 'sebelum', 'anggota_organisasi',        count(*) FROM public.anggota_organisasi
UNION ALL SELECT 'sebelum', 'inventaris',                count(*) FROM public.inventaris
UNION ALL SELECT 'sebelum', 'peminjaman',                count(*) FROM public.peminjaman
UNION ALL SELECT 'sebelum', 'pengembalian',              count(*) FROM public.pengembalian
UNION ALL SELECT 'sebelum', 'request_pj',                count(*) FROM public.request_pj
UNION ALL SELECT 'sebelum', 'request_password',          count(*) FROM public.request_password
UNION ALL SELECT 'sebelum', 'log_aktivitas',             count(*) FROM public.log_aktivitas
ORDER BY tabel;

-- Kosongkan seluruh data operasional (kecuali organisasi).
TRUNCATE TABLE
  public.pengguna,
  public.anggota_organisasi,
  public.kategori,
  public.inventaris,
  public.peminjaman,
  public.pengembalian,
  public.request_pj,
  public.request_password,
  public.log_aktivitas
RESTART IDENTITY CASCADE;

COMMIT;

-- ---------------------------------------------------------------------
-- VERIFIKASI (jalankan terpisah dari blok BEGIN...COMMIT di atas)
-- Harapan: organisasi tetap (mis. 22), sisanya 0.
-- ---------------------------------------------------------------------
-- SELECT 'organisasi' AS tabel,          count(*) AS jumlah FROM public.organisasi
-- UNION ALL SELECT 'kategori',           count(*) FROM public.kategori
-- UNION ALL SELECT 'pengguna',           count(*) FROM public.pengguna
-- UNION ALL SELECT 'anggota_organisasi', count(*) FROM public.anggota_organisasi
-- UNION ALL SELECT 'inventaris',         count(*) FROM public.inventaris
-- UNION ALL SELECT 'peminjaman',         count(*) FROM public.peminjaman
-- UNION ALL SELECT 'pengembalian',       count(*) FROM public.pengembalian
-- UNION ALL SELECT 'request_pj',         count(*) FROM public.request_pj
-- UNION ALL SELECT 'request_password',   count(*) FROM public.request_password
-- UNION ALL SELECT 'log_aktivitas',      count(*) FROM public.log_aktivitas
-- ORDER BY tabel;
