<?php
declare(strict_types=1);

/*
 * Kelola Kategori. Kategori bersifat global (dipakai semua OKI), jadi semua PJ boleh mengelolanya.
 * Nama unik tanpa membedakan huruf besar/kecil (indeks uq_kategori_nama).
 */

function kategori_nama_dari_body(): string
{
    $err = [];
    // Ambil input mentah lebih dulu agar spasi tepi dan spasi ganda di tengah dirapatkan
    // seragam dengan FE sebelum memeriksa batas maksimal 30 karakter.
    $nama = f_str('namaKategori', $err, true, 1000, 'Nama kategori');
    if ($nama !== null) {
        $nama = trim((string) preg_replace('/\s+/u', ' ', $nama));
        if ($nama === '') {
            $err['namaKategori'] = 'Nama kategori wajib diisi';
        } elseif (mb_strlen($nama) > 30) {
            $err['namaKategori'] = 'Nama kategori maksimal 30 karakter';
        }
    }
    validasi_selesai($err);
    return (string) $nama;
}

function kategori_sudah_ada(): never
{
    fail(409, 'KATEGORI_SUDAH_ADA', 'Kategori sudah ada', ['namaKategori' => 'Nama kategori sudah digunakan']);
}

function h_kk_list(array $p): void
{
    $from = '(SELECT k.id_kategori, k.nama_kategori,
                     COUNT(i.id_inventaris)::integer AS jumlah_barang,
                     (COUNT(i.id_inventaris) = 0) AS bisa_dihapus
              FROM kategori k
              LEFT JOIN inventaris i ON i.id_kategori = k.id_kategori AND i.deleted_at IS NULL
              WHERE k.deleted_at IS NULL
              GROUP BY k.id_kategori, k.nama_kategori) t';
    $w = new Where();
    filter_cari($w, ['nama_kategori']);
    list_out(paginate('id_kategori, nama_kategori, jumlah_barang, bisa_dihapus', $from, $w, 'nama_kategori', 20));
}

function h_kk_tambah(array $p): void
{
    $nama = kategori_nama_dari_body();
    try {
        $id = (int) db_val('INSERT INTO kategori (nama_kategori) VALUES (:n) RETURNING id_kategori', ['n' => $nama]);
    } catch (PDOException $e) {
        if (pg_state($e) === '23505') {
            kategori_sudah_ada();
        }
        throw $e;
    }
    json_out(['message' => 'Kategori berhasil ditambahkan', 'idKategori' => $id, 'namaKategori' => $nama], 201);
}

function h_kk_ubah(array $p): void
{
    $id = path_id($p);
    $nama = kategori_nama_dari_body();
    try {
        $n = db_exec(
            'UPDATE kategori SET nama_kategori = :n WHERE id_kategori = :id AND deleted_at IS NULL',
            ['n' => $nama, 'id' => $id]
        );
    } catch (PDOException $e) {
        if (pg_state($e) === '23505') {
            kategori_sudah_ada();
        }
        throw $e;
    }
    if ($n === 0) {
        fail(404, 'NOT_FOUND', 'Kategori tidak ditemukan');
    }
    json_out(['message' => 'Kategori berhasil diperbarui', 'idKategori' => $id, 'namaKategori' => $nama]);
}

function h_kk_hapus(array $p): void
{
    $id = path_id($p);
    ambil_atau_404(
        'SELECT 1 FROM kategori WHERE id_kategori = :id AND deleted_at IS NULL',
        ['id' => $id],
        'Kategori tidak ditemukan'
    );
    try {
        // Hapus lunak via stored procedure agar riwayat barang terhapus yang memakai kategori tetap utuh.
        $u = me();
        db_one(
            'SELECT sp_hapus_kategori(CAST(:id AS integer), CAST(:nim AS varchar), CAST(:org AS integer))',
            ['id' => $id, 'nim' => $u['nim'], 'org' => (int) $u['id_organisasi']]
        );
    } catch (PDOException $e) {
        if (pg_state($e) === 'P0001') {
            $msg = pg_message($e);
            if (str_contains($msg, 'Kategori tidak ditemukan')) {
                fail(404, 'NOT_FOUND', 'Kategori tidak ditemukan');
            }
            if (str_contains($msg, 'masih digunakan')) {
                // Dipakai untuk dialog "Kategori Tidak Bisa Dihapus" di FE.
                $jml = (int) db_val(
                    'SELECT COUNT(*) FROM inventaris WHERE id_kategori = :id AND deleted_at IS NULL',
                    ['id' => $id]
                );
                fail(
                    409,
                    'KATEGORI_DIPAKAI',
                    'Kategori Tidak Bisa Dihapus karena masih dipakai oleh barang inventaris',
                    ['jumlahBarang' => (string) $jml]
                );
            }
        }
        throw $e;
    }
    json_out(['message' => 'Kategori berhasil dihapus']);
}
