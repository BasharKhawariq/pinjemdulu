-- Tahap 2b: Cleanup kolom lama pada tabel pengguna & penghapusan fallback transisi multi-OKI.
-- PENTING: Jalankan migrasi ini HANYA SETELAH seluruh handler BE Tahap 2 ter-deploy
--          dan checklist pengujian API Tahap 2 dinyatakan lolos.

BEGIN;

-- 1. Perbarui sp_tambah_pengguna agar tidak lagi mengisi kolom deprecated di public.pengguna
CREATE OR REPLACE FUNCTION public.sp_tambah_pengguna(
  p_pj_nim varchar, p_nim varchar, p_nama varchar,
  p_id_organisasi integer, p_role public.role_pengguna DEFAULT 'Peminjam',
  p_no_whatsapp varchar DEFAULT ''
)
RETURNS varchar LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_ada boolean;
BEGIN
  PERFORM public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);
  SELECT EXISTS (SELECT 1 FROM public.pengguna WHERE nim = p_nim) INTO v_ada;

  IF NOT v_ada THEN
    IF p_nama IS NULL OR btrim(p_nama) = '' THEN
      RAISE EXCEPTION 'Nama pengguna wajib diisi';
    END IF;
    IF p_no_whatsapp IS NULL OR btrim(p_no_whatsapp) = '' THEN
      RAISE EXCEPTION 'Nomor WhatsApp wajib diisi';
    END IF;
    INSERT INTO public.pengguna (nim, nama_pengguna, no_whatsapp)
    VALUES (p_nim, p_nama, p_no_whatsapp);
  END IF;

  INSERT INTO public.anggota_organisasi (nim, id_organisasi, role, status_aktif)
  VALUES (p_nim, p_id_organisasi, p_role, true);

  RETURN p_nim;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Pengguna sudah terdaftar di OKI ini';
END $$;

-- 2. Ketatkan trigger agar snapshot OKI selalu wajib disediakan (tanpa fallback keanggotaan pertama)
CREATE OR REPLACE FUNCTION public.trg_validasi_peminjaman() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_inv public.inventaris%ROWTYPE;
BEGIN
  NEW.status := 'Diajukan';
  NEW.tanggal_pengajuan := public.fn_hari_ini();
  NEW.diproses_oleh := NULL;
  NEW.alasan_penolakan := NULL;
  NEW.tanggal_pengambilan := NULL;
  NEW.kondisi_sebelum := NULL;

  IF NEW.id_organisasi_peminjam IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.anggota_organisasi ao
    WHERE ao.nim = NEW.nim
      AND ao.id_organisasi = NEW.id_organisasi_peminjam
      AND ao.status_aktif
  ) THEN
    RAISE EXCEPTION 'Akun peminjam tidak ditemukan atau nonaktif';
  END IF;

  SELECT * INTO v_inv FROM public.inventaris WHERE id_inventaris = NEW.id_inventaris AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Barang tidak ditemukan'; END IF;
  IF v_inv.kondisi = 'Rusak' THEN RAISE EXCEPTION 'Barang berkondisi Rusak tidak dapat dipinjam'; END IF;
  IF v_inv.id_organisasi = NEW.id_organisasi_peminjam THEN RAISE EXCEPTION 'Barang milik OKI Anda tidak dapat dipinjam'; END IF;
  IF NEW.tgl_mulai < public.fn_hari_ini() + 2 THEN RAISE EXCEPTION 'Tanggal mulai paling cepat H+2 dari tanggal pengajuan'; END IF;
  IF NEW.tgl_selesai < NEW.tgl_mulai THEN RAISE EXCEPTION 'Tanggal selesai tidak boleh sebelum tanggal mulai'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.fn_kalender_ketersediaan(NEW.id_inventaris, NEW.tgl_mulai - 1, NEW.tgl_selesai + 1) k
    WHERE k.sisa_unit < NEW.jumlah_pinjam
  ) THEN
    RAISE EXCEPTION 'Kuota unit tidak mencukupi pada tanggal yang dipilih';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.trg_request_pj_validasi() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.id_organisasi_pemohon IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.anggota_organisasi ao
    WHERE ao.nim = NEW.nim
      AND ao.id_organisasi = NEW.id_organisasi_pemohon
      AND ao.status_aktif
      AND ao.role = 'Peminjam'
  ) THEN
    RAISE EXCEPTION 'Hanya pengguna aktif berrole Peminjam yang dapat mengajukan PJ';
  END IF;
  NEW.status := 'Menunggu';
  RETURN NEW;
END $$;

-- 3. Hapus DEFAULT NULL transisi pada stored procedures (parameter OKI menjadi wajib)
DROP FUNCTION IF EXISTS public.sp_set_status_akun(varchar, varchar, boolean, integer);
CREATE FUNCTION public.sp_set_status_akun(
  p_pj_nim varchar, p_nim varchar, p_aktif boolean, p_id_organisasi integer
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_org integer;
BEGIN
  IF p_id_organisasi IS NULL THEN
    RAISE EXCEPTION 'Organisasi aktif wajib diisi';
  END IF;
  v_org := public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);

  PERFORM 1 FROM public.anggota_organisasi
  WHERE nim = p_nim AND id_organisasi = v_org
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pengguna tidak ditemukan'; END IF;

  IF p_nim = p_pj_nim AND NOT p_aktif THEN
    RAISE EXCEPTION 'Anda tidak dapat menonaktifkan akun sendiri';
  END IF;

  UPDATE public.anggota_organisasi
     SET status_aktif = p_aktif,
         updated_at = now()
   WHERE nim = p_nim AND id_organisasi = v_org;
END $$;

DROP FUNCTION IF EXISTS public.sp_hapus_kategori(integer, varchar, integer);
CREATE FUNCTION public.sp_hapus_kategori(
  p_id_kategori integer, p_pj_nim varchar, p_id_organisasi integer
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF p_id_organisasi IS NULL THEN
    RAISE EXCEPTION 'Organisasi aktif wajib diisi';
  END IF;
  PERFORM public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);
  PERFORM 1 FROM public.kategori WHERE id_kategori = p_id_kategori AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kategori tidak ditemukan'; END IF;
  IF EXISTS (SELECT 1 FROM public.inventaris WHERE id_kategori = p_id_kategori AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Kategori masih digunakan oleh barang inventaris aktif';
  END IF;
  UPDATE public.kategori SET deleted_at = now() WHERE id_kategori = p_id_kategori;
END $$;

DROP FUNCTION IF EXISTS public.sp_ajukan_peminjaman(varchar, integer, integer, date, date, varchar, integer);
CREATE FUNCTION public.sp_ajukan_peminjaman(
  p_nim varchar, p_id_inventaris integer, p_jumlah integer,
  p_tgl_mulai date, p_tgl_selesai date, p_keperluan varchar,
  p_id_organisasi_peminjam integer
)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id integer;
BEGIN
  IF p_id_organisasi_peminjam IS NULL THEN
    RAISE EXCEPTION 'Akun peminjam tidak ditemukan atau nonaktif';
  END IF;
  INSERT INTO public.peminjaman (nim, id_organisasi_peminjam, id_inventaris, jumlah_pinjam, tgl_mulai, tgl_selesai, keperluan)
  VALUES (p_nim, p_id_organisasi_peminjam, p_id_inventaris, p_jumlah, p_tgl_mulai, p_tgl_selesai, p_keperluan)
  RETURNING id_peminjaman INTO v_id;
  RETURN v_id;
END $$;

DROP FUNCTION IF EXISTS public.sp_ajukan_pj(varchar, text, integer);
CREATE FUNCTION public.sp_ajukan_pj(
  p_nim varchar, p_lampiran_path text, p_id_organisasi_pemohon integer
)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id integer;
BEGIN
  IF p_id_organisasi_pemohon IS NULL THEN
    RAISE EXCEPTION 'Hanya pengguna aktif berrole Peminjam yang dapat mengajukan PJ';
  END IF;
  INSERT INTO public.request_pj (nim, id_organisasi_pemohon, lampiran_path)
  VALUES (p_nim, p_id_organisasi_pemohon, p_lampiran_path)
  RETURNING id_request INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Masih ada pengajuan PJ yang menunggu keputusan';
END $$;

DROP FUNCTION IF EXISTS public.sp_proses_request_password(integer, varchar, integer);
CREATE FUNCTION public.sp_proses_request_password(
  p_id_request integer, p_pj_nim varchar, p_id_organisasi integer
)
RETURNS text LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE v_pj_org integer; v_status public.status_request_password; v_nim varchar; v_token text;
BEGIN
  IF p_id_organisasi IS NULL THEN
    RAISE EXCEPTION 'Organisasi aktif wajib diisi';
  END IF;
  v_pj_org := public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);

  SELECT r.status, r.nim INTO v_status, v_nim
  FROM public.request_password r
  WHERE r.id_request_password = p_id_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request password tidak ditemukan'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.anggota_organisasi ao
    WHERE ao.nim = v_nim AND ao.id_organisasi = v_pj_org AND ao.status_aktif
  ) THEN
    RAISE EXCEPTION 'Request password tidak ditemukan';
  END IF;

  IF v_status <> 'Menunggu' THEN RAISE EXCEPTION 'Request sudah dikonfirmasi'; END IF;

  UPDATE public.request_password
     SET token_dipakai_pada = now()
   WHERE nim = v_nim
     AND id_request_password <> p_id_request
     AND token_dipakai_pada IS NULL;

  v_token := encode(gen_random_bytes(32), 'hex');
  UPDATE public.request_password
     SET token_hash = encode(digest(v_token, 'sha256'), 'hex'),
         token_kedaluwarsa = now() + interval '7 days',
         token_dipakai_pada = NULL,
         status = 'Dikonfirmasi',
         diproses_oleh = p_pj_nim,
         dikonfirmasi_pada = now()
   WHERE id_request_password = p_id_request;
  RETURN v_token;
END $$;

DROP FUNCTION IF EXISTS public.sp_konfirmasi_request_password(integer, varchar, text, integer);
CREATE FUNCTION public.sp_konfirmasi_request_password(
  p_id_request integer, p_pj_nim varchar, p_pesan text, p_id_organisasi integer
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_pj_org integer; v_nim varchar; v_hash text;
BEGIN
  IF p_id_organisasi IS NULL THEN
    RAISE EXCEPTION 'Organisasi aktif wajib diisi';
  END IF;
  v_pj_org := public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);

  SELECT r.nim, r.token_hash INTO v_nim, v_hash
  FROM public.request_password r
  WHERE r.id_request_password = p_id_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request tidak ditemukan'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.anggota_organisasi ao
    WHERE ao.nim = v_nim AND ao.id_organisasi = v_pj_org AND ao.status_aktif
  ) THEN
    RAISE EXCEPTION 'Request tidak ditemukan';
  END IF;

  IF v_hash IS NULL THEN RAISE EXCEPTION 'Proses (setujui) request terlebih dahulu untuk membuat tautan'; END IF;
  UPDATE public.request_password
     SET status = 'Dikonfirmasi',
         pesan_terkirim = COALESCE(p_pesan, pesan_terkirim),
         diproses_oleh = COALESCE(p_pj_nim, diproses_oleh),
         dikonfirmasi_pada = COALESCE(dikonfirmasi_pada, now())
   WHERE id_request_password = p_id_request;
END $$;

-- 4. Terapkan ulang hak akses pada fungsi yang di-DROP lalu CREATE
REVOKE ALL ON FUNCTION public.sp_set_status_akun(varchar, varchar, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_set_status_akun(varchar, varchar, boolean, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_hapus_kategori(integer, varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_hapus_kategori(integer, varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_ajukan_peminjaman(varchar, integer, integer, date, date, varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_ajukan_peminjaman(varchar, integer, integer, date, date, varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_ajukan_pj(varchar, text, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_ajukan_pj(varchar, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_proses_request_password(integer, varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_proses_request_password(integer, varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_konfirmasi_request_password(integer, varchar, text, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_konfirmasi_request_password(integer, varchar, text, integer) TO service_role;

-- 5. Hapus index dan kolom lama pada tabel pengguna
DROP INDEX IF EXISTS public.idx_pengguna_org;

ALTER TABLE public.pengguna
  DROP COLUMN IF EXISTS id_organisasi,
  DROP COLUMN IF EXISTS role,
  DROP COLUMN IF EXISTS status_akun;

COMMIT;
