-- Jalankan pada database yang sudah memakai skema PinjemDulu.
-- Membatasi 1 nama barang aktif = 1 entri per OKI (tanpa beda huruf besar/kecil maupun kondisi),
-- sedangkan OKI berbeda atau barang yang sudah di-soft-delete tetap diperbolehkan.
BEGIN;

DO $$
DECLARE
  v_duplikat text;
BEGIN
  SELECT string_agg(format('OKI %s: %s', id_organisasi, nama_contoh), '; ' ORDER BY id_organisasi, nama_contoh)
    INTO v_duplikat
  FROM (
    SELECT id_organisasi, min(nama_barang) AS nama_contoh
    FROM public.inventaris
    WHERE deleted_at IS NULL
    GROUP BY id_organisasi, lower(regexp_replace(btrim(nama_barang), '\s+', ' ', 'g'))
    HAVING count(*) > 1
  ) dup;

  IF v_duplikat IS NOT NULL THEN
    RAISE EXCEPTION 'Migrasi dibatalkan. Rapikan duplikat nama barang aktif per OKI terlebih dahulu: %', v_duplikat;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.trg_normalisasi_nama_inventaris()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
  IF NEW.nama_barang IS NOT NULL THEN
    NEW.nama_barang := regexp_replace(btrim(NEW.nama_barang), '\s+', ' ', 'g');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_inventaris_normalisasi ON public.inventaris;
CREATE TRIGGER trg_inventaris_normalisasi
  BEFORE INSERT OR UPDATE OF nama_barang ON public.inventaris
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_normalisasi_nama_inventaris();

UPDATE public.inventaris
SET nama_barang = regexp_replace(btrim(nama_barang), '\s+', ' ', 'g')
WHERE deleted_at IS NULL
  AND nama_barang IS DISTINCT FROM regexp_replace(btrim(nama_barang), '\s+', ' ', 'g');

DROP INDEX IF EXISTS public.uq_inventaris_nama_oki;
CREATE UNIQUE INDEX uq_inventaris_nama_oki
  ON public.inventaris (id_organisasi, lower(nama_barang))
  WHERE deleted_at IS NULL;

REVOKE ALL ON FUNCTION public.trg_normalisasi_nama_inventaris() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.trg_normalisasi_nama_inventaris() TO service_role;

COMMIT;
