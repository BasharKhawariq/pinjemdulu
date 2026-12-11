-- =====================================================================
-- 09_hapus_laporan_dan_view_tak_terpakai.sql
-- Pembersihan akhir: menghapus objek fitur "laporan manajerial" yang
-- hanya ada di backend tanpa implementasi UI, serta satu view yatim.
--
-- Sifat: hanya DROP objek turunan (matview / procedure / view).
-- TIDAK menyentuh tabel dasar maupun data akun/transaksi.
--
-- Objek yang dihapus:
--   - PROCEDURE  public.sp_refresh_laporan()
--   - MATVIEW    public.mv_rekap_peminjaman_bulanan  (+ index uq_mv_rekap)
--   - MATVIEW    public.mv_barang_terpopuler         (+ index uq_mv_populer)
--   - VIEW       public.v_jadwal_peminjaman
--
-- Dijalankan sebagai transaksi tunggal (BEGIN ... COMMIT).
-- =====================================================================

BEGIN;

DROP PROCEDURE IF EXISTS public.sp_refresh_laporan();
DROP MATERIALIZED VIEW IF EXISTS public.mv_barang_terpopuler;
DROP MATERIALIZED VIEW IF EXISTS public.mv_rekap_peminjaman_bulanan;
DROP VIEW IF EXISTS public.v_jadwal_peminjaman;

COMMIT;
