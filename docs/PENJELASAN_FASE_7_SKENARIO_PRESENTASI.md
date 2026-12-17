# Penjelasan Fase 7 — Skenario Presentasi (Naskah Demo & Narasi Siap Pakai)

> **Fase 7 dari alur belajar PinjemDulu — fase penutup.** Fase 1–6 adalah *materi* (apa dan bagaimana sistem bekerja). Fase 7 adalah *cara menyampaikannya*: mengubah seluruh materi itu menjadi **urutan demo + narasi yang siap dipakai**, lengkap dengan titik yang layak ditonjolkan dan antisipasi pertanyaan penguji.
>
> Perumpamaan: Fase 1–6 itu "isi buku + catatan"; Fase 7 itu **gladi bersih** — menentukan tampil di layar mana, mengucapkan kalimat apa, dan menunjukkan file mana saat ditanya.

---

## 0. Cara Memakai Dokumen Ini

Dokumen ini menjawab **7 pertanyaan yang sama** seperti fase lain, tapi diterapkan pada *presentasi itu sendiri* (lihat bagian 10). Isi pokoknya ada di tiga lapis:

| Lapis | Untuk apa | Di bagian |
| :--- | :--- | :--- |
| **Apa yang ditampilkan** | Menentukan layar/langkah demo | Bagian 3 (babak) + Peta di bagian 2 |
| **Apa yang diucapkan** | Narasi per babak | Bagian 3, tiap babak ada "Contoh narasi" |
| **Apa yang ditanyakan** | Antisipasi penguji | Bagian 6 (bank Q&A) |

**Ringkasan kurikulum yang harus tersentuh saat presentasi:**

| Fase | Materi | Dipakai di babak |
| :--- | :--- | :--- |
| Fase 1 | Pondasi FE (router, guard, state, service) | Babak 1 |
| Fase 2 | Pondasi BE & DB (front controller, auth, PDO, `v_*`/`sp_*`) | Babak 1 & 4 |
| Fase 3 | Alur utama (siklus peminjaman end-to-end) | Babak 2 (inti) |
| Fase 4 | Alur pendukung (PJ, password, kelola data, berkas) | Babak 3 |
| Fase 5 | Database mendalam (ERD, view, trigger, SP) | Babak 4 |
| Fase 6 | Cross-cutting (keamanan, RLS, storage, audit, CORS) | Babak 4 & 5 |

---

## 1. Persiapan Sebelum Presentasi (Checklist)

**Ini bagian apa.** Daftar periksa agar demo tidak jatuh di tengah jalan.

**Fungsinya buat apa.** Menghindari penyebab gagal demo yang paling sering: lingkungan salah, akun/OKI salah, data kosong, atau tidak tahu harus menunjuk file mana.

**Cara kerjanya** — periksa semua baris ini sebelum tampil:

| # | Item | Nilai/aksi yang benar | Kenapa |
| :--- | :--- | :--- | :--- |
| 1 | API target FE | [`env.js`](../FE/env.js) `API_BASE_URL` sesuai tujuan (prod `https://pinjemdulu.cloud` atau BE lokal) | Salah target → FE "menembak" server yang salah |
| 2 | Mode mock | `ENABLE_MOCK` = `false` untuk demo nyata (nyalakan hanya bila pakai data mock) | Membedakan "demo UI saja" vs "demo end-to-end nyata" |
| 3 | BE hidup | `php -S localhost:8000 -t public public/index.php` (dev) atau kontainer prod | Tanpa BE, semua layar gagal memuat |
| 4 | DB terhubung | `BE/.env` menunjuk DB yang sudah punya data seed | Hindari DB kosong / DB dev tercampur produksi |
| 5 | Captcha | `CAPTCHA_MODE` sesuai; `off` **hanya** bila `APP_ENV=local` | Captcha `off` di produksi akan ditolak saat boot ([`bootstrap.php`](../BE/src/bootstrap.php)) |
| 6 | Akun demo | 1 akun **Peminjam** + 1 akun **PJ** dengan cakupan OKI jelas | Babak 2–3 butuh dua peran |
| 7 | Multi-OKI | Akun PJ yang punya **≥ 2 OKI** (untuk demonstrasi switch) | Menonjolkan isolasi data |
| 8 | Data siap | Min. beberapa inventaris berfoto + 1 peminjaman pada tiap status | Supaya tiap tab ada isinya |
| 9 | Berkas contoh | 1 file gambar kecil (≤ 2 MB) untuk uji unggah | Menunjukkan validasi unggah |
| 10 | Tab DB | Akses query DB (psql/editor) untuk "menunjuk" tabel/view/trigger | Babak 4 |

**Titik tonjolkan.** Poin #5: "captcha `off` saja dibatasi ke `local`" adalah contoh **fail-fast** (Fase 6 #8) — bisa disebut sebagai bukti sistem dijaga agar tidak salah konfigurasi.

**Rujukan.** Fase 1 (`env.js`/`config.js`), Fase 2 (`bootstrap.php`), Fase 6 #8 (konfigurasi).

---

## 2. Peta Layar → Rute → Endpoint → Objek DB

**Ini bagian apa.** "Kamus cepat" saat penguji bertanya "layar ini memanggil apa?".

**Fungsinya buat apa.** Menjawab pertanyaan teknis (endpoint & objek DB) **tanpa menebak** di tengah presentasi.

**Cara kerjanya.** Bacakan dari kiri ke kanan; semua baris sudah dicocokkan dengan kode.

| Layar (hash) | Halaman FE | Endpoint kunci | Objek DB utama |
| :--- | :--- | :--- | :--- |
| `#/login` | [login.js](../FE/js/pages/login.js) | `POST /api/login`, `POST /api/lupa-password` | `fn_login`, `sp_ajukan_lupa_password` |
| `#/dashboard-peminjam` | [dashboard-peminjam.js](../FE/js/pages/dashboard-peminjam.js) | `GET /api/dashboard`, `GET /api/badge` | `v_peminjaman_detail`, `v_pengembalian_detail` |
| `#/inventaris` | [inventaris.js](../FE/js/pages/inventaris.js) | `GET /api/inventaris`, `GET /api/kategori` | `v_katalog_inventaris` |
| `#/inventaris/{id}` | [detail.js](../FE/js/pages/detail.js) | `GET /api/inventaris/{id}`, `.../{id}/kalender` | `fn_kalender_ketersediaan`, `fn_maks_unit_tersedia` |
| `#/keranjang` | [keranjang.js](../FE/js/pages/keranjang.js) | `POST /api/peminjaman/batch` | `fn_jadwal_berdekatan`, `sp_ajukan_peminjaman` |
| `#/inventaris/{id}/ajukan` | [ajukan.js](../FE/js/pages/ajukan.js) | `GET /api/inventaris/{id}/cek`, `POST /api/peminjaman` | `fn_maks_unit_tersedia`, `sp_ajukan_peminjaman` |
| `#/pengajuan-saya/peminjaman` | [peminjaman.js](../FE/js/pages/peminjaman.js) | `GET /api/pengajuan-saya/peminjaman` | `v_peminjaman_detail` |
| `#/pengajuan-saya/pengembalian` | [pengembalian.js](../FE/js/pages/pengembalian.js) | `GET /api/pengajuan-saya/pengembalian`, `POST .../{id}/ajukan-ulang` | `v_pengembalian_detail` |
| `#/pengajuan-pj` | [pengajuan-pj.js](../FE/js/pages/pengajuan-pj.js) | `GET/POST /api/pengajuan-pj` | `trg_request_pj_validasi`, `sp_ajukan_pj` |
| `#/tata-tertib` | [tata-tertib.js](../FE/js/pages/tata-tertib.js) | — (data statis) | — |
| `#/profil` | [profil.js](../FE/js/pages/profil.js) | `POST /api/ubah-nama`, `.../ubah-whatsapp`, `.../cek-password`, `.../ubah-password` | `sp_ubah_password` |
| `#/reset-password` | [reset-password.js](../FE/js/pages/reset-password.js) | `GET /api/reset-password/cek`, `POST /api/reset-password` | `sp_reset_password_dengan_token` |
| `#/dashboard-pj` | [dashboard-pj.js](../FE/js/pages/dashboard-pj.js) | `GET /api/dashboard-pj` | `v_dashboard_pj` |
| `#/kelola/peminjaman` | [kelola-peminjaman.js](../FE/js/pages/kelola-peminjaman.js) | `GET /api/kelola-peminjaman`, `.../{id}/setujui`, `.../tolak`, `.../pengambilan` | `sp_proses_peminjaman`, `sp_pengambilan_barang` |
| `#/kelola/pengembalian` | [kelola-pengembalian.js](../FE/js/pages/kelola-pengembalian.js) | `GET /api/kelola-pengembalian`, `.../{id}/setujui`, `.../tolak` | `sp_setujui_pengembalian`, `sp_tolak_pengembalian` |
| `#/kelola/pengajuan-pj` | [kelola-pengajuan-pj.js](../FE/js/pages/kelola-pengajuan-pj.js) | `GET /api/kelola-pengajuan-pj`, `.../{id}/setujui` | `sp_proses_request_pj` |
| `#/kelola/pengguna` | [kelola-pengguna.js](../FE/js/pages/kelola-pengguna.js) | `GET/POST /api/kelola-pengguna`, `.../request-password/{id}/proses` | `sp_tambah_pengguna`, `sp_ubah_pengguna`, `sp_set_status_akun`, `sp_proses_request_password` |
| `#/kelola/inventaris` | [kelola-inventaris.js](../FE/js/pages/kelola-inventaris.js) | `GET/POST/PUT/DELETE /api/kelola-inventaris` | `v_inventaris`, `sp_hapus_inventaris` |
| `#/kelola/kategori` | [kelola-kategori.js](../FE/js/pages/kelola-kategori.js) | `GET/POST/PUT/DELETE /api/kelola-kategori` | `sp_hapus_kategori` |

**Kaitannya.** Rute hash menentukan menu (lihat [navigation.js](../FE/js/lib/navigation.js) `getNavForRole`); endpoint ditentukan [routes.php](../BE/src/routes.php); tiap endpoint berakhir di objek DB (Fase 2/5).

**Mengapa tabel ini penting.** Saat penguji menunjuk satu layar, Anda bisa langsung menyebut **rute → endpoint → objek DB** dalam satu tarikan napas — bukti bahwa tiap lapisan nyambung.

---

## 3. Urutan Demo (Babak)

Disusun **dari yang mudah dipahami ke yang mendalam** (sesuai alur belajar Fase 0→6). Setiap babak punya: layar/langkah, yang ditampilkan, contoh narasi, dan **titik tonjolkan**.

<!-- mermaid-checked: alias hanya teks biasa tanpa titik dua, tidak ada newline di dalam label -->
```mermaid
flowchart TD
    B0["Babak 0 Orientasi & Arsitektur"] --> B1["Babak 1 Login & Multi-OKI"]
    B1 --> B2["Babak 2 Alur Utama Peminjaman end-to-end"]
    B2 --> B3["Babak 3 Fitur Pendukung"]
    B3 --> B4["Babak 4 Kedalaman DB & Keamanan"]
    B4 --> B5["Babak 5 Penutup & Kualitas"]
```

### Babak 0 — Orientasi Produk & Arsitektur (Fase 0/2)

- **Tampilkan:** slide ringkas arsitektur *SPA Vanilla JS ⇄ REST PHP murni ⇄ PostgreSQL/Supabase*. Buka repositori: `FE/`, `BE/`, `docs/`.
- **Langkah demo:** tunjukkan **peta folder** (bukan mengetik kode): FE (`pages/`, `services/`, `state/`, `lib/`) dan BE (`public/index.php`, `src/handlers/`).
- **Contoh narasi:** "PinjemDulu tanpa framework: FE-nya SPA vanilla, BE-nya REST PHP murni, dan seluruh aturan bisnis ditaruh di PostgreSQL. Jadi tiap permintaan mengalir dari halaman → service → endpoint → objek database."
- **Titik tonjolkan:** prinsip **"tanpa dependensi"** (tanpa Composer/npm runtime) dan **"aturan bisnis hidup di DB"**.
- **Rujukan:** Fase 2 bagian 0.

### Babak 1 — Login & Multi-OKI (Fase 1 & 2)

- **Tampilkan:** `#/login` → login sebagai **Peminjam**, lalu (di jendela lain) sebagai **PJ**.
- **Langkah demo:**
  1. Login Peminjam → perhatikan FE menyimpan token ([`session.js`](../FE/js/state/session.js)) dan menyisipkan `Authorization: Bearer` di [`client.js`](../FE/js/services/client.js).
  2. Login PJ dengan **≥ 2 OKI** → gunakan **switch OKI** (`POST /api/auth/switch-oki`) → tunjukkan menu Pengelolaan menyaring ke OKI aktif.
  3. Buka `#/kelola/peminjaman` di OKI A, lalu pindah OKI B → data berubah.
- **Contoh narasi:** "Peran tidak ditanam di token; setelah token valid, peran dan keanggotaan dibaca ulang dari database lewat `me()`. Karena itu ganti peran atau ganti OKI langsung berlaku tanpa login ulang."
- **Titik tonjolkan:** (1) **JWT buatan sendiri** (HMAC SHA-256, tanpa library); (2) **`iat` vs `diubah_epoch`** → sesi lama otomatis gugur saat akun/keanggotaan berubah; (3) **isolasi multi-OKI**.
- **Rujukan:** Fase 1 #4–6, Fase 2 (`auth.php`), Fase 6 #1–2.

### Babak 2 — Alur Utama Peminjaman end-to-end (Fase 3, INTI)

Ikuti **5 langkah** siklus inti (lihat [PENJELASAN_FASE_3_ALUR_UTAMA.md](PENJELASAN_FASE_3_ALUR_UTAMA.md)):

1. **Peminjam mengajukan** — `#/inventaris` → detail → keranjang/`ajukan` → `POST /api/peminjaman` (atau `/batch`) → status **Diajukan**.
   - *Tonjolkan:* validasi tanggal **H+2** dan **kuota unit** dilakukan di DB (`sp_ajukan_peminjaman` + `fn_maks_unit_tersedia`), bukan di PHP.
2. **PJ menyetujui/menolak** — `#/kelola/peminjaman` → setujui/tolak → `sp_proses_peminjaman`. Status → **Disetujui**/**Ditolak**.
   - *Tonjolkan:* transisi status dijaga `trg_peminjaman_transisi`.
3. **Pengambilan barang (PJ)** — tombol pengambilan → `POST .../pengambilan` → unggah foto (bukti) → status → **Dipinjam**.
   - *Tonjolkan:* berkas disimpan sebagai **path** di DB, file fisik di storage; foto privat memakai **signed URL**.
4. **Peminjam mengajukan pengembalian** — `#/pengajuan-saya/pengembalian` → `POST .../{id}/pengembalian` (+ foto kondisi) → status **Menunggu**.
5. **PJ konfirmasi pengembalian** — `#/kelola/pengembalian` → setujui → status **Selesai** (kondisi inventaris ikut disinkronkan).
   - *Tonjolkan (paling kuat):* status **"Terlambat" tidak disimpan** — dihitung di view [`v_pengembalian_detail`](../BE/database/01_skema_final.sql). Inilah jawaban "kenapa data tidak pernah basi".

- **Contoh narasi:** "Satu siklus penuh: ajukan → disetujui → dipinjam → diajukan kembali → selesai. Setiap perpindahan status divalidasi di database, jadi aturan tak bisa dilewati dari jalur aplikasi mana pun."
- **Rujukan:** Fase 3 (seluruh), Fase 5 (view/trigger).

### Babak 3 — Fitur Pendukung (Fase 4)

Pilih **3–4** yang paling representatif (jangan semua, agar waktu cukup):

| Pilihan | Layar | Poin yang ditonjolkan |
| :--- | :--- | :--- |
| **A. Naik role jadi PJ** | `#/pengajuan-pj` → `#/kelola/pengajuan-pj` | Pengajuan unik per OKI (`trg_request_pj_validasi`), diproses PJ (`sp_proses_request_pj`); setelah disetujui, token lama pemohon gugur |
| **B. Lupa → reset password** | `#/login` (lupa) → PJ `#/kelola/pengguna` → `#/reset-password` | Token acak, DB hanya simpan **hash**; sekali pakai; rate-limit + captcha |
| **C. Kelola pengguna** | `#/kelola/pengguna` | **Cek NIM multi-OKI**: akun lama ditautkan, identitas global tak diduplikasi (`sp_tambah_pengguna`) |
| **D. Kelola inventaris** | `#/kelola/inventaris` | **Soft delete** + validasi peminjaman aktif sebelum hapus (`sp_hapus_inventaris`); unggah foto divalidasi MIME |
| **E. Kelola kategori** | `#/kelola/kategori` | CRUD + `sp_hapus_kategori` (tidak bisa hapus bila masih dipakai) |
| **F. Ubah profil** | `#/profil` | Password lama diverifikasi, baru disimpan sebagai hash (`sp_ubah_password`) |

- **Contoh narasi (contoh B):** "Lupa password memakai token sekali pakai: database hanya menyimpan hash-nya, tautan dikirim PJ lewat WhatsApp, dan saat pengguna membuka tautan token diperiksa dua kali — saat dibuka dan saat dikirim."
- **Titik tonjolkan:** **soft delete** (data tak hilang permanen), **hash token** (bukan token mentah), dan **pemisahan identitas global vs keanggotaan OKI**.
- **Rujukan:** Fase 4 #1–#10, Fase 6 #6 (rate-limit/captcha).

### Babak 4 — Kedalaman DB & Keamanan (Fase 5 + Fase 6)

- **Tampilkan:** tab DB/ERD. Tunjukkan **view** `v_peminjaman_detail`, **trigger** `trg_peminjaman_transisi`, dan **SP** `sp_ajukan_peminjaman`.
- **Langkah demo:**
  1. **Sengaja langgar aturan** — mis. minta lewat DB/endpoint untuk melampaui kuota atau tanggal < H+2 → tampil pesan galat berbahasa Indonesia (**422**) hasil `RAISE EXCEPTION` → diterjemahkan `map_pg_error`.
  2. Tunjukkan **`log_aktivitas`** berisi jejak status (dari `trg_log_status`).
  3. Tunjukkan **`log_aktivitas`/audit** dan jelaskan **RLS + REVOKE** (kebijakan default-deny, view `security_invoker`).
- **Contoh narasi:** "Aturan bisnis ditegakkan di database. Kalau ada yang melanggar kuota, Postgres menolak dan pesannya langsung tampil di UI — jadi aturan cuma ditulis sekali, di satu tempat."
- **Titik tonjolkan:** **pesan DB = pesan UI**, **audit di level trigger** (tak bisa dilewati), **default-deny RLS**.
- **Rujukan:** Fase 5 (DB mendalam), Fase 6 #3, #5, #9.

### Babak 5 — Penutup & Kualitas (Fase 6)

- **Tampilkan:** ringkasan keamanan (token, RLS, CORS, rate-limit, signed URL) + jalur pengujian.
- **Contoh narasi:** "Selain fitur, ada aspek lintas-potong: keamanan database, pembatasan laju, penyajian berkas ber-URL bertanda tangan, sampai pengujian otomatis dengan `node --test` dan uji SQL yang di-`ROLLBACK`."
- **Titik tonjolkan:** **CORS whitelist**, **signed URL** untuk file privat, **uji SQL tanpa efek samping**.
- **Rujukan:** Fase 6 #6, #7, #10, #13.

---

## 4. Titik Unggulan (Ringkasan untuk "Wow Moment")

| # | Titik unggulan | Kalimat singkat | Rujukan |
| :--- | :--- | :--- | :--- |
| 1 | Aturan bisnis di DB | "Kuota & tanggal divalidasi trigger/SP, bukan PHP." | Fase 5/6 #5 |
| 2 | "Terlambat" dihitung | "Status terlambat tak pernah disimpan — dihitung view." | Fase 3 #7 |
| 3 | 404 > 403 | "Data OKI lain seolah tidak ada." | Fase 6 #2 |
| 4 | RLS default-deny | "Anon key bocor pun tak menyentuh tabel." | Fase 6 #3 |
| 5 | JWT tanpa library | "HMAC + base64url, tanpa Composer." | Fase 6 #1 |
| 6 | Signed URL | "File privat tampil di `<img>` tanpa dibuka permanen." | Fase 6 #7 |
| 7 | Multi-OKI | "Satu akun, banyak OKI; peran/keanggotaan dari DB." | Fase 4 #6 / Fase 6 #2 |
| 8 | Soft delete | "Hapus inventaris = nonaktifkan, bukan DROP." | Fase 4 #8 |
| 9 | Audit trigger | "Riwayat status tak bisa dilewati jalur aplikasi." | Fase 6 #9 |
| 10 | Tanpa dependensi | "FE & BE tanpa framework/bundler." | Fase 1/2 |

---

## 5. Bank Pertanyaan Penguji (Q&A)

**Ini bagian apa.** Daftar pertanyaan yang paling mungkin muncul, dengan jawaban ringkas dan rujukan fase.

**Fungsinya buat apa.** Menjawab cepat, konsisten, dan **tidak mengarang** — termasuk jujur pada hal yang masih perlu diklarifikasi.

**Cara kerjanya.** Latih menjawab 1–2 kalimat; sisanya arahkan ke file/fase.

| Pertanyaan | Jawaban ringkas | Rujukan |
| :--- | :--- | :--- |
| Kenapa aturan bisnis ditaruh di DB, bukan di PHP? | Supaya satu sumber kebenaran; semua jalur (FE/API) tunduk aturan yang sama, dan pesannya langsung tampil di UI lewat `map_pg_error`. | Fase 6 #5 |
| Kenapa token tidak menyimpan peran? | Agar perubahan peran/OKI langsung berlaku; peran selalu dibaca ulang dari DB. | Fase 6 #1 |
| Bagaimana sesi lama dicabut saat akun berubah? | Token memuat `iat`; dibandingkan dengan `diubah_epoch` akun/keanggotaan — token lebih tua ditolak. | Fase 6 #1 |
| Bagaimana memastikan PJ OKI A tak melihat data OKI B? | Filter `id_organisasi` di handler + cek `fn_pastikan_pj` di SP + RLS; data asing dibalas **404**. | Fase 6 #2 |
| Apa yang terjadi bila anon key Supabase bocor? | Tidak ada pintu lewat Data API: RLS tanpa policy + REVOKE ke anon/authenticated. | Fase 6 #3 |
| Kenapa "Terlambat" tidak disimpan? | Agar tak perlu pembaruan terjadwal; cukup dihitung di view dari tanggal jatuh tempo vs hari ini. | Fase 3 #7 |
| Bagaimana file privat (foto kondisi) diamankan? | Hanya bisa dibuka via **URL bertanda tangan** berumur pendek; bucket privat dicek. | Fase 6 #7 |
| Bagaimana mencegah brute force login? | Rate-limit `rl_*` (berbasis file) + Cloudflare Turnstile. | Fase 6 #6 |
| Kenapa FE bisa menampilkan pesan galat per-field? | Validasi `f_*` mengumpulkan galat ke `$err` → **422** dengan `errors` per-field. | Fase 6 #4 |
| Bagaimana mencegah SQL injection / XSS? | Bind param + `EMULATE_PREPARES=false` (BE); `html\`\`` + `SafeHtml` (FE). | Fase 6 #4 |
| Mengapa "hari ini" konsisten di PHP & DB? | Sumber waktu tunggal dari DB (`fn_hari_ini()`/`now_epoch()`); PHP diset `Asia/Jakarta`. | Fase 6 #11 |
| Bagaimana audit perubahan status dilakukan? | `trg_log_status` menulis `log_aktivitas` untuk 4 tabel transaksi. | Fase 6 #9 |
| Apakah PJ boleh menonaktifkan akun sendiri? | Tidak; dijaga `sp_set_status_akun`. | Fase 4 #6 |
| Apa yang terjadi bila hapus inventaris sedang dipinjam? | Ditolak (validasi peminjaman aktif), dan hapus bersifat soft delete. | Fase 4 #8 |

**Catatan kejujuran (harus disebut bila ditanya, jangan diklaim sebagai fakta final):**

- **Masa berlaku token reset password:** handler menyiapkan pesan 24 jam, sedangkan skema menyimpan `token_kedaluwarsa` 7 hari → sebut sebagai **ketidaksesuaian yang perlu diputuskan tim**, bukan angka pasti. (Lihat catatan di [PRESENTASI_KELOLA_PENGGUNA_DAN_PASSWORD.md](PRESENTASI_KELOLA_PENGGUNA_DAN_PASSWORD.md).)
- **Status "Dikonfirmasi" pada request password:** sudah berubah saat token dibuat, sementara UI masih meminta PJ menekan konfirmasi pengiriman → jelaskan sebagai **tahapan UI**, bukan bukti WhatsApp terkirim.
- **Tata Tertib:** bagian keterlambatan masih **draf** di data statis → konfirmasi ke tim sebelum menyebut sebagai aturan final. (Lihat [PRESENTASI_TATA_TERTIB.md](PRESENTASI_TATA_TERTIB.md).)

---

## 6. Naskah Pembuka & Penutup

**Pembuka (contoh).** "PinjemDulu adalah sistem peminjaman inventaris tingkat OKI kampus. Arsitekturnya SPA vanilla JS di frontend, REST PHP murni di backend, dan PostgreSQL sebagai tempat aturan bisnis. Presentasi ini mengikuti satu siklus penuh: dari login, mengajukan, sampai pengembalian selesai — lalu masuk ke fitur pendukung dan aspek keamanannya."

**Penutup (contoh).** "Ringkasnya: alur inti sudah ditutup end-to-end, fitur pendukung melengkapinya, dan aspek lintas-potong seperti keamanan, audit, dan pengujian menjaga sistem tetap benar. Semua aturan bisnis terkonsentrasi di database, sehingga aplikasi tetap ramping namun konsisten."

---

## 7. Kontingensi Demo (Bila Ada yang Gagal)

| Gejala | Respons saat presentasi |
| :--- | :--- |
| BE lokal mati | Beralih ke API produksi (`env.js`) atau tampilkan data mock; jelaskan perbedannya |
| Data tab kosong | Pakai OKI lain / tunjukkan langsung di DB (view) sebagai bukti relasi |
| Captcha gagal | Jelaskan mekanisme Verifikasi Turnstile; jangan paksakan login berulang |
| Koneksi DB lambat | Tetap jelaskan alur lewat diagram/endpoint; lanjut ke babak berikutnya |
| Ditanya detail yang tak yakin | Arahkan ke file/dokumen fase (bagian 2) alih-alih menebak |

---

## 8. Ceklis Cakupan Fase (Agar Tidak Ada yang Terlewat)

| Fase | Tersentuh di | Tanda tercapai |
| :--- | :--- | :--- |
| Fase 1 (FE) | Babak 1 | Menyebut router/guard/state/service |
| Fase 2 (BE/DB) | Babak 0–1 | Menyebut front controller, auth, `v_*`/`sp_*` |
| Fase 3 (Utama) | Babak 2 | 5 langkah siklus ditunjukkan |
| Fase 4 (Pendukung) | Babak 3 | ≥ 3 fitur ditunjukkan |
| Fase 5 (DB) | Babak 4 | Menunjuk view/trigger/SP asli |
| Fase 6 (Cross-cutting) | Babak 4–5 | Menyebut RLS, signed URL, audit, CORS |

---

## 9. Ringkasan 7 Pertanyaan (untuk Presentasi Itu Sendiri)

1. **Bagian apa?** Ini **Fase 7**, fase penutup kurikulum — penghubung antara "materi" (Fase 1–6) dan "penyampaian".
2. **Fungsinya buat apa?** Menyediakan **naskah demo + narasi + antisipasi Q&A** yang siap dipakai.
3. **Cara kerjanya?** Enam babak berurutan (0→5), masing-masing punya layar, langkah, narasi, dan titik tonjolkan (bagian 3).
4. **Cara pakainya?** Persiapkan (bagian 1) → hafalkan peta (bagian 2) → latih babak (bagian 3) → pakai Q&A saat ditanya (bagian 5).
5. **Alurnya?** Orientasi → login/multi-OKI → siklus inti → fitur pendukung → kedalaman DB & keamanan → penutup.
6. **Kaitannya?** Memanfaatkan **seluruh** dokumen Fase 1–6; tiap babak menunjuk fase asal materi.
7. **Mengapa begitu?** Urutan **dari mudah ke mendalam** menurunkan beban kognitif penguji, sementara bank Q&A + catatan kejujuran mencegah klaim yang salah.

---

## 10. Titik Lanjut (Penutup Kurikulum)

Dengan Fase 7 selesai, **seluruh alur belajar PinjemDulu (Fase 1–7) lengkap**. Fase 5 (Database mendalam) sudah tercakup lewat [PENJELASAN_DATABASE_DETAIL.md](PENJELASAN_DATABASE_DETAIL.md), dan Fase 7 menutup rangkaian ini.

Langkah lanjutan yang bisa dipilih (bukan bagian dari 7 fase):
- **Gladi bersih** — jalankan babak 0–5 sekali penuh, catat bagian yang tersendat.
- **Lembar contekan 1 halaman** — ringkas bagian 2 (peta) + bagian 5 (Q&A) untuk dibawa saat tampil.
- **Menyesuaikan durasi** — buang/ringkas babak 3 (pendukung) bila waktu terbatas; babak 2 (alur utama) jangan dipotong.
