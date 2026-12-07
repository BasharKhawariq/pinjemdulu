-- Tambahkan nomor WhatsApp peminjam pada view pengembalian yang diakses PJ.
-- Kolom ditambahkan di akhir agar view existing dapat di-replace tanpa mengubah urutan kolom lama.
BEGIN;

CREATE OR REPLACE VIEW public.v_pengembalian_detail
WITH (security_invoker = true) AS
SELECT g.id_pengembalian, d.id_peminjaman, d.nim_peminjam, d.nama_peminjam, d.oki_peminjam,
       d.id_organisasi_pemilik, d.oki_pemilik, d.nama_barang, d.jumlah_pinjam,
       d.tgl_mulai, d.tanggal_pengambilan, d.tgl_selesai, d.keperluan,
       g.tanggal_diajukan, g.tanggal_pengembalian AS tanggal_dikembalikan,
       g.status::text AS status,
       (COALESCE(g.tanggal_pengembalian, g.tanggal_diajukan) > d.tgl_selesai) AS lewat_tenggat,
       g.jumlah_dikembalikan, g.kondisi_kembali, g.foto_kondisi_path, g.sanksi,
       g.alasan_penolakan, g.diproses_oleh AS nim_pemroses, pj.nama_pengguna AS nama_pemroses,
       u.no_whatsapp
FROM public.pengembalian g
JOIN public.v_peminjaman_detail d ON d.id_peminjaman = g.id_peminjaman
JOIN public.pengguna u ON u.nim = d.nim_peminjam
LEFT JOIN public.pengguna pj ON pj.nim = g.diproses_oleh
UNION ALL
SELECT NULL::integer, d.id_peminjaman, d.nim_peminjam, d.nama_peminjam, d.oki_peminjam,
       d.id_organisasi_pemilik, d.oki_pemilik, d.nama_barang, d.jumlah_pinjam,
       d.tgl_mulai, d.tanggal_pengambilan, d.tgl_selesai, d.keperluan,
       NULL::date, NULL::date,
       'Terlambat', true,
       NULL::integer, NULL::kondisi_barang, NULL::text, NULL::text,
       NULL::text, NULL::varchar, NULL::varchar, u.no_whatsapp
FROM public.v_peminjaman_detail d
JOIN public.pengguna u ON u.nim = d.nim_peminjam
WHERE d.status = 'Dipinjam' AND d.tgl_selesai < public.fn_hari_ini();

COMMIT;
