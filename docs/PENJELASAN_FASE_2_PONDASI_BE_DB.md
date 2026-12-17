# Penjelasan Fase 2 — Pondasi Backend (BE) & Database PinjemDulu

> **Fase 2 dari alur belajar PinjemDulu.** Fase 1 membahas *kerangka FE* (shell, router, state, service). Fase 2 membahas *kerangka BE* yang melayani FE itu: bagaimana satu permintaan HTTP masuk, melewati autentikasi, diarahkan ke handler, lalu berbicara ke PostgreSQL.
>
> Semua kode yang dibahas ada di folder [`BE/`](../BE). Cara membaca tiap blok di bawah selalu mengikuti 7 pertanyaan: **ini bagian apa → fungsinya → cara kerja → cara pakai → alurnya → kaitannya → mengapa dipakai**.

---

## 0. Gambaran Besar: Arsitektur BE

PinjemDulu BE adalah **REST API PHP murni** — tanpa framework (tanpa Laravel/Slim), tanpa Composer, tanpa ORM. Ia bergaya **front controller**: satu file `public/index.php` menerima SEMUA request, lalu meneruskan ke handler yang sesuai.

Alur kasarnya:

```
FE (apiFetch) ──HTTP──► public/index.php (front controller)
                          │  CORS + error handler
                          ▼
                       src/bootstrap.php  (muat env + semua modul)
                          ▼
                       src/routes.php     (cocokkan method + URL)
                          ▼
                       guard akses  (require_login / _pj / _peminjam)
                          ▼
                       handler h_*  (validasi input + panggil DB)
                          ▼
                       src/db.php   (PDO) ──► PostgreSQL/Supabase
                          ▼
                       json_out(...) ──► FE
```

Karena tidak ada framework, "frameworks"-nya dibangun sendiri dari beberapa pondasi:

| Pondasi | File penanggung jawab | Perumpamaan |
| :--- | :--- | :--- |
| **Pintu masuk tunggal** | `public/index.php` + `public/.htaccess` | Loket resepsionis gedung |
| **Penyalaan & konfigurasi** | `src/bootstrap.php` + `.env` | Panel listrik + panel kontrol |
| **Jembatan ke database** | `src/db.php` (PDO) | Kabel ke gudang pusat data |
| **Perkakas bersama** | `src/helpers.php` | Kotak peralatan tukang |
| **Satpam & KTP** | `src/auth.php` | Pos pemeriksaan + kartu identitas |
| **Gudang berkas** | `src/storage.php` | Gudang arsip foto/surat |
| **Peta jalan** | `src/routes.php` | Daftar alamat/nomor ruangan |
| **Petugas per ruangan** | `src/handlers/*.php` | Karyawan yang mengerjakan tugas |

### Peta folder BE

```
BE/
├─ public/
│  ├─ index.php        ← FRONT CONTROLLER (satu-satunya pintu masuk)
│  └─ .htaccess        ← rewrite Apache: semua URL → index.php
├─ src/
│  ├─ bootstrap.php    ← penyalaan: env, BASE_PATH, require semua modul
│  ├─ db.php           ← koneksi PDO + helper query (db_all/db_one/db_tx…)
│  ├─ helpers.php      ← galat, validasi input, Where, paginasi, rate-limit
│  ├─ auth.php         ← token JWT HS256 sendiri, me(), require_*(), captcha
│  ├─ storage.php      ← unggah/hapus/URL berkas (local atau Supabase)
│  ├─ routes.php       ← tabel rute [method, pola, handler, akses]
│  └─ handlers/        ← satu file = satu domain fitur (katalog, kelola_peminjaman…)
├─ database/           ← skema + migrasi (dibahas di Fase 5)
├─ storage/uploads/    ← berkas saat STORAGE_DRIVER=local
└─ .env                ← rahasia runtime (tidak di-commit)
```

---

## 1. `public/index.php` — Front Controller (Pintu Masuk Tunggal)

**Ini bagian apa.** Ini **satu-satunya file yang diakses publik**. Ia bukan "halaman", melainkan resepsionis: menerima `METHOD` + URL mentah, lalu mengarahkannya ke handler yang tepat. Tidak ada file `login.php`, `inventaris.php`, dst. — semuanya lewat sini.

```php
set_exception_handler(function (Throwable $e): void {
    if ($e instanceof ApiError) { cors_headers(); error_out($e); }
    if ($e instanceof PDOException) { /* map_pg_error → error_out */ }
    /* fallback 500 */
});

function cors_headers(): void { /* Access-Control-Allow-* sesuai whitelist */ }

require __DIR__ . '/../src/bootstrap.php';
cors_headers();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }   // preflight CORS

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
$path = '/' . trim($path, '/');

$pathMatched = false;
foreach (require BASE_PATH . '/src/routes.php' as [$m, $pattern, $handler, $access]) {
    $regex = '#^' . preg_replace(['#\{path\}#', '#\{(\w+)\}#'],
                                 ['(?P<path>.+)', '(?P<$1>[^/]+)'], $pattern) . '$#';
    if (!preg_match($regex, $path, $mt)) { continue; }
    $pathMatched = true;
    if ($m !== $method) { continue; }
    $params = array_filter($mt, 'is_string', ARRAY_FILTER_USE_KEY);
    match ($access) {
        'user'     => require_login(),
        'peminjam' => require_peminjam(),
        'pj'       => require_pj(),
        default    => null,
    };
    $handler($params);
    exit;
}

if ($pathMatched) { fail(405, 'METHOD_NOT_ALLOWED', 'Method tidak diizinkan untuk endpoint ini'); }
fail(404, 'NOT_FOUND', 'Endpoint tidak ditemukan');
```

**Fungsinya buat apa.**
1. **CORS** — menentukan origin mana yang boleh memanggil API (FE dev vs prod), plus menangani *preflight* `OPTIONS`.
2. **Error handler global** — semua galat (buatan maupun DB) diubah menjadi JSON rapi, bukan HTML error PHP.
3. **Routing** — mencocokkan URL ke pola rute dan memanggil handler.
4. **Guard akses** — menegakkan `public`/`user`/`peminjam`/`pj` SEBELUM handler jalan.
5. **Status kode yang benar** — 405 bila URL cocok tapi method salah, 404 bila URL tak dikenal.

**Cara kerjanya.**
- Pola rute seperti `/api/inventaris/{id}` diubah menjadi regex: `{id}` → `(?P<id>[^/]+)`, sedangkan `{path}` → `(?P<path>.+)` (dipakai untuk `/api/berkas/{path}` yang menangkap path bersarang).
- `array_filter($mt, 'is_string', ARRAY_FILTER_USE_KEY)` mengambil **hanya grup bernama** (parameter URL), membuang hasil numerik — inilah `$params` yang diterima handler.
- `match ($access)` menjalankan guard: `user` → `require_login()`, `pj` → `require_pj()`, `peminjam` → `require_peminjam()` (detail di bagian 6).
- `$pathMatched` mendahului perbandingan method: inilah yang membedakan **405** (path ada, method salah) dari **404** (path tidak ada).

**Cara pakainya.**
- Dev: `php -S localhost:8000 -t public public/index.php` (PHP built-in server, file router dipakai eksplisit).
- Prod: web server mengarah ke folder `public/`, dan `.htaccess` me-rewrite semua URL ke `index.php`.
- FE cukup memanggil `https://pinjemdulu.cloud/api/...`.

**Alurnya.** Request masuk → `set_exception_handler` terpasang → `bootstrap.php` dimuat → `cors_headers()` → cek `OPTIONS` → parse `$path` → telusuri `routes.php` → guard → `$handler($params)` → (di dalam handler) `json_out(...)` yang memanggil `exit`.

**Kaitannya.** Ia bergantung pada **semua** modul lain: `bootstrap.php` (memuatnya), `routes.php` (tabel rutenya), `auth.php` (guard-nya), `helpers.php` (`fail`, `error_out`, `map_pg_error`). Tanpanya, tak ada satu pun endpoint bisa diakses.

**Mengapa pakai itu.** Front controller = **satu titik masuk** untuk CORS, autentikasi, error handling, dan 404/405. Ini mencegah duplikasi: tanpa pola ini, tiap file PHP harus mengulang kode CORS + validasi token sendiri, yang rawan lupa. Pola ini adalah versi mini dari apa yang Laravel/Slim lakukan, dibangun sendiri agar tanpa dependensi.

---

## 2. `public/.htaccess` — Rewrite URL (Prod)

**Ini bagian apa.** Konfigurasi Apache yang mengubah semua URL menjadi `index.php`.

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule ^ index.php [QSA,L]
</IfModule>
```

**Fungsinya buat apa.** Memungkinkan URL "bersih" (`/api/inventaris`, bukan `/index.php?r=/api/inventaris`). Semua request masuk ke front controller tanpa mengubah URL di mata FE.

**Cara kerjanya.** `RewriteCond ... !-f` dan `!-d` = "jika request BUKAN file/folder nyata, baru arahkan ke `index.php`". `[QSA,L]` = pertahankan query string dan hentikan pemrosesan rule lain.

**Cara pakainya.** Otomatis oleh Apache (prod). Saat dev dengan `php -S`, hal ini tidak perlu karena file router sudah ditunjuk eksplisit di perintah.

**Kaitannya.** Hanya relevan untuk `index.php`; ia jembatan antara URL publik dan front controller. Bila salah, semua rute selain `/` akan 404.

**Mengapa pakai itu.** Tanpa rewrite, front controller tak bisa menerima path seperti `/api/kelola-peminjaman/12/setujui`. Alternatifnya (Laravel) memakai konfigurasi server serupa.

---

## 3. `src/bootstrap.php` — Penyalaan Aplikasi

**Ini bagian apa.** Berkas yang di-`require` pertama oleh front controller. Tugasnya **menyiapkan lingkungan** dan **memuat semua modul** sebelum request diproses.

```php
date_default_timezone_set('Asia/Jakarta');
define('BASE_PATH', dirname(__DIR__));

function env_load(string $file): void { /* baca KEY=VALUE, abaikan # dan kutip */ }
function env(string $key, ?string $default = null): ?string { /* $_ENV lalu getenv */ }

env_load(BASE_PATH . '/.env');

foreach (['helpers', 'db', 'auth', 'storage'] as $f) {
    require_once __DIR__ . "/$f.php";
}
foreach (['_util','akun','katalog','pengajuan_saya','pengajuan_pj','kelola_inventaris',
          'kelola_kategori','kelola_peminjaman','kelola_pengembalian','kelola_pengajuan_pj',
          'kelola_pengguna'] as $h) {
    require_once __DIR__ . "/handlers/$h.php";
}

// Pemeriksaan konfigurasi wajib (gagal cepat, bukan diam-diam tidak aman).
if (strlen((string) env('TOKEN_SECRET', '')) < 32) {
    fail(500, 'KONFIGURASI_SALAH', 'TOKEN_SECRET wajib diisi minimal 32 karakter');
}
if (env('CAPTCHA_MODE', 'turnstile') === 'off' && env('APP_ENV', 'production') !== 'local') {
    fail(500, 'KONFIGURASI_SALAH', 'CAPTCHA_MODE=off hanya boleh dengan APP_ENV=local');
}
```

**Fungsinya buat apa.**
1. Menetapkan **zona waktu** (`Asia/Jakarta`) agar tanggal konsisten dengan DB.
2. Menetapkan **`BASE_PATH`** (akar proyek) untuk path absolut (`BASE_PATH . '/src/routes.php'`).
3. Memuat **`.env`** — rahasia runtime (DB, token, storage) TIDAK di-hardcode.
4. `require` **semua modul pondasi + handler** sehingga fungsinya tersedia global.
5. **Gagal-cepat konfigurasi**: tolak start bila `TOKEN_SECRET` lemah atau captcha dimatikan di non-local.

**Cara kerjanya.**
- `env()` membaca dari `$_ENV` (hasil `env_load`) lebih dulu, lalu `getenv()`. Ini membuat satu sumber konfigurasi untuk semua modul.
- Karena PHP tanpa Composer tak punya autoload, `require_once` eksplisit inilah "autoloader"-nya. Urutan penting: `helpers` dan `auth` harus lebih dulu dari handler (handler memanggil `fail`, `me`, dll.).

**Cara pakainya.** Otomatis. Developer cukup mengisi `.env` (lihat `.env.example`) dan `bootstrap.php` mengurus sisanya.

**Alurnya.** `index.php` → `require bootstrap.php` → set timezone + `BASE_PATH` → `env_load('.env')` → definisi `env` → `require` 4 modul pondasi + 11 handler → cek konfigurasi → kembali ke `index.php` (lanjut routing).

**Kaitannya.** Ia **pusat semua dependensi**: `db.php` butuh `env` (kredensial DB), `auth.php` butuh `env('TOKEN_SECRET')`, handler butuh hampir semuanya. Bila di sini `TOKEN_SECRET` salah, seluruh API berhenti di pintu (gagal-cepat).

**Mengapa pakai itu.** Tanpa Composer, ini cara paling sederhana & transparan memuat kode dan konfigurasi. Prinsip **"gagal-cepat"** (fail fast) mencegah aplikasi berjalan dengan konfigurasi tidak aman — lebih baik mati saat start daripada bocor di produksi.

---

## 4. `src/db.php` — Koneksi PDO & Helper Query

**Ini bagian apa.** Jembatan tunggal ke PostgreSQL/Supabase. Berisi **satu fungsi koneksi** (`db()`) dan **kumpulan helper query** (`db_all`, `db_one`, `db_val`, `db_exec`, `db_tx`).

```php
function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) { return $pdo; }          // singleton per request
    $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s;sslmode=%s',
        env('DB_HOST','localhost'), env('DB_PORT','5432'),
        env('DB_NAME','postgres'),  env('DB_SSLMODE','require'));
    $pdo = new PDO($dsn, env('DB_USER'), env('DB_PASSWORD'), [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
        PDO::ATTR_PERSISTENT         => true,
    ]);
    return $pdo;
}

function db_all(string $sql, array $params = []): array { /* prepare→execute→fetchAll */ }
function db_one(string $sql, array $params = []): ?array { /* …→fetch, false→null */ }
function db_val(string $sql, array $params = []): mixed  { /* …→fetchColumn */ }
function db_exec(string $sql, array $params = []): int   { /* …→rowCount */ }

function db_tx(callable $fn): mixed {
    $pdo = db(); $pdo->beginTransaction();
    try { $r = $fn(); $pdo->commit(); return $r; }
    catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
}

function hari_ini(): string { return (string) db_val('SELECT fn_hari_ini()'); }
```

**Fungsinya buat apa.**
1. **Koneksi terpusat** — semua query lewat satu `PDO`, tak ada koneksi liar.
2. **Prepared statement wajib** — nilai selalu di-bind; tak ada string SQL yang disambung dari input.
3. **Empat pola hasil** — banyak baris (`db_all`), satu baris (`db_one`), satu nilai (`db_val`), jumlah terpengaruh (`db_exec`).
4. **Transaksi** (`db_tx`) — untuk operasi multi-langkah (mis. pengajuan batch) yang harus "semua atau tidak sama sekali".
5. **`hari_ini()`** — tanggal "hari ini" diambil dari DB (`fn_hari_ini()`), bukan dari jam PHP, agar konsisten dengan trigger/SP.

**Cara kerjanya.**
- `static $pdo` di dalam fungsi = **singleton**: meski `db()` dipanggil 20 kali, koneksi dibuat sekali per request.
- `ATTR_EMULATE_PREPARES => false` memaksa PostgreSQL melakukan *real prepared statement* (bukan emulasi string) → lebih aman dari injeksi.
- `db_tx` membungkus `beginTransaction`/`commit`/`rollBack` sehingga handler cukup menulis logika bisnisnya.

**Cara pakainya.**

```php
$rows = db_all('SELECT * FROM v_katalog_inventaris WHERE id_organisasi <> :org', ['org' => $org]);
$one  = db_one('SELECT * FROM v_peminjaman_detail WHERE id_peminjaman = :id', ['id' => $id]);
$n    = (int) db_val('SELECT fn_maks_unit_tersedia(CAST(:id AS integer), …)', ['id' => $id]);
db_tx(function () use ($items) { foreach ($items as $it) { /* … */ } });
```

**Alurnya.** Handler memanggil helper → `db()` membuat/mengembalikan PDO → `prepare` + `execute(params)` → hasil dikembalikan. Bila query melanggar aturan DB, `PDOException` dilempar → ditangkap `set_exception_handler` di `index.php` → `map_pg_error()` → JSON galat.

**Kaitannya.** Dipakai oleh **hampir semua handler**. Ia bergantung pada `env()` (dari `bootstrap.php`) dan menjadi sumber `PDOException` yang diterjemahkan `helpers.php::map_pg_error`. `hari_ini()` juga menjadi penjembatan ke fungsi DB (`fn_hari_ini`).

**Mengapa pakai itu.**
- **PDO langsung, bukan ORM** → transparan, ringan, tanpa dependensi; semua SQL yang jalan terlihat apa adanya (penting saat presentasi/audit).
- **Helper tipis (`db_all` dll.)** → menghapus boilerplate `prepare/execute/fetch` berulang tanpa menyembunyikan SQL.
- **`fn_hari_ini()` dari DB** → "hari ini" ditentukan database, sehingga perhitungan H+2, keterlambatan, dll. tidak bisa berbeda antara PHP dan Postgres.

---

## 5. `src/helpers.php` — Kotak Perkakas Bersama

**Ini bagian apa.** Kumpulan fungsi & kelas kecil yang dipakai lintas handler: **galat & respons**, **validasi input**, **query string**, **paginasi/filter**, dan **rate-limit**.

**Fungsinya buat apa (per kelompok).**

**(a) Galat & respons**

```php
final class ApiError extends RuntimeException { /* status, errorCode, errors */ }
function fail(int $status, string $code, string $message, array $errors = []): never { throw new ApiError(...); }
function json_out(mixed $data, int $status = 200): never { /* header JSON + echo + exit */ }
function error_out(ApiError $e): never { /* susun body {message, code, errors?} */ }
function camelize(mixed $v): mixed { /* snake_case → camelCase rekursif (kontrak FE) */ }
function list_out(array $res, ?callable $map = null): never { /* {data, meta} + camelize */ }
```

- `ApiError` + `fail()` = **cara resmi melempar galat**. Pesannya sudah Bahasa Indonesia dan ber-kode (`VALIDASI_GAGAL`, `NOT_FOUND`, …).
- `json_out()` = **satu-satunya cara mengirim respons sukses**; selalu JSON.
- `camelize()` = penerjemah kontrak: kolom DB `nama_barang` → JSON `namaBarang`. Inilah sebabnya FE pakai camelCase.

**(b) Validasi input**

```php
function body(): array { /* baca JSON body atau $_POST, cache */ }
function f_str/f_int/f_date/f_enum/f_bool(...): mixed { /* ambil + validasi + kumpulkan galat */ }
function validasi_selesai(array $err): void { if ($err) fail(422, 'VALIDASI_GAGAL', …, $err); }
function path_id(array $p, string $key='id'): int { /* id path harus bilangan positif, else 404 */ }
function path_nim(array $p): string { /* NIM 3–20 alfanumerik, else 404 */ }
```

- Pola **"kumpulkan galat lalu periksa sekali"**: `f_str('nim', $err, …)` mengisi `$err`, dan `validasi_selesai($err)` melempar 422 dengan detail per-field sekaligus.

**(c) Query string, filter, paginasi**

```php
function qs(string $k): string
function qs_enum(string $k, array $allowed): ?string
function qs_ids(string $k): array            // "1,2,3" → [1,2,3]
function like_pattern(string $q): string     // escape % _ \ untuk ILIKE
function page_params(int $defaultLimit=10): array   // [page, limit] dibatasi 1..100

final class Where {
    public function add(string $sql, array $vals = []): self  // ? → :w1, :w2 …
    public function sql(): string                             // gabung " AND ", default "TRUE"
}
function paginate(string $cols, string $from, Where $w, string $order, int $defaultLimit=10): array
function filter_rentang(Where $w, string $colMulai, string $colSelesai): void
```

- `Where` adalah **pembangun klausa WHERE aman**: tiap `?` diganti placeholder bernama (`:w1`…), nilainya di-bind. Tujuannya: mencegah injeksi + memudahkan pembuatan filter dinamis.
- `paginate()` mengembalikan `['rows'=>…, 'meta'=>['total','page','limit','totalHalaman']]` yang siap dikirim `list_out`.

**(d) Galat PostgreSQL → HTTP**

```php
function pg_state(PDOException $e): string   // SQLSTATE
function pg_message(PDOException $e): string // pesan RAISE EXCEPTION bersih
function map_pg_error(PDOException $e): never {
    switch (pg_state($e)) {
        case 'P0001': fail(422, 'ATURAN_BISNIS', pg_message($e));   // RAISE EXCEPTION
        case '23505': fail(409, 'DATA_SUDAH_ADA', …);               // unique violation
        case '23503': fail(409, 'RELASI_TERPAKAI', …);              // FK violation
        /* 23514/23502/22001/22P02/22007/22008/22003 → 422 */
        default: error_log('[DB] …'); fail(500, 'GALAT_SERVER', …);
    }
}
```

Inilah **penerjemah**: aturan bisnis yang ditulis sebagai `RAISE EXCEPTION` di trigger/SP (SQLSTATE `P0001`) otomatis menjadi HTTP **422** dengan pesan yang sama. Pelanggaran unique → **409**.

**(e) Jaringan & pembatasan percobaan (rate-limit)**

```php
function client_ip(): string
function http_request(string $method, string $url, array $headers=[], ?string $body=null): array  // curl
function rl_check(string $key, int $max, int $window): void   // ≥max dalam window → 429
function rl_hit(string $key, int $window): void               // catat percobaan
function rl_reset(string $key): void
```

- `http_request()` dipakai untuk memanggil layanan luar: Turnstile (captcha) dan Supabase Storage.
- `rl_*` = pembatasan percobaan berbasis file sementara (`sys_get_temp_dir()`), dipakai login (mis. 5 kali/NIM/15 menit) agar tidak bisa di-brute-force.

**Cara kerjanya.** Semua helper murni/stateless (kecuali file rate-limit). `body()` membaca `php://input` sekali lalu meng-cache agar tidak dobel-baca. `Where` menyimpan `parts` + `params` lalu disusun menjadi SQL final.

**Cara pakainya.**
```php
// validasi + balas
$err = [];
$nama = f_str('nama', $err, true, 255, 'Nama barang');
$tgl  = f_date('tglMulai', $err, true, 'Tanggal mulai');
validasi_selesai($err);

// filter dinamis + paginasi
$w = new Where();
$w->add('id_organisasi <> ?', [$u['id_organisasi']]);
$w->add('ketersediaan = ?', ['Tersedia']);
list_out(paginate($cols, 'v_katalog_inventaris', $w, 'nama_barang, id_inventaris', 12), 'katalog_map');
```

**Alurnya.** Handler → `body()`/`qs*()` → `f_*()` mengisi `$err` → `validasi_selesai()` → `Where`/`paginate` → `db_*()` → hasil di-`camelize`/`list_out`. Bila DB melempar, `map_pg_error` menutup siklus.

**Kaitannya.** Dipakai **semua handler**. Ia bergantung pada `db.php` (`db_val`, `db_all`) dan `storage.php` (`storage_url` di `urlize`). Ia juga menjadi "kosakata" yang membuat handler pendek dan konsisten.

**Mengapa pakai itu.** Karena tanpa framework, risiko terbesar adalah **duplikasi dan ketidakkonsistenan**. Helper terpusat menjamin: pesan galat seragam, validasi konsisten, dan SQL selalu prepared. `map_pg_error` khususnya menegakkan prinsip **"aturan bisnis hidup di database"** — BE tak perlu menyalin aturan itu dalam PHP.

---

## 6. `src/auth.php` — Token, Identitas, dan Guard Akses

**Ini bagian apa.** Pos pemeriksaan: membuat/memverifikasi **token JWT HS256 buatan sendiri**, memuat **pengguna aktif** dari DB, dan menyediakan **guard** (`require_login`, `require_pj`, `require_peminjam`) plus verifikasi captcha.

**Fungsinya buat apa.**
1. Terbitkan token setelah login sah (`token_make`).
2. Verifikasi token di tiap request (`token_parse`) — tanda tangan, klaim, kedaluwarsa.
3. Muat identitas lengkap dari **database** (`load_user`), bukan dari token saja.
4. Guard akses per peran: login, PJ, peminjam.
5. Verifikasi captcha Cloudflare Turnstile.

**Cara kerjanya.**

```php
function token_make(string $nim, int $idOrganisasi): array {
    $ttl  = max(1, (int) env('TOKEN_TTL_HOURS','8')) * 3600;
    $now  = now_epoch(true);                       // waktu SEGAR dari DB
    $head = b64u_enc(json_encode(['alg'=>'HS256','typ'=>'JWT']));
    $pay  = b64u_enc(json_encode(['sub'=>$nim,'org'=>$idOrganisasi,'iat'=>$now,'exp'=>$now+$ttl]));
    return ['token' => "$head.$pay." . token_sign("$head.$pay"), 'expiresAt' => date('c', $now+$ttl)];
}

function token_parse(string $token): ?array {
    [$h,$p,$s] = explode('.', $token);                          // wajib 3 bagian
    if (!hash_equals(token_sign("$h.$p"), $s)) return null;     // tanda tangan HMAC
    $pay = json_decode(b64u_dec($p), true);
    /* cek sub/org/iat/exp ada & valid, exp belum lewat */
    return $pay;
}

function me(): ?array {
    $pay = token_parse(bearer_token() ?? '');  if (!$pay) return null;
    $u   = load_user($pay['sub'], (int)$pay['org']);  if (!$u) return null;
    if ((int)$pay['iat'] < (int)$u['diubah_epoch']) return null;   // invalidasi bila data berubah
    return $u;
}

function require_login(): array {
    $u = me();
    if ($u === null) fail(401, 'TIDAK_TERAUTENTIKASI', 'Sesi tidak valid atau sudah berakhir…');
    if (!$u['status_akun']) fail(403, 'AKUN_NONAKTIF', 'Akun nonaktif, hubungi penanggung jawab');
    return $u;
}
function require_pj(): array  { $u = require_login(); if (!$u['is_pj']) fail(403, 'BUKAN_PJ', …); return $u; }
function require_peminjam(): array { $u = require_login(); if ($u['is_pj']) fail(403, 'HANYA_PEMINJAM', …); return $u; }
```

- **Token payload sengaja minimal**: hanya `sub` (NIM), `org` (OKI aktif), `iat`, `exp`. **Peran & keanggotaan TIDAK disimpan di token** — selalu dibaca ulang dari DB via `load_user()`. Jadi bila PJ dicabut, token lama otomatis tak berkuasa.
- **Klaim `org` wajib** — mewakili "OKI aktif". Karena satu user bisa anggota beberapa OKI, tiap token terikat pada satu OKI.
- **Invalidasi berbasis waktu** (`me()`): bila `iat` token < waktu data akun/keanggotaan terakhir diubah (`diubah_epoch`), token dianggap kedaluwarsa.
- `now_epoch()` mengambil waktu dari **database** (`extract(epoch FROM now())`), bukan jam server PHP — agar `iat`/`exp` sinkron dengan `updated_at`.
- `bearer_token()` membaca header `Authorization: Bearer …` (dengan fallback `getallheaders()` dan `REDIRECT_HTTP_AUTHORIZATION`).
- `captcha_verify()` memanggil endpoint Turnstile; dilewati hanya bila `CAPTCHA_MODE=off` (dan itu dilarang di produksi oleh `bootstrap.php`).

**Cara pakainya.**
```php
// login: terbitkan sesi
db_one('SELECT nim FROM fn_login(CAST(:nim AS varchar), CAST(:pw AS text))', ['nim'=>$nim,'pw'=>$pw]);
$u = load_user($nim);
json_out(array_merge(token_make($u['nim'], (int)$u['id_organisasi']), ['user'=>user_payload($u)]));

// di handler area PJ:
$u = me();                       // atau langsung dipanggil oleh guard rute
$idOrg = (int) $u['id_organisasi'];
```

**Alurnya.** Request → `index.php` cocokkan rute → `match($access)` memanggil `require_*()` → `me()` → `bearer_token()` → `token_parse()` → `load_user()` → cek status & invalidasi → bila lolos, handler menerima identitas via `me()` (yang di-memoize per request lewat `static $cache`).

**Kaitannya.** Bergantung pada `db.php` (via `db_all`/`db_one`), `helpers.php` (`fail`, `http_request`), dan `storage.php` (`storage_url` di `load_user`). Dipakai oleh front controller (guard) dan hampir semua handler (identitas pengguna + `id_organisasi` aktif sebagai filter kepemilikan data).

**Mengapa pakai itu.**
- **JWT sendiri (tanpa library)** → tanpa Composer, cukup HMAC-SHA256 + base64url. Transparan dan mudah diaudit.
- **Peran dibaca dari DB, bukan dari token** → keamanan: perubahan peran/status akun langsung berlaku, tanpa menunggu token lama kedaluwarsa.
- **Guard terpisah dari handler** → pemisahan tanggung jawab: handler fokus logika bisnis, bukan urusan auth.
- **Captcha Turnstile** → mencegah bot pada login/lupa-password.

---

## 7. `src/storage.php` — Penyimpanan Berkas

**Ini bagian apa.** Modul pengelola berkas (foto barang, logo OKI, foto pengambilan, lampiran surat PJ). **Database hanya menyimpan PATH** (mis. `inventaris/ab12cd.jpg`); file fisiknya ada di storage (lokal atau Supabase).

```php
const UPLOAD_MAKS_BYTE = 2 * 1024 * 1024;
const MIME_GAMBAR   = ['image/jpeg'=>'jpg','image/png'=>'png'];
const MIME_LAMPIRAN = ['image/jpeg'=>'jpg','image/png'=>'png','application/pdf'=>'pdf'];

function storage_driver(): string { return env('STORAGE_DRIVER','local')==='supabase' ? 'supabase' : 'local'; }
function storage_is_public(string $path): bool { return str_starts_with($path,'inventaris/') || str_starts_with($path,'organisasi/'); }

function upload_validasi(string $field, array $mimeBoleh, bool $required, array &$err, string $label): ?array
function storage_put(string $folder, array $file): string
function storage_delete(?string $path): void
function storage_url(?string $path): ?string      // URL siap pakai untuk FE
```

**Fungsinya buat apa.**
1. **Validasi unggahan** — ukuran ≤2 MB, tipe MIME nyata (via `finfo`, bukan ekstensi), foto JPG/PNG.
2. **Simpan** — `storage_put` menaruh file dan mengembalikan PATH acak (`bin2hex(random_bytes(12))`).
3. **Hapus** — `storage_delete` (best-effort) saat data dihapus/diganti.
4. **URL** — `storage_url` mengubah PATH menjadi URL yang bisa dibuka FE.
5. **Dua driver** — `local` (folder `storage/uploads`, untuk dev) atau `supabase` (produksi).

**Cara kerjanya.**
- **Aturan bucket**: awalan `inventaris/` & `organisasi/` → **bucket publik** (URL tetap). Awalan lain (`pengambilan/`, `kondisi/`, `lampiran-pj/`) → **bucket privat** (URL bertanda tangan berumur 1 jam).
- Pada driver `local`, `storage_url()` menghasilkan URL `/api/berkas/{path}?exp=…&sig=…` dengan tanda tangan HMAC (`file_sig`) — inilah kenapa rute `/api/berkas/{path}` bertipe `public` (dilindungi tanda tangan, bukan token).
- Pada driver `supabase`, file diunggah/dihapus via REST Storage memakai **service_role key** (hanya di server, tidak pernah ke FE), dan file privat diberi **signed URL**.
- `upload_validasi` memeriksa `$_FILES`, error kode upload, ukuran, dan MIME asli.

**Cara pakainya.**
```php
$err = [];
$foto = upload_validasi('foto', MIME_GAMBAR, true, $err, 'Foto pengambilan');
validasi_selesai($err);

$path = storage_put('pengambilan', $foto);                 // → "pengambilan/<acak>.jpg"
bersihkan_jika_gagal([$path], fn() => db_one(              // hapus file bila query gagal
    'SELECT sp_pengambilan_barang(CAST(:id AS integer), …, CAST(:path AS text))',
    ['id'=>$id, 'path'=>$path, /* … */]
));
```

**Alurnya.** Handler validasi file → `storage_put` simpan → jalankan query/SP → bila sukses, DB menyimpan PATH → saat membalas, `urlize()`/`storage_url()` mengubah PATH menjadi URL.

**Kaitannya.** Dipakai handler yang menerima unggahan (`kelola_inventaris`, `kelola_peminjaman`, `kelola_pengembalian`, `pengajuan_pj`, `akun` untuk logo). Di sisi baca, `helpers.php::urlize` memanggil `storage_url`. Rute publik `/api/berkas/{path}` melayani file pada driver `local`.

**Mengapa pakai itu.**
- **DB hanya simpan PATH** → memisahkan data terstruktur (DB) dari blob besar (storage), praktik standar dan efisien.
- **Driver abstrak (local/supabase)** → kode handler sama di dev maupun prod; berpindah penyimpanan cukup ganti `.env`.
- **Bucket publik vs privat** → barang & logo boleh publik, tetapi foto pengambilan/surat PJ bersifat sensitif → akses via URL bertanda tangan berbatas waktu.

---

## 8. `src/routes.php` — Peta Jalan (Tabel Rute)

**Ini bagian apa.** Bukan kode yang dieksekusi, melainkan **tabel deklaratif**: daftar semua endpoint.

```php
return [
    // [METHOD, pola URL, nama handler, akses]
    ['GET',  '/api/health',                    'h_health',      'public'],
    ['POST', '/api/login',                     'h_login',       'public'],
    ['GET',  '/api/me',                        'h_me',          'user'],

    ['GET',  '/api/inventaris',                'h_katalog',     'user'],
    ['GET',  '/api/inventaris/{id}',           'h_katalog_detail','user'],

    ['GET',  '/api/kelola-peminjaman/{id}',    'h_kp_detail',   'pj'],
    ['POST', '/api/kelola-peminjaman/{id}/setujui', 'h_kp_setujui','pj'],
    // … ±70 rute lainnya
];
```

**Fungsinya buat apa.** Menjadi **satu sumber kebenaran** pemetaan "URL+method → fungsi handler + tingkat akses". Front controller hanya tinggal membaca tabel ini, tak perlu `switch` panjang.

**Cara kerjanya.**
- Setiap baris: `[$method, $pattern, $handler, $access]`.
- `$access` ∈ `public | user | peminjam | pj`.
- Komentar di header menegaskan: **"Rute yang lebih spesifik harus ditulis lebih dulu."** — sebab `/api/inventaris/{id}` bisa "mencuri" `/api/inventaris/{id}/kalender` bila urutannya salah. Karena itu `kalender` & `cek` ditulis sebelum `{id}`.

**Cara pakainya.** Menambah endpoint = menambah satu baris di sini + menulis fungsi `h_*` di handler terkait. Tak perlu mengubah `index.php`.

**Alurnya.** `index.php` → `require routes.php` → loop → regex dari pola → cocokkan → guard sesuai `$access` → panggil `$handler`.

**Kaitannya.** Menghubungkan front controller (`index.php`) dengan semua handler (`handlers/*.php`). Tiap nama handler di sini harus benar-benar ada (di-`require` oleh `bootstrap.php`), jika tidak → `fail(500)` (lihat pengecekan `is_callable`).

**Mengapa pakai itu.** Deklaratif & mudah dibaca: seluruh "permukaan API" terlihat dalam satu file, memudahkan audit keamanan (endpoint mana `public`, mana `pj`) dan menjaga handler tetap fokus.

---

## 9. Pola Handler & Cara Memanggil `v_*` / `sp_*` / `fn_*`

**Ini bagian apa.** `src/handlers/*.php` berisi fungsi `h_*` — pelaksana sebenarnya tiap endpoint. Di sinilah pondasi bertemu database: **membaca lewat view (`v_*`)**, **mengubah lewat stored procedure (`sp_*`)**, dan **memanggil fungsi helper DB (`fn_*`)**.

**Fungsinya buat apa.** Menjembatani HTTP ↔ DB: validasi bentuk input, panggil objek DB yang tepat, lalu bentuk respons JSON.

**Cara kerja — tiga pola utama.**

**(a) Membaca lewat VIEW (`v_*`)** — data siap-pakai/turunan, termasuk kolom terhitung:

```php
// handlers/katalog.php
const KOLOM_KATALOG = 'id_inventaris, nama_barang, … , jumlah_tersedia, ketersediaan, foto_path';

function h_katalog(array $p): void {
    $u = me();
    $w = new Where();
    $w->add('id_organisasi <> ?', [$u['id_organisasi']]);   // aturan: barang OKI sendiri tak muncul
    /* filter kategori/ organisasi/ ketersediaan/ pencarian */
    list_out(paginate(KOLOM_KATALOG, 'v_katalog_inventaris', $w, 'nama_barang, id_inventaris', 12), 'katalog_map');
}
```

**(b) Mengubah lewat STORED PROCEDURE (`sp_*`)** — semua aturan bisnis dikerjakan DB:

```php
// handlers/kelola_peminjaman.php
function h_kp_setujui(array $p): void {
    $id = path_id($p);
    pinjam_milik_oki($id);                       // kepemilikan OKI; else 404
    db_one("SELECT sp_proses_peminjaman(CAST(:id AS integer), CAST(:nim AS varchar), 'Setujui', NULL)",
           ['id'=>$id, 'nim'=>me()['nim']]);
    json_out(['message' => 'Pengajuan peminjaman disetujui']);
}

function h_kp_pengambilan(array $p): void {     // multipart: tanggal + foto
    $path = storage_put('pengambilan', $foto);
    bersihkan_jika_gagal([$path], fn() => db_one(
        'SELECT sp_pengambilan_barang(CAST(:id AS integer), CAST(:nim AS varchar), CAST(:tgl AS date), CAST(:path AS text))',
        ['id'=>$id,'nim'=>me()['nim'],'tgl'=>$tgl,'path'=>$path]
    ));
    json_out(['message' => 'Pengambilan barang dicatat, status peminjaman menjadi Dipinjam']);
}
```

> Catatan: `sp_*` dipanggil dengan `SELECT sp_…(...)` karena PostgreSQL tidak punya `CALL … ` yang mengembalikan hasil seperti MySQL; memanggilnya dalam `SELECT` memudahkan menangkap nilai kembalian (mis. `id_peminjaman` baru).

**(c) Mengubah data dari banyak langkah dalam TRANSAKSI + memanggil `sp_*` berulang:**

```php
// handlers/katalog.php — POST /api/peminjaman/batch
db_tx(function () use ($items, $u, …) {
    foreach ($items as $invId => $jml) {
        $created[] = ['idInventaris'=>$invId, 'idPeminjaman' => (int) db_val(
            'SELECT sp_ajukan_peminjaman(CAST(:nim AS varchar), CAST(:inv AS integer), …)',
            ['nim'=>$u['nim'],'inv'=>$invId,'jml'=>$jml, /* … */]
        )];
    }
});
// bila salah satu RAISE EXCEPTION (P0001) → seluruh batch dibatalkan (rollback)
```

**(d) Fungsi DB (`fn_*`)** untuk perhitungan/validasi cepat:

```php
$maks = (int) db_val('SELECT fn_maks_unit_tersedia(CAST(:id AS integer), CAST(:m AS date), CAST(:s AS date))', [...]);
$rows = db_all('SELECT * FROM fn_kalender_ketersediaan(CAST(:id AS integer), CAST(:dari AS date), CAST(:sampai AS date))', [...]);
// akun.php: db_one('SELECT nim FROM fn_login(CAST(:nim AS varchar), CAST(:pw AS text))', [...]);
```

**Cara pakainya (alur baku sebuah handler).**
1. Ambil identitas: `$u = me();`
2. Validasi bentuk input: `f_*` + `validasi_selesai($err)`.
3. Cek kepemilikan/eksistensi: `ambil_atau_404(...)` (mis. barang milik OKI ini?).
4. Panggil objek DB: `v_*` (baca) / `sp_*` (ubah) / `fn_*` (hitung).
5. Balas: `json_out(...)` / `list_out(...)`.

**Alurnya (satu request lengkap).**
```
FE: apiFetch('POST','/api/kelola-peminjaman/12/setujui', {token})
  → index.php: cors → bootstrap → routes → match access 'pj' → require_pj()
  → h_kp_setujui($params): path_id → pinjam_milik_oki (SELECT v_peminjaman_detail …)
      → db_one("SELECT sp_proses_peminjaman(…)")   (SP mengubah status + trigger)
  → json_out({message:'…'})
  → bila SP RAISE EXCEPTION → PDOException → map_pg_error → 422 {message, code:'ATURAN_BISNIS'}
```

**Kaitannya.** Handler adalah **titik temu seluruh pondasi**: `auth` (identitas & guard), `helpers` (validasi/galat/paginasi), `db` (eksekusi), `storage` (berkas), dan objek database (`v_*`/`sp_*`/`fn_*`) yang dibahas mendalam di Fase 5.

**Mengapa pakai itu.** Ini keputusan arsitektur inti: **"aturan bisnis hidup di database"**. BE tidak menyalin logika (H+2, kuota harian, kondisi barang, larangan meminjam barang OKI sendiri) — ia hanya memanggil `sp_*`/`v_*`, dan trigger/SP di DB yang menegakkannya. Untungnya: **satu sumber kebenaran**, konsisten walau ada klien lain, dan `RAISE EXCEPTION` otomatis berubah menjadi HTTP 422 lewat `map_pg_error`.

---

## 10. Kaitan Antar-Pondasi (Ringkas)

| Pondasi | Bergantung pada | Dipakai oleh | Peran kunci |
| :--- | :--- | :--- | :--- |
| `public/index.php` | bootstrap, routes, auth, helpers | (klien HTTP) | Front controller, CORS, routing, guard, 404/405 |
| `.htaccess` | — | (Apache) | Rewrite URL → index.php |
| `bootstrap.php` | `.env` | index.php | Muat modul + env, gagal-cepat konfigurasi |
| `db.php` | `env()` | helpers, auth, semua handler | Koneksi PDO + helper query + transaksi |
| `helpers.php` | db, storage | semua handler, auth | Validasi, galat, paginasi, `map_pg_error` |
| `auth.php` | db, helpers, storage | index.php, hampir semua handler | Token, identitas, guard peran, captcha |
| `storage.php` | helpers (`http_request`), env | handler ber-unggahan, helpers (`urlize`) | Simpan/hapus/URL berkas (local/supabase) |
| `routes.php` | handler | index.php | Peta method+URL → handler+akses |
| `handlers/*.php` | semua di atas + `v_*`/`sp_*`/`fn_*` | routes | Logika per-domain |

---

## 11. Rangkuman 7 Pertanyaan (per blok)

| Blok | Ini bagian apa | Fungsi utama | Mengapa dipakai |
| :--- | :--- | :--- | :--- |
| `index.php` | Front controller | Routing + CORS + error handler + guard | Satu titik masuk, hindari duplikasi |
| `.htaccess` | Konfig server | URL bersih → index.php | Front controller butuh semua path masuk ke index |
| `bootstrap.php` | Penyalaan | Env + `BASE_PATH` + muat modul | Tanpa Composer; gagal-cepat konfigurasi |
| `db.php` | Jembatan DB | PDO singleton + query + transaksi | SQL transparan, prepared statement, `fn_hari_ini` DB |
| `helpers.php` | Perkakas | Validasi, galat, paginasi, `map_pg_error` | Konsistensi; aturan bisnis tetap di DB |
| `auth.php` | Satpam | Token HS256 + identitas DB + guard | JWT sendiri; peran selalu dari DB (aman) |
| `storage.php` | Gudang berkas | Unggah/hapus/URL, dual driver | DB simpan PATH; publik vs privat |
| `routes.php` | Peta jalan | Tabel URL→handler+akses | Deklaratif & mudah diaudit |
| `handlers/*` | Petugas | Validasi + panggil `v_*`/`sp_*`/`fn_*` | Aturan bisnis di DB, BE tipis |

---

## 12. Titik Lanjut

Setelah Fase 1 (Pondasi FE) dan Fase 2 (Pondasi BE & DB) dipahami, fase berikutnya adalah **Fase 3 — Alur Utama**: menelusuri satu siklus bisnis dari ujung ke ujung, mis. **"Peminjam mengajukan → PJ menyetujui → pengambilan → pengembalian"**, dengan melihat bagaimana FE (halaman), BE (handler), dan DB (`sp_*` + trigger + `v_*`) saling terhubung pada tiap langkah.
