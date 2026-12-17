# Penjelasan Fase 6 — Cross-Cutting (Aspek Lintas-Potong)

> **Fase 6 dari alur belajar PinjemDulu.** Fase 1–4 membedah per-lapisan (FE, BE, DB) dan per-alur (utama + pendukung). Fase 6 membahas **aspek yang memotong semua lapisan**: keamanan, otorisasi multi-OKI, kontrak API, pembatasan laju, penyimpanan berkas, konfigurasi, audit, CORS, waktu, hingga deployment & pengujian.
>
> Alasan aspek ini dipisah: hal-hal ini **tidak terlihat di satu file**, tetapi kalau salah satunya bocor, seluruh sistem ikut berisiko. Format tetap 7 pertanyaan.

---

## 0. Peta Aspek Lintas-Potong

| # | Aspek | Terwujud di |
| :--- | :--- | :--- |
| 1 | Autentikasi & otorisasi (token) | [`auth.php`](../BE/src/auth.php), `routes.php` (kolom akses) |
| 2 | Isolasi data multi-OKI | `fn_pastikan_pj`, filter `id_organisasi` di handler, kebijakan 404 |
| 3 | Keamanan database | RLS + REVOKE anon/authenticated, view `security_invoker` |
| 4 | Validasi input & anti-injeksi | [`helpers.php`](../BE/src/helpers.php) (`f_*`, `Where`, `path_*`) |
| 5 | Kontrak respons & pemetaan galat | `ApiError`/`fail`/`json_out`, `map_pg_error`, `camelize` |
| 6 | Pembatasan laju & captcha | `rl_*` (file) + Cloudflare Turnstile |
| 7 | Penyimpanan berkas | [`storage.php`](../BE/src/storage.php) (driver ganda, signed URL) |
| 8 | Konfigurasi & rahasia | [`bootstrap.php`](../BE/src/bootstrap.php) (`env_load`, gagal-cepat) |
| 9 | Observabilitas / audit | `log_aktivitas` + `trg_log_status`, `error_log` |
| 10 | CORS & keamanan HTTP | [`index.php::cors_headers`](../BE/public/index.php#L30-L43) |
| 11 | Waktu & zona waktu | `Asia/Jakarta`, `fn_hari_ini()`, `now_epoch()` dari DB |
| 12 | Deployment & tata kelola | [`Dockerfile`](../BE/Dockerfile), `.htaccess`, `FE/package.json` |

---

## 1. Autentikasi & Otorisasi (Token HS256 Buatan Sendiri)

**Ini bagian apa.** Lapisan yang menentukan "**siapa** kamu" (autentikasi) dan "**boleh apa**" (otorisasi). Serial di [`auth.php`](../BE/src/auth.php), dipasang di front controller lewat kolom akses `routes.php` (`user`/`peminjam`/`pj`/`public`).

**Fungsinya buat apa.** Menerbitkan token saat login, memverifikasinya di tiap request, dan menegakkan peran. Payload token hanya `{sub (NIM), org (id_organisasi aktif), iat, exp}` — **tanpa peran**, karena peran selalu dibaca ulang dari DB.

**Cara kerjanya.**
- **Terbit** — `token_make()`: HMAC SHA-256 atas `header.payload` dengan `TOKEN_SECRET`, TTL `TOKEN_TTL_HOURS` (default 8 jam), `iat` diambil **segar dari DB** (`now_epoch(true)`) agar tidak kalah dengan `updated_at`.
- **Verifikasi** — `token_parse()`: `hash_equals(token_sign(...), sig)` (banding waktu-konstan), cek `org` wajib ≥ 1, cek `exp`.
- **Identitas hidup** — `me()`: setelah token valid, `load_user($sub,$org)` mengambil **peran & keanggotaan dari DB**, lalu menolak token bila `iat < diubah_epoch` (akun/keanggotaan berubah → sesi lama gugur).
- **Guard** — `require_login()` (401 bila token tak valid, 403 bila akun nonaktif), `require_pj()`, `require_peminjam()`.

**Cara pakainya.** FE tak mengurus ini langsung: [`client.js`](../FE/js/services/client.js) menyisipkan `Authorization: Bearer <token>` di setiap `apiFetch`; `session.js` menyimpan token. BE memasang guard otomatis dari `routes.php`.

**Alurnya.**
```
login → token_make() → FE simpan token
request ber-guard → bearer_token() → token_parse() → me() → load_user()+cek diubah_epoch
  ├─ gagal → 401 TIDAK_TERAUTENTIKASI
  └─ sukses → cek peran → handler
```

**Kaitannya.** Bergantung pada `db.php` (`now_epoch`), `storage.php` (`storage_url` untuk logo), dan `routes.php` (kolom akses menentukan guard). Token umum dipakai juga oleh tanda tangan berkas (`file_sig`) — keduanya memakai `TOKEN_SECRET`.

**Mengapa pakai itu.**
- **Peran tidak ditanam di token** → perubahan peran/OKI langsung berlaku; tak perlu menunggu token kedaluwarsa.
- **`iat` vs `diubah_epoch`** → mencabut sesi lama otomatis begitu akun/keanggotaan berubah (mirip "logout paksa") tanpa tabel sesi.
- **JWT sendiri tanpa Composer** → sesuai prinsip "tanpa dependensi"; hanya HMAC + base64url.

---

## 2. Isolasi Data Multi-OKI

**Ini bagian apa.** Aturan yang memastikan PJ **hanya** menyentuh data OKInya, dan FE/PJ OKI lain tak bisa "mengintip" keberadaan data OKI lain.

**Fungsinya buat apa.** Menegakkan batas kepemilikan. Kunci: **Kembalikan 404, bukan 403**, saat data ada tetapi bukan milik OKI kita — supaya keberadaannya tidak bocor.

**Cara kerjanya.**
- **Di handler** — setiap query difilter `id_organisasi` aktif (mis. [`h_kp_list`](../BE/src/handlers/kelola_peminjaman.php#L19-L30) `WHERE id_organisasi_pemilik = :org`; [`h_saya_peminjaman_list`](../BE/src/handlers/pengajuan_saya.php#L50-L63) `WHERE nim_peminjam = … AND id_organisasi_peminjam = …`).
- **Di BE** — helper kepemilikan (`pinjam_milik_oki`, `kembali_milik_oki`, `req_pj_milik_oki`, `req_pass_milik_oki`) mengambil record lalu **404 bila OKInya beda**.
- **Di DB** — SP penulis memanggil `fn_pastikan_pj(p_pj_nim, p_id_organisasi)`; bila bukan PJ sah dari OKI itu → `RAISE EXCEPTION`.
- **OKI aktif kini ikut token** (`org`), dan `switch-oki` menerbitkan token baru untuk OKI yang dipilih.

**Cara pakainya.** PJ memilih OKI aktif lewat switch; seluruh layar Kelola otomatis tersaring ke OKI itu.

**Alurnya.**
```
request PJ → me()['id_organisasi'] sebagai filter
  → handler + SP fn_pastikan_pj
  ├─ data bukan milik OKI → 404 (bukan 403)
  └─ milik OKI → diproses
```

**Kaitannya.** Menyatukan hasil Fase 2 (`fn_pastikan_pj`), Fase 3 (filter kepemilikan), dan Fase 4 (batas PJ). Bergantung pada tabel `anggota_organisasi` sebagai sumber keanggotaan.

**Mengapa pakai itu.** **404 > 403** mencegah *enumeration* (menebak ID/keberadaan data OKI lain). **Pertahanan berlapis** (filter handler **dan** cek SP **dan** RLS) memastikan satu kelalaian tak langsung membuka data.

---

## 3. Keamanan Database (RLS + REVOKE)

**Ini bagian apa.** Lapisan kunci di PostgreSQL ([skema bagian 8](../BE/database/01_skema_final.sql#L1136-L1156)) yang **memenjarakan DB dari Supabase Data API**.

**Fungsinya buat apa.** Memastikan anon/authenticated (jalur publik Supabase) **tidak bisa** membaca/menulis tabel/fungsi/RPC apa pun. Hanya BE (koneksi Postgres langsung / `service_role`) yang boleh.

**Cara kerjanya.**
```sql
-- RLS dinyalakan pada SEMUA tabel, TANPA policy → default deny untuk peran non-pemilik
ALTER TABLE public.<t> ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES/SEQUENCES/FUNCTIONS/ROUTINES IN SCHEMA public FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL … FROM anon, authenticated;
GRANT ALL ON ALL TABLES/SEQUENCES/ROUTINES IN SCHEMA public TO service_role;
```
Ditambah: semua **view dibuat `security_invoker`**, sehingga RLS tetap berlaku bagi pemanggil (view tidak "melonggarkan" izin).

**Cara pakainya.** Transparan bagi pengguna; BE tetap bekerja karena memakai koneksi yang bukan anon/authenticated.

**Alurnya.**
```
Supabase Data API (anon/authenticated) → RLS tanpa policy + REVOKE → ditolak
BE (pdo_pgsql / service_role)          → GRANT ALL                 → lolos
```

**Kaitannya.** Melengkapi isolasi OKI (#2) dan otorisasi token (#1): bahkan jika `SUPABASE_ANON_KEY` bocor, tidak ada pintu via Data API.

**Mengapa pakai itu.** **Default-deny** adalah postur paling aman: lupa menambah policy = akses tertutup (bukan terbuka). **REVOKE eksplisit** menutup celah izin bawaan Supabase. **`security_invoker`** mencegah view menjadi "lubang" tak sengaja.

---

## 4. Validasi Input & Anti-Injeksi

**Ini bagian apa.** Rangkaian util di [`helpers.php`](../BE/src/helpers.php) yang men-sanitasi/memvalidasi semua masukan, dan pola query yang selalu memakai *bind parameter*.

**Fungsinya buat apa.** Mencegah SQL injection, XSS-data, tipe salah, dan nilai di luar batas — dengan pesan galat berbahasa Indonesia per-field.

**Cara kerjanya.**
- **Body/query** — `body()` (auto-deteksi JSON/form), `f_str/f_int/f_date/f_enum/f_bool` mengumpulkan galat ke `$err`; `validasi_selesai($err)` → **422 `VALIDASI_GAGAL`** dengan `errors` per-field.
- **Path** — `path_id()` (integer positif, selain itu 404), `path_nim()` (regex 3–20 alfanumerik).
- **Query dinamis** — kelas `Where` memakai placeholder `?` yang diganti `:w1,:w2,…`; nilai selalu masuk `params`. `filter_cari` memakai `like_pattern()` yang meng-escape `%`,`_`,`\`.
- **Pencegahan injeksi SQL** — semua nilai dibind; `PDO::ATTR_EMULATE_PREPARES => false` (prepared statement asli di server).
- **Pencegahan XSS di FE** — [`ui/html.js`](../FE/js/ui/html.js) `html\`\`` + `SafeHtml` meng-escape nilai interpolaan.

**Cara pakainya.** Handler memanggil `f_*` di awal, mengumpulkan `$err`, dan memakai `Where`/`paginate` untuk daftar.

**Alurnya.**
```
input → f_* → $err kosong? ─tidak→ 422 dengan errors per-field
                              └ya→ query via bind param (Where) → eksekusi
```

**Kaitannya.** Dipakai **semua** handler dan menjadi sumber pesan `errors` yang dikonsumsi FE (mis. dialog "barang mana yang ditolak" di keranjang). Berpasangan dengan `map_pg_error` (#5) untuk galat yang lolos ke DB.

**Mengapa pakai itu.** **Ekstensi PEMILIK.** Bind parameter + `EMULATE_PREPARES=false` menjadikan injeksi praktis tidak mungkin. Validasi menghasilkan 422 yang konsisten, sehingga FE menampilkan pesan di tempat yang benar.

---

## 5. Kontrak Respons & Pemetaan Galat

**Ini bagian apa.** Konvensi tunggal bentuk respons JSON + penerjemah galat DB ke HTTP.

**Fungsinya buat apa.** Menyeragamkan output: sukses `{data, meta}` atau objek apa pun (di-`camelize`); gagal `{message, code, errors?}`. FE tak perlu tebak-tebakan bentuk respons.

**Cara kerjanya.**
- **Sukses** — `json_out($data, $status)`; daftar memakai `list_out()` → `{data:[…camelize], meta:{total,page,limit,totalHalaman}}`.
- **Gagal** — `fail($status,$code,$message,$errors)` melempar `ApiError`; `set_exception_handler` di [`index.php`](../BE/public/index.php#L5-L28) menangkapnya → `error_out()`.
- **Galat DB** — `map_pg_error()` memetakan SQLSTATE:
  | SQLSTATE | HTTP | kode |
  | :--- | :--- | :--- |
  | `P0001` (RAISE EXCEPTION) | 422 | `ATURAN_BISNIS` |
  | `23505` unique | 409 | `DATA_SUDAH_ADA` |
  | `23503` FK | 409 | `RELASI_TERPAKAI` |
  | `23514/23502/22…` | 422 | `VALIDASI_GAGAL` |
  | lainnya | 500 | `GALAT_SERVER` (detail hanya ke `error_log`) |
- **Kontrak nama** — `camelize()` mengubah `snake_case → camelCase` rekursif, jadi FE memakai `idInventaris`, `tglMulai`, dst.

**Cara pakainya.** Handler cukup `db_*` lalu `json_out`/`list_out`; galat DB otomatis diterjemahkan tanpa `try/catch` di tiap handler.

**Alurnya.**
```
handler → db_* (PDOException) → set_exception_handler → map_pg_error → error_out → JSON {message,code}
handler → json_out/list_out → JSON {data,meta} (camelCase)
```

**Kaitannya.** `map_pg_error` adalah **jembatan** antara aturan bisnis di DB (Fase 2/3) dan FE: pesan `RAISE EXCEPTION` dari Postgres tampil apa adanya (setelah `pg_message` membersihkan awalan `ERROR:`).

**Mengapa pakai itu.** **Satu tempat** menerjemahkan galat → konsisten di seluruh endpoint. **Detail internal (stack trace, SQL) tidak dibocorkan** ke klien (hanya `error_log`). **Pesan DB = pesan UI** mengurangi duplikasi aturan di PHP.

---

## 6. Pembatasan Laju & Captcha

**Ini bagian apa.** Pengaman pada endpoint rentan (login, lupa/reset password, request PJ).

**Fungsinya buat apa.** Menahan brute force password/token dan penyalahgunaan form publik.

**Cara kerjanya.**
- **Rate-limit** ([`helpers.php`](../BE/src/helpers.php#L407-L438)): `rl_check(key,max,window)` menolak **429** bila jumlah percobaan dalam jendela waktu mencapai batas; `rl_hit` mencatat, `rl_reset` membersihkan. Penyimpanan berbasis **file** di `sys_get_temp_dir()` dengan nama ter-hash.
- **Captcha** ([`auth.php::captcha_verify`](../BE/src/auth.php#L233-L254)): verifikasi **Cloudflare Turnstile** lewat `siteverify`, dengan `CAPTCHA_MODE` (`turnstile`/`off` — `off` hanya diizinkan bila `APP_ENV=local`, dijaga `bootstrap.php`).

**Cara pakainya.** Contoh: `h_lupa_password` memanggil `rl_check('lupa-ip:…', 10, 900)` lalu `captcha_verify()`; `h_reset_password` memakai `rl_check('reset-ip:…', 10, 900)`.

**Alurnya.**
```
request sensitif → rl_check(key,max,window) ─lampaui→ 429 TERLALU_BANYAK_PERCOBAAN
                  → captcha_verify(token) ─gagal→ 422 CAPTCHA_GAGAL
                  → lanjut ke logika
```

**Kaitannya.** Melengkapi otorisasi (#1). Captcha butuh `http_request` (curl) dan `TURNSTILE_SECRET`. Rate-limit tak bergantung DB, jadi tetap bekerja saat DB bermasalah.

**Mengapa pakai itu.** Rate-limit **berbasis file** → sederhana, tanpa Redis, cukup untuk skala kampus. Captcha memblokir otomasi pada form yang tak butuh login.

---

## 7. Penyimpanan Berkas

**Ini bagian apa.** Abstraksi penyimpanan di [`storage.php`](../BE/src/storage.php): DB hanya menyimpan **path**, berkas fisik di local atau Supabase Storage.

**Fungsinya buat apa.** Melayani file **publik** (foto inventaris, logo OKI) via URL tetap, dan file **privat** (foto pengambilan/kondisi, lampiran PJ) via **URL bertanda tangan** berumur 1 jam.

**Cara kerjanya.**
- **Aturan bucket** — awalan `inventaris/`, `organisasi/` → **publik**; lainnya (`pengambilan/`, `kondisi/`, `lampiran-pj/`) → **privat**.
- **Driver ganda** — `STORAGE_DRIVER=local` (folder `storage/uploads`, URL `/api/berkas/{path}?exp&sig`) atau `supabase` (REST Storage, service key di server).
- **Tanda tangan lokal** — `file_sig(path,exp)` = HMAC-SHA256(`path|exp`, `TOKEN_SECRET`); diverifikasi `hash_equals` di `h_berkas`, plus cek `realpath` **anti path-traversal**.
- **Validasi unggah** — `upload_validasi()`: maks 2 MB, MIME diperiksa via `finfo` (bukan ekstensi), peta `MIME_GAMBAR`/`MIME_LAMPIRAN`.
- **Rollback berkas** — `bersihkan_jika_gagal([$path], fn)` menghapus file bila langkah DB gagal (mencegah file yatim).

**Cara pakainya.** Handler simpan lewat `storage_put()`, dan respons memakai `storage_url()`/`urlize()` untuk mengubah path → URL. FE hanya memakai `*Url` di `<img>`/tautan.

**Alurnya.**
```
unggah → upload_validasi → storage_put() → path di DB
tampil → storage_url(path)
  ├─ publik   → URL tetap (localhost / Supabase public)
  └─ privat   → signed URL 1 jam (HMAC lokal / Supabase sign)
hapus  → storage_delete() (dengan cek realpath untuk local)
```

**Kaitannya.** Dipakai fitur inventaris (Fase 4 #8), pengambilan/pengembalian (Fase 3), lampiran PJ (Fase 4 #1), logo OKI. Kunci `TOKEN_SECRET` dipakai bersama auth (#1).

**Mengapa pakai itu.** **URL bertanda tangan** membuat file privat bisa tampil lewat `<img>` (yang tak mengirim header Authorization) tanpa membukanya permanen. **Cek `realpath`** menutup path traversal. **Driver abstrak** membuat kode tak berubah saat tidak dari local → Supabase.

---

## 8. Konfigurasi & Manajemen Rahasia

**Ini bagian apa.** Pengelolaan konfigurasi & rahasia ([`bootstrap.php`](../BE/src/bootstrap.php), `.env`).

**Fungsinya buat apa.** Memuat variabel lingkungan dan **gagal cepat** bila konfigurasi kritis salah — tidak "diam-diam tidak aman".

**Cara kerjanya.**
- `env_load()` membaca `.env` sederhana (`KEY=VALUE`, komentar `#`, kutip opsional) ke `$_ENV`; `env()` membaca `$_ENV` lalu `getenv()`.
- **Pemeriksaan wajib**: `TOKEN_SECRET` ≥ 32 karakter; `CAPTCHA_MODE=off` hanya bila `APP_ENV=local`. Bila dilanggar → **500 `KONFIGURASI_SALAH`** saat boot.
- Zona waktu di-set `Asia/Jakarta` di awal.
- **FE** punya analog: `env.js` (`window.__ENV__`) dibaca `js/config.js` (`ENV`) — konfigurasi runtime tanpa build ulang.

**Cara pakainya.** Salin `.env.example` → `.env`, isi rahasia; jangan commit `.env`.

**Alurnya.**
```
boot → env_load('.env') → env() → cek wajib ─gagal→ 500 KONFIGURASI_SALAH
                                              └lolos→ require modul & handler
```

**Kaitannya.** Sumber semua rahasia yang dipakai lapisan lain: `DB_*` (#db), `TOKEN_SECRET` (#1,#7), `TURNSTILE_SECRET` (#6), `SUPABASE_*`/`STORAGE_*` (#7), `CORS_ALLOW_ORIGIN` (#10), `FRONTEND_URL` (Fase 4 #4).

**Mengapa pakai itu.** **Fail-fast** mengubah kesalahan konfigurasi menjadi error jelas saat boot, bukan perilaku tak aman saat runtime. **Konfigurasi runtime FE** memungkinkan satu build dipakai untuk dev & prod.

---

## 9. Observabilitas & Audit

**Ini bagian apa.** Jejak perubahan status ([`log_aktivitas`](../BE/database/01_skema_final.sql#L168-L177) + `trg_log_status`) dan pencatatan galat server (`error_log`).

**Fungsinya buat apa.** Menjawab "siapa mengubah status apa, kapan" untuk 4 tabel transaksi, dan mencatat galat tak terduga agar bisa ditelusuri.

**Cara kerjanya.**
- [`trg_log_status`](../BE/database/01_skema_final.sql#L650-L668) dipasang `AFTER INSERT OR UPDATE OF status` pada `peminjaman`, `pengembalian`, `request_pj`, `request_password`. Ia menulis baris `(tabel, id_record, status_lama, status_baru, oleh, waktu)`, `oleh` diambil dari `diproses_oleh`/`nim`. Bila status tak berubah saat UPDATE → **tidak menulis** (hemat).
- **Indeks** `idx_log_record (tabel,id_record)` mempercepat penelusuran riwayat per record.
- **Galat server**: `map_pg_error` untuk kasus tak terpetakan dan `set_exception_handler` menulis `error_log` (detail internal tak dikirim ke klien).

**Cara pakainya.** Riwayat status dapat ditelusuri langsung dari DB (mis. per `id_peminjaman`).

**Alurnya.**
```
UPDATE status/INSERT → trg_log_status → log_aktivitas(tabel,id_record,lama,baru,oleh,waktu)
galat tak terduga → error_log('[ERR]/[DB]/[STORAGE] …')
```

**Kaitannya.** Menggandakan sumber kebenaran status di luar tabel utama (Fase 3/4), sehingga alur bisa diaudit tanpa mengubah skema transaksi.

**Mengapa pakai itu.** **Audit di level trigger** → tak bisa dilewati jalur aplikasi apa pun. **`oleh` otomatis** dari kolom yang sudah ada. **Detail hanya ke log** menjaga keamanan sekaligus keterlacakan.

---

## 10. CORS & Keamanan HTTP

**Ini bagian apa.** Pengaturan lintas-origin & gerbang metode di [`index.php`](../BE/public/index.php#L30-L52).

**Fungsinya buat apa.** Mengizinkan **hanya origin yang dikonfigurasi** mengakses API dari browser, dan menangani preflight `OPTIONS`.

**Cara kerjanya.**
- `cors_headers()`: cocokkan `HTTP_ORIGIN` dengan daftar `CORS_ALLOW_ORIGIN` (dipisah koma); header `Access-Control-Allow-Origin` **hanya** di-set bila cocok. Selalu kirim `Vary: Origin`.
- Mengizinkan header `Authorization, Content-Type` dan metode `GET,POST,PUT,DELETE,OPTIONS`; `max-age 600`.
- `OPTIONS` → **204** lebih awal (preflight).
- Routing: pada path cocok tapi metode salah → **405**; path tak ada → **404**.

**Cara pakainya.** Isi `CORS_ALLOW_ORIGIN` dengan domain FE (mis. `http://127.0.0.1:5500,https://pinjemdulu.cloud`).

**Alurnya.**
```
browser → OPTIONS → 204 (preflight)
request asli → cors_headers() cek origin → handler (atau 404/405)
```

**Kaitannya.** Melindungi API dari request lintas-situs di browser; berpasangan dengan token (#1) yang dikirim di header `Authorization` (karenanya header itu diizinkan).

**Mengapa pakai itu.** **Whitelist origin eksplisit** mencegah situs lain memakai API. **`Vary: Origin`** mencegah cache salah menyajikan header CORS. **404 vs 405** memberi pesan yang tepat tanpa membocorkan detail.

---

## 11. Waktu & Zona Waktu

**Ini bagian apa.** Konsistensi "hari ini" di seluruh sistem — penting karena aturan **H+2** dan status **Terlambat** bergantung tanggal.

**Fungsinya buat apa.** Memastikan BE dan DB memakai definisi "hari ini" yang **sama** (WIB), sehingga validasi tak berbeda antara PHP dan Postgres.

**Cara kerjanya.**
- PHP: `date_default_timezone_set('Asia/Jakarta')` di bootstrap.
- **Sumber waktu tunggal** di DB: `fn_hari_ini()` (dipakai trigger validasi, status, view) dan `now_epoch()` (ambil epoch dari `SELECT … now()`) untuk token.
- FE memakai tanggal dari BE, bukan jam lokal pengguna.

**Cara pakainya.** Handler memakai `hari_ini()` (mis. `db_val('SELECT fn_hari_ini()')`) alih-alih `date()` PHP untuk keputusan berbasis hari.

**Alurnya.**
```
aturan tanggal → fn_hari_ini() (DB, WIB) ← trigger & view
token → now_epoch() (DB now()) 
PHP timezone = Asia/Jakarta (konsisten)
```

**Kaitannya.** Menopang validasi H+2 (Fase 3 #1), perhitungan `Terlambat` (Fase 3 #7), dan `exp/iat` token (#1).

**Mengapa pakai itu.** **Satu sumber waktu (DB)** mencegah perbedaan detik/zona antara server PHP dan DB — sumber bug halus pada aturan tanggal.

---

## 12. Deployment & Tata Kelola

**Ini bagian apa.** Cara aplikasi dijalankan & dibangun: [`Dockerfile`](../BE/Dockerfile), `.htaccess`, `FE/package.json`.

**Fungsinya buat apa.** Menyediakan BE yang reproducible (Apache+PHP+pdo_pgsql) dan FE yang di-build (Tailwind) serta diuji.

**Cara kerjanya.**
- **BE Docker**: `php:8.2-apache` + ekstensi `pdo pdo_pgsql fileinfo` (via `libpq-dev`); aktifkan `mod_rewrite`; **DocumentRoot → `public/`**; `AllowOverride All` agar `.htaccess` aktif; `chown www-data storage`; `CMD` menyesuaikan `$PORT` dinamis (Render).
- **`.htaccess`**: rewrite semua path yang bukan file/folder nyata → `index.php` (front controller).
- **FE**: `npm run build:css` (Tailwind → `css/app.css`), `npm test` (`node --test tests/*.test.js`).

**Cara pakainya.** Build image BE & deploy; jalankan `build:css` bila mengubah kelas Tailwind; jalankan `npm test` sebelum commit.

**Alurnya.**
```
BE: build image → Apache(DocumentRoot=public) → .htaccess → index.php
FE: build:css → app.css; node --test untuk verifikasi
```

**Kaitannya.** `DocumentRoot=public` + `.htaccess` melengkapi routing (#10) dan menjauhkan `src/`, `.env`, `storage/` dari akses web langsung.

**Mengapa pakai itu.** **DocumentRoot di `public/`** = hanya front controller & aset publik yang terpapar. **Docker** menjamin ekstensi & konfigurasi sama di semua lingkungan. **Tailwind prebuilt** menghindari build step bagi FE statis.

---

## 13. Pengujian

**Ini bagian apa.** Verifikasi otomatis: uji FE (`FE/tests/*`, `node --test`) dan uji integritas SQL (`BE/database/02_pengujian.sql`).

**Fungsinya buat apa.** Mengunci perilaku penting agar perubahan tidak diam-diam merusak aturan (mis. validasi H+2, kuota, transisi status, guard peran).

**Cara kerjanya.**
- **FE** — `node --test tests/*.test.js` menjalankan puluhan berkas uji (mis. `route-guard.test.js`, `peminjaman-validation.test.js`, `quota-oracle.test.js`, `html.test.js`) tanpa framework berat, memanfaatkan modul ES & DOM tiruan.
- **SQL** — `02_pengujian.sql` menjalankan skenario dalam `BEGIN … ROLLBACK`, sehingga data uji tidak permanen.

**Cara pakainya.** `cd FE; npm test` untuk FE; jalankan skrip pengujian SQL pada DB dev.

**Alurnya.**
```
FE: npm test → node --test → laporan lulus/gagal
DB: psql 02_pengujian.sql → BEGIN → uji → ROLLBACK (tanpa efek samping)
```

**Kaitannya.** Menguji lintas-lapisan: rule guard FE (Fase 1), kontrak service (Fase 3/4), dan aturan DB (Fase 2/5).

**Mengapa pakai itu.** **`node --test` bawaan** tanpa dependensi framework. **Uji SQL `ROLLBACK`** membolehkan pengujian aturan bisnis langsung di DB dengan aman dan tanpa membersihkan data manual.

---

## 14. Ringkasan Aspek (Satu Tabel)

| Aspek | Prinsip kunci | "Mengapa" singkat |
| :--- | :--- | :--- |
| 1 Token | Peran tak di token; `iat` vs `diubah_epoch` | Perubahan peran langsung berlaku; cabut sesi otomatis |
| 2 Isolasi OKI | 404 > 403; filter + `fn_pastikan_pj` | Cegah enumerasi; pertahanan berlapis |
| 3 RLS | Default-deny + REVOKE; view `security_invoker` | Kebocoran anon key tak membuka data |
| 4 Validasi | Bind param + `EMULATE_PREPARES=false`; `f_*` | Injeksi praktis mustahil; 422 konsisten |
| 5 Kontrak API | `camelize`; `map_pg_error` SQLSTATE→HTTP | Satu tempat terjemah galat; pesan DB = pesan UI |
| 6 Rate-limit | `rl_*` file-based + Turnstile | Tahan brute force tanpa Redis |
| 7 Storage | Bucket publik/privat; signed URL; anti path-traversal | File privat tampil di `<img>` tanpa dibuka permanen |
| 8 Konfigurasi | `env_load` + fail-fast | Konfigurasi salah error di boot, bukan tak aman saat runtime |
| 9 Audit | `log_aktivitas` via trigger | Audit tak bisa dilewati jalur aplikasi |
| 10 CORS | Whitelist origin + `Vary: Origin` | Lindungi API dari situs lain |
| 11 Waktu | `fn_hari_ini()`/`now_epoch()` dari DB | Satu sumber waktu → aturan tanggal konsisten |
| 12 Deployment | DocumentRoot `public/`, Docker, Tailwind prebuilt | Hanya front controller & aset publik terpapar |
| 13 Pengujian | `node --test`; uji SQL `ROLLBACK` | Tanpa dependensi; uji DB tanpa efek samping |

---

## 15. Rangkuman 7 Pertanyaan

| Aspek | Bagian apa | Fungsi | Cara pakai | Mengapa |
| :--- | :--- | :--- | :--- | :--- |
| Token | Gerbang identitas | Siapa & boleh apa | FE sisipkan `Authorization` | Peran dari DB → selalu segar |
| Isolasi OKI | Batas kepemilikan | PJ hanya OKInya | Switch OKI | 404 cegah enumerasi |
| RLS | Penguncian DB | Tutup Data API | Transparan | Default-deny paling aman |
| Validasi | Penyaring input | Cegah injeksi/tipe salah | `f_*` + `Where` | Bind param + 422 konsisten |
| Kontrak API | Bentuk respons | Output seragam | `json_out`/`list_out` | Terjemah galat terpusat |
| Rate-limit | Pengaman form | Tahan brute force | `rl_*` + captcha | Simpel, tanpa Redis |
| Storage | Penyajian berkas | URL aman | `storage_url` | Signed URL untuk privat |
| Konfigurasi | Sumber rahasia | Gagal cepat | `.env` | Error boot, bukan tak aman |
| Audit | Jejak status | Lacak perubahan | (baca DB) | Tak bisa dilewati |
| CORS | Gerbang browser | Whitelist origin | Isi env | Cegah situs lain |
| Waktu | Sumber "hari ini" | Konsistensi tanggal | `fn_hari_ini()` | Satu sumber waktu |
| Deployment | Cara jalan | Reproducible | Docker + npm | Minim paparan |
| Pengujian | Kunci perilaku | Cegah regresi | `npm test` | Tanpa dependensi |

---

## 16. Titik Lanjut

Setelah aspek lintas-potong dikuasai, fase terakhir adalah **Fase 7 — Skenario Presentasi**: menyusun urutan demo/penjelasan siap pakai (narasi per layar, titik-titik yang layak ditonjolkan, antisipasi pertanyaan penguji), memanfaatkan seluruh dokumen Fase 1–6.
