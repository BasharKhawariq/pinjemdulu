<?php
declare(strict_types=1);

/*
 * Kelola Pengguna & Request Password. PJ hanya mengelola keanggotaan dari OKI-nya sendiri;
 * pengguna OKI lain dianggap tidak ada (404). Data identitas global (nama, WA, password) dikelola pemilik akun.
 */

const ROLE_PENGGUNA = ['Peminjam', 'Penanggung Jawab'];
const STATUS_REQ_PASSWORD = ['Menunggu', 'Dikonfirmasi'];

const KOLOM_PENGGUNA = 'nim, nama_pengguna, no_whatsapp, id_organisasi, nama_organisasi, singkatan, logo_path, role, status_akun';

function pengguna_map(array $r): array
{
    return urlkan($r, ['logo_path' => 'logo_url']);
}

function pengguna_milik_oki(string $nim): array
{
    return ambil_atau_404(
        'SELECT ' . KOLOM_PENGGUNA . ' FROM v_pengguna WHERE nim = :nim AND id_organisasi = :org',
        ['nim' => $nim, 'org' => me()['id_organisasi']],
        'Pengguna tidak ditemukan'
    );
}

function h_kuser_list(array $p): void
{
    $w = new Where();
    $w->add('id_organisasi = ?', [me()['id_organisasi']]);
    $role = qs_enum('role', ROLE_PENGGUNA);
    if ($role !== null) {
        $w->add('role::text = ?', [$role]);
    }
    $aktif = qs_enum('status', ['aktif', 'nonaktif']);
    if ($aktif !== null) {
        $w->add('status_akun = CAST(? AS boolean)', [$aktif === 'aktif' ? 'true' : 'false']);
    }
    filter_cari($w, ['nim', 'nama_pengguna']);
    list_out(paginate(KOLOM_PENGGUNA, 'v_pengguna', $w, 'nama_pengguna, nim'), 'pengguna_map');
}

function h_kuser_detail(array $p): void
{
    json_out(camelize(pengguna_map(pengguna_milik_oki(path_nim($p)))));
}

/**
 * GET /api/kelola-pengguna/{nim}/cek : periksa apakah NIM sudah terdaftar di DB
 * (di OKI ini maupun di OKI lain) untuk autofill nama/WA dan menampilkan daftar OKI lain.
 */
function h_kuser_cek_nim(array $p): void
{
    $u = me();
    $nim = path_nim($p);
    if (!preg_match('/^\d{12}$/', $nim)) {
        fail(422, 'VALIDASI_GAGAL', 'NIM harus tepat 12 digit angka (tidak boleh lebih atau kurang)', [
            'nim' => 'NIM harus tepat 12 digit angka (tidak boleh lebih atau kurang)',
        ]);
    }

    $pengguna = db_one(
        'SELECT nim, nama_pengguna, no_whatsapp FROM pengguna WHERE nim = :nim',
        ['nim' => $nim]
    );
    if ($pengguna === null) {
        json_out([
            'nim' => $nim,
            'terdaftar' => false,
            'sudahDiOkiIni' => false,
            'statusDiOkiIni' => null,
            'namaPengguna' => null,
            'noWhatsapp' => null,
            'okiLain' => [],
        ]);
    }

    $orgAktif = (int) $u['id_organisasi'];
    $rows = db_all(
        'SELECT ao.id_organisasi, o.nama_organisasi, o.singkatan, o.logo_path, ao.role, ao.status_aktif
         FROM anggota_organisasi ao
         JOIN organisasi o ON o.id_organisasi = ao.id_organisasi
         WHERE ao.nim = :nim
         ORDER BY ao.status_aktif DESC, o.singkatan, o.nama_organisasi',
        ['nim' => $nim]
    );

    $diOkiIni = null;
    $okiLain = [];
    foreach ($rows as $r) {
        if ((int) $r['id_organisasi'] === $orgAktif) {
            $diOkiIni = [
                'role' => $r['role'],
                'statusAktif' => (bool) $r['status_aktif'],
            ];
            continue;
        }
        $okiLain[] = [
            'idOrganisasi' => (int) $r['id_organisasi'],
            'namaOrganisasi' => $r['nama_organisasi'],
            'singkatan' => $r['singkatan'],
            'logoUrl' => storage_url($r['logo_path'] ?? null),
            'role' => $r['role'],
            'statusAktif' => (bool) $r['status_aktif'],
        ];
    }

    json_out([
        'nim' => $pengguna['nim'],
        'terdaftar' => true,
        'sudahDiOkiIni' => $diOkiIni !== null,
        'statusDiOkiIni' => $diOkiIni,
        'namaPengguna' => $pengguna['nama_pengguna'],
        'noWhatsapp' => $pengguna['no_whatsapp'],
        'okiLain' => $okiLain,
    ]);
}

function wa_norm_digits(string $wa): string
{
    $d = preg_replace('/[^0-9]/', '', $wa) ?? '';
    return str_starts_with($d, '62') ? '0' . substr($d, 2) : $d;
}

/** POST /api/kelola-pengguna { nim, namaPengguna?, role?, noWhatsapp? } : OKI otomatis = OKI PJ. */
function h_kuser_tambah(array $p): void
{
    $u = me();
    $err = [];
    $nim = f_str('nim', $err, true, 50, 'NIM');
    if ($nim !== null && !preg_match('/^\d{12}$/', $nim)) {
        $err['nim'] = 'NIM harus tepat 12 digit angka (tidak boleh lebih atau kurang)';
    }
    $sudahAda = ($nim !== null && !isset($err['nim']))
        ? (bool) db_val('SELECT 1 FROM pengguna WHERE nim = :nim', ['nim' => $nim])
        : false;
    $nama = f_str('namaPengguna', $err, !$sudahAda, 100, 'Nama pengguna') ?? '';
    $role = f_enum('role', $err, ROLE_PENGGUNA, false, 'Peminjam', 'Role');
    $wa = f_str('noWhatsapp', $err, !$sudahAda, 20, 'Nomor WhatsApp') ?? '';
    validasi_selesai($err);

    db_one(
        'SELECT sp_tambah_pengguna(CAST(:pj AS varchar), CAST(:nim AS varchar), CAST(:nama AS varchar),
                                   CAST(:org AS integer), CAST(:role AS role_pengguna), CAST(:wa AS varchar))',
        ['pj' => $u['nim'], 'nim' => $nim, 'nama' => $nama, 'org' => (int) $u['id_organisasi'], 'role' => $role, 'wa' => $wa]
    );
    json_out([
        'message' => $sudahAda
            ? 'Pengguna berhasil ditautkan ke OKI ini menggunakan akun yang sudah ada.'
            : 'Pengguna berhasil ditambahkan. Password awal sama dengan NIM.',
        'akunSudahAda' => $sudahAda,
        'data' => camelize(pengguna_map(pengguna_milik_oki((string) $nim))),
    ], 201);
}

/** PUT /api/kelola-pengguna/{nim} { role } : PJ hanya boleh mengubah role keanggotaan di OKI-nya. */
function h_kuser_ubah(array $p): void
{
    $u = me();
    $nimLama = path_nim($p);
    $lama = pengguna_milik_oki($nimLama);
    $b = body();
    $err = [];

    if (array_key_exists('nim', $b)) {
        $nimBaru = f_nim('nim', $err);
        if ($nimBaru !== null && $nimBaru !== $lama['nim']) {
            $err['nim'] = 'NIM tidak dapat diubah oleh PJ';
        }
    }
    if (array_key_exists('namaPengguna', $b)) {
        $nama = f_str('namaPengguna', $err, true, 100, 'Nama pengguna');
        if ($nama !== null && $nama !== $lama['nama_pengguna']) {
            $err['namaPengguna'] = 'Nama pengguna hanya dapat diubah oleh pemilik akun';
        }
    }
    if (array_key_exists('noWhatsapp', $b)) {
        $wa = f_str('noWhatsapp', $err, true, 20, 'Nomor WhatsApp');
        if ($wa !== null && wa_norm_digits($wa) !== wa_norm_digits((string) $lama['no_whatsapp'])) {
            $err['noWhatsapp'] = 'Nomor WhatsApp hanya dapat diubah oleh pemilik akun';
        }
    }
    $role = array_key_exists('role', $b) ? f_enum('role', $err, ROLE_PENGGUNA, true, null, 'Role') : $lama['role'];
    validasi_selesai($err);

    db_one(
        'SELECT sp_ubah_pengguna(CAST(:pj AS varchar), CAST(:lama AS varchar), CAST(:baru AS varchar), CAST(:nama AS varchar),
                                 CAST(:org AS integer), CAST(:role AS role_pengguna), CAST(:wa AS varchar))',
        [
            'pj' => $u['nim'],
            'lama' => $nimLama,
            'baru' => $lama['nim'],
            'nama' => $lama['nama_pengguna'],
            'org' => (int) $u['id_organisasi'],
            'role' => $role,
            'wa' => $lama['no_whatsapp'],
        ]
    );
    json_out([
        'message' => 'Data pengguna berhasil diperbarui',
        'data' => camelize(pengguna_map(pengguna_milik_oki((string) $nimLama))),
    ]);
}

/** PUT /api/kelola-pengguna/{nim}/status { statusAkun: true|false } */
function h_kuser_status(array $p): void
{
    $u = me();
    $nim = path_nim($p);
    if ($nim === $u['nim']) {
        fail(400, 'SELF_DISABLE_FORBIDDEN', 'Tidak dapat menonaktifkan akun sendiri');
    }
    pengguna_milik_oki($nim);
    $err = [];
    $aktif = f_bool('statusAkun', $err, true, 'Status akun');
    validasi_selesai($err);

    db_one(
        'SELECT sp_set_status_akun(CAST(:pj AS varchar), CAST(:nim AS varchar), CAST(:aktif AS boolean), CAST(:org AS integer))',
        ['pj' => $u['nim'], 'nim' => $nim, 'aktif' => $aktif ? 'true' : 'false', 'org' => (int) $u['id_organisasi']]
    );
    json_out(['message' => $aktif ? 'Akun diaktifkan' : 'Akun dinonaktifkan']);
}

/* ------------------------------ Request password ------------------------------ */
const KOLOM_REQ_PASS = 'id_request_password, nim, nama_pengguna, oki_pemohon, no_whatsapp, tanggal_request, status,
    pesan_terkirim, nim_pemroses, dikonfirmasi_pada';

function req_pass_milik_oki(int $id, bool $wajibAktif = false): array
{
    $org = (int) me()['id_organisasi'];
    $extra = $wajibAktif
        ? ' AND EXISTS (SELECT 1 FROM anggota_organisasi ao WHERE ao.nim = v_request_password_detail.nim AND ao.id_organisasi = :org2 AND ao.status_aktif)'
        : '';
    $params = ['id' => $id, 'org' => $org];
    if ($wajibAktif) {
        $params['org2'] = $org;
    }
    return ambil_atau_404(
        'SELECT ' . KOLOM_REQ_PASS . " FROM v_request_password_detail WHERE id_request_password = :id AND id_organisasi_pemohon = :org$extra",
        $params,
        'Request password tidak ditemukan'
    );
}

function h_rp_list(array $p): void
{
    $org = (int) me()['id_organisasi'];
    $w = new Where();
    $w->add('id_organisasi_pemohon = ?', [$org]);
    $w->add(
        "(status = 'Dikonfirmasi' OR EXISTS (SELECT 1 FROM anggota_organisasi ao WHERE ao.nim = v_request_password_detail.nim AND ao.id_organisasi = ? AND ao.status_aktif))",
        [$org]
    );
    $st = qs_enum_multi('status', STATUS_REQ_PASSWORD);
    if ($st) {
        $w->add('status::text = ANY(CAST(? AS text[]))', [pg_array($st)]);
    }
    filter_cari($w, ['nim', 'nama_pengguna']);
    list_out(paginate(KOLOM_REQ_PASS, 'v_request_password_detail', $w, "(status = 'Menunggu') DESC, id_request_password DESC"));
}

function h_rp_detail(array $p): void
{
    json_out(camelize(req_pass_milik_oki(path_id($p))));
}

/**
 * POST .../{id}/proses : membuat token sekali pakai (24 jam). Token asli hanya muncul di respons ini.
 * Respons memuat tautan reset, pesan siap kirim, dan tautan wa.me untuk membuka WhatsApp.
 */
function h_rp_proses(array $p): void
{
    $id = path_id($p);
    $u = me();
    $req = req_pass_milik_oki($id, true);
    $token = (string) db_val(
        'SELECT sp_proses_request_password(CAST(:id AS integer), CAST(:nim AS varchar), CAST(:org AS integer))',
        ['id' => $id, 'nim' => $u['nim'], 'org' => (int) $u['id_organisasi']]
    );
    $tautan = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/') . '/reset-password?token=' . $token;
    $pesan = "Halo {$req['nama_pengguna']}, ini tautan untuk mengatur ulang password akun PinjemDulu kamu "
        . "(berlaku 24 jam dan hanya bisa dipakai sekali):\n$tautan";
    json_out([
        'message' => 'Tautan reset password dibuat',
        'tautanReset' => $tautan,
        'pesan' => $pesan,
        'waUrl' => 'https://wa.me/' . wa_internasional((string) $req['no_whatsapp']) . '?text=' . rawurlencode($pesan),
        'berlakuSampai' => date('c', time() + 24 * 3600),
    ]);
}

/** POST .../{id}/konfirmasi { pesan } : tandai sudah dikirim ke peminjam. */
function h_rp_konfirmasi(array $p): void
{
    $id = path_id($p);
    $u = me();
    $err = [];
    $pesan = f_str('pesan', $err, true, 2000, 'Pesan');
    validasi_selesai($err);
    req_pass_milik_oki($id, true);

    // Token asli tidak boleh tersimpan: sembunyikan string 64 heks (token) bila ikut tertulis di pesan.
    $aman = (string) preg_replace('/[0-9a-f]{64}/i', '[token disembunyikan]', (string) $pesan);
    db_one(
        'SELECT sp_konfirmasi_request_password(CAST(:id AS integer), CAST(:nim AS varchar), CAST(:pesan AS text), CAST(:org AS integer))',
        ['id' => $id, 'nim' => $u['nim'], 'pesan' => $aman, 'org' => (int) $u['id_organisasi']]
    );
    json_out(['message' => 'Request password dikonfirmasi']);
}
