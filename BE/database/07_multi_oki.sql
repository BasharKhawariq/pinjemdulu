-- Tahap 1: Migrasi skema multi-OKI (1 NIM dapat tergabung di > 1 OKI dengan role & status aktif per OKI).
-- Catatan: Kolom pengguna.id_organisasi, pengguna.role, dan pengguna.status_akun sengaja TIDAK di-DROP pada
-- migrasi ini (ditandai deprecated via COMMENT) agar transisi bertahap sebelum cleanup akhir Tahap 2 aman.

BEGIN;

-- 1. Tabel keanggotaan per OKI
CREATE TABLE IF NOT EXISTS public.anggota_organisasi (
  id_anggota    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nim           varchar(20) NOT NULL REFERENCES public.pengguna (nim) ON UPDATE CASCADE ON DELETE RESTRICT,
  id_organisasi integer NOT NULL REFERENCES public.organisasi (id_organisasi) ON UPDATE CASCADE ON DELETE RESTRICT,
  role          public.role_pengguna NOT NULL DEFAULT 'Peminjam',
  status_aktif  boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_anggota_nim_org UNIQUE (nim, id_organisasi)
);

CREATE INDEX IF NOT EXISTS idx_anggota_org_aktif
  ON public.anggota_organisasi (id_organisasi, status_aktif);

CREATE INDEX IF NOT EXISTS idx_anggota_nim_aktif
  ON public.anggota_organisasi (nim, status_aktif);

DROP TRIGGER IF EXISTS trg_anggota_updated ON public.anggota_organisasi;
CREATE TRIGGER trg_anggota_updated
  BEFORE UPDATE ON public.anggota_organisasi
  FOR EACH ROW EXECUTE FUNCTION public.trg_set_updated_at();

-- Backfill keanggotaan dari data pengguna yang sudah ada (idempoten)
INSERT INTO public.anggota_organisasi (nim, id_organisasi, role, status_aktif, created_at, updated_at)
SELECT u.nim, u.id_organisasi, u.role, u.status_akun, u.created_at, u.updated_at
FROM public.pengguna u
ON CONFLICT (nim, id_organisasi) DO NOTHING;

-- 2. Snapshot OKI pada tabel transaksi (peminjaman & request_pj)
ALTER TABLE public.peminjaman
  ADD COLUMN IF NOT EXISTS id_organisasi_peminjam integer REFERENCES public.organisasi (id_organisasi) ON UPDATE CASCADE ON DELETE RESTRICT;

UPDATE public.peminjaman p
   SET id_organisasi_peminjam = u.id_organisasi
  FROM public.pengguna u
 WHERE p.nim = u.nim
   AND p.id_organisasi_peminjam IS NULL;

ALTER TABLE public.peminjaman
  ALTER COLUMN id_organisasi_peminjam SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_peminjaman_nim_org_status
  ON public.peminjaman (nim, id_organisasi_peminjam, status);

ALTER TABLE public.request_pj
  ADD COLUMN IF NOT EXISTS id_organisasi_pemohon integer REFERENCES public.organisasi (id_organisasi) ON UPDATE CASCADE ON DELETE RESTRICT;

UPDATE public.request_pj r
   SET id_organisasi_pemohon = u.id_organisasi
  FROM public.pengguna u
 WHERE r.nim = u.nim
   AND r.id_organisasi_pemohon IS NULL;

ALTER TABLE public.request_pj
  ALTER COLUMN id_organisasi_pemohon SET NOT NULL;

DROP INDEX IF EXISTS public.uq_request_pj_menunggu;
CREATE UNIQUE INDEX uq_request_pj_menunggu
  ON public.request_pj (nim, id_organisasi_pemohon)
  WHERE status = 'Menunggu';

CREATE INDEX IF NOT EXISTS idx_request_pj_nim_org
  ON public.request_pj (nim, id_organisasi_pemohon);

-- Tandai kolom lama pada pengguna sebagai deprecated (akan di-drop setelah Tahap 2)
COMMENT ON COLUMN public.pengguna.id_organisasi IS 'DEPRECATED: dipindahkan ke anggota_organisasi.id_organisasi; akan dihapus setelah Tahap 2';
COMMENT ON COLUMN public.pengguna.role IS 'DEPRECATED: dipindahkan ke anggota_organisasi.role; akan dihapus setelah Tahap 2';
COMMENT ON COLUMN public.pengguna.status_akun IS 'DEPRECATED: dipindahkan ke anggota_organisasi.status_aktif; akan dihapus setelah Tahap 2';

-- 3. Perbarui view (pertahankan urutan & nama kolom lama agar CREATE OR REPLACE aman)
-- v_jadwal_peminjaman pada DB lama masih berbentuk 7 kolom (berakhir `status`), sehingga
-- CREATE OR REPLACE gagal dengan 42P16 (tidak boleh mengubah nama/urutan kolom existing).
-- View tidak menyimpan data dan tidak memiliki objek dependen, jadi aman di-DROP lalu
-- dibuat ulang di dalam transaksi yang sama.
DROP VIEW IF EXISTS public.v_jadwal_peminjaman;
CREATE OR REPLACE VIEW public.v_jadwal_peminjaman
WITH (security_invoker = true) AS
SELECT p.id_inventaris,
       p.id_peminjaman,
       p.tgl_mulai,
       p.tgl_selesai,
       p.keperluan,
       p.jumlah_pinjam,
       uo.singkatan AS oki_peminjam,
       uo.logo_path AS logo_peminjam,
       CASE
         WHEN p.status IN ('Dipinjam', 'Pengembalian') AND p.tgl_selesai < public.fn_hari_ini() THEN 'Terlambat'
         WHEN p.status = 'Pengembalian' THEN 'Dipinjam'
         ELSE p.status::text
       END AS status
FROM public.peminjaman p
JOIN public.organisasi uo ON uo.id_organisasi = p.id_organisasi_peminjam
WHERE p.status IN ('Disetujui', 'Dipinjam', 'Pengembalian');

-- View ini dibuat ulang dari nol sehingga ACL-nya hilang; terapkan ulang hak akses
-- agar konsisten dengan view lain (hanya service_role yang boleh mengakses).
REVOKE ALL ON public.v_jadwal_peminjaman FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.v_jadwal_peminjaman TO service_role;

CREATE OR REPLACE VIEW public.v_peminjaman_detail
WITH (security_invoker = true) AS
SELECT p.id_peminjaman,
       p.nim AS nim_peminjam,
       u.nama_pengguna AS nama_peminjam,
       p.id_organisasi_peminjam,
       uo.singkatan AS oki_peminjam,
       p.id_inventaris,
       i.nama_barang,
       i.id_organisasi AS id_organisasi_pemilik,
       oo.singkatan AS oki_pemilik,
       oo.logo_path AS logo_pemilik,
       p.jumlah_pinjam,
       p.tanggal_pengajuan,
       p.tgl_mulai,
       p.tgl_selesai,
       p.tanggal_pengambilan,
       p.keperluan,
       p.status,
       p.alasan_penolakan,
       p.diproses_oleh AS nim_pemroses,
       pj.nama_pengguna AS nama_pemroses,
       p.foto_pengambilan_path,
       p.created_at,
       uo.logo_path AS logo_peminjam
FROM public.peminjaman p
JOIN public.pengguna u ON u.nim = p.nim
JOIN public.organisasi uo ON uo.id_organisasi = p.id_organisasi_peminjam
JOIN public.inventaris i ON i.id_inventaris = p.id_inventaris
JOIN public.organisasi oo ON oo.id_organisasi = i.id_organisasi
LEFT JOIN public.pengguna pj ON pj.nim = p.diproses_oleh;

CREATE OR REPLACE VIEW public.v_request_pj_detail
WITH (security_invoker = true) AS
SELECT r.id_request,
       r.nim AS nim_pemohon,
       u.nama_pengguna AS nama_pemohon,
       r.id_organisasi_pemohon,
       o.singkatan AS oki_pemohon,
       o.logo_path,
       r.tanggal_request,
       r.status,
       r.lampiran_path,
       r.alasan_penolakan,
       r.diproses_oleh AS nim_pemroses,
       pj.nama_pengguna AS nama_pemroses,
       (r.diproses_pada AT TIME ZONE 'Asia/Jakarta')::date AS tanggal_diproses
FROM public.request_pj r
JOIN public.pengguna u ON u.nim = r.nim
JOIN public.organisasi o ON o.id_organisasi = r.id_organisasi_pemohon
LEFT JOIN public.pengguna pj ON pj.nim = r.diproses_oleh;

CREATE OR REPLACE VIEW public.v_request_password_detail
WITH (security_invoker = true) AS
SELECT r.id_request_password,
       r.nim,
       u.nama_pengguna,
       ao.id_organisasi AS id_organisasi_pemohon,
       o.singkatan AS oki_pemohon,
       r.no_whatsapp,
       r.tanggal_request,
       r.status,
       r.pesan_terkirim,
       r.diproses_oleh AS nim_pemroses,
       r.dikonfirmasi_pada
FROM public.request_password r
JOIN public.pengguna u ON u.nim = r.nim
JOIN public.anggota_organisasi ao
  ON ao.nim = r.nim
 AND (ao.status_aktif OR r.status = 'Dikonfirmasi')
JOIN public.organisasi o ON o.id_organisasi = ao.id_organisasi;

CREATE OR REPLACE VIEW public.v_pengguna
WITH (security_invoker = true) AS
SELECT u.nim,
       u.nama_pengguna,
       u.no_whatsapp,
       ao.id_organisasi,
       o.nama_organisasi,
       o.singkatan,
       o.logo_path,
       ao.role,
       ao.status_aktif AS status_akun
FROM public.anggota_organisasi ao
JOIN public.pengguna u ON u.nim = ao.nim
JOIN public.organisasi o ON o.id_organisasi = ao.id_organisasi;

CREATE OR REPLACE VIEW public.v_dashboard_peminjam
WITH (security_invoker = true) AS
SELECT ao.nim,
       pm.total::integer        AS total_peminjaman,
       rp.total::integer        AS total_pengajuan_pj,
       pm.disetujui::integer    AS total_disetujui,
       pm.ditolak::integer      AS total_ditolak,
       pg.dikembalikan::integer AS total_dikembalikan,
       pg.terlambat::integer    AS total_terlambat,
       ao.id_organisasi
FROM public.anggota_organisasi ao
CROSS JOIN LATERAL (
  SELECT COUNT(*) AS total,
         COUNT(*) FILTER (WHERE status IN ('Disetujui', 'Dipinjam', 'Pengembalian', 'Selesai')) AS disetujui,
         COUNT(*) FILTER (WHERE status = 'Ditolak') AS ditolak
  FROM public.peminjaman
  WHERE nim = ao.nim AND id_organisasi_peminjam = ao.id_organisasi
) pm
CROSS JOIN LATERAL (
  SELECT COUNT(*) AS total
  FROM public.request_pj
  WHERE nim = ao.nim AND id_organisasi_pemohon = ao.id_organisasi
) rp
CROSS JOIN LATERAL (
  SELECT COUNT(*) FILTER (WHERE g.status = 'Dikembalikan') AS dikembalikan,
         COUNT(*) FILTER (WHERE g.status = 'Terlambat')    AS terlambat
  FROM public.v_pengembalian_detail g
  JOIN public.peminjaman p ON p.id_peminjaman = g.id_peminjaman
  WHERE g.nim_peminjam = ao.nim AND p.id_organisasi_peminjam = ao.id_organisasi
) pg;

CREATE OR REPLACE VIEW public.v_dashboard_pj
WITH (security_invoker = true) AS
SELECT o.id_organisasi,
  (SELECT COUNT(*) FROM public.v_peminjaman_detail d
    WHERE d.id_organisasi_pemilik = o.id_organisasi AND d.status = 'Diajukan')::integer AS pengajuan,
  (SELECT COUNT(*) FROM public.v_inventaris v
    WHERE v.id_organisasi = o.id_organisasi AND v.kondisi = 'Rusak')::integer AS rusak,
  (SELECT COUNT(*) FROM public.v_inventaris v
    WHERE v.id_organisasi = o.id_organisasi AND v.kondisi = 'Baik' AND v.ketersediaan = 'Tersedia')::integer AS tersedia,
  (SELECT COUNT(*) FROM public.v_pengembalian_detail g
    WHERE g.id_organisasi_pemilik = o.id_organisasi AND g.status = 'Terlambat')::integer AS terlambat,
  (SELECT COALESCE(SUM(i.total_unit), 0) FROM public.inventaris i
    WHERE i.id_organisasi = o.id_organisasi AND i.deleted_at IS NULL)::integer AS total_unit,
  (SELECT COUNT(*) FROM public.request_pj r
    WHERE r.id_organisasi_pemohon = o.id_organisasi AND r.status = 'Menunggu')::integer AS persetujuan_pj,
  (SELECT COUNT(*) FROM public.v_pengembalian_detail g
    WHERE g.id_organisasi_pemilik = o.id_organisasi AND g.status = 'Menunggu')::integer AS pengembalian_menunggu,
  (SELECT COUNT(*) FROM public.request_password rq
    WHERE rq.status = 'Menunggu'
      AND EXISTS (
        SELECT 1 FROM public.anggota_organisasi ao
        WHERE ao.nim = rq.nim AND ao.id_organisasi = o.id_organisasi AND ao.status_aktif
      ))::integer AS request_password_menunggu
FROM public.organisasi o;

-- 4. Fungsi helper, login, dan trigger
CREATE OR REPLACE FUNCTION public.fn_pastikan_pj(p_nim varchar, p_id_organisasi integer DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE v_org integer;
BEGIN
  IF p_id_organisasi IS NOT NULL THEN
    SELECT ao.id_organisasi INTO v_org
    FROM public.anggota_organisasi ao
    WHERE ao.nim = p_nim
      AND ao.id_organisasi = p_id_organisasi
      AND ao.status_aktif
      AND ao.role = 'Penanggung Jawab';
    IF NOT FOUND THEN
      IF EXISTS (
        SELECT 1 FROM public.anggota_organisasi ao
        WHERE ao.nim = p_nim AND ao.status_aktif AND ao.role = 'Penanggung Jawab'
      ) THEN
        RAISE EXCEPTION 'Anda hanya dapat mengelola data milik OKI Anda sendiri';
      END IF;
      RAISE EXCEPTION 'Aksi ini hanya untuk Penanggung Jawab aktif';
    END IF;
    RETURN v_org;
  END IF;

  SELECT ao.id_organisasi INTO v_org
  FROM public.anggota_organisasi ao
  WHERE ao.nim = p_nim AND ao.status_aktif AND ao.role = 'Penanggung Jawab'
  ORDER BY ao.id_anggota
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Aksi ini hanya untuk Penanggung Jawab aktif';
  END IF;
  RETURN v_org;
END $$;

CREATE OR REPLACE FUNCTION public.fn_login(p_nim varchar, p_password text)
RETURNS TABLE (nim varchar, nama_pengguna varchar, role public.role_pengguna,
               id_organisasi integer, nama_organisasi varchar, singkatan varchar)
LANGUAGE plpgsql STABLE SET search_path = public, extensions AS $$
#variable_conflict use_column
DECLARE u public.pengguna%ROWTYPE;
BEGIN
  SELECT * INTO u FROM public.pengguna x WHERE x.nim = p_nim;
  IF NOT FOUND OR u.password_hash <> crypt(p_password, u.password_hash) THEN
    RAISE EXCEPTION 'NIM atau password salah';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.anggota_organisasi ao
    WHERE ao.nim = u.nim AND ao.status_aktif
  ) THEN
    RAISE EXCEPTION 'Akun nonaktif, hubungi penanggung jawab';
  END IF;
  RETURN QUERY
    SELECT u.nim, u.nama_pengguna, ao.role, o.id_organisasi, o.nama_organisasi, o.singkatan
    FROM public.anggota_organisasi ao
    JOIN public.organisasi o ON o.id_organisasi = ao.id_organisasi
    WHERE ao.nim = u.nim AND ao.status_aktif
    ORDER BY (ao.role = 'Penanggung Jawab') DESC, ao.id_anggota
    LIMIT 1;
END $$;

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

  IF NEW.id_organisasi_peminjam IS NULL THEN
    SELECT ao.id_organisasi INTO NEW.id_organisasi_peminjam
    FROM public.anggota_organisasi ao
    WHERE ao.nim = NEW.nim AND ao.status_aktif
    ORDER BY ao.id_anggota
    LIMIT 1;
  END IF;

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
  IF NEW.id_organisasi_pemohon IS NULL THEN
    SELECT ao.id_organisasi INTO NEW.id_organisasi_pemohon
    FROM public.anggota_organisasi ao
    WHERE ao.nim = NEW.nim AND ao.status_aktif AND ao.role = 'Peminjam'
    ORDER BY ao.id_anggota
    LIMIT 1;
  END IF;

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

CREATE OR REPLACE FUNCTION public.trg_request_pj_proses() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status <> 'Menunggu' THEN
    RAISE EXCEPTION 'Pengajuan sudah diproses dan tidak dapat diproses ulang';
  END IF;
  NEW.diproses_pada := now();
  IF NEW.status = 'Disetujui' THEN
    UPDATE public.anggota_organisasi
       SET role = 'Penanggung Jawab'
     WHERE nim = NEW.nim
       AND id_organisasi = NEW.id_organisasi_pemohon;
  END IF;
  RETURN NEW;
END $$;

-- 5. Stored procedures (hindari overload dengan DROP signature lama sebelum CREATE signature baru)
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
    IF p_no_whatsapp IS NULL OR btrim(p_no_whatsapp) = '' THEN
      RAISE EXCEPTION 'Nomor WhatsApp wajib diisi';
    END IF;
    INSERT INTO public.pengguna (nim, id_organisasi, nama_pengguna, role, no_whatsapp)
    VALUES (p_nim, p_id_organisasi, p_nama, p_role, p_no_whatsapp);
  END IF;

  INSERT INTO public.anggota_organisasi (nim, id_organisasi, role, status_aktif)
  VALUES (p_nim, p_id_organisasi, p_role, true);

  RETURN p_nim;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Pengguna sudah terdaftar di OKI ini';
END $$;

CREATE OR REPLACE FUNCTION public.sp_ubah_pengguna(
  p_pj_nim varchar, p_nim_lama varchar, p_nim_baru varchar,
  p_nama varchar, p_id_organisasi integer, p_role public.role_pengguna,
  p_no_whatsapp varchar DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_user public.pengguna%ROWTYPE;
BEGIN
  PERFORM public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);

  SELECT * INTO v_user FROM public.pengguna WHERE nim = p_nim_lama;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pengguna tidak ditemukan'; END IF;

  PERFORM 1 FROM public.anggota_organisasi
  WHERE nim = p_nim_lama AND id_organisasi = p_id_organisasi
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pengguna tidak ditemukan'; END IF;

  IF p_nim_baru IS DISTINCT FROM p_nim_lama
     OR btrim(COALESCE(p_nama, '')) IS DISTINCT FROM btrim(v_user.nama_pengguna)
     OR (p_no_whatsapp IS NOT NULL AND btrim(p_no_whatsapp) IS DISTINCT FROM btrim(v_user.no_whatsapp)) THEN
    RAISE EXCEPTION 'PJ hanya dapat mengubah role keanggotaan di OKI ini';
  END IF;

  UPDATE public.anggota_organisasi
     SET role = p_role,
         updated_at = now()
   WHERE nim = p_nim_lama
     AND id_organisasi = p_id_organisasi;
END $$;

DROP FUNCTION IF EXISTS public.sp_set_status_akun(varchar, varchar, boolean);
CREATE FUNCTION public.sp_set_status_akun(
  p_pj_nim varchar, p_nim varchar, p_aktif boolean, p_id_organisasi integer DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_org integer;
BEGIN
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

DROP FUNCTION IF EXISTS public.sp_hapus_kategori(integer, varchar);
CREATE FUNCTION public.sp_hapus_kategori(
  p_id_kategori integer, p_pj_nim varchar, p_id_organisasi integer DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM public.fn_pastikan_pj(p_pj_nim, p_id_organisasi);
  PERFORM 1 FROM public.kategori WHERE id_kategori = p_id_kategori AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kategori tidak ditemukan'; END IF;
  IF EXISTS (SELECT 1 FROM public.inventaris WHERE id_kategori = p_id_kategori AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Kategori masih digunakan oleh barang inventaris aktif';
  END IF;
  UPDATE public.kategori SET deleted_at = now() WHERE id_kategori = p_id_kategori;
END $$;

DROP FUNCTION IF EXISTS public.sp_ajukan_peminjaman(varchar, integer, integer, date, date, varchar);
CREATE FUNCTION public.sp_ajukan_peminjaman(
  p_nim varchar, p_id_inventaris integer, p_jumlah integer,
  p_tgl_mulai date, p_tgl_selesai date, p_keperluan varchar,
  p_id_organisasi_peminjam integer DEFAULT NULL
)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id integer;
  v_org integer;
BEGIN
  v_org := COALESCE(
    p_id_organisasi_peminjam,
    (SELECT ao.id_organisasi FROM public.anggota_organisasi ao
      WHERE ao.nim = p_nim AND ao.status_aktif
      ORDER BY ao.id_anggota LIMIT 1)
  );
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'Akun peminjam tidak ditemukan atau nonaktif';
  END IF;
  INSERT INTO public.peminjaman (nim, id_organisasi_peminjam, id_inventaris, jumlah_pinjam, tgl_mulai, tgl_selesai, keperluan)
  VALUES (p_nim, v_org, p_id_inventaris, p_jumlah, p_tgl_mulai, p_tgl_selesai, p_keperluan)
  RETURNING id_peminjaman INTO v_id;
  RETURN v_id;
END $$;

DROP FUNCTION IF EXISTS public.sp_ajukan_pj(varchar, text);
CREATE FUNCTION public.sp_ajukan_pj(
  p_nim varchar, p_lampiran_path text, p_id_organisasi_pemohon integer DEFAULT NULL
)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_id integer;
  v_org integer;
BEGIN
  v_org := COALESCE(
    p_id_organisasi_pemohon,
    (SELECT ao.id_organisasi FROM public.anggota_organisasi ao
      WHERE ao.nim = p_nim AND ao.status_aktif AND ao.role = 'Peminjam'
      ORDER BY ao.id_anggota LIMIT 1)
  );
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'Hanya pengguna aktif berrole Peminjam yang dapat mengajukan PJ';
  END IF;
  INSERT INTO public.request_pj (nim, id_organisasi_pemohon, lampiran_path)
  VALUES (p_nim, v_org, p_lampiran_path)
  RETURNING id_request INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Masih ada pengajuan PJ yang menunggu keputusan';
END $$;

CREATE OR REPLACE FUNCTION public.sp_proses_request_pj(
  p_id_request integer, p_pj_nim varchar, p_aksi text, p_alasan text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_org integer; v_status public.status_request_pj;
BEGIN
  SELECT r.id_organisasi_pemohon, r.status INTO v_org, v_status
  FROM public.request_pj r
  WHERE r.id_request = p_id_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pengajuan PJ tidak ditemukan'; END IF;
  PERFORM public.fn_pastikan_pj(p_pj_nim, v_org);
  IF v_status <> 'Menunggu' THEN RAISE EXCEPTION 'Pengajuan sudah diproses'; END IF;

  IF lower(p_aksi) = 'setujui' THEN
    UPDATE public.request_pj SET status = 'Disetujui', diproses_oleh = p_pj_nim WHERE id_request = p_id_request;
  ELSIF lower(p_aksi) = 'tolak' THEN
    IF btrim(COALESCE(p_alasan, '')) = '' THEN RAISE EXCEPTION 'Alasan penolakan wajib diisi'; END IF;
    UPDATE public.request_pj SET status = 'Ditolak', diproses_oleh = p_pj_nim, alasan_penolakan = btrim(p_alasan)
    WHERE id_request = p_id_request;
  ELSE
    RAISE EXCEPTION 'Aksi harus Setujui atau Tolak';
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.sp_proses_request_password(integer, varchar);
CREATE FUNCTION public.sp_proses_request_password(
  p_id_request integer, p_pj_nim varchar, p_id_organisasi integer DEFAULT NULL
)
RETURNS text LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE v_pj_org integer; v_status public.status_request_password; v_nim varchar; v_token text;
BEGIN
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

DROP FUNCTION IF EXISTS public.sp_konfirmasi_request_password(integer, varchar, text);
CREATE FUNCTION public.sp_konfirmasi_request_password(
  p_id_request integer, p_pj_nim varchar, p_pesan text, p_id_organisasi integer DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_pj_org integer; v_nim varchar; v_hash text;
BEGIN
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

-- 6. Kebijakan RLS & hak akses schema public mengikuti konfigurasi existing
ALTER TABLE public.anggota_organisasi ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.anggota_organisasi FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.anggota_organisasi TO service_role;

REVOKE ALL ON SEQUENCE public.anggota_organisasi_id_anggota_seq FROM PUBLIC, anon, authenticated;
GRANT ALL ON SEQUENCE public.anggota_organisasi_id_anggota_seq TO service_role;

REVOKE ALL ON FUNCTION public.fn_pastikan_pj(varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fn_pastikan_pj(varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.fn_login(varchar, text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fn_login(varchar, text) TO service_role;
REVOKE ALL ON FUNCTION public.trg_validasi_peminjaman() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.trg_validasi_peminjaman() TO service_role;
REVOKE ALL ON FUNCTION public.trg_request_pj_validasi() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.trg_request_pj_validasi() TO service_role;
REVOKE ALL ON FUNCTION public.trg_request_pj_proses() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.trg_request_pj_proses() TO service_role;
REVOKE ALL ON FUNCTION public.sp_tambah_pengguna(varchar, varchar, varchar, integer, public.role_pengguna, varchar) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_tambah_pengguna(varchar, varchar, varchar, integer, public.role_pengguna, varchar) TO service_role;
REVOKE ALL ON FUNCTION public.sp_ubah_pengguna(varchar, varchar, varchar, varchar, integer, public.role_pengguna, varchar) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_ubah_pengguna(varchar, varchar, varchar, varchar, integer, public.role_pengguna, varchar) TO service_role;
REVOKE ALL ON FUNCTION public.sp_set_status_akun(varchar, varchar, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_set_status_akun(varchar, varchar, boolean, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_hapus_kategori(integer, varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_hapus_kategori(integer, varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_ajukan_peminjaman(varchar, integer, integer, date, date, varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_ajukan_peminjaman(varchar, integer, integer, date, date, varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_ajukan_pj(varchar, text, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_ajukan_pj(varchar, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_proses_request_pj(integer, varchar, text, text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_proses_request_pj(integer, varchar, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.sp_proses_request_password(integer, varchar, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_proses_request_password(integer, varchar, integer) TO service_role;
REVOKE ALL ON FUNCTION public.sp_konfirmasi_request_password(integer, varchar, text, integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.sp_konfirmasi_request_password(integer, varchar, text, integer) TO service_role;

COMMIT;
