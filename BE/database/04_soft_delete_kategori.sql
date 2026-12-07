-- Jalankan pada database yang sudah memakai skema PinjemDulu.
-- Mengubah penghapusan kategori menjadi soft delete agar riwayat barang terhapus tetap utuh.
BEGIN;

ALTER TABLE public.kategori
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

DROP INDEX IF EXISTS public.uq_kategori_nama;
CREATE UNIQUE INDEX uq_kategori_nama
  ON public.kategori (lower(nama_kategori))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_kategori_aktif
  ON public.kategori (nama_kategori)
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.trg_validasi_kategori_inventaris()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
  IF NEW.deleted_at IS NULL THEN
    PERFORM 1 FROM kategori WHERE id_kategori = NEW.id_kategori AND deleted_at IS NULL FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Kategori tidak ditemukan';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_inventaris_kategori ON public.inventaris;
CREATE TRIGGER trg_inventaris_kategori
  BEFORE INSERT OR UPDATE OF id_kategori, deleted_at ON public.inventaris
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_validasi_kategori_inventaris();

CREATE OR REPLACE FUNCTION public.trg_normalisasi_nama_kategori()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
  IF NEW.nama_kategori IS NOT NULL THEN
    NEW.nama_kategori := regexp_replace(btrim(NEW.nama_kategori), '\s+', ' ', 'g');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_kategori_normalisasi ON public.kategori;
CREATE TRIGGER trg_kategori_normalisasi
  BEFORE INSERT OR UPDATE OF nama_kategori ON public.kategori
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_normalisasi_nama_kategori();

CREATE OR REPLACE FUNCTION public.sp_hapus_kategori(
  p_id_kategori integer,
  p_pj_nim varchar
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
  PERFORM fn_pastikan_pj(p_pj_nim, NULL);
  PERFORM 1 FROM kategori WHERE id_kategori = p_id_kategori AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kategori tidak ditemukan';
  END IF;
  IF EXISTS (SELECT 1 FROM inventaris WHERE id_kategori = p_id_kategori AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Kategori masih digunakan oleh barang inventaris aktif';
  END IF;
  UPDATE kategori SET deleted_at = now() WHERE id_kategori = p_id_kategori;
END $$;

REVOKE ALL ON FUNCTION public.trg_validasi_kategori_inventaris() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_normalisasi_nama_kategori() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sp_hapus_kategori(integer, varchar) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.trg_validasi_kategori_inventaris() TO service_role;
GRANT ALL ON FUNCTION public.trg_normalisasi_nama_kategori() TO service_role;
GRANT ALL ON FUNCTION public.sp_hapus_kategori(integer, varchar) TO service_role;

COMMIT;
