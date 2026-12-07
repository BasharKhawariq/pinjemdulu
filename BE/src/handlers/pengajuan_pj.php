<?php
declare(strict_types=1);

/*
 * Pengajuan naik role menjadi PJ (khusus role Peminjam) + dashboard PJ.
 */

const STATUS_REQUEST_PJ = ['Menunggu', 'Disetujui', 'Ditolak'];

const KOLOM_REQ_PJ = 'id_request, nim_pemohon, nama_pemohon, oki_pemohon, logo_path, tanggal_request, status,
    alasan_penolakan, nama_pemroses, tanggal_diproses';

function req_pj_map(array $r): array
{
    return urlkan($r, ['logo_path' => 'logo_url']);
}

function req_pj_detail_map(array $r): array
{
    return urlkan($r, ['logo_path' => 'logo_url', 'lampiran_path' => 'lampiran_url']);
}

function h_pengajuan_pj_list(array $p): void
{
    $u = me();
    $w = new Where();
    $w->add('nim_pemohon = ?', [$u['nim']]);
    $w->add('id_organisasi_pemohon = ?', [(int) $u['id_organisasi']]);
    $st = qs_enum_multi('status', STATUS_REQUEST_PJ);
    if ($st) {
        $w->add('status::text = ANY(CAST(? AS text[]))', [pg_array($st)]);
    }
    list_out(paginate(KOLOM_REQ_PJ, 'v_request_pj_detail', $w, 'id_request DESC'), 'req_pj_map');
}

function h_pengajuan_pj_detail(array $p): void
{
    $u = me();
    $r = ambil_atau_404(
        'SELECT * FROM v_request_pj_detail WHERE id_request = :id AND nim_pemohon = :nim AND id_organisasi_pemohon = :org',
        ['id' => path_id($p), 'nim' => $u['nim'], 'org' => (int) $u['id_organisasi']],
        'Pengajuan tidak ditemukan'
    );
    json_out(camelize(req_pj_detail_map($r)));
}

/** POST /api/pengajuan-pj (multipart) : berkas `lampiran` (surat rekomendasi, maks 2 MB). */
function h_pengajuan_pj_buat(array $p): void
{
    $u = me();
    $err = [];
    $file = upload_validasi('lampiran', MIME_LAMPIRAN, true, $err, 'Lampiran surat');
    validasi_selesai($err);

    // Cegah unggahan sia-sia bila sudah ada pengajuan yang menunggu pada OKI aktif.
    if (db_val(
        "SELECT 1 FROM request_pj WHERE nim = :nim AND id_organisasi_pemohon = :org AND status = 'Menunggu'",
        ['nim' => $u['nim'], 'org' => (int) $u['id_organisasi']]
    )) {
        fail(422, 'ATURAN_BISNIS', 'Masih ada pengajuan PJ yang menunggu keputusan');
    }

    $path = storage_put('lampiran-pj', $file);
    $id = (int) bersihkan_jika_gagal([$path], fn() => db_val(
        'SELECT sp_ajukan_pj(CAST(:nim AS varchar), CAST(:path AS text), CAST(:org AS integer))',
        ['nim' => $u['nim'], 'path' => $path, 'org' => (int) $u['id_organisasi']]
    ));
    json_out(['message' => 'Pengajuan PJ berhasil dikirim', 'idRequest' => $id], 201);
}

/* ------------------------------ Dashboard PJ ------------------------------ */
function h_dashboard_pj(array $p): void
{
    $r = db_one('SELECT * FROM v_dashboard_pj WHERE id_organisasi = :org', ['org' => me()['id_organisasi']]);
    json_out(camelize($r ?? []));
}
