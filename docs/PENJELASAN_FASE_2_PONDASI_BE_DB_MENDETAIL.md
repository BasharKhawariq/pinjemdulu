# PENJELASAN FASE 2 — PONDASI BACKEND (BE) & DATABASE — VERSI MENDETAIL (Baris per Baris)

> **Dokumen ini adalah versi MENDETAIL dari [PENJELASAN_FASE_2_PONDASI_BE_DB.md](PENJELASAN_FASE_2_PONDASI_BE_DB.md).**
> Tujuan: **mendampingi file aslinya**. Buka file `.php` di kiri editor, buka dokumen ini di kanan. Semua **nomor baris (L…)** mengacu pada isi file saat ini (dicek ulang), agar pembaca bisa menunjuk baris yang sama persis.
>
> Bila file diedit, nomor bisa bergeser; patokan utamanya tetap **nama fungsi/identifier**.

---

## 0. Cara Memakai Dokumen Ini (Side-by-Side)

**Ini bagian apa.** Panduan teknis membaca dokumen berdampingan dengan file.

**Fungsinya buat apa.** Sinkronisasi saat menjelaskan: menunjuk baris kode di kiri, membaca narasi di kanan.

**Cara kerjanya.**
1. Buka file target (mis. `BE/src/auth.php`) di panel kiri.
2. Buka dokumen ini di panel kanan, gulir ke bagian bernama sama.
3. Tiap bagian punya **Kartu File** (path + jumlah baris + peran) dan **Peta Bagian** (tabel rentang baris).
4. Telusuri **"Telusur Baris"**: tiap entri menyebut rentang `L…–L…` + penjelasan.
5. Tiap file ditutup **Kartu 7 Pertanyaan**.

**Urutan baca (sama dengan urutan satu request diproses).**

| # | File | Baris | Peran singkat |
| :--- | :--- | :--- | :--- |
| 1 | [`public/index.php`](../BE/public/index.php) | 84 | Front controller (pintu masuk tunggal) |
| 2 | [`public/.htaccess`](../BE/public/.htaccess) | 6 | Rewrite URL → index.php (prod) |
| 3 | [`src/bootstrap.php`](../BE/src/bootstrap.php) | 53 | Penyalaan: env, `BASE_PATH`, muat modul |
| 4 | [`src/db.php`](../BE/src/db.php) | 77 | Koneksi PDO + helper query + transaksi |
| 5 | [`src/helpers.php`](../BE/src/helpers.php) | 438 | Galat, validasi, paginasi, `map_pg_error`, rate-limit |
| 6 | [`src/auth.php`](../BE/src/auth.php) | 255 | Token HS256, identitas, guard, captcha |
| 7 | [`src/storage.php`](../BE/src/storage.php) | 171 | Unggah/hapus/URL berkas (local/supabase) |
| 8 | [`src/routes.php`](../BE/src/routes.php) | 93 | Tabel rute (66 endpoint) |
| 9 | [`src/handlers/_util.php`](../BE/src/handlers/_util.php) | 107 | Perkakas bersama handler |
| 10 | [`.env.example`](../BE/.env.example) | 37 | Referensi konfigurasi (semua kunci `.env`) |

**Peta folder BE.**

```text
BE/
├─ public/
│  ├─ index.php        ← FRONT CONTROLLER (satu-satunya pintu masuk)
│  └─ .htaccess        ← rewrite Apache: semua URL → index.php
├─ src/
│  ├─ bootstrap.php    ← penyalaan: env, BASE_PATH, require semua modul
│  ├─ db.php           ← koneksi PDO + helper query
│  ├─ helpers.php      ← galat, validasi, Where, paginasi, map_pg_error, rate-limit
│  ├─ auth.php         ← token HS256 sendiri, me(), require_*(), captcha
│  ├─ storage.php      ← unggah/hapus/URL berkas (local atau supabase)
│  ├─ routes.php       ← tabel rute [method, pola, handler, akses]
│  └─ handlers/        ← satu file = satu domain fitur (_util.php = perkakas bersama)
├─ database/           ← skema + migrasi (dibahas di Fase 5)
├─ storage/uploads/    ← berkas saat STORAGE_DRIVER=local
└─ .env                ← rahasia runtime (tidak di-commit)
```

---

## 1. `public/index.php` — Front Controller (84 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/public/index.php` |
| Jumlah baris | 84 |
| Peran | Satu-satunya file publik; routing + CORS + error handler + guard |
| Bergantung pada | `src/bootstrap.php`, `src/routes.php`, `auth`, `helpers` |
| Dipakai oleh | Semua request HTTP |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L1–2 | Header + strict types |
| L5–28 | `set_exception_handler` (handler galat global) |
| L30–43 | `cors_headers()` |
| L45–46 | Muat bootstrap + pasang CORS |
| L48–52 | Deteksi method + tangani `OPTIONS` (preflight) |
| L54–55 | Normalisasi `$path` |
| L57–79 | Loop pencocokan rute + guard + panggil handler |
| L81–84 | 405 (method salah) / 404 (rute tak ada) |

**Telusur Baris**

- **L1–2 — Pembuka file dan penegakan tipe ketat.** Bagian line 1 sampai 2 menggunakan syntax `<?php` yang di sini berfungsi sebagai penanda "file ini adalah berkas PHP dan semua teks sesudahnya adalah kode", yang nantinya dibutuhkan web server untuk tahu kapan harus menyerahkan berkas ke mesin PHP (bukan dikirim mentah ke browser). Diikuti `declare(strict_types=1);` yang berfungsi **menegakkan mode tipe ketat**: sejak baris ini, setiap pemanggilan fungsi dengan tipe argumen yang "salah" (mis. string ke parameter int) akan langsung melempar `TypeError`, tidak lagi diam-diam dikonversi. Mekanismenya: direktif ini wajib jadi pernyataan **pertama** dalam file supaya berlaku untuk seluruh isi file; nantinya inilah yang membuat `path_id()`, `f_int()`, dan fungsi bertipe lain di Fase 2 ini benar-benar terjaga tipenya di seluruh request.

- **L5–28 — `set_exception_handler(...)` (jaring pengaman galat global).** Bagian line 5 sampai 28 mendaftarkan satu penangkap galat tak tertangani melalui syntax `set_exception_handler(function (Throwable $e): void { ... })`. Fungsinya: memastikan **apa pun** yang meledak setelah baris ini — dari gagal koneksi DB, galat SQLSTATE, sampai `ApiError` yang sengaja dilempar handler — selalu berakhir sebagai **respons JSON rapi**, bukan HTML error bertumpuk atau layar blank. Sintaks `Throwable` adalah tipe induk dari `Exception` dan `Error`, jadi satu penangkap ini menangkap semua jenis galat. Nantinya ini digunakan pada setiap request, karena baris 5 dieksekusi **sebelum** routing dimulai. Mekanisme di dalamnya berlapis dan berurutan (fallback bertingkat):
  - **L6–12** memakai `if (!function_exists('error_out'))`. Fungsinya: mendeteksi kondisi "kode pendukung belum sempat dimuat" — mis. `bootstrap.php` (L45) gagal sebelum `helpers.php` selesai di-`require`. Bila itu terjadi, handler **tidak boleh** memanggil `error_out()`/`json_out()` karena fungsinya belum ada; maka ia langsung menulis `http_response_code(500)`, header JSON, dan `json_encode(['message'=>'Terjadi kesalahan pada server','code'=>'GALAT_SERVER'])` manual, menyusul `error_log('[BOOT] '.$e)` dan `exit`. Mekanismenya: `error_log` menulis jejak asli ke log server agar developer tetap bisa melihat akar masalah, sementara klien hanya menerima pesan generik (tidak bocorkan detail internal).
  - **L13–16** memakai `if ($e instanceof ApiError)`. Bila galat adalah `ApiError` (tipe galat "sengaja" dari `fail()` di `helpers.php`), kode memanggil `cors_headers()` lalu `error_out($e)`, sehingga status HTTP dan kode aplikasi yang sengaja dipilih (mis. 422 `VALIDASI_GAGAL`) dipakai apa adanya. Nantinya inilah jalur yang dilalui hampir semua galat "normal" aplikasi.
  - **L17–24** memakai `if ($e instanceof PDOException)`. Bila galat berasal dari PostgreSQL (mis. trigger `RAISE EXCEPTION`), kode mencoba `map_pg_error($e)` di dalam `try`; `map_pg_error` akan melempar `ApiError` terpetakan yang ditangkap `catch (ApiError $mapped)` lalu diteruskan ke `error_out($mapped)`. Mekanismenya: inilah **jembatan** yang mengubah galat mentah basis data menjadi status HTTP bermakna (422/409) — inti filosofi "aturan bisnis hidup di DB".
  - **L25–27** adalah fallback terakhir: jika galat bukan keduanya, kode menulis `error_log('[ERR] '.$e)`, memasang CORS, lalu `json_out([...GALAT_SERVER], 500)`. Fungsinya memastikan tidak ada jalur galat yang lolos tanpa respons JSON 500 yang konsisten.

- **L30–43 — `cors_headers()` (izin lintas-origin terkontrol).** Bagian line 30 sampai 43 mendefinisikan fungsi `cors_headers(): void` yang fungsinya mengirim header CORS (Cross-Origin Resource Sharing) agar SPA di `FRONTEND_URL` diizinkan memanggil BE. Sintaks `$_SERVER['HTTP_ORIGIN']` (L32) mengambil header `Origin` dari browser; `env('CORS_ALLOW_ORIGIN','')` (L33) membaca daftar origin yang diizinkan dari `.env`, lalu `explode(',', ...)` + `array_map('trim', ...)` + `array_filter` (L34) memecahnya menjadi array. `in_array($origin, $allowedOrigins, true)` (L35) menguji apakah origin pemanggil ada di whitelist — **bukan** pola `*` yang terbuka. Nantinya fungsi ini dipakai pada preflight juga pada setiap respons galat. Mekanisme: L36–38 hanya mengirim `Access-Control-Allow-Origin` **jika** origin cocok (origin tak dikenal tidak diberi header, sehingga browser memblokirnya); L39 selalu mengirim `Vary: Origin` agar cache/CDN tidak salah meng-cache respons antar-origin; L40–42 mengizinkan header `Authorization, Content-Type`, method `GET, POST, PUT, DELETE, OPTIONS`, dan meng-cache hasil preflight `600` detik demi efisiensi.

- **L45–46 — Memuat seluruh aplikasi dan memasang CORS.** Bagian line 45 sampai 46 menggunakan `require __DIR__ . '/../src/bootstrap.php';` yang berfungsi **menyalakan seluruh backend sekali saja** — di sinilah `.env` dibaca, semua modul `src/` dan handler di-`require`, dan konfigurasi wajib dicek (lihat bagian 3). Baris berikutnya `cors_headers();` berfungsi memasang header CORS untuk request yang sedang berjalan. Mekanisme/urutan: bootstrap **harus** lebih dulu karena `cors_headers()` memanggil `env()`, dan `env()` baru ada setelah bootstrap memuat `bootstrap.php`. Nantinya setelah dua baris ini, seluruh request memiliki lingkungan lengkap siap dipakai routing.

- **L48–52 — Deteksi method dan jawaban preflight.** Bagian line 48 sampai 52 menggunakan `$_SERVER['REQUEST_METHOD'] ?? 'GET'` untuk menangkap method HTTP (GET/POST/PUT/DELETE/OPTIONS), yang di sini berfungsi menormalisasi method (default `GET` bila kosong). Lalu `if ($method === 'OPTIONS') { http_response_code(204); exit; }` berfungsi menjawab **preflight CORS**: browser sebelum memanggil endpoint "lintas origin" lebih dulu menembak `OPTIONS`; kita balas `204 No Content` + header CORS dari L46, lalu `exit` **tanpa** masuk ke routing. Nantinya ini mencegah request `OPTIONS` dianggap "404 rute tak ada". Mekanisme: `exit` menghentikan skrip sebelum loop rute berjalan, sehingga biaya pencocokan rute tak terbuang.

- **L54–55 — Normalisasi `$path`.** Bagian line 54 sampai 55 menggunakan `parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH)` untuk membuang query string dan hanya menyisakan path, dibungkus `rawurldecode(...)` agar karakter ter-encode (`%7B` dsb.) dikembalikan ke bentuk aslinya. Baris berikutnya `$path = '/' . trim($path, '/');` memaksa path selalu berawalan `/` dan **tanpa** trailing slash. Fungsinya menyeragamkan bentuk path agar pencocokan regex di L59 konsisten. Mekanismenya: `/api/katalog/` dan `/api/katalog` harus dianggap sama; nantinya bentuk baku inilah yang dibandingkan dengan pola di `routes.php`.

- **L57–79 — Loop pencocokan rute.** Bagian line 57 sampai 79 adalah **inti routing**: satu `foreach` yang menelusuri tabel rute dan, saat cocok, memanggil handler lalu `exit`. Mekanismenya berurutan:
  - **L58** `foreach (require BASE_PATH . '/src/routes.php' as [$m,$pattern,$handler,$access])`. Fungsinya: `routes.php` (bagian 8) mengembalikan array rute; sintaks **destructuring list** `as [$m,$pattern,$handler,$access]` langsung memecah tiap baris `[method, pola, handler, akses]` menjadi empat variabel. Nantinya tiap rute diuji satu per satu sesuai urutan penulisannya (sebab itu rute spesifik ditulis lebih dulu).
  - **L59** `preg_replace(['#\{path\}#','#\{(\w+)\}#'], ['(?P<path>.+)','(?P<$1>[^/]+)'], $pattern)`. Fungsinya mengubah pola URL menjadi **regex bernama**: `{path}` → `(?P<path>.+)` (menangkap path bersarang, mis. `berkas/foto/a.jpg`) dan `{id}` → `(?P<id>[^/]+)` (satu segmen tanpa garis miring). Nantinya nama grup ini menjadi kunci `$params` yang diteruskan ke handler.
  - **L60–62** `if (!preg_match($regex, $path, $mt)) { continue; }`. Fungsinya: bila path tidak cocok dengan pola rute ini, lanjut ke rute berikutnya.
  - **L63** `$pathMatched = true;`. Fungsinya menandai bahwa **path ini ada** walau nanti method mungkin berbeda — penanda ini dipakai di L81 untuk membedakan 405 vs 404. Nantinya perbedaan itu penting agar klien tahu apakah URL salah (404) atau hanya method salah (405).
  - **L64–66** `if ($m !== $method) { continue; }`. Fungsinya: path cocok tapi method tidak sesuai → lanjut mencari rute lain (mungkin ada rute method berbeda dengan path sama).
  - **L67** `$params = array_filter($mt, 'is_string', ARRAY_FILTER_USE_KEY);`. Fungsinya: menyimpan **hanya grup bernama** (`id`, `path`, `nim`) dan membuang hasil numerik regex (index 0,1,…) agar `$params` bersih. Nantinya `$params` dipakai handler, mis. `path_id($params)`.
  - **L68–73** `match ($access) { 'user' => require_login(), 'peminjam' => require_peminjam(), 'pj' => require_pj(), default => null };`. Fungsinya menjalankan **guard akses** sesuai kolom keempat rute. Sintaks `match` (PHP 8) memilih satu cabang tepat; bila guard gagal, fungsi `require_*` (bagian 6) akan melempar `ApiError` (401/403) dan pengeksekusian berhenti. Nantinya inilah satu-satunya titik otorisasi — handler tak perlu memeriksa peran sendiri.
  - **L74–76** `if (!is_callable($handler)) { fail(500,'GALAT_SERVER',...); }`. Fungsinya menjaring kesalahan konfigurasi: bila nama fungsi handler tak ada, balas 500 daripada fatal error.
  - **L77–78** `$handler($params); exit;`. Fungsinya memanggil handler terpilih dengan `$params`, lalu `exit` menandakan request selesai (handler sudah mengirim balasan lewat `json_out`). Mekanisme: `exit` menjamin tidak ada lagi rute yang diuji setelah rute cocok.

- **L81–84 — 405 vs 404.** Bagian line 81 sampai 84 menggunakan `if ($pathMatched) { fail(405, 'METHOD_NOT_ALLOWED', ...); }` lalu `fail(404, 'NOT_FOUND', ...)`. Fungsinya membedakan dua penyebab kegagalan: bila `$pathMatched` bernilai true (path pernah cocok di L63 tetapi tak ada method yang pas) → **405 Method Not Allowed**; sebaliknya → **404** (endpoint tidak dikenal). Nantinya ini memudahkan debugging FE: 405 berarti "URL benar, method salah", 404 berarti "URL tidak ada". Mekanisme: kedua `fail()` melempar `ApiError` yang ditangkap `set_exception_handler` (L5) dan keluar sebagai JSON.

**Cara pakai.** Dev: `php -S localhost:8000 -t public public/index.php`. Prod: web server menunjuk folder `public/` + `.htaccess`.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — front controller.
2. **Fungsi** — routing, CORS, error handler global, guard akses, 404/405.
3. **Cara kerja** — pola → regex → cocokkan → guard → panggil handler.
4. **Cara pakai** — akses `https://host/api/...`; tambah rute dilakukan di `routes.php`, bukan di sini.
5. **Alur** — request → exception handler → bootstrap → CORS → OPTIONS? → path → loop rute → guard → handler → `json_out` → exit.
6. **Kaitan** — bergantung pada seluruh modul di `src/`.
7. **Mengapa** — satu titik masuk mencegah duplikasi CORS/auth/404 di tiap file.

---

## 2. `public/.htaccess` — Rewrite URL (6 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/public/.htaccess` |
| Jumlah baris | 6 |
| Peran | Mengubah semua URL → `index.php` (Apache/prod) |
| Bergantung pada | — |
| Dipakai oleh | Web server Apache |

**Telusur Baris**

- **L1 — Gerbang modul rewrite.** Bagian line 1 menggunakan syntax `<IfModule mod_rewrite.c>` yang di sini berfungsi sebagai **pembungkus kondisional**: seluruh isi blok hanya dijalankan Apache bila modul `mod_rewrite` benar-benar tersedia. Nantinya ini mencegah server yang tidak punya modul rewrite menampilkan error konfigurasi; bila modul tak ada, blok diabaikan dan aplikasi tetap menyala (walau URL bersih tak berfungsi). Mekanisme: `<IfModule>` adalah direktif Apache, bukan PHP.
- **L2 — Menyalakan mesin rewrite.** Bagian line 2 menggunakan `RewriteEngine On` yang berfungsi mengaktifkan pemrosesan aturan rewrite di folder `public/` ini. Nantinya semua aturan `RewriteCond`/`RewriteRule` di bawah hanya berlaku setelah baris ini. Mekanisme: tanpa `On`, baris-baris rewrite berikutnya diabaikan.
- **L3–4 — Syarat "bukan berkas/folder nyata".** Bagian line 3 sampai 4 menggunakan dua `RewriteCond`: `%{REQUEST_FILENAME} !-f` (bukan berkas yang benar-benar ada) dan `!-d` (bukan folder yang benar-benar ada). Fungsinya: hanya URL yang **tidak** menunjuk berkas/folder nyata yang akan dialihkan. Nantinya ini membuat aset statis tetap disajikan langsung, sementara URL seperti `/api/katalog` diteruskan ke PHP. Mekanisme: `-f`/`-d` adalah tes "file/directory ada"; awalan `!` membalikkan hasil tes, dan semua `RewriteCond` harus benar sebelum `RewriteRule` (L5) dijalankan.
- **L5 — Arahkan ke front controller.** Bagian line 5 menggunakan `RewriteRule ^ index.php [QSA,L]` yang berfungsi mengarahkan **semua** URL yang lolos syarat L3–4 ke `index.php`. Sintaks `[QSA,L]` adalah flag: `QSA` (Query String Append) mempertahankan query string asli (`?status=Disetujui` dsb.) saat menambahkan, `L` (Last) menghentikan pemrosesan aturan rewrite berikutnya begitu aturan ini cocok. Nantinya inilah yang membuat path bersih (`/api/me`) sampai ke `index.php` sebagai `REQUEST_URI`, lalu dinormalisasi di L54–55 `index.php`. Mekanisme: tanpa aturan ini, `/api/me` akan dicari Apache sebagai berkas/folder dan berakhir 404.
- **L6 — Penutup blok.** Bagian line 6 menggunakan `</IfModule>` yang berfungsi menutup blok kondisional yang dibuka di L1. Nantinya seluruh aturan rewrite berada rapi di dalam satu scope; mekanisme penutupan ini wajib agar direktif Apache berikutnya (bila ada) tidak ikut terkena syarat modul.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — konfigurasi web server.
2. **Fungsi** — memberi URL bersih tanpa `index.php` di depan.
3. **Cara kerja** — request non-file/non-folder diarahkan ke front controller.
4. **Cara pakai** — otomatis di prod; tak perlu saat `php -S` (file router sudah ditunjuk eksplisit).
5. **Alur** — URL → rewrite → `index.php`.
6. **Kaitan** — melayani `index.php`; bila salah, rute selain `/` akan 404.
7. **Mengapa** — front controller harus menerima path bersih.

---

## 3. `src/bootstrap.php` — Penyalaan Aplikasi (53 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/bootstrap.php` |
| Jumlah baris | 53 |
| Peran | Set timezone + `BASE_PATH`, baca `.env`, muat semua modul, cek konfigurasi |
| Bergantung pada | file `.env` |
| Dipakai oleh | `public/index.php` (pertama kali) |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L4–5 | `date_default_timezone_set` + `BASE_PATH` |
| L7–25 | `env_load()` (pembaca `.env`) |
| L27–34 | `env()` (akses konfigurasi) |
| L36 | Panggil `env_load('.env')` |
| L38–45 | `require` 4 modul pondasi + 11 handler |
| L47–53 | Cek konfigurasi wajib (gagal-cepat) |

**Telusur Baris**

- **L4 — Zona waktu seragam.** Bagian line 4 menggunakan `date_default_timezone_set('Asia/Jakarta')` yang di sini berfungsi menyetel zona waktu default PHP ke WIB. Nantinya ini penting karena beberapa fungsi PHP (`date()`, `time()`) dipakai untuk masa berlaku token dan tanda tangan URL berkas; menyamakan zona waktu mencegah selisih jam antar-lingkungan. Mekanisme: baris ini dieksekusi sekali saat bootstrap di-`require`, dan seluruh proses PHP sesudahnya mengikuti zona waktu ini.
- **L5 — Menetapkan akar aplikasi.** Bagian line 5 menggunakan `define('BASE_PATH', dirname(__DIR__))` yang berfungsi mendefinisikan konstanta `BASE_PATH` berisi path absolut ke folder `BE/` (satu tingkat di atas `src/`). Nantinya konstanta ini dipakai berulang untuk merujuk lokasi seperti `.env` (L36), tabel rute, handler, dan folder `storage/uploads` — tanpa bergantung pada working directory proses. Mekanisme: `dirname(__DIR__)` = folder induk dari folder file ini (`src/`), yaitu `BE/`.
- **L7–25 — `env_load()` (pembaca `.env` sederhana).** Bagian line 7 sampai 25 mendefinisikan `env_load(string $file): void` yang fungsinya memuat variabel dari berkas `.env` ke `$_ENV` **tanpa library eksternal**. Sintaksnya `file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES)` membaca baris-baris berkas menjadi array. Mekanismenya bertahap: **L10–12** `if (!is_file($file)) return;` — abaikan bila `.env` tak ada (bukan error fatal, karena nilai bisa datang dari `getenv()`); **L15** melewati baris kosong, baris komentar (`$line[0] === '#'`), atau baris tanpa tanda `=`; **L18** `explode('=', $line, 2)` memecah pada `=` **pertama** saja sehingga nilai yang mengandung `=` (mis. password) tetap utuh; **L20–22** bila nilai dibungkus tanda kutip (`"..."`/`'...'`) yang sama di depan-belakang, tanda kutip itu dibuang; **L23** `$_ENV[trim($k)] = $v;` menyimpannya. Nantinya inilah sumber semua konfigurasi rahasia (`TOKEN_SECRET`, `DB_PASSWORD`, dst.).
- **L27–34 — `env($key, $default)` (akses terpusat ke konfigurasi).** Bagian line 27 sampai 34 mendefinisikan `env(string $key, ?string $default = null): ?string` yang fungsinya satu pintu mengambil nilai konfigurasi. Mekanisme berlapis: **L29–31** bila kunci ada di `$_ENV` (hasil `env_load`), kembalikan nilainya — namun string kosong dianggap "tidak diisi" sehingga diganti `$default`; **L32–33** bila tidak ada di `$_ENV`, cek `getenv($key)` (variabel lingkungan OS/Docker); `false` atau string kosong → `$default`. Nantinya seluruh modul (`db`, `auth`, `storage`) memanggil `env()` agar sumber konfigurasi konsisten dan bisa ditimpa dari lingkungan.
- **L36 — Memuat rahasia runtime.** Bagian line 36 menggunakan `env_load(BASE_PATH . '/.env');` yang berfungsi mengeksekusi pembaca `.env` (L7) terhadap berkas riil di `BE/.env`. Nantinya semua `env('...')` sesudah baris ini akan mendapat nilai dari `.env`. Mekanisme: dijalankan **tepat setelah** `env()` dan `env_load()` didefinisikan, dan **sebelum** modul lain dimuat — karena modul itu akan langsung memakai `env()`.
- **L38–45 — Memuat modul (pengganti autoloader).** Bagian line 38 sampai 45 memakai dua `foreach` + `require_once` yang berfungsi "mengimpor" seluruh kode aplikasi karena proyek **tanpa Composer**. **L38–40** memuat empat modul pondasi berurutan `['helpers','db','auth','storage']` — urutan ini penting: `helpers` dan `db` lebih dulu karena handler & modul lain memanggil fungsi-fungsi di dalamnya. **L41–44** memuat 11 file handler (`_util`, `akun`, `katalog`, `pengajuan_saya`, `pengajuan_pj`, `kelola_inventaris`, `kelola_kategori`, `kelola_peminjaman`, `kelola_pengembalian`, `kelola_pengajuan_pj`, `kelola_pengguna`). Nantinya inilah "autoloader" manual: setelah blok ini, semua fungsi `h_*`, `f_*`, `db_*`, `me()`, dst. tersedia global. Mekanisme: `require_once` menjamin tiap file hanya dimuat sekali walau dipanggil berulang.
- **L47–53 — Pemeriksaan konfigurasi gagal-cepat (fail-fast).** Bagian line 47 sampai 53 menggunakan dua `if` yang fungsinya menghentikan aplikasi **segera** bila konfigurasi tidak aman, alih-alih berjalan dengan pengaturan berbahaya. **L48–50** `if (strlen((string) env('TOKEN_SECRET','')) < 32) fail(500,'KONFIGURASI_SALAH',...)` — `TOKEN_SECRET` (kunci tanda tangan token HS256 & tanda tangan URL berkas) wajib ≥ 32 karakter; kekuatan HMAC bergantung pada panjang rahasia ini. **L51–53** `if (env('CAPTCHA_MODE','turnstile') === 'off' && env('APP_ENV','production') !== 'local') fail(...)` — captcha hanya boleh dimatikan di lingkungan `local`. Nantinya ini melindungi produksi dari token yang mudah ditebak dan dari login tanpa captcha. Mekanisme: karena dijalankan di dalam `bootstrap.php` (yang di-`require` di L45 `index.php`), kegagalan konfigurasi otomatis menghentikan seluruh request.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — penyalaan/konfigurasi.
2. **Fungsi** — menyiapkan lingkungan & memuat semua kode.
3. **Cara kerja** — baca `.env` → definisi `env()` → `require` modul → cek konfigurasi.
4. **Cara pakai** — otomatis; developer cukup mengisi `.env` (lihat bagian 10).
5. **Alur** — `index.php` → bootstrap → semua modul tersedia global.
6. **Kaitan** — pusat dependensi (semua modul butuh `env`).
7. **Mengapa** — tanpa Composer, `require_once` eksplisit ini "autoloader"-nya; gagal-cepat mencegah jalan dengan konfigurasi tidak aman.

---

## 4. `src/db.php` — Koneksi PDO & Helper Query (77 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/db.php` |
| Jumlah baris | 77 |
| Peran | Koneksi PDO singleton + helper query + transaksi |
| Bergantung pada | `env()` |
| Dipakai oleh | `helpers`, `auth`, semua handler |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L4–24 | `db()` |
| L26–32 | `db_all()` |
| L34–40 | `db_one()` |
| L42–48 | `db_val()` |
| L50–55 | `db_exec()` |
| L57–72 | `db_tx()` |
| L74–77 | `hari_ini()` |

**Telusur Baris**

- **L4–24 — `db()` (koneksi PDO singleton).** Bagian line 4 sampai 24 mendefinisikan `db(): PDO` yang fungsinya menjadi **satu-satunya titik pembuatan koneksi** ke PostgreSQL. Mekanisme bertahap: **L6–9** `static $pdo = null; if ($pdo instanceof PDO) return $pdo;` — kata kunci `static` membuat variabel bertahan antar-pemanggilan **dalam satu request**, sehingga koneksi dibuat sekali lalu dipakai ulang (singleton per request; mencegah puluhan koneksi baru). **L10–16** `sprintf('pgsql:host=%s;port=%s;dbname=%s;sslmode=%s', ...)` menyusun DSN dari `env('DB_HOST')`, `DB_PORT`, `DB_NAME`, `DB_SSLMODE`. **L17–22** `new PDO($dsn, env('DB_USER'), env('DB_PASSWORD'), [...])` membuka koneksi dengan opsi: `ATTR_ERRMODE => ERRMODE_EXCEPTION` (galat DB jadi `PDOException` yang bisa ditangkap `map_pg_error`), `ATTR_DEFAULT_FETCH_MODE => FETCH_ASSOC` (hasil berupa array asosiatif), **`ATTR_EMULATE_PREPARES => false`** (memakai prepared statement **asli** sisi server PostgreSQL, bukan emulasi string → kunci anti-injeksi SQL), dan `ATTR_PERSISTENT => true` (koneksi dipakai ulang antar-request demi performa). Nantinya semua helper `db_*` dan handler memakai koneksi yang sama.
- **L26–32 — `db_all()` (semua baris).** Bagian line 26 sampai 32 mendefinisikan `db_all(string $sql, array $params = []): array` yang fungsinya menjalankan query dan mengembalikan **seluruh baris**. Mekanisme: `db()->prepare($sql)` menyiapkan statement, `execute($params)` mengikat nilai parameter (selalu lewat bind, **tidak pernah** disambung ke string SQL), lalu `fetchAll()` mengembalikan semua baris sebagai array. Nantinya dipakai untuk daftar (mis. hasil `paginate`).
- **L34–40 — `db_one()` (satu baris).** Bagian line 34 sampai 40 mendefinisikan `db_one(...): ?array` yang fungsinya mengembalikan **satu baris pertama** atau `null`. Mekanisme: `fetch()` mengambil satu baris; bila hasilnya `false` (tidak ada baris) dikonversi menjadi `null`, agar pemanggil cukup memeriksa `null`. Nantinya dipakai di `ambil_atau_404` dan `me()`.
- **L42–48 — `db_val()` (satu nilai).** Bagian line 42 sampai 48 mendefinisikan `db_val(...): mixed` yang fungsinya mengambil **satu sel** (kolom pertama baris pertama). Mekanisme: `fetchColumn()`; `false → null`. Nantinya dipakai untuk `COUNT(*)` di `paginate` dan `now_epoch`/`fn_hari_ini`.
- **L50–55 — `db_exec()` (jumlah baris terpengaruh).** Bagian line 50 sampai 55 mendefinisikan `db_exec(...): int` yang fungsinya menjalankan perintah tulis (INSERT/UPDATE/DELETE) dan mengembalikan **jumlah baris** terpengaruh. Mekanisme: `rowCount()`. Nantinya dipakai saat handler perlu tahu berapa baris berubah.
- **L57–72 — `db_tx()` (pembungkus transaksi).** Bagian line 57 sampai 72 mendefinisikan `db_tx(callable $fn): mixed` yang fungsinya menjalankan sejumlah langkah sebagai **satu transaksi atomik** ("semua berhasil atau tidak sama sekali"). Mekanisme: **L60–61** ambil koneksi singleton lalu `beginTransaction()`; **L63–65** jalankan `$fn()`, bila selesai `commit()` dan kembalikan hasil; **L66–71** `catch (Throwable $e)` → bila masih dalam transaksi `rollBack()` (membatalkan semua perubahan), lalu `throw` ulang galat agar tetap ditangani `map_pg_error`. Nantinya dipakai handler ber-`sp_*` bertahap (mis. setujui peminjaman banyak barang sekaligus) agar tak ada data setengah jadi.
- **L74–77 — `hari_ini()` (tanggal dari DB).** Bagian line 74 sampai 77 mendefinisikan `hari_ini(): string` yang fungsinya mengambil tanggal "hari ini" dari **basis data** (`SELECT fn_hari_ini()`), bukan dari `date()` PHP. Mekanisme: `db_val('SELECT fn_hari_ini()')` dipanggil, hasil di-cast ke string. Nantinya ini memastikan logika tanggal (mis. status keterlambatan) memakai **sumber waktu yang sama** dengan trigger/SP di database, sehingga tidak terjadi perbedaan zona waktu antara PHP dan PostgreSQL.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — jembatan DB.
2. **Fungsi** — koneksi terpusat + 4 pola hasil + transaksi + "hari ini".
3. **Cara kerja** — singleton PDO; helper tipis membungkus prepare/execute/fetch.
4. **Cara pakai** — `db_all/db_one/db_val/db_exec`, `db_tx(fn)`, `hari_ini()`.
5. **Alur** — handler → helper → `db()` → PostgreSQL; galat → `PDOException` → `map_pg_error`.
6. **Kaitan** — dipakai hampir semua handler; bergantung `env`.
7. **Mengapa** — PDO langsung (bukan ORM) transparan & ringan; SQL terlihat apa adanya; `fn_hari_ini` menyatukan sumber waktu.

---

## 5. `src/helpers.php` — Kotak Perkakas Bersama (438 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/helpers.php` |
| Jumlah baris | 438 |
| Peran | Galat & respons, validasi input, query string, paginasi, `map_pg_error`, rate-limit |
| Bergantung pada | `db.php`, `storage.php` |
| Dipakai oleh | Semua handler, `auth`, `index.php` |

**Peta Bagian**

| Baris | Kelompok |
| :--- | :--- |
| L7–67 | Galat & respons (`ApiError`, `fail`, `json_out`, `error_out`, `camelize`, `urlize`, `list_out`) |
| L72–216 | Input (`body`, `f_str/f_int/f_date/f_enum/f_bool`, `validasi_selesai`, `path_id`, `path_nim`) |
| L221–336 | Query string, filter, paginasi (`qs*`, `like_pattern`, `Where`, `paginate`, `filter_rentang`) |
| L341–375 | Galat PostgreSQL → HTTP (`pg_state`, `pg_message`, `map_pg_error`) |
| L380–438 | Jaringan & rate-limit (`client_ip`, `http_request`, `rl_*`) |

**Telusur Baris (Kelompok (a) — Galat & respons)**

- **L7–17 — `class ApiError extends RuntimeException`.** Bagian line 7 sampai 17 menggunakan syntax `final class ApiError extends RuntimeException` yang di sini berfungsi mendefinisikan **satu jenis galat "sengaja"** milik aplikasi. Sintaks **promoted constructor property** (`public readonly int $status, public readonly string $errorCode, ... array $errors = []`) sekaligus mendeklarasikan properti dan mengisinya dari parameter konstruktor; `readonly` membuat nilainya tak bisa diubah setelah dibuat. Fungsinya: membawa `status` (kode HTTP), `errorCode` (kode aplikasi seperti `VALIDASI_GAGAL`), `message`, dan `errors` (detail per-field); `parent::__construct($message)` meneruskan pesan ke `RuntimeException`. Nantinya objek inilah yang dilempar `fail()` dan ditangkap `set_exception_handler` di `index.php` untuk jadi JSON. Mekanisme: karena mewarisi `RuntimeException`, ia tetap `Throwable` sehingga jalur penanganan galat standar berlaku.
- **L19–22 — `fail(...): never`.** Bagian line 19 sampai 22 mendefinisikan `fail(int $status, string $code, string $message, array $errors = []): never` yang fungsinya **melempar** `ApiError` dengan satu baris singkat. Sintaks tipe kembalian `: never` menandakan fungsi ini **tidak pernah** kembali normal (selalu `throw`), sehingga analyzer/IDE tahu baris sesudahnya tak dijalankan. Nantinya `fail()` dipanggil di mana-mana (validasi, guard, `map_pg_error`) sebagai cara seragam "hentikan dan balas galat". Mekanisme: `throw new ApiError(...)` melempar ke atas sampai ditangkap handler global.
- **L24–30 — `json_out($data, $status=200): never`.** Bagian line 24 sampai 30 mendefinisikan `json_out()` yang fungsinya **satu-satunya jalan mengirim balasan sukses** ke FE. Mekanisme: `http_response_code($status)` menyetel kode HTTP; `header('Content-Type: application/json; charset=utf-8')` menetapkan tipe respons; `echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION)` menulis JSON — tiga flag itu berturut-turut menjaga karakter Unicode tetap terbaca (bukan `\uXXXX`), garis miring tidak di-escape, dan angka pecahan bulat tetap `1.0`. Lalu `exit` menghentikan skrip. Nantinya dipakai langsung oleh handler maupun lewat `error_out`/`list_out`.
- **L32–39 — `error_out(ApiError $e): never`.** Bagian line 32 sampai 39 mendefinisikan `error_out()` yang fungsinya **menerjemahkan `ApiError` menjadi respons JSON**. Mekanisme: `$body = ['message'=>$e->getMessage(), 'code'=>$e->errorCode]`; bila ada `$e->errors` (mis. daftar galat per-field saat validasi) ditambahkan sebagai kunci `errors`; lalu `json_out($body, $e->status)` mengirim dengan kode HTTP yang sesuai. Nantinya inilah bentuk baku semua respons galat: `{message, code}` dan opsional `{errors}`.
- **L42–53 — `camelize()`.** Bagian line 42 sampai 53 mendefinisikan `camelize(mixed $v): mixed` yang fungsinya mengubah **kunci array** dari `snake_case` (gaya DB) menjadi `camelCase` (gaya FE) secara **rekursif**. Sintaks intinya `lcfirst(str_replace(' ','',ucwords(str_replace('_',' ',$k))))`: ganti `_` jadi spasi → `ucwords` mengapitalkan tiap kata → buang spasi → `lcfirst` menurunkan huruf pertama. `foreach ($v as $k => $x)` menelusuri tiap elemen dan memanggil `camelize($x)` lagi (rekursi). Nantinya ini menjamin kontrak JSON ke FE konsisten tanpa harus menulis alias di setiap handler.
- **L56–61 — `urlize(array $row, string $pathKey, string $newKey)`.** Bagian line 56 sampai 61 mendefinisikan `urlize()` yang fungsinya menukar **kolom path berkas** di dalam baris hasil DB menjadi **URL siap pakai**. Mekanisme: `$row[$newKey] = storage_url($row[$pathKey] ?? null)` membuat kolom baru berisi URL (URI bertanda tangan untuk berkas privat), lalu `unset($row[$pathKey])` membuang kolom path mentah dari respons. Nantinya FE menerima `logoUrl`, `fotoUrl`, dst. langsung, tanpa perlu tahu cara membuat URL.
- **L63–67 — `list_out(array $res, ?callable $map=null): never`.** Bagian line 63 sampai 67 mendefinisikan `list_out()` yang fungsinya mengirim **respons daftar ber-halaman**. Mekanisme: bila `$map` diberi, tiap baris dipetakan (`array_map($map, $res['rows'])`); lalu `json_out(['data'=>array_map('camelize',$rows), 'meta'=>$res['meta']])` mengirim data (sudah di-camelize) bersama meta paginasi. Nantinya semua endpoint daftar (katalog, pengajuan, pengguna) memakai bentuk `{data, meta}` yang sama, biasanya langsung dari keluaran `paginate()`.

**Telusur Baris (Kelompok (b) — Input)**

- **L72–91 — `body()` (pembaca body request sekali saja).** Bagian line 72 sampai 91 mendefinisikan `body(): array` yang fungsinya mengembalikan **isi body request** dalam bentuk array. Mekanisme memoized: **L74–77** `static $b = null; if ($b !== null) return $b;` — body dibaca sekali lalu di-cache untuk request ini. **L79–89** jika `Content-Type` mengandung `application/json`, baca `file_get_contents('php://input')`; bila kosong → array kosong; `json_decode($raw, true)`; bila hasilnya bukan array → `fail(400,'JSON_TIDAK_VALID',...)`. **L90** sebaliknya (form/multipart) pakai `$_POST`. Nantinya semua fungsi `f_*` membaca input lewat `body()`, jadi konsisten untuk JSON maupun form.
- **L93–113 — `f_str()` (validasi teks wajib).** Bagian line 93 sampai 113 mendefinisikan `f_str()` yang fungsinya mengambil & memvalidasi sebuah field string. Mekanisme: `$label ??= $k` memberi label default; ambil nilai dari `body()[$k]`; bila `null` atau (string yang `trim`-nya kosong) → bila `$required` isi `$err[$k] = "$label wajib diisi"`; bila bukan scalar atau boolean → "tidak valid"; lalu `trim` dan cek panjang `mb_strlen($v) > $max` (default 255) → "maksimal $max karakter". Nantinya galat dikumpulkan di `$err` dan baru diangkat oleh `validasi_selesai()`.
- **L115–131 — `f_int()`.** Bagian line 115 sampai 131 mendefinisikan `f_int()` yang fungsinya memvalidasi field bilangan bulat dalam rentang. Mekanisme: `filter_var($v, FILTER_VALIDATE_INT)` memvalidasi bentuk integer; bila `false` atau di luar `$min..$max` → isi `$err`. Nantinya dipakai untuk field seperti jumlah barang, id kategori, dsb.
- **L133–137 — `valid_date()`.** Bagian line 133 sampai 137 mendefinisikan `valid_date(string $s): bool` yang fungsinya menguji apakah string benar-benar tanggal `YYYY-MM-DD` **valid** (bukan sekadar cocok pola). Mekanisme: `DateTime::createFromFormat('!Y-m-d', $s)` lalu cek `$d->format('Y-m-d') === $s` — trik **round-trip** ini menolak tanggal mustahil seperti `2026-02-30`. Nantinya dipakai `f_date` dan `qs_date`.
- **L139–151 — `f_date()`.** Bagian line 139 sampai 151 mendefinisikan `f_date()` yang fungsinya memvalidasi field tanggal. Mekanisme: panggil `f_str($k,...,10,...)` untuk ambil teksnya, lalu bila bukan `valid_date` → `$err[$k] = "$label harus berformat YYYY-MM-DD"`. Nantinya dipakai pada input tanggal peminjaman pengembalian.
- **L153–171 — `f_enum()`.** Bagian line 153 sampai 171 mendefinisikan `f_enum()` yang fungsinya memvalidasi bahwa nilai adalah **salah satu** dari daftar `$allowed`. Mekanisme: ambil via `f_str` (opsional), bila kosong kembalikan `$default` bila ada / isi err bila wajib; bila nilai tidak ada di `$allowed` (`in_array($v,$allowed,true)`) → `$err` berisi daftar pilihan yang sah. Nantinya dipakai untuk status, role, dsb. agar tak ada nilai liar.
- **L173–189 — `f_bool()`.** Bagian line 173 sampai 189 mendefinisikan `f_bool()` yang fungsinya memvalidasi field boolean (`true`/`false`/`1`/`0`). Mekanisme: `filter_var($v, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)` mengembalikan bool asli, atau `null` bila gagal (bukan default `false`) → isi `$err`. Sintaks `FILTER_NULL_ON_FAILURE` penting agar "gagal" bisa dibedakan dari "bernilai false".
- **L191–196 — `validasi_selesai()`.** Bagian line 191 sampai 196 mendefinisikan `validasi_selesai(array $err): void` yang fungsinya **mengangkat** kumpulan galat setelah semua `f_*` dipanggil. Mekanisme: bila `$err` tidak kosong → `fail(422,'VALIDASI_GAGAL','Data yang dikirim belum valid', $err)`, yaitu satu respons 422 berisi seluruh galat per-field. Nantinya ini pola baku: panggil semua `f_*` mengisi `$err`, lalu tutup dengan `validasi_selesai($err)`.
- **L198–206 — `path_id()`.** Bagian line 198 sampai 206 mendefinisikan `path_id(array $p, string $key='id'): int` yang fungsinya mengambil ID dari segmen path. Mekanisme: nilai wajib string berisi digit (`ctype_digit`) dan dalam rentang 1..2147483647; bila tidak → `fail(404,'NOT_FOUND',...)`. Nantinya ID yang tak valid **sengaja** dibalas 404 (bukan 422) agar penyusup tak bisa membedakan "ID tak ada" dari "ID tak valid".
- **L208–216 — `path_nim()`.** Bagian line 208 sampai 216 mendefinisikan `path_nim()` yang fungsinya mengambil NIM dari path. Mekanisme: harus cocok `^[A-Za-z0-9]{3,20}$`; bila tidak → `fail(404,'NOT_FOUND','Pengguna tidak ditemukan')`, dengan alasan sama seperti `path_id`.

**Telusur Baris (Kelompok (c) — Query string, filter, paginasi)**

- **L221–225 — `qs()`.** Bagian line 221 sampai 225 mendefinisikan `qs(string $k): string` yang fungsinya membaca satu parameter query string (`$_GET`) dengan aman. Mekanisme: `$_GET[$k] ?? ''`, lalu hanya diterima bila bertipe string dan di-`trim`; selain itu kembalikan `''`. Nantinya semua `qs_*` membaca lewat fungsi ini agar konsisten.
- **L227–237 — `qs_enum()`.** Bagian line 227 sampai 237 mendefinisikan `qs_enum(string $k, array $allowed): ?string` yang fungsinya memvalidasi parameter filter yang nilainya harus salah satu dari daftar sah. Mekanisme: ambil `qs($k)`; kosong → `null` (filter tak dipakai); bila nilai tak ada di `$allowed` (`in_array(...,true)`) → `fail(422,'VALIDASI_GAGAL',...)`. Nantinya dipakai filter seperti `?status=Disetujui`.
- **L239–255 — `qs_ids()`.** Bagian line 239 sampai 255 mendefinisikan `qs_ids(string $k): array` yang fungsinya mengubah string `"1,2,3"` menjadi array bilangan bulat `[1,2,3]`. Mekanisme: `explode(',', $v)` memecah, tiap elemen di-`trim`, diverifikasi `ctype_digit` + rentang; elemen tak sah → `fail(422,...)`. Sintaks penutup `array_values(array_unique($out))` membuang duplikat dan merapikan indeks. Nantinya dipakai filter multi-pilih (mis. `?kategori=1,2`).
- **L257–267 — `qs_date()`.** Bagian line 257 sampai 267 mendefinisikan `qs_date(string $k): ?string` yang fungsinya memvalidasi parameter tanggal di query string. Mekanisme: kosong → `null`; bila `!valid_date($v)` → `fail(422,...)`. Nantinya dipakai filter rentang tanggal.
- **L269–272 — `like_pattern()`.** Bagian line 269 sampai 272 mendefinisikan `like_pattern(string $q): string` yang fungsinya menyiapkan pola untuk pencarian `ILIKE`. Mekanisme: `strtr($q, ['\\'=>'\\\\', '%'=>'\\%', '_'=>'\\_'])` **meng-escape** karakter khusus LIKE (`\`, `%`, `_`) lebih dulu, baru dibungkus `%...%`. Nantinya ini mencegah pengguna mengetik `%` dan tanpa sengaja mencocokkan semua baris.
- **L274–280 — `page_params()`.** Bagian line 274 sampai 280 mendefinisikan `page_params(int $defaultLimit=10): array` yang fungsinya mengambil nomor halaman & jumlah per halaman dari `$_GET`. Mekanisme: `$page = max(1, (int)($_GET['page'] ?? 1))`; `$limit = min(100, max(1, $limit))` — dibatasi 1..100 dengan default 10 agar pengguna tak bisa meminta sejuta baris sekaligus. Nantinya dipakai `paginate()`.
- **L283–305 — `final class Where`.** Bagian line 283 sampai 305 mendefinisikan kelas `Where` yang fungsinya **membangun klausa WHERE ber-bind** secara aman. Sintaks `private array $parts = []; public array $params = []; private int $i = 0;` menyimpan potongan kondisi dan nilai. Mekanisme `add()` (L290–299): untuk setiap nilai di `$vals`, ia menamai placeholder (`w1`, `w2`, …), mengganti satu tanda `?` pertama di SQL menjadi `:w<n>` (`preg_replace('/\?/', ':' . $name, $sql, 1)`), dan menyimpan nilainya di `$params[$name]` — jadi nilai **tak pernah** masuk string SQL. Metode `sql()` (L301–304) menggabungkan semua potongan dengan `AND`, atau `'TRUE'` bila kosong. Nantinya parse filter (status, kategori, pencarian) dibangun lewat `Where` lalu dikirim ke `paginate`.
- **L307–320 — `paginate()`.** Bagian line 307 sampai 320 mendefinisikan `paginate($cols, $from, Where $w, $order, $defaultLimit=10): array` yang fungsinya menjalankan **query daftar ber-halaman** dan menyertakan total. Mekanisme: `page_params()` untuk `[page, limit]`; `$total = db_val("SELECT COUNT(*) FROM $from WHERE $where", $w->params)` menghitung total baris **dengan WHERE yang sama**; lalu `db_all("SELECT $cols FROM $from WHERE $where ORDER BY $order LIMIT $limit OFFSET ...", $w->params)` mengembalikan baris halaman ini (`OFFSET = (page-1)*limit`). Hasilnya `['rows'=>..., 'meta'=>['total','page','limit','totalHalaman']]` dengan `totalHalaman = ceil(total/limit)`. Nantinya keluaran ini langsung dimakan `list_out`.
- **L322–336 — `filter_rentang()`.** Bagian line 322 sampai 336 mendefinisikan `filter_rentang(Where $w, string $colMulai, string $colSelesai): void` yang fungsinya menambahkan filter **irisan rentang tanggal**. Mekanisme: ambil `dari` & `sampai` via `qs_date`; bila `dari > sampai` → `fail(422,'VALIDASI_GAGAL','Rentang tanggal tidak valid',...)`; bila ada `sampai` tambahkan `"$colMulai <= CAST(? AS date)"`, bila ada `dari` tambahkan `"$colSelesai >= CAST(? AS date)"` — logika irisan dua rentang. Nantinya dipakai menyaring peminjaman yang beririsan dengan periode yang diminta.

**Telusur Baris (Kelompok (d) — Galat PostgreSQL → HTTP)**

- **L341–344 — `pg_state()`.** Bagian line 341 sampai 344 mendefinisikan `pg_state(PDOException $e): string` yang fungsinya mengambil **SQLSTATE** dari galat PostgreSQL. Mekanisme: `$e->errorInfo[0] ?? ''` — elemen pertama `errorInfo` adalah kode SQLSTATE (mis. `P0001`). Nantinya kode ini yang diswitch di `map_pg_error`.
- **L346–352 — `pg_message()`.** Bagian line 346 sampai 352 mendefinisikan `pg_message(PDOException $e): string` yang fungsinya mengambil **pesan bersih** dari `RAISE EXCEPTION`. Mekanisme: ambil `$e->errorInfo[2]` (atau `getMessage()`), `explode("\n",$m)[0]` mengambil baris pertama saja (membuang `CONTEXT`/detail), lalu `preg_replace('/^ERROR:\s*/','',...)` + `trim` membuang awalan `ERROR:`. Nantinya pesan ini diteruskan apa adanya ke FE sebagai pesan `ATURAN_BISNIS`.
- **L354–375 — `map_pg_error()` (penerjemah galat DB → HTTP).** Bagian line 354 sampai 375 mendefinisikan `map_pg_error(PDOException $e): never` yang fungsinya **memetakan** SQLSTATE PostgreSQL menjadi status HTTP + kode aplikasi. Sintaks `switch (pg_state($e))` memilih cabang berdasarkan SQLSTATE. Mekanisme tiap cabang:
  - `P0001` → **422** `ATURAN_BISNIS` dengan pesan `pg_message($e)` — ini kode bawaan `RAISE EXCEPTION`; menyampaikan aturan bisnis dari trigger/SP ke FE.
  - `23505` → **409** `DATA_SUDAH_ADA` (pelanggaran UNIQUE).
  - `23503` → **409** `RELASI_TERPAKAI` (pelanggaran FOREIGN KEY: data masih dirujuk / rujukan tak ada).
  - `23514` (CHECK), `23502` (NOT NULL), `22001` (string terlalu panjang), `22P02` (format input salah), `22007`/`22008` (format/tanggal salah), `22003` (numeric out of range) → **422** `VALIDASI_GAGAL`.
  - `default` → `error_log('[DB] '.$e->getMessage())` + **500** `GALAT_SERVER` (galat tak terduga, detail disembunyikan dari klien).
  Nantinya fungsi ini dipanggil oleh `set_exception_handler` di `index.php` dan inilah yang membuat "aturan bisnis hidup di DB" terasa mulus bagi FE.

**Telusur Baris (Kelompok (e) — Jaringan & rate-limit)**

- **L380–383 — `client_ip()`.** Bagian line 380 sampai 383 mendefinisikan `client_ip(): string` yang fungsinya mengambil alamat IP klien dari `$_SERVER['REMOTE_ADDR']` (default `0.0.0.0`). Nantinya dipakai sebagai bagian kunci rate-limit login dan dikirim ke Turnstile (`remoteip`).
- **L385–405 — `http_request()` (klien HTTP ringkas).** Bagian line 385 sampai 405 mendefinisikan `http_request($method,$url,$headers=[],$body=null): array` yang fungsinya melakukan panggilan HTTP keluar (dipakai Turnstile & Supabase Storage). Mekanisme: bila ekstensi curl tak ada → `fail(500,'KONFIGURASI_SALAH',...)`; `curl_init($url)` lalu set opsi: `CURLOPT_CUSTOMREQUEST => $method`, `CURLOPT_RETURNTRANSFER => true` (hasil dikembalikan, bukan dicetak), `CURLOPT_TIMEOUT => 15` (batas 15 detik), `CURLOPT_HTTPHEADER => $headers`; bila ada `$body` diset `CURLOPT_POSTFIELDS`. Setelah `curl_exec`, ambil status via `curl_getinfo($ch, CURLINFO_HTTP_CODE)`, tutup handle, dan kembalikan `[status, isi]`. Nantinya modul lain cukup memakai bentuk ini untuk bicara ke layanan luar.
- **L407–410 — `rl_file()`.** Bagian line 407 sampai 410 mendefinisikan `rl_file(string $key): string` yang fungsinya menentukan **nama berkas** untuk menyimpan riwayat percobaan rate-limit. Mekanisme: `sys_get_temp_dir() . '/pinjemdulu_rl_' . hash('sha256', $key)` — folder temp OS + hash dari kunci (mis. `login:IP`) sehingga aman sebagai nama file. Nantinya dipakai `rl_read`/`rl_hit`/`rl_reset`.
- **L412–418 — `rl_read()`.** Bagian line 412 sampai 418 mendefinisikan `rl_read(string $key, int $window): array` yang fungsinya membaca daftar waktu percobaan **dalam jendela `$window` detik terakhir**. Mekanisme: baca berkas (`json_decode`), lalu `array_filter(..., fn($t) => is_int($t) && $t > $now - $window)` menyaring hanya stempel waktu yang masih relevan. Nantinya inilah dasar perhitungan pembatasan percobaan.
- **L420–426 — `rl_check()`.** Bagian line 420 sampai 426 mendefinisikan `rl_check(string $key, int $max, int $window): void` yang fungsinya **menolak** percobaan yang sudah kelewat batas. Mekanisme: bila `count(rl_read($key,$window)) >= $max` → `fail(429,'TERLALU_BANYAK_PERCOBAAN','Terlalu banyak percobaan...')`. Nantinya dipanggil **sebelum** memproses login/lupa-password.
- **L428–433 — `rl_hit()`.** Bagian line 428 sampai 433 mendefinisikan `rl_hit(string $key, int $window): void` yang fungsinya **mencatat** satu percobaan. Mekanisme: baca daftar via `rl_read`, `$d[] = time()`, lalu `file_put_contents(rl_file($key), json_encode($d), LOCK_EX)` — flag `LOCK_EX` mencegah dua request menulis bersamaan dan merusak berkas. Nantinya dipanggil setiap percobaan (berhasil maupun gagal).
- **L435–438 — `rl_reset()`.** Bagian line 435 sampai 438 mendefinisikan `rl_reset(string $key): void` yang fungsinya **menghapus** riwayat percobaan. Mekanisme: `@unlink(rl_file($key))`. Nantinya dipanggil setelah login sukses agar pengguna sah tidak "terkunci" oleh percobaan sebelumnya.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — perkakas bersama handler.
2. **Fungsi** — galat/validasi/paginasi yang konsisten + penerjemah galat DB + rate-limit.
3. **Cara kerja** — fungsi murni; `Where` membangun SQL ber-bind; `map_pg_error` switch SQLSTATE.
4. **Cara pakai** — `f_*` + `validasi_selesai`, `Where`+`paginate`, `list_out`, `fail`.
5. **Alur** — handler → `body()/qs*()` → `f_*` → `validasi_selesai` → DB → `list_out`/`json_out`; galat DB → `map_pg_error`.
6. **Kaitan** — dipakai semua handler; bergantung `db`/`storage`.
7. **Mengapa** — tanpa framework, helper terpusat mencegah duplikasi & ketidakkonsistenan; menegakkan "aturan bisnis di DB".

---

## 6. `src/auth.php` — Token, Identitas, Guard (255 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/auth.php` |
| Jumlah baris | 255 |
| Peran | Terbit/verifikasi token HS256, identitas, guard peran, captcha |
| Bergantung pada | `db.php`, `helpers.php`, `storage.php` |
| Dipakai oleh | `index.php` (guard), hampir semua handler (identitas) |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L9–23 | `b64u_enc` / `b64u_dec` (base64url) |
| L25–32 | `now_epoch()` (waktu dari DB) |
| L34–37 | `token_sign()` (HMAC-SHA256) |
| L39–56 | `token_make()` |
| L58–83 | `token_parse()` |
| L88–106 | `load_organisasi_list()` |
| L108–140 | `load_user()` |
| L142–158 | `user_payload()` |
| L160–171 | `bearer_token()` |
| L173–198 | `me()` |
| L200–210 | `require_login()` |
| L212–219 | `require_pj()` |
| L221–228 | `require_peminjam()` |
| L233–255 | `captcha_verify()` |

**Telusur Baris**

- **L9–23 — base64url (`b64u_enc`/`b64u_dec`).** Bagian line 9 sampai 23 mendefinisikan dua fungsi yang fungsinya mengubah string ke/dari **base64url** (base64 yang aman dipakai di URL/token). Mekanisme `b64u_enc` (L9–12): `base64_encode($s)` lalu `strtr(..., '+/', '-_')` mengganti `+`→`-` dan `/`→`_`, dan `rtrim(..., '=')` membuang padding `=`. `b64u_dec` (L14–23) kebalikannya: `strtr($s,'-_','+/')` mengembalikan alfabet, menambahkan padding `=` sesuai `strlen($s) % 4`, lalu `base64_decode($s, true)` (mode ketat; gagal → `''`). Nantinya JWT `header.payload.signature` dimuat dalam bentuk base64url ini.
- **L25–32 — `now_epoch()`.** Bagian line 25 sampai 32 mendefinisikan `now_epoch(bool $fresh=false): int` yang fungsinya mengambil waktu epoch (detik) **dari basis data** agar sejalan dengan trigger/SP. Mekanisme: `static $n` menyimpan nilai; bila `$fresh` atau belum pernah diambil, jalankan `db_val('SELECT floor(extract(epoch FROM now()))::bigint')`. Nantinya `$fresh=true` dipakai `token_make` agar jam `iat` tidak "kalah" dari `updated_at` pada pergantian detik.
- **L34–37 — `token_sign()`.** Bagian line 34 sampai 37 mendefinisikan `token_sign(string $data): string` yang fungsinya menghitung **tanda tangan** JWT. Mekanisme: `hash_hmac('sha256', $data, env('TOKEN_SECRET'), true)` menghasilkan HMAC-SHA256 biner, dibungkus `b64u_enc`. Nantinya tanda tangan inilah yang diverifikasi `token_parse` untuk memastikan token tidak dipalsukan.
- **L39–56 — `token_make()`.** Bagian line 39 sampai 56 mendefinisikan `token_make(string $nim, int $idOrganisasi): array` yang fungsinya **menerbitkan** token saat login. Mekanisme: **L42** `$ttl = max(1,(int)env('TOKEN_TTL_HOURS','8')) * 3600` (default 8 jam); **L44** `$now = now_epoch(true)` (waktu segar dari DB); **L45** header `{alg:'HS256', typ:'JWT'}` dalam base64url; **L46–51** payload **ringkas** `{sub:nim, org:idOrganisasi, iat, exp}` — sengaja **tidak** menyimpan peran karena peran selalu diambil ulang dari DB; **L52–55** menyusun token `"$head.$pay." . token_sign("$head.$pay")` dan `expiresAt` dalam format ISO (`date('c', ...)`). Nantinya FE menyimpan `token` dan memakainya di header `Authorization: Bearer`.
- **L58–83 — `token_parse()`.** Bagian line 58 sampai 83 mendefinisikan `token_parse(string $token): ?array` yang fungsinya **memverifikasi** token dan mengembalikan payload-nya, atau `null` bila tidak sah. Mekanisme: **L61–64** wajib tepat 3 bagian (`count($parts)!==3 → null`); **L66** `hash_equals(token_sign("$h.$p"), $s)` membandingkan tanda tangan dengan **perbandingan konstan-waktu** (mencegah serangan berbasis waktu); **L69** decode payload base64url; **L70–78** memastikan `sub/org/iat/exp` ada, `sub` string, `org` int ≥ 1; **L79–81** menolak bila `exp < now_epoch()` (kedaluwarsa). Nantinya payload inilah yang dipakai `me()` untuk memuat pengguna.
- **L88–106 — `load_organisasi_list()`.** Bagian line 88 sampai 106 mendefinisikan `load_organisasi_list(string $nim): array` yang fungsinya mengambil **semua keanggotaan OKI aktif** milik seorang NIM. Mekanisme: query JOIN `anggota_organisasi` + `organisasi` dengan `WHERE ao.nim=:nim AND ao.status_aktif ORDER BY (ao.role='Penanggung Jawab') DESC, ao.id_anggota` (OKI tempat ia PJ tampil lebih dulu); hasil dipetakan ke `{idOrganisasi, nama, singkatan, logoUrl (via storage_url), role, isPj}`. Nantinya daftar ini dipakai FE untuk pemilih OKI (multi-OKI).
- **L108–140 — `load_user()`.** Bagian line 108 sampai 140 mendefinisikan `load_user(string $nim, ?int $idOrg=null): ?array` yang fungsinya memuat **identitas lengkap pengguna** pada konteks OKI tertentu. Mekanisme: **L110–119** SQL dasar JOIN `anggota_organisasi`+`pengguna`+`organisasi`, dan **L113–116** menghitung `diubah_epoch = GREATEST(epoch(u.updated_at), epoch(ao.updated_at))` — yaitu **kapan terakhir** data akun **atau** keanggotaan OKI ini berubah; **L120–132** bila `$idOrg === null` pilih keanggotaan dengan prioritas PJ lalu `LIMIT 1`, bila ada `$idOrg` pilih OKI spesifik itu; **L133–138** bila ketemu, cast `id_organisasi` ke int, `status_akun` ke bool, hitung `is_pj`, dan lampirkan `organisasi_list`. Nantinya `diubah_epoch` inilah kunci invalidasi token di `me()`.
- **L142–158 — `user_payload()`.** Bagian line 142 sampai 158 mendefinisikan `user_payload(array $u): array` yang fungsinya menyusun **bentuk respons aman untuk FE**. Mekanisme: mengembalikan hanya field yang perlu (`nim`, `namaPengguna`, `noWhatsapp`, `role`, `isPj`, `idOrganisasi`, `organisasi:{nama,singkatan,logoUrl}`, `organisasiList`) — **tanpa** kolom internal sensitif. `logo_path` diubah jadi `logoUrl` via `storage_url`. Nantinya endpoint `/api/me` memakai bentuk ini.
- **L160–171 — `bearer_token()`.** Bagian line 160 sampai 171 mendefinisikan `bearer_token(): ?string` yang fungsinya mengambil token dari header `Authorization`. Mekanisme: baca `$_SERVER['HTTP_AUTHORIZATION']`, fallback `REDIRECT_HTTP_AUTHORIZATION` (kadang ditulis server dari `.htaccess`); bila masih kosong dan `getallheaders()` tersedia, telusuri header mencari `authorization` (case-insensitive); lalu `preg_match('/^Bearer\s+(\S+)$/i', $h, $m)` mengambil tokennya. Nantinya `me()` memakai fungsi ini.
- **L173–198 — `me()` (pengguna aktif saat ini).** Bagian line 173 sampai 198 mendefinisikan `me(): ?array` yang fungsinya mengembalikan data pengguna dari token, atau `null`. Mekanisme **memoized**: **L176–180** `static $cache` agar identitas dihitung sekali per request; **L181–184** `bearer_token()`; **L185–188** `token_parse()`; **L189–192** `load_user($pay['sub'], $pay['org'])`; **L193–196** **invalidasi berbasis waktu** — bila `iat` token **lebih kecil** dari `diubah_epoch` pengguna, kembalikan `null` (token yang diterbitkan sebelum perubahan data akun/keanggotaan otomatis gugur). Nantinya inilah satu-satunya sumber identitas bagi guard dan handler.
- **L200–210 — `require_login()`.** Bagian line 200 sampai 210 mendefinisikan `require_login(): array` yang fungsinya memastikan pemanggil sudah login & akunnya aktif. Mekanisme: `me()` null → `fail(401,'TIDAK_TERAUTENTIKASI',...)`; bila `!$u['status_akun']` → `fail(403,'AKUN_NONAKTIF',...)`; selain itu kembalikan `$u`. Nantinya dipakai untuk semua rute ber-akses `user`.
- **L212–219 — `require_pj()`.** Bagian line 212 sampai 219 mendefinisikan `require_pj(): array` yang fungsinya membatasi akses ke Penanggung Jawab. Mekanisme: panggil `require_login()` lebih dulu, lalu bila `!$u['is_pj']` → `fail(403,'BUKAN_PJ',...)`. Nantinya dipakai semua rute area PJ.
- **L221–228 — `require_peminjam()`.** Bagian line 221 sampai 228 mendefinisikan `require_peminjam(): array` yang fungsinya membatasi akses ke **bukan** PJ. Mekanisme: `require_login()` dulu, lalu bila `$u['is_pj']` → `fail(403,'HANYA_PEMINJAM',...)`. Nantinya dipakai rute pengajuan PJ.
- **L233–255 — `captcha_verify()` (verifikasi Cloudflare Turnstile).** Bagian line 233 sampai 255 mendefinisikan `captcha_verify(mixed $token): void` yang fungsinya memverifikasi token captcha dari FE. Mekanisme berurutan: **L235–237** bila `CAPTCHA_MODE=off` → `return` (lewati, hanya untuk dev); **L238–240** bila token kosong/ bukan string → `fail(422,'CAPTCHA_WAJIB',...)`; **L241–244** bila `TURNSTILE_SECRET` kosong → `fail(500,'KONFIGURASI_SALAH',...)`; **L245–250** `http_request('POST','https://challenges.cloudflare.com/turnstile/v0/siteverify', [...], http_build_query(['secret'=>...,'response'=>$token,'remoteip'=>client_ip()]))` mengirim token ke Cloudflare; **L251–254** bila status ≠ 200 atau `success` bukan `true` → `fail(422,'CAPTCHA_GAGAL',...)`. Nantinya dipanggil pada login/lupa-password sebagai benteng anti-bot.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — pos pemeriksaan auth.
2. **Fungsi** — token HS256, identitas dari DB, guard peran, captcha.
3. **Cara kerja** — payload minimal; verifikasi tanda tangan; peran selalu dari DB; invalidasi via `iat` vs `diubah_epoch`.
4. **Cara pakai** — login → `token_make`; guard dipanggil `index.php`; handler pakai `me()`.
5. **Alur** — request → guard → `me()` → `bearer_token` → `token_parse` → `load_user` → cek.
6. **Kaitan** — dipakai front controller + semua handler; bergantung db/helpers/storage.
7. **Mengapa** — JWT sendiri (tanpa lib), peran dari DB (aman), guard terpisah dari handler, captcha anti-bot.

---

## 7. `src/storage.php` — Penyimpanan Berkas (171 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/storage.php` |
| Jumlah baris | 171 |
| Peran | Validasi unggah, simpan/hapus, dan URL berkas (local/supabase) |
| Bergantung pada | `helpers.php` (`http_request`), `env` |
| Dipakai oleh | Handler ber-unggahan, `helpers::urlize`, `auth::load_user` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L10–12 | Konstanta (ukuran maks, MIME) |
| L14–17 | `storage_driver()` |
| L19–22 | `storage_is_public()` |
| L24–29 | `storage_bucket()` |
| L31–35 | `supabase_headers()` |
| L37–44 | `supabase_url()` |
| L46–78 | `upload_validasi()` |
| L80–106 | `storage_put()` |
| L108–131 | `storage_delete()` |
| L133–136 | `file_sig()` |
| L138–171 | `storage_url()` |

**Telusur Baris**

- **L10–12 — Konstanta batas unggah & MIME.** Bagian line 10 sampai 12 menggunakan syntax `const` yang di sini berfungsi menetapkan aturan unggah global. `UPLOAD_MAKS_BYTE = 2 * 1024 * 1024` (2 MB) adalah batas ukuran berkas. `MIME_GAMBAR` = peta `['image/jpeg'=>'jpg','image/png'=>'png']` dan `MIME_LAMPIRAN` menambah `'application/pdf'=>'pdf'`. Fungsinya: memetakan MIME yang diizinkan ke ekstensi yang akan dipakai saat menyimpan — sekaligus jadi daftar putih (whitelist) tipe berkas. Nantinya `upload_validasi` memakai daftar ini untuk menolak tipe liar dan menentukan ekstensi.
- **L14–17 — `storage_driver()`.** Bagian line 14 sampai 17 mendefinisikan `storage_driver(): string` yang fungsinya menentukan driver penyimpanan aktif. Mekanisme: `env('STORAGE_DRIVER','local') === 'supabase' ? 'supabase' : 'local'` — hanya nilai `supabase` yang diterima, selebihnya `local`. Nantinya fungsi ini menjadi percabangan di `storage_put`/`storage_delete`/`storage_url`.
- **L19–22 — `storage_is_public()`.** Bagian line 19 sampai 22 mendefinisikan `storage_is_public(string $path): bool` yang fungsinya menentukan apakah sebuah berkas termasuk **bucket publik**. Mekanisme: `str_starts_with($path,'inventaris/') || str_starts_with($path,'organisasi/')`. Nantinya foto barang & logo OKI (publik) mendapat URL tetap, sedangkan foto pengambilan/kondisi & surat PJ (privat) mendapat URL bertanda tangan.
- **L24–29 — `storage_bucket()`.** Bagian line 24 sampai 29 mendefinisikan `storage_bucket(string $path): string` yang fungsinya memilih nama bucket Supabase. Mekanisme: bila `storage_is_public($path)` → `env('STORAGE_BUCKET_PUBLIK','pinjemdulu-publik')`, selain itu → `env('STORAGE_BUCKET_PRIVAT','pinjemdulu-privat')`. Nantinya dipakai saat menyusun URL object/sign.
- **L31–35 — `supabase_headers()`.** Bagian line 31 sampai 35 mendefinisikan `supabase_headers(array $extra=[]): array` yang fungsinya menyusun header otentikasi Supabase. Mekanisme: ambil `SUPABASE_SERVICE_KEY`, kembalikan `array_merge(["Authorization: Bearer $key", "apikey: $key"], $extra)`. Nantinya header ini dipakai semua panggilan `http_request` ke Supabase Storage. Catatan penting: `service_role key` **tidak boleh** bocor ke FE.
- **L37–44 — `supabase_url()`.** Bagian line 37 sampai 44 mendefinisikan `supabase_url(): string` yang fungsinya mengambil & memvalidasi URL proyek Supabase. Mekanisme: `rtrim(env('SUPABASE_URL',''), '/')`; bila kosong **atau** `SUPABASE_SERVICE_KEY` kosong → `fail(500,'KONFIGURASI_SALAH',...)`. Nantinya ini gagal-cepat saat driver `supabase` dipakai tanpa konfigurasi lengkap.
- **L46–78 — `upload_validasi()` (validasi berkas multipart).** Bagian line 46 sampai 78 mendefinisikan `upload_validasi(string $field, array $mimeBoleh, bool $required, array &$err, string $label): ?array` yang fungsinya memeriksa berkas yang diunggah sebelum disimpan. Mekanisme berurutan: **L54–59** bila `$_FILES[$field]` tidak ada atau `error === UPLOAD_ERR_NO_FILE` → bila wajib, isi `$err` dan kembalikan `null`; **L60–63** bila error `INI_SIZE`/`FORM_SIZE` → "$label maksimal 2 MB"; **L64–67** bila `error !== UPLOAD_ERR_OK` atau `!is_uploaded_file(tmp_name)` → "$label gagal diunggah"; **L68–71** bila `size > UPLOAD_MAKS_BYTE` → "maksimal 2 MB"; **L72** `(new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name'])` mendeteksi MIME **nyata** dari isi berkas (bukan dari nama/klaim klien); **L73–76** bila MIME tak ada di daftar putih → tolak dengan daftar format yang sah; **L77** kembalikan `{tmp, ext, mime}`. Nantinya hasil ini dipakai `storage_put`. Poin keamanan: memakai MIME nyata mencegah berkas `.php` menyamar sebagai gambar.
- **L80–106 — `storage_put()` (menyimpan berkas).** Bagian line 80 sampai 106 mendefinisikan `storage_put(string $folder, array $file): string` yang fungsinya menyimpan berkas dan mengembalikan **path relatif**-nya (yang nantinya disimpan di DB). Mekanisme: **L83** `$path = trim($folder,'/').'/'.bin2hex(random_bytes(12)).'.'.$file['ext']` — nama acak 12 byte hex mencegah tabrakan & menutupi nama asli; **L84–97** bila driver `supabase`: susun URL `/storage/v1/object/<bucket>/<path>` dan `http_request('POST', ..., supabase_headers(['Content-Type: '.$file['mime'], 'x-upsert: false']), file_get_contents(tmp))`; status bukan 200/201 → `fail(502,'STORAGE_GAGAL',...)`; **L98–105** bila driver `local`: `mkdir(dirname($full), 0775, true)` membuat folder bila perlu lalu `move_uploaded_file`; gagal → 500 `STORAGE_GAGAL`. Nantinya handler menyimpan path ini ke kolom DB, dan `storage_url` mengubahnya menjadi URL saat dibaca.
- **L108–131 — `storage_delete()` (menghapus berkas, best-effort).** Bagian line 108 sampai 131 mendefinisikan `storage_delete(?string $path): void` yang fungsinya menghapus berkas tanpa menggagalkan alur utama. Mekanisme: **L111–113** bila `$path` kosong → `return`; **L114–124** driver `supabase`: `http_request('DELETE', ...)`, kegagalan hanya `error_log`; **L126–130** driver `local`: `realpath` path & root lalu **hanya** meng-`unlink` bila `str_starts_with($full, $root . DIRECTORY_SEPARATOR)` — pemeriksaan penting agar tak bisa dihapus berkas di luar folder unggahan (mencegah path traversal, mis. `../../.env`). Nantinya dipakai saat memperbarui/menghapus data ber-berkas dan oleh `bersihkan_jika_gagal`.
- **L133–136 — `file_sig()`.** Bagian line 133 sampai 136 mendefinisikan `file_sig(string $path, int $exp): string` yang fungsinya membuat **tanda tangan** untuk URL berkas driver local. Mekanisme: `hash_hmac('sha256', "$path|$exp", env('TOKEN_SECRET'))`. Nantinya server memverifikasi pasangan `path|exp` ini agar URL berkas local (mis. foto privat) tidak bisa diakses tanpa tanda tangan yang sah & berlaku sampai `exp`.
- **L138–171 — `storage_url()` (membuat URL siap pakai).** Bagian line 138 sampai 171 mendefinisikan `storage_url(?string $path): ?string` yang fungsinya mengubah **path** menjadi URL yang bisa langsung dipakai FE, atau `null` bila tak ada berkas. Mekanisme: **L141–147** `static $cache` + `isset` meng-cache hasil per path (agar tak menghitung ulang); **L148–153** driver `local`: `$exp = time() + 3600` (berlaku 1 jam), susun `"$base/api/berkas/<path>?exp=$exp&sig=" . file_sig($path,$exp)`; **L154–158** driver `supabase` & berkas publik: kembalikan URL object publik `.../object/public/<bucket>/<enc>`; **L159–170** supabase & berkas privat: `POST /object/sign/<bucket>/<enc>` dengan body `{"expiresIn":3600}` untuk meminta **signed URL**; bila gagal → log + `null`, jika sukses tempelkan `signedURL` ke base. Nantinya `urlize()` dan `load_user()` memanggil ini agar FE menerima URL foto/logo yang benar sesuai konfigurasi.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — gudang berkas.
2. **Fungsi** — validasi/simpan/hapus/URL berkas; DB hanya simpan PATH.
3. **Cara kerja** — pilih driver; aturan bucket publik vs privat; tanda tangan URL.
4. **Cara pakai** — `upload_validasi` → `storage_put` → `storage_url`.
5. **Alur** — unggah → simpan → DB simpan PATH → saat baca, PATH → URL.
6. **Kaitan** — dipakai handler ber-unggahan; `urlize`/`load_user` memanggil `storage_url`.
7. **Mengapa** — pisah blob dari DB; driver abstrak (dev/prod); foto sensitif via signed URL.

---

## 8. `src/routes.php` — Peta Jalan (93 baris, 66 rute)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/routes.php` |
| Jumlah baris | 93 |
| Peran | Tabel deklaratif: `[method, pola, handler, akses]` |
| Bergantung pada | — (data) |
| Dipakai oleh | `public/index.php` |

**Peta Bagian**

| Baris | Kelompok | Jumlah |
| :--- | :--- | :--- |
| L4–8 | Header + aturan penulisan | — |
| L10–16 | Publik | 6 |
| L18–28 | Akun & referensi (semua role) | 10 |
| L30–37 | Katalog & pengajuan peminjaman | 7 |
| L39–45 | Pengajuan Saya | 6 |
| L47–50 | Pengajuan PJ (khusus Peminjam) | 3 |
| L52–92 | Area PJ (kelola*) | 34 |
| **Total** | | **66** |

**Telusur Baris**

- **L4–8 — Header dan aturan penulisan.** Bagian line 4 sampai 8 menggunakan komentar blok yang di sini berfungsi **mendokumentasikan format tabel rute**: `[METHOD, pola URL, nama fungsi handler, akses]`, dengan `akses ∈ public | user | peminjam | pj`. Fungsinya menjelaskan makna kolom keempat agar pembaca tahu bahwa `public` tanpa guard, `user` cukup login, `peminjam` hanya non-PJ, dan `pj` hanya Penanggung Jawab. Baris `Rute yang lebih spesifik harus ditulis lebih dulu` adalah **aturan penting**: karena `index.php` menguji rute secara berurutan (L58) dan berhenti pada yang pertama cocok, rute umum harus berada **setelah** rute khusus. Nantinya urutan ini yang menjamin `inventaris/{id}/kalender` tidak "tercuri" oleh `inventaris/{id}`.
- **L10–16 — Rute Publik.** Bagian line 10 sampai 16 mendaftarkan 6 endpoint yang bisa diakses **tanpa login** (`akses 'public'`). Fungsinya: `GET /api/health` (cek kesehatan server), `POST /api/login`, `POST /api/lupa-password`, `GET /api/reset-password/cek` (validasi token reset), `POST /api/reset-password`, dan `GET /api/berkas/{path}` (menyajikan berkas). Nantinya `{path}` ditangkap sebagai grup bernama oleh regex di `index.php` untuk keperluan URL bertanda tangan berkas local.
- **L18–28 — Rute akun & referensi (akses `user`).** Bagian line 18 sampai 28 mendaftarkan 10 endpoint yang butuh login tapi berlaku untuk semua peran. Fungsinya mencakup identitas (`GET /api/me`), pindah OKI (`POST /api/auth/switch-oki`), ganti password/nama/whatsapp, dan data referensi (`/api/organisasi`, `/api/kategori`, `/api/badge`). **Catatan kompatibilitas penting**: `POST /api/cek-password` (L21) dan `POST /api/check-password` (L22) **sama-sama memetakan ke `h_cek_password`** — sengaja disediakan dua ejaan agar FE versi lama/baru tetap jalan. Nantinya `switch-oki` ini yang mendukung multi-OKI (mengganti `org` di token).
- **L30–37 — Katalog & pengajuan peminjaman (akses `user`).** Bagian line 30 sampai 37 mendaftarkan 7 endpoint katalog & pengajuan. **Perhatikan urutan penulisan**: `GET /api/inventaris` (daftar) dulu; lalu `inventaris/{id}/kalender` (L32) **dan** `inventaris/{id}/cek` (L33) ditulis **sebelum** `inventaris/{id}` (L34) — bila tidak, pola `{id}` akan lebih dulu cocok dan menelan sub-path `/kalender` & `/cek`. Setelahnya `POST /api/peminjaman/batch` (L35, ajukan banyak barang) ditulis **sebelum** `POST /api/peminjaman` (L36) karena alasan yang sama (`batch` harus dipetakan ke handler berbeda), lalu `GET /api/dashboard`. Mekanisme: aturan "spesifik lebih dulu" (L8) diterapkan nyata di sini.
- **L39–45 — Pengajuan Saya (akses `user`).** Bagian line 39 sampai 45 mendaftarkan 6 endpoint untuk daftar/detail & aksi milik peminjam sendiri. Fungsinya: daftar & detail peminjaman (`/api/pengajuan-saya/peminjaman...`), aksi `POST .../peminjaman/{id}/pengembalian` (L41, ajukan pengembalian), daftar & detail pengembalian, dan `POST .../pengembalian/{id}/ajukan-ulang` (L44, ajukan ulang setelah ditolak). Nantinya handler memverifikasi bahwa data itu benar milik peminjam bersangkutan pada OKI aktif.
- **L47–50 — Pengajuan PJ (akses `peminjam`).** Bagian line 47 sampai 50 mendaftarkan 3 endpoint list/buat/detail pengajuan PJ. Fungsinya: peminjaman khusus yang diajukan **oleh Penanggung Jawab** lewat peran peminjam; karena itu `akses 'peminjam'` (bukan `pj`) memakai `require_peminjam()`, yang berarti **hanya role non-PJ** yang boleh (sesuai desain "PJ yang meminjam memakai jalur peminjam"). Nantinya ini memisahkan jalur pengajuan PJ dari jalur peminjaman mahasiswa biasa.
- **L52–92 — Area PJ (akses `pj`).** Bagian line 52 sampai 92 mendaftarkan 34 endpoint yang hanya boleh diakses Penanggung Jawab. Fungsinya tersusun per domain: `GET /api/dashboard-pj` (L53); **CRUD inventaris** (L55–60) — perhatikan **L58 `PUT /api/kelola-inventaris/{id}`** dan **L59 `POST /api/kelola-inventaris/{id}`** sama-sama memetakan ke `h_ki_ubah`; yang `POST` disediakan khusus **unggahan multipart**, sebab PHP **tidak** mem-parse body `PUT` menjadi `$_POST`/`$_FILES`. Lalu CRUD kategori (L62–65); kelola peminjaman termasuk aksi `setujui`/`tolak`/`pengambilan` (L67–71); kelola pengembalian `setujui`/`tolak` (L73–76); kelola pengajuan PJ (L78–81); dan kelola pengguna (L83–92) termasuk `request-password` (L83–86, proses lupa password) serta `GET /api/kelola-pengguna/{nim}/cek` (L89, cek NIM tersedia) yang ditulis **sebelum** `GET /api/kelola-pengguna/{nim}` (L91). Mekanisme: seluruh baris ini membuat area PJ terpusat & mudah diaudit — cukup membaca kolom keempat untuk tahu mana yang `pj`.

**Cara pakai.** Menambah endpoint = satu baris di sini + fungsi `h_*` di handler terkait. Tak perlu mengubah `index.php`.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — tabel rute.
2. **Fungsi** — satu sumber kebenaran "URL+method → handler + akses".
3. **Cara kerja** — dibaca `index.php`; pola → regex; urutan penting.
4. **Cara pakai** — tambah baris; pastikan handler `h_*` benar-benar ada.
5. **Alur** — `index.php` → loop → guard → handler.
6. **Kaitan** — menghubungkan front controller & handler.
7. **Mengapa** — deklaratif; mudah diaudit (mana `public`, mana `pj`).

---

## 9. `src/handlers/_util.php` — Perkakas Bersama Handler (107 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/src/handlers/_util.php` |
| Jumlah baris | 107 |
| Peran | Fungsi bantu yang dipakai lintas handler |
| Bergantung pada | `helpers.php`, `storage.php` |
| Dipakai oleh | Semua handler |

**Peta Bagian**

| Baris | Fungsi |
| :--- | :--- |
| L9–16 | `ambil_atau_404()` |
| L19–25 | `urlkan()` |
| L28–43 | `qs_enum_multi()` |
| L46–50 | `pg_array()` |
| L53–70 | `filter_cari()` |
| L76–86 | `bersihkan_jika_gagal()` |
| L89–97 | `f_nim()` |
| L100–107 | `wa_internasional()` |

**Telusur Baris**

- **L9–16 — `ambil_atau_404()`.** Bagian line 9 sampai 16 mendefinisikan `ambil_atau_404(string $sql, array $params, string $pesan='Data tidak ditemukan'): array` yang fungsinya mengambil satu baris dan **melempar 404 bila tidak ada**. Mekanisme: `db_one($sql,$params)`; bila hasilnya `null` → `fail(404,'NOT_FOUND',$pesan)`, selain itu kembalikan barisnya. Nantinya dipakai untuk mengecek keberadaan **dan kepemilikan** data (query sudah menyaring OKI aktif), sehingga data milik OKI lain "seolah tidak ada" (bukan 403) — mencegah kebocoran informasi.
- **L19–25 — `urlkan()`.** Bagian line 19 sampai 25 mendefinisikan `urlkan(array $row, array $peta): array` yang fungsinya mengubah **beberapa** kolom path berkas sekaligus menjadi URL. Mekanisme: `foreach ($peta as $path => $url) { $row = urlize($row, $path, $url); }` — memanggil `urlize` (bagian 5) berulang sesuai peta. Nantinya handler ber-unggahan (inventaris, pengambilan, lampiran) memakai ini agar respons memuat banyak URL sekaligus.
- **L28–43 — `qs_enum_multi()`.** Bagian line 28 sampai 43 mendefinisikan `qs_enum_multi(string $k, array $allowed): array` yang fungsinya membaca filter status **berisi banyak nilai dipisah koma** (mis. `?status=Disetujui,Ditolak`). Mekanisme: `qs($k)`; kosong → `[]`; `explode(',', $v)`, tiap elemen di-`trim`; bila tak ada di `$allowed` → `fail(422,'VALIDASI_GAGAL',...)`; hasil di-`array_values(array_unique(...))`. Nantinya dipakai filter multi-status di daftar kelola.
- **L46–50 — `pg_array()`.** Bagian line 46 sampai 50 mendefinisikan `pg_array(array $vals): string` yang fungsinya membentuk **literal array PostgreSQL** (`{"a","b"}`) dari daftar nilai. Mekanisme: tiap nilai di-escape (`str_replace(['\\','"'], ['\\\\','\\"'], ...)`) lalu dibungkus tanda kutip dan digabung dengan koma di antara kurung kurawal. Nantinya dipakai saat memanggil `sp_*`/`fn_*` yang menerima parameter bertipe array (mis. daftar id barang), aman dari karakter khusus.
- **L53–70 — `filter_cari()`.** Bagian line 53 sampai 70 mendefinisikan `filter_cari(Where $w, array $kolom): void` yang fungsinya menambahkan **pencarian teks bebas** `q` ke banyak kolom. Mekanisme: `qs('q')`; kosong → `return`; bila `mb_strlen($q) > 100` → `fail(422,'VALIDASI_GAGAL','Parameter q terlalu panjang',...)`; `$pola = like_pattern($q)`; lalu untuk tiap kolom tambahkan `"$c ILIKE ?"` ke daftar, dan `$w->add('(' . implode(' OR ', $bagian) . ')', $vals)`. Nantinya hasilnya klausa `(kolom1 ILIKE ? OR kolom2 ILIKE ?)`, aman dari injection karena nilai di-bind.
- **L76–86 — `bersihkan_jika_gagal()`.** Bagian line 76 sampai 86 mendefinisikan `bersihkan_jika_gagal(array $paths, callable $fn): mixed` yang fungsinya menjalankan `$fn` dan **membersihkan berkas** bila langkah berikutnya gagal. Mekanisme: `try { return $fn(); } catch (Throwable $e) { foreach ($paths as $p) storage_delete($p); throw $e; }` — jika blok gagal (mis. simpan ke DB gagal), berkas yang sudah terunggah dihapus lalu galat dilempar ulang. Nantinya ini mencegah **berkas yatim** (tersimpan di storage tapi tak ada barisnya di DB).
- **L89–97 — `f_nim()`.** Bagian line 89 sampai 97 mendefinisikan `f_nim(string $k, array &$err, bool $required=true, string $label='NIM'): ?string` yang fungsinya memvalidasi field NIM. Mekanisme: ambil via `f_str($k,$err,$required,20,$label)`; bila terisi tetapi tak cocok `^[A-Za-z0-9]{3,20}$` → `$err[$k] = "$label hanya boleh huruf dan angka, 3 sampai 20 karakter"`. Nantinya dipakai input pengguna baru di area PJ.
- **L100–107 — `wa_internasional()`.** Bagian line 100 sampai 107 mendefinisikan `wa_internasional(string $no): string` yang fungsinya menormalkan nomor WhatsApp ke format internasional tanpa `+`. Mekanisme: `preg_replace('/\D+/','',$no)` membuang semua non-digit; bila diawali `0` → `'62' . substr($d,1)` (mis. `08123…` → `628123…`); selain itu dikembalikan apa adanya. Nantinya ini menyiapkan nomor untuk tautan `wa.me` agar konsisten.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — perkakas handler.
2. **Fungsi** — pola berulang handler dikumpulkan.
3. **Cara kerja** — fungsi kecil yang membungkus `helpers`/`storage`.
4. **Cara pakai** — `ambil_atau_404`, `urlkan`, `bersihkan_jika_gagal`, dll.
5. **Alur** — handler memanggilnya sebelum/sesudah query DB.
6. **Kaitan** — lapisan antara handler dan `helpers`.
7. **Mengapa** — mencegah duplikasi (kepemilikan 404, pencarian, cleanup berkas).

---

## 10. `.env.example` — Referensi Konfigurasi (37 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `BE/.env.example` |
| Jumlah baris | 37 |
| Peran | Daftar semua kunci `.env` + komentar |
| Dipakai oleh | Developer (salin jadi `.env`) |

**Peta Bagian**

| Baris | Kelompok |
| :--- | :--- |
| L3–10 | Aplikasi (`APP_ENV`, `APP_URL`, `FRONTEND_URL`, `CORS_ALLOW_ORIGIN`) |
| L12–18 | Database (`DB_HOST/PORT/NAME/USER/PASSWORD/SSLMODE`) |
| L20–22 | Token (`TOKEN_SECRET`, `TOKEN_TTL_HOURS`) |
| L24–26 | Captcha (`CAPTCHA_MODE`, `TURNSTILE_SECRET`) |
| L28–37 | Penyimpanan (`STORAGE_DRIVER`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, bucket publik/privat) |

**Telusur Baris**

- **L1 — Aturan komentar.** Bagian line 1 menggunakan komentar yang di sini berfungsi memberi **peringatan penting**: komentar hanya boleh berada di baris sendiri, **jangan** di belakang nilai. Fungsinya: parser `env_load` di `bootstrap.php` (L7–25) membaca seluruh isi baris sebagai nilai, jadi `APP_ENV=local # komentar` akan membuat nilai menjadi `local # komentar`. Nantinya aturan ini mencegah kesalahan konfigurasi paling umum.
- **L3–10 — Kelompok Aplikasi.** Bagian line 3 sampai 10 mendaftarkan variabel tingkat aplikasi. `APP_ENV=local` menandai lingkungan (dipakai cek gagal-cepat captcha); `APP_URL` (L7) dipakai menyusun tautan berkas driver `local` (`storage_url`); `FRONTEND_URL` (L9) dipakai membuat tautan reset password; `CORS_ALLOW_ORIGIN` (L10) adalah whitelist CORS yang dibaca `cors_headers()` di `index.php`. Nantinya nilai-nilai ini yang membuat aplikasi tahu "siapa dirinya" & "siapa boleh memanggil".
- **L12–18 — Kelompok Database.** Bagian line 12 sampai 18 mendaftarkan kredensial PostgreSQL/Supabase: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, dan `DB_SSLMODE=require`. Fungsinya: sumber yang dirakit `db()` menjadi DSN (bagian 4). `DB_SSLMODE=require` memaksa koneksi terenkripsi — penting karena database berada di cloud. Nantinya komentar `#Database (Supabase > Project Settings > Database)` menuntun developer menemukan nilainya di dashboard Supabase.
- **L20–22 — Kelompok Token.** Bagian line 20 sampai 22 mendaftarkan `TOKEN_SECRET` dan `TOKEN_TTL_HOURS=8`. `TOKEN_SECRET` adalah kunci HMAC untuk token JWT (bagian 6) **dan** tanda tangan URL berkas (`file_sig`); nilainya **wajib** ≥ 32 karakter karena dicek gagal-cepat di `bootstrap.php` (L48–50). `TOKEN_TTL_HOURS=8` menentukan masa berlaku token (8 jam). Nantinya `token_make` dan `token_sign` membaca dua nilai ini.
- **L24–26 — Kelompok Captcha.** Bagian line 24 sampai 26 mendaftarkan `CAPTCHA_MODE` (nilai `off`/`turnstile`) dan `TURNSTILE_SECRET`. Fungsinya: `CAPTCHA_MODE=off` melewati verifikasi (hanya boleh di `APP_ENV=local`, dicek `bootstrap.php` L51–53), sedangkan `TURNSTILE_SECRET` adalah kunci rahasia server Cloudflare yang dipakai `captcha_verify`. Nantinya ini yang menjaga endpoint login/lupa-password dari bot di produksi.
- **L28–37 — Kelompok Penyimpanan.** Bagian line 28 sampai 37 mendaftarkan `STORAGE_DRIVER=local|supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (dengan komentar tegas "JANGAN dikirim ke FE"), serta bucket publik `STORAGE_BUCKET_PUBLIK=pinjemdulu-publik` dan privat `STORAGE_BUCKET_PRIVAT=pinjemdulu-privat`. Fungsinya: memilih driver & lokasi berkas (bagian 7). Komentar di L29 (`local … atau supabase`), L34 (`Bucket publik: foto barang dan logo OKI`), L36 (`Bucket privat: foto pengambilan/kondisi dan surat PJ`) memetakan tipe berkas ke bucket. Nantinya `storage_driver`, `storage_bucket`, dan `supabase_headers` membaca nilai-nilai ini.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — referensi konfigurasi.
2. **Fungsi** — mendokumentasikan semua variabel lingkungan.
3. **Cara kerja** — disalin jadi `.env`; dibaca `bootstrap.php::env_load`.
4. **Cara pakai** — isi nilai; jangan commit `.env` asli.
5. **Alur** — `.env` → `$_ENV` → `env()` → modul.
6. **Kaitan** — dibaca bootstrap; dipakai db/auth/storage.
7. **Mengapa** — rahasia tak di-hardcode; konfigurasi berbeda per lingkungan.

---

## 11. Pola Handler & Pemanggilan `v_*` / `sp_*` / `fn_*`

**Ini bagian apa.** Di `src/handlers/*.php` pondasi bertemu database: **baca lewat view (`v_*`)**, **ubah lewat stored procedure (`sp_*`)**, **hitung lewat fungsi (`fn_*`)**.

**Fungsinya buat apa.** Menjembatani HTTP ↔ DB: validasi bentuk input, panggil objek DB yang tepat, bentuk respons JSON.

**Cara kerja — tiga pola (bentuk khas).**

```php
// (a) BACA via VIEW
list_out(paginate(KOLOM, 'v_katalog_inventaris', $w, 'nama_barang, id_inventaris', 12), 'katalog_map');

// (b) UBAH via STORED PROCEDURE (dipanggil dengan SELECT)
db_one("SELECT sp_proses_peminjaman(CAST(:id AS integer), CAST(:nim AS varchar), 'Setujui', NULL)",
       ['id'=>$id, 'nim'=>me()['nim']]);

// (c) BANYAK LANGKAH dalam TRANSAKSI
db_tx(function () use ($items) { foreach ($items as $it) { /* sp_* per item */ } });
```

> Catatan: `sp_*` dipanggil via `SELECT sp_…(...)` (PostgreSQL tak punya `CALL` yang mengembalikan hasil) agar nilai kembalian (mis. `id` baru) mudah ditangkap.

**Alur baku satu handler.**
1. `$u = me();` — identitas (+ `id_organisasi` aktif).
2. Validasi bentuk input: `f_*` + `validasi_selesai($err)`.
3. Cek eksistensi/kepemilikan: `ambil_atau_404(...)` (milik OKI ini?).
4. Panggil objek DB: `v_*` / `sp_*` / `fn_*`.
5. Balas: `json_out(...)` / `list_out(...)`.

**Alur satu request lengkap (menyatukan semua pondasi).**

```text
FE apiFetch('POST','/api/kelola-peminjaman/12/setujui', {token})
 → index.php: cors → bootstrap → routes → access 'pj' → require_pj()
 → h_kp_setujui($params): path_id → ambil_atau_404(SELECT v_peminjaman_detail …)
     → db_one("SELECT sp_proses_peminjaman(…)")   (SP ubah status + trigger jalan)
 → json_out({message:'…'})
 → bila SP RAISE EXCEPTION → PDOException → map_pg_error → 422 {code:'ATURAN_BISNIS'}
```

**Kartu 7 Pertanyaan**

1. **Bagian apa** — lapisan handler (pelaksana endpoint).
2. **Fungsi** — menerjemahkan HTTP ↔ DB.
3. **Cara kerja** — pola (a) baca view, (b) ubah SP, (c) transaksi; (d) `fn_*` untuk hitung.
4. **Cara pakai** — ikuti 5 langkah alur baku.
5. **Alur** — di atas.
6. **Kaitan** — titik temu auth + helpers + db + storage + objek DB.
7. **Mengapa** — keputusan inti: **aturan bisnis hidup di database**; BE tetap tipis; `RAISE EXCEPTION` → 422 otomatis.

---

## 12. Kaitan Antar-Pondasi (Ringkas)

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
| `handlers/_util.php` | helpers, storage | semua handler | Perkakas bersama (404, pencarian, cleanup) |
| `handlers/*.php` | semua di atas + `v_*`/`sp_*`/`fn_*` | routes | Logika per-domain |

---

## 13. Titik Lanjut

Dokumen ini adalah **versi mendetail dari Fase 2**. Versi ringkasnya: [PENJELASAN_FASE_2_PONDASI_BE_DB.md](PENJELASAN_FASE_2_PONDASI_BE_DB.md).

Untuk fase berikutnya:
- **Fase 3 — Alur Utama** — [PENJELASAN_FASE_3_ALUR_UTAMA.md](PENJELASAN_FASE_3_ALUR_UTAMA.md) (siklus peminjaman end-to-end).

Bila mau pola "mendetail baris-per-baris" diterapkan pada **handler** (mis. `src/handlers/katalog.php`, `kelola_peminjaman.php`) atau file **Fase 3**, beri arahan lanjutan.
