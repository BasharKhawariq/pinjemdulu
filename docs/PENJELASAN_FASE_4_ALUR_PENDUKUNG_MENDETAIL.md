# PENJELASAN FASE 4 — ALUR PENDUKUNG (FITUR DI LUAR SIKLUS INTI) — VERSI MENDETAIL (Baris per Baris)

> **Dokumen ini adalah versi MENDETAIL dari [PENJELASAN_FASE_4_ALUR_PENDUKUNG.md](PENJELASAN_FASE_4_ALUR_PENDUKUNG.md).**
> Tujuan: **mendampingi file aslinya**. Buka berkas di kiri editor (file `.js`/`.php`/`.sql`), buka dokumen ini di kanan. Semua **nomor baris (L…)** mengacu pada isi file saat ini (dicek ulang), agar pembaca bisa menunjuk baris yang sama persis.
>
> Bila file diedit, nomor bisa bergeser; patokan utamanya tetap **nama fungsi/identifier**.
>
> Gaya penjelasan tiap rentang: *"Bagian line X sampai Y menggunakan syntax …, yang di sini berfungsi sebagai …, yang nantinya dipakai untuk …, dengan mekanisme …"*, agar jawaban **7 pertanyaan** (bagian apa → fungsi → cara kerja → cara pakai → alur → kaitan → mengapa) otomatis terjawab.

---

## 0. Cara Memakai Dokumen Ini (Side-by-Side)

**Ini bagian apa.** Panduan teknis membaca dokumen berdampingan dengan file, khusus untuk **10 fitur pendukung** (di luar siklus peminjaman inti Fase 3).

**Fungsinya buat apa.** Sinkronisasi saat menjelaskan: menunjuk baris kode di kiri, membaca narasi di kanan.

**Cara kerjanya.**
1. Tiap **Fitur** (1–10) punya **Kartu Fitur** (ringkasan 7 pertanyaan) lalu **Telusur Baris** yang dibagi tiga lapis: **FE → BE → DB**.
2. Buka berkas lapis itu di panel kiri (mis. `FE/js/pages/pengajuan-pj.js`), gulir ke bagian bernama sama.
3. Tiap entri Telusur Baris menyebut rentang `L…–L…` + narasi syntax→fungsi→kegunaan→mekanisme.
4. Bagian 11–13 merangkum seluruh alur dan menandai titik lanjut ke Fase 5.

**Berkas yang perlu dibuka berdampingan (peta cepat).**

| Lapis | Berkas | Rentang penting |
| :--- | :--- | :--- |
| FE | [`pages/pengajuan-pj.js`](../FE/js/pages/pengajuan-pj.js) | L367–392 (submit+confirm), L439–524 (mount) |
| FE | [`services/request-pj.js`](../FE/js/services/request-pj.js) | L10–44, L46–72, L88–120, L138–183 |
| FE | [`pages/kelola-pengajuan-pj.js`](../FE/js/pages/kelola-pengajuan-pj.js) | L320–397 (clickHandler), L368–396 (approve/reject) |
| FE | [`pages/login.js`](../FE/js/pages/login.js) | L329–331 (tombol Lupa), L380–402 (forgot-submit) |
| FE | [`pages/reset-password.js`](../FE/js/pages/reset-password.js) | L83–134 (render), L136–236 (mount), L165–215 (aksi) |
| FE | [`services/auth.js`](../FE/js/services/auth.js) | L448–491, L498–543, L550–590, L597–630, L637–699, L720–778 |
| FE | [`pages/kelola-pengguna.js`](../FE/js/pages/kelola-pengguna.js) | L1461–1511, L1730–1974 |
| FE | [`services/users.js`](../FE/js/services/users.js) | L29–64, L72–205, L207–262, L268–361 |
| FE | [`pages/profil.js`](../FE/js/pages/profil.js) | L446–498, L512–549 |
| FE | [`pages/kelola-inventaris-form.js`](../FE/js/pages/kelola-inventaris-form.js) | L1012–1063 |
| FE | [`services/inventaris-kelola.js`](../FE/js/services/inventaris-kelola.js) | L32–38, L160–326 |
| FE | [`services/inventaris.js`](../FE/js/services/inventaris.js) | L462–567, L576–643, L741–748 |
| FE | [`pages/kelola-kategori.js`](../FE/js/pages/kelola-kategori.js) | L850–876, L889–943, L969–1011 |
| FE | [`services/kategori.js`](../FE/js/services/kategori.js) | L96–127, L139–214, L224–315, L325–368 |
| BE | [`handlers/pengajuan_pj.php`](../BE/src/handlers/pengajuan_pj.php) | L23–45, L48–69 |
| BE | [`handlers/kelola_pengajuan_pj.php`](../BE/src/handlers/kelola_pengajuan_pj.php) | L9–16, L18–39, L41–65 |
| BE | [`handlers/akun.php`](../BE/src/handlers/akun.php) | L71–152, L154–185, L188–228, L236–286, L308–330 |
| BE | [`handlers/kelola_pengguna.php`](../BE/src/handlers/kelola_pengguna.php) | L19–47, L53–118, L127–224, L230–311 |
| BE | [`handlers/kelola_inventaris.php`](../BE/src/handlers/kelola_inventaris.php) | L17–78, L80–98, L115–241 |
| BE | [`handlers/kelola_kategori.php`](../BE/src/handlers/kelola_kategori.php) | L9–30, L32–119 |
| BE | [`storage.php`](../BE/src/storage.php) | L10–22, L51–131, L133–136, L139–171 |
| DB | [`01_skema_final.sql`](../BE/database/01_skema_final.sql) | L37–166 (tabel), L258–289 (`fn_pastikan_pj`), L448–457 & L615–648 (trigger), L704–964 (SP kelola), L1098–1133 (SP PJ) |

---

## 0b. Mesin Status, Enum & Tabel Penopang Fase 4

**Telusur Baris**

- **DB `01_skema_final.sql` L37–47 — Tabel `pengguna` (akun global).** Bagian line 37 sampai 47 menggunakan syntax `CREATE TABLE pengguna (...)` yang di sini berfungsi menyimpan **identitas global** satu orang (bukan per-OKI), sehingga nama/WA/password tidak terduplikasi meski seseorang mengikuti banyak OKI. Mekanisme kolom kunci: `nim` (PK, varchar), `nama_pengguna`, `no_whatsapp`, `password_hash`, `created_at`/`updated_at`. **Baris terpenting L45** memasang `CHECK (password_hash ~ '^\$2[abxy]\$[0-9]{2}\$.{53}$')` — pola hash **bcrypt**; artinya password polos **ditolak** di tingkat tabel. Nantinya nilai `password_hash` selalu diisi trigger `trg_pengguna_password_default` (lihat bawah). Mekanisme: CHECK ini menjamin tak ada jalan pintas menyimpan password mentah.
- **DB `01_skema_final.sql` L49–58 — Tabel `anggota_organisasi` (keanggotaan OKI).** Bagian line 49 sampai 58 mendefinisikan tabel relasi **user ↔ OKI** dengan kolom `nim`, `id_organisasi`, `role role_pengguna`, `status_aktif`, dan **L57** `uq_anggota_nim_org` (unique gabungan nim+OKI). Nantinya konsep "satu akun banyak OKI" lahir dari sini: `pengguna` satu baris, `anggota_organisasi` bisa banyak baris. Mekanisme: `role` dan `status_aktif` **per OKI** — seseorang bisa jadi PJ di OKI A tetapi Peminjam di OKI B. Inilah yang dinaikkan `trg_request_pj_proses` dan diubah `sp_ubah_pengguna`/`sp_set_status_akun`.
- **DB `01_skema_final.sql` L60–67 — Tabel `kategori` (global).** Bagian line 60 sampai 67 mendefinisikan kategori barang dengan `id_kategori`, `nama_kategori`, `deleted_at`, dan **L67** `uq_kategori_nama`. Mekanisme: kategori **tidak** punya `id_organisasi` → dipakai semua OKI. Nantinya soft delete (`deleted_at`) memakai **unique index partial** sehingga nama bisa dipakai lagi setelah dihapus.
- **DB `01_skema_final.sql` L69–84 — Tabel `inventaris`.** Bagian line 69 sampai 84 mendefinisikan barang milik OKI (`id_organisasi`, `id_kategori`, `nama_barang`, `total_unit`, `kondisi`, `deskripsi`, `foto_path`, `deleted_at`) dengan **L84** `uq_inventaris_nama_oki`. Mekanisme: unique gabungan (OKI+nama) + `deleted_at IS NULL` → nama barang unik **per OKI** selama aktif. Nantinya `inventaris_pastikan_nama_unik` di BE sejalan dengan constraint ini.
- **DB `01_skema_final.sql` L135–150 — Tabel `request_pj`.** Bagian line 135 sampai 150 mendefinisikan pengajuan naik role: `id_request`, `nim`, `id_organisasi_pemohon`, `lampiran_path`, `status status_request_pj`, `diproses_oleh`, `alasan_penolakan`, `diproses_pada`, plus **L150** `uq_request_pj_menunggu` (**unique partial** khusus `status='Menunggu'`). Nantinya constraint partial inilah yang menegakkan "satu pengajuan menunggu per (nim, OKI)". Mekanisme: partial unique hanya mengunci baris berstatus `Menunggu`, sehingga riwayat pengajuan lama tidak menghalangi.
- **DB `01_skema_final.sql` L152–166 — Tabel `request_password`.** Bagian line 152 sampai 166 mendefinisikan tiket reset password: `id_request_password`, `nim`, `no_whatsapp`, `status status_request_password`, `pesan_terkirim`, `diproses_oleh`, `dikonfirmasi_pada`, dan **kolom token** `token_hash`, `token_kedaluwarsa`, `token_dipakai_pada`, plus **L166** `uq_request_password_menunggu`. Mekanisme: yang disimpan hanyalah **hash** token (bukan token asli) + masa berlaku + penanda sekali pakai. Nantinya `sp_proses_request_password` mengisi ketiga kolom token itu.
- **DB `01_skema_final.sql` L448–457 — `trg_pengguna_password_default` (password default = NIM).** Bagian line 448 sampai 457 menggunakan `CREATE FUNCTION trg_pengguna_password_default() RETURNS trigger` dengan isi **L451–453**: `IF NEW.password_hash IS NULL OR btrim(...)='' THEN NEW.password_hash := crypt(NEW.nim, gen_salt('bf',10)) END IF` yang di sini berfungsi memberi **password awal = NIM** (di-hash bcrypt) saat baris pengguna dibuat tanpa password. Nantinya `sp_tambah_pengguna` cukup `INSERT INTO pengguna (nim, nama_pengguna, no_whatsapp)` tanpa menyebut hash. Mekanisme: dipasang `BEFORE INSERT` (L456–457) sehingga berjalan otomatis; ini menjelaskan pesan FE "Password awal sama dengan NIM".
- **DB `01_skema_final.sql` L651–668 — `trg_log_status` (audit trail).** Bagian line 651 sampai 668 mendefinisikan trigger audit generik yang mencatat tiap perubahan `status` ke tabel `log_aktivitas`. Dua di antaranya menyentuh Fase 4: **L667** `trg_log_request_pj` dan **L668** `trg_log_request_pass`. Nantinya setiap setujui/tolak pengajuan PJ dan setiap proses/konfirmasi request password otomatis terekam. Mekanisme: `TG_ARGV[0]` memberi nama kolom PK sehingga satu fungsi dipakai 4 tabel.
- **Peta `status_request_pj` & `status_request_password` (enum L9–L10).** Nilai tertutup: `request_pj` ∈ `Menunggu|Disetujui|Ditolak`; `request_password` ∈ `Menunggu|Dikonfirmasi`. Di FE, `FE/js/lib/constants.js` memetakan nilai ini ke label tampil. Nantinya perubahan nilai enum inilah yang memicu `trg_request_pj_proses` (naik role).

---

## Fitur 1 — Peminjam Mengajukan Naik Role menjadi PJ

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Self-service seorang Peminjam mengajukan diri jadi PJ, dengan surat rekomendasi |
| Fungsinya? | Membuat baris `request_pj` `Menunggu` + lampiran; saat disetujui role otomatis naik |
| Cara kerjanya? | FE kirim `FormData` → `POST /api/pengajuan-pj` → BE cek duplikat + `storage_put` → SP `sp_ajukan_pj` + trigger validasi |
| Cara pakainya? | Peminjam buka *Pengajuan PJ* → unggah surat rekomendasi → *Kirim* |
| Alurnya? | page → service (multipart) → handler → SP → trigger → `201 {idRequest}` |
| Kaitannya? | `storage.php` (bucket privat `lampiran-pj`), `helpers.php`, `routes.php` (akses `peminjam`), tabel `request_pj` |
| Mengapa? | Unique partial `uq_request_pj_menunggu` menegakkan "1 pengajuan menunggu" di DB; validasi role di trigger |

**Telusur Baris (FE)**

- **FE `pages/pengajuan-pj.js` L367–392 — `submitForm()` → `confirmSend()`.** Bagian line 367 sampai 392 menggunakan blok dua fungsi yang di sini berfungsi **memvalidasi di klien lalu mengirim FormData**. Mekanisme: **L367–375** `submitForm()` memeriksa apakah berkas lampiran sudah dipilih; bila belum, set galat form dan membatalkan (tidak ada request jaringan). **L377–392** `confirmSend()` memanggil `createRequestPj({ lampiran: file }, user)` (L382), lalu **L383–391** menangani hasil: sukses → tampilkan dialog berhasil + muat ulang daftar; galat → tampilkan pesan `err.message` (mis. "Masih ada pengajuan PJ yang menunggu keputusan"). Nantinya berkas yang divalidasi di sini adalah surat rekomendasi 1 file. Mekanisme: memisahkan "cek berkas" dari "kirim" mencegah unggahan sia-sia.
- **FE `pages/pengajuan-pj.js` L439–524 — `mount()` (perakitan halaman).** Bagian line 439 sampai 524 mendefinisikan `mount()` yang di sini berfungsi merender halaman dan memasang event listener aksi. Mekanisme: memuat daftar pengajuan (via service), menyusun state halaman, lalu memasang handler klik/tombol yang memetakan `data-action` ke `submitForm`/`confirmSend`. Nantinya seluruh interaksi halaman ini bermuara ke dua fungsi itu. Mekanisme: pola SPA "render → pasang listener → tunggu aksi".
- **FE `services/request-pj.js` L138–183 — `createRequestPj()` (kirim multipart).** Bagian line 138 sampai 183 mendefinisikan `export async function createRequestPj({ lampiran }, user)` yang di sini berfungsi **menjembatani FE→API** untuk pengajuan PJ. Mekanisme: **L143–148** membangun `FormData` dan `formData.set('lampiran', file)` (nama field yang dilihat BE = `lampiran`); **L149–152** bila bukan mock → `apiFetch('/api/pengajuan-pj', { method:'POST', body: formData, ... })`. Nantinya pengiriman `FormData` membuat `apiFetch` **tidak** menyetel `Content-Type` (biar browser menulis boundary sendiri, lihat Fase 1 `client.js`). Mekanisme: jalur mock meniru bentuk respons yang sama agar UI identik di demo.
- **FE `services/request-pj.js` L10–44 & L88–120 — `getRequestPj()` & `getRequestPjSaya()`.** Bagian line 10 sampai 44 dan 88 sampai 120 mendefinisikan dua pembaca daftar (untuk PJ dan untuk pemohon). Mekanisme: keduanya memanggil `apiFetch` dengan query `status`/`page`, lalu menormalkan bentuk `{ data, meta }` agar tabel FE konsisten. Nantinya daftar ini yang menampilkan status `Menunggu/Disetujui/Ditolak`. Mekanisme: satu pola paginasi dipakai ulang di semua halaman list.

**Telusur Baris (BE)**

- **BE `handlers/pengajuan_pj.php` L48–69 — `h_pengajuan_pj_buat()`.** Bagian line 48 sampai 69 mendefinisikan `function h_pengajuan_pj_buat(array $p): void` yang di sini berfungsi **memvalidasi berkas, mencegah unggahan sia-sia, menyimpan lampiran, lalu memanggil SP**. Mekanisme berurutan: **L52** `upload_validasi('lampiran', MIME_LAMPIRAN, true, $err, 'Lampiran surat')` — wajib, MIME nyata diverifikasi, ≤ 2 MB; **L55–61** cek awal `SELECT 1 FROM request_pj WHERE nim=… AND id_organisasi_pemohon=… AND status='Menunggu'`; bila ada → `fail(422,'ATURAN_BISNIS', …)` **sebelum** menyimpan file; **L63** `storage_put('lampiran-pj', $file)` menyimpan ke bucket **privat** (nanti disajikan lewat URL bertanda tangan, Fitur 10); **L64–67** `bersihkan_jika_gagal([$path], fn() => db_val('SELECT sp_ajukan_pj(...)'))` — bila SP gagal, file yang terlanjur diunggah **dihapus**; **L68** `json_out([...], 201)`. Nantinya `idRequest` dipakai FE untuk konfirmasi. Mekanisme: `bersihkan_jika_gagal` mencegah file yatim (tersimpan di storage tapi transaksi DB batal).
- **BE `handlers/pengajuan_pj.php` L23–45 — `h_pengajuan_pj_list()` & `h_pengajuan_pj_detail()`.** Bagian line 23 sampai 45 mendefinisikan dua pembaca untuk sisi pemohon. Mekanisme: **L23–34** daftar difilter `nim_pemohon = me()['nim']` **dan** `id_organisasi_pemohon = me()['id_organisasi']` (pemohon hanya melihat pengajuannya sendiri di OKI aktifnya), membaca view `v_request_pj_detail`; **L36–45** detail memakai `ambil_atau_404(...)` dengan filter pemilik yang sama → bila bukan miliknya = **404**. Nantinya `req_pj_detail_map` mengubah `lampiran_path` → `lampiran_url` (URL bertanda tangan). Mekanisme: memfilter di SQL memastikan tak ada kebocoran lintas pemohon/OKI.

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L1098–1111 — `sp_ajukan_pj`.** Bagian line 1098 sampai 1111 mendefinisikan `CREATE FUNCTION sp_ajukan_pj(p_nim, p_lampiran_path, p_id_organisasi_pemohon) RETURNS integer`. Mekanisme: **L1102–1104** bila `p_id_organisasi_pemohon IS NULL` → `RAISE EXCEPTION 'Hanya pengguna aktif berrole Peminjam yang dapat mengajukan PJ'`; **L1105–1107** `INSERT INTO request_pj (nim, id_organisasi_pemohon, lampiran_path) … RETURNING id_request INTO v_id`; **L1109–1110** `EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Masih ada pengajuan PJ yang menunggu keputusan'`. Nantinya nilai `v_id` dikembalikan BE sebagai `idRequest`. Mekanisme: SP **tipis** — ia mengandalkan `uq_request_pj_menunggu` (L150) untuk aturan "satu menunggu", dan trigger untuk validasi role.
- **DB `01_skema_final.sql` L615–631 — `trg_request_pj_validasi`.** Bagian line 615 sampai 631 mendefinisikan `CREATE FUNCTION trg_request_pj_validasi() RETURNS trigger` yang dijalankan `BEFORE INSERT` (L630–631) sehingga **memvalidasi sekaligus menormalkan** baris. Mekanisme: **L618–626** bila `id_organisasi_pemohon IS NULL` **atau** tidak ada keanggotaan `status_aktif AND role='Peminjam'` di OKI itu → `RAISE EXCEPTION 'Hanya pengguna aktif berrole Peminjam yang dapat mengajukan PJ'`; **L627** memaksa `NEW.status := 'Menunggu'` (klien tak bisa menyetel status lain). Nantinya `status='Menunggu'` inilah yang mengaktifkan unique partial. Mekanisme: validasi role di **DB** (bukan hanya BE) memastikan aturan tetap berlaku apa pun jalur inputnya.
- **DB `01_skema_final.sql` L135–150 — struktur `request_pj` + `uq_request_pj_menunggu`.** Bagian line 135 sampai 150 (dibahas di Bagian 0b) menyediakan kolom `lampiran_path` dan constraint unique partial. Nantinya penyimpanan path lampiran memakai bucket privat. Mekanisme: unique partial = "hanya satu baris berstatus `Menunggu`" per (nim, OKI).

---

## Fitur 2 — PJ Memproses Pengajuan PJ (Setujui / Tolak)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Sisi PJ memutus pengajuan: `Menunggu → Disetujui` atau `→ Ditolak` |
| Fungsinya? | Bila disetujui, role pemohon **naik otomatis** menjadi Penanggung Jawab |
| Cara kerjanya? | FE panggil `…/{id}/setujui|tolak` → BE cek kepemilikan OKI → SP `sp_proses_request_pj` + `fn_pastikan_pj` |
| Cara pakainya? | PJ buka *Kelola Pengajuan PJ* → buka surat → *Setujui*/*Tolak* (tolak wajib alasan) |
| Alurnya? | page → service → `POST …/{id}/setujui` → `req_pj_milik_oki` → SP → `UPDATE status` → trigger naik role → `200` |
| Kaitannya? | `auth.php` (guard `pj`), `helpers.php`, tabel `anggota_organisasi` (berubah) |
| Mengapa? | Role dinaikkan **oleh trigger** (bukan kode BE) → selalu konsisten; otoritas dicek dua lapis |

**Telusur Baris (FE)**

- **FE `pages/kelola-pengajuan-pj.js` L320–397 — `clickHandler` (dispatcher aksi).** Bagian line 320 sampai 397 mendefinisikan `clickHandler` yang di sini berfungsi menerjemahkan klik tombol menjadi pemanggilan service. Mekanisme: blok **L368–396** menangani aksi `confirm-approve`/`confirm-reject`: menyiapkan konfirmasi, mengambil `id` dari `dataset`, lalu **L372** `await updateMockRequestPjStatus(id, nextStatus, { alasan })`. Nantinya tabel di-refresh menampilkan status baru. Mekanisme: satu handler terpusat (`data-action`) agar penambahan aksi mudah.
- **FE `services/request-pj.js` L46–72 — `updateMockRequestPjStatus()`.** Bagian line 46 sampai 72 mendefinisikan `export async function updateMockRequestPjStatus(id, status, extra)` yang di sini berfungsi memilih endpoint setujui/tolak. Mekanisme: **L51–53** bila `status==='Disetujui'` → `apiFetch('/api/kelola-pengajuan-pj/'+id+'/setujui', { method:'POST' })`; **L55–58** bila tolak → `…/tolak` dengan body `{ alasan: extra.alasan }`. Nantinya respons `{ message }` dipakai untuk toast sukses. Mekanisme: alasan hanya dikirim pada jalur tolak (sesuai kontrak BE `h_kj_tolak`).

**Telusur Baris (BE)**

- **BE `handlers/kelola_pengajuan_pj.php` L9–16 — `req_pj_milik_oki()` (gerbang kepemilikan).** Bagian line 9 sampai 16 mendefinisikan `function req_pj_milik_oki(int $id): array` yang di sini berfungsi memastikan pengajuan **milik OKI si PJ**. Mekanisme: `ambil_atau_404('SELECT id_request, status FROM v_request_pj_detail WHERE id_request = :id AND id_organisasi_pemohon = :org', …)` — bila tak ketemu (termasuk milik OKI lain) → **404**, bukan 403. Nantinya kedua handler aksi memanggil ini sebelum menyentuh SP. Mekanisme: 404 dipilih agar keberadaan data OKI lain tak bocor (prinsip konsisten di seluruh BE).
- **BE `handlers/kelola_pengajuan_pj.php` L41–50 — `h_kj_setujui()`.** Bagian line 41 sampai 50 mendefinisikan `function h_kj_setujui(array $p): void` yang di sini berfungsi menyetujui pengajuan. Mekanisme: **L43** `path_id($p)`; **L44** `req_pj_milik_oki($id)`; **L45–48** `db_one("SELECT sp_proses_request_pj(CAST(:id AS integer), CAST(:nim AS varchar), 'Setujui', NULL)", …)`; **L49** `json_out(['message' => 'Pengajuan PJ disetujui, role pemohon sekarang Penanggung Jawab'])`. Nantinya role pemohon naik di `anggota_organisasi`. Mekanisme: handler **tipis** — logika di SP + trigger.
- **BE `handlers/kelola_pengajuan_pj.php` L53–65 — `h_kj_tolak()`.** Bagian line 53 sampai 65 mendefinisikan `function h_kj_tolak(array $p): void` yang di sini berfungsi menolak pengajuan (wajib alasan). Mekanisme: **L57** `f_str('alasan', $err, true, 500, 'Alasan penolakan')` mewajibkan alasan ≤ 500 karakter; **L58** `validasi_selesai($err)`; **L59** `req_pj_milik_oki($id)`; **L60–62** SP dengan aksi `'Tolak'` + `CAST(:alasan AS text)`. Nantinya status jadi `Ditolak` + alasan tersimpan. Mekanisme: alasan wajib ganda — di FE (validasi) dan di DB (`RAISE EXCEPTION 'Alasan penolakan wajib diisi'`).
- **BE `handlers/kelola_pengajuan_pj.php` L18–39 — `h_kj_list()` & `h_kj_detail()`.** Bagian line 18 sampai 39 menyajikan daftar/detail untuk PJ. Mekanisme: daftar difilter `id_organisasi_pemohon = me()['id_organisasi']`, diurut `(status='Menunggu') DESC` agar yang menunggu di atas (**L27**); detail memakai `req_pj_detail_map` sehingga `lampiran_url` siap dibuka PJ (**L38**). Nantinya PJ membuka surat rekomendasi dari URL bertanda tangan (Fitur 10). Mekanisme: urutan `Menunggu` dulu mempercepat kerja PJ.

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L1113–1133 — `sp_proses_request_pj`.** Bagian line 1113 sampai 1133 mendefinisikan `CREATE FUNCTION sp_proses_request_pj(p_id_request, p_pj_nim, p_aksi, p_alasan DEFAULT NULL) RETURNS void`. Mekanisme: **L1117–1119** `SELECT r.id_organisasi_pemohon, r.status INTO … FOR UPDATE` (mengunci baris, cegah balapan); **L1120** `IF NOT FOUND → 'Pengajuan PJ tidak ditemukan'`; **L1121** `PERFORM fn_pastikan_pj(p_pj_nim, v_org)` — memastikan pemanggil **PJ OKI yang sama dengan pemohon**; **L1122** bila `v_status <> 'Menunggu'` → `'Pengajuan sudah diproses'` (anti-proses ganda); **L1124–1125** cabang `setujui` → `UPDATE request_pj SET status='Disetujui', diproses_oleh=…`; **L1126–1129** cabang `tolak` → alasan wajib + `UPDATE … status='Ditolak', alasan_penolakan=btrim(p_alasan)`; **L1130–1131** aksi lain → exception. Nantinya `UPDATE status='Disetujui'` memicu `trg_request_pj_proses`. Mekanisme: `FOR UPDATE` + cek status menjamin keputusan hanya sekali.
- **DB `01_skema_final.sql` L633–648 — `trg_request_pj_proses` (penaik role).** Bagian line 633 sampai 648 mendefinisikan `CREATE FUNCTION trg_request_pj_proses() RETURNS trigger` dipasang `BEFORE UPDATE OF status … WHEN (OLD.status IS DISTINCT FROM NEW.status)` (L646–648). Mekanisme: **L636–638** bila `OLD.status <> 'Menunggu'` → `RAISE EXCEPTION 'Pengajuan sudah diproses dan tidak dapat diproses ulang'`; **L639** `NEW.diproses_pada := now()`; **L640–643** bila `NEW.status='Disetujui'` → `UPDATE anggota_organisasi SET role='Penanggung Jawab' WHERE nim=NEW.nim AND id_organisasi=NEW.id_organisasi_pemohon`. Nantinya inilah momen role berubah. Mekanisme: **role dinaikkan trigger, bukan kode BE** → perubahan tak bisa "lupa diupdate" dan tetap benar bila ada jalur lain yang mengubah status.
- **DB `01_skema_final.sql` L258–289 — `fn_pastikan_pj` (otoritas PJ).** Bagian line 258 sampai 289 mendefinisikan fungsi gerbang otorisasi PJ. Mekanisme: **L262–279** bila `p_id_organisasi` diberi, cari keanggotaan `status_aktif AND role='Penanggung Jawab'`; bila orangnya PJ di OKI **lain** → pesan `'Anda hanya dapat mengelola data milik OKI Anda sendiri'`; bila bukan PJ sama sekali → `'Aksi ini hanya untuk Penanggung Jawab aktif'`; **L281–288** bila `p_id_organisasi` NULL ambil keanggotaan PJ pertama. Nantinya hampir semua SP Fase 4 memanggil fungsi ini. Mekanisme: **pertahanan lapis kedua** (lapis pertama: `req_pj_milik_oki` di BE).

---

## Fitur 3 — Lupa Password (Self-Service, Publik)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Pemulihan akun tanpa login (tombol *Lupa Password* di halaman login) |
| Fungsinya? | Mengirim permintaan reset ke PJ OKI pemohon, verifikasi NIM + WhatsApp + captcha |
| Cara kerjanya? | FE kirim `{nim,noWhatsapp,captchaToken}` → BE rate-limit + captcha → SP `sp_ajukan_lupa_password` |
| Cara pakainya? | Login → *Lupa Password* → isi NIM + WA → selesaikan captcha → *Kirim* |
| Alurnya? | login.js → auth.js `lupaPassword` → `POST /api/lupa-password` → handler → SP → `201 {message}` |
| Kaitannya? | `akun.php` (`captcha_verify`), `helpers.php` (`rl_*`), tabel `request_password` |
| Mengapa? | Pesan seragam anti-enumerasi + rate-limit + captcha; normalisasi nomor `62…`↔`0…` |

**Telusur Baris (FE)**

- **FE `pages/login.js` L329–331 — tombol "Lupa Password?".** Bagian line 329 sampai 331 merender tombol yang di sini berfungsi membuka dialog lupa password (menyalakan flag modal). Nantinya dialog ini memuat form NIM + WA + captcha. Mekanisme: aksi UI sederhana → ubah state modal → render ulang.
- **FE `pages/login.js` L380–402 — aksi `forgot-submit-confirm`.** Bagian line 380 sampai 402 menggunakan blok handler yang di sini berfungsi mengirim permintaan lupa password. Mekanisme: **L382** `lupaPassword({ nim, noWhatsapp })`; **L386–395** mendeteksi galat khusus WhatsApp (`WHATSAPP_TIDAK_SESUAI`/`NIM_TIDAK_TERDAFTAR`) dan menampilkan pesan di field yang tepat. Nantinya sukses menampilkan pesan "Permintaan … dikirim ke PJ OKI Anda". Mekanisme: pemetaan `err.code` → pesan field-specific agar UX jelas.
- **FE `services/auth.js` L637–699 — `lupaPassword()`.** Bagian line 637 sampai 699 mendefinisikan `export async function lupaPassword(payload)` yang di sini berfungsi memvalidasi nomor lalu mengirim request. Mekanisme: **L642–653** wajib NIM & WA; **L654–664** normalisasi digit: buang non-digit, bila mulai `62` → potong jadi gaya Indonesia, lalu wajib 10–20 digit; **L666–690** jalur mock meniru logika (cari user, cocokkan nomor); **L692–698** jalur nyata `apiFetch('/api/lupa-password', { method:'POST', body:{ nim, noWhatsapp } })`. Nantinya penormalan klien ini **kembar** dengan normalisasi `62→0` di DB. Mekanisme: validasi ganda klien+server mengurangi request tak valid.

**Telusur Baris (BE)**

- **BE `handlers/akun.php` L154–185 — `h_lupa_password()`.** Bagian line 154 sampai 185 mendefinisikan `function h_lupa_password(array $p): void` yang di sini berfungsi **melindungi endpoint publik ini dengan rate-limit + captcha** sebelum menyentuh DB. Mekanisme berurutan: **L157–165** validasi format NIM & WA (min 8 digit); **L167–168** `rl_check('lupa-ip:'.client_ip(), 10, 900)` + `rl_hit(...)` — maks 10 permintaan/15 menit per IP; **L169** `captcha_verify(body()['captchaToken'] ?? null)` (Turnstile); **L171–183** panggil `sp_ajukan_lupa_password`, lalu memetakan pesan SP: "NIM tidak terdaftar" → **404** `NIM_TIDAK_TERDAFTAR`, "Nomor WhatsApp" → **400** `WHATSAPP_TIDAK_SESUAI`; **L184** sukses `json_out([...], 201)`. Nantinya `request_password` `Menunggu` muncul di sisi PJ. Mekanisme: **rate-limit + captcha di depan** menahan penyalahgunaan; pemetaan pesan spesifik hanya di BE (DB tetap seragam).

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L721–762 — `sp_ajukan_lupa_password`.** Bagian line 721 sampai 762 mendefinisikan `CREATE FUNCTION sp_ajukan_lupa_password(p_nim, p_no_whatsapp) RETURNS integer`. Mekanisme: **L730–733** cari `no_whatsapp`; bila NIM tak ada → `RAISE EXCEPTION 'NIM tidak terdaftar'`; **L735–736** normalisasi input (`62…`→`0…`); **L738–744** bila WA di DB ada, normalisasi & bandingkan, jika beda → `RAISE EXCEPTION 'Nomor WhatsApp tidak terdaftar pada NIM tersebut'`; **L745–747** bila WA DB kosong, isi otomatis dengan input; **L749–754** batalkan token lama milik peminjam yang belum terpakai (status `Dikonfirmasi`); **L758–760** `INSERT … ON CONFLICT (nim) WHERE status='Menunggu' DO UPDATE SET no_whatsapp = EXCLUDED.no_whatsapp RETURNING id_request_password INTO v_id`. Nantinya `v_id` dipakai PJ untuk memproses (Fitur 4). Mekanisme: `ON CONFLICT` pada **unique partial** membuat pengulangan pengajuan "Menunggu" hanya memperbarui baris, bukan menumpuk.
- **DB `01_skema_final.sql` L152–166 — struktur `request_password`.** Bagian line 152 sampai 166 (lihat Bagian 0b) menyediakan kolom token & `uq_request_password_menunggu`. Nantinya status awal `Menunggu`. Mekanisme: partial unique = "satu tiket menunggu per NIM".

---

## Fitur 4 — Request Password oleh PJ (Proses & Konfirmasi)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Sisi PJ menindaklanjuti permintaan lupa password dari Fitur 3 |
| Fungsinya? | Membuat **token reset sekali pakai** + tautan & pesan WhatsApp untuk peminjam |
| Cara kerjanya? | FE *Proses* → BE buat token (kembalikan asli sekali) → FE salin/kirim WA → FE *Konfirmasi* |
| Cara pakainya? | PJ buka *Kelola Pengguna → Request Password* → *Proses* → kirim via WhatsApp → *Konfirmasi* |
| Alurnya? | page → service → `POST …/{id}/proses` → handler → SP → `200 {tautanReset,pesan,waUrl}` → `…/konfirmasi` |
| Kaitannya? | `auth.php` (guard `pj`), `env('FRONTEND_URL')`, SP `sp_proses/konfirmasi_request_password` |
| Mengapa? | Hanya **hash** token disimpan; token sekali pakai; pesan disamarkan sebelum disimpan |

**Telusur Baris (FE)**

- **FE `pages/kelola-pengguna.js` L1858–1895 — aksi `rp-do-approve` (proses).** Bagian line 1858 sampai 1895 menggunakan blok handler yang di sini berfungsi meminta token lalu menyiapkan tautan WA. Mekanisme: **L1861** `prosesRequestPassword(id)`; **L1868** mengekstrak token dari `tautanReset`; **L1879–1881** membangun `waUrl` (bila BE belum memberi) dengan menggabungkan nomor + pesan. Nantinya dialog menampilkan `tautanReset` + `pesan` + tombol buka WhatsApp. Mekanisme: FE menyiapkan fallback tautan WA bila BE tidak menyertakannya.
- **FE `pages/kelola-pengguna.js` L1898–1958 — `copy-rp-message`, `to-confirm-send`, `do-confirm-send`.** Bagian line 1898 sampai 1958 mendefinisikan blok aksi salin pesan & konfirmasi kirim. Mekanisme: **L1898–1921** menyalin pesan ke clipboard; **L1924–1928** membuka dialog konfirmasi; **L1938–1958** `konfirmasiRequestPassword(id, pesan)` (**L1946**) → kirim penanda "sudah dikirim". Nantinya status tiket menjadi `Dikonfirmasi`. Mekanisme: memisahkan "salin/kirim" dari "tandai terkirim" karena pengiriman WA dilakukan PJ di luar sistem (manual).
- **FE `services/users.js` L326–342 & L349–361 — `prosesRequestPassword()` & `konfirmasiRequestPassword()`.** Bagian line 326 sampai 361 mendefinisikan dua simpan. Mekanisme: masing-masing `apiFetch('/api/kelola-pengguna/request-password/'+id+'/proses'|'/konfirmasi', { method:'POST', body })` (konfirmasi mengirim `{ pesan }`). Nantinya respons proses memuat `tautanReset`/`pesan`/`waUrl`. Mekanisme: dua endpoint terpisah mencerminkan dua langkah nyata (buat tautan, lalu tandai terkirim).

**Telusur Baris (BE)**

- **BE `handlers/kelola_pengguna.php` L273–292 — `h_rp_proses()`.** Bagian line 273 sampai 292 mendefinisikan `function h_rp_proses(array $p): void` yang di sini berfungsi **membuat token dan menyiapkan tautan + pesan**. Mekanisme: **L277** `req_pass_milik_oki($id, true)` — tiket harus milik OKI PJ **dan** peminjam masih anggota aktif; **L278–281** `db_val('SELECT sp_proses_request_password(...)')` mengembalikan **token mentah SEKALI**; **L282** `$tautan = rtrim(env('FRONTEND_URL'),'/').'/reset-password?token='.$token`; **L283–284** menyusun pesan berbahasa Indonesia; **L285–291** `json_out(['tautanReset'=>…, 'pesan'=>…, 'waUrl'=>'https://wa.me/'.wa_internasional(no_whatsapp).'?text='.rawurlencode($pesan), 'berlakuSampai'=>…])`. Nantinya PJ mengirim `pesan` via WhatsApp ke peminjam. Mekanisme: token asli hanya ada di respons ini; DB menyimpan hash-nya (lihat SP).
- **BE `handlers/kelola_pengguna.php` L295–311 — `h_rp_konfirmasi()`.** Bagian line 295 sampai 311 mendefinisikan `function h_rp_konfirmasi(array $p): void` yang di sini berfungsi menandai "sudah dikirim" **tanpa menyimpan token mentah**. Mekanisme: **L300–301** `f_str('pesan', …, true, 2000, 'Pesan')`; **L302** `req_pass_milik_oki($id, true)`; **L305** `$aman = preg_replace('/[0-9a-f]{64}/i', '[token disembunyikan]', $pesan)` — **menyamarkan string 64-heks (token) bila ikut tertulis di pesan**; **L306–309** `sp_konfirmasi_request_password(id, nim, $aman, org)`. Nantinya `pesan_terkirim` tersimpan tanpa token. Mekanisme: penyamaran di BE mencegah token mentah tersimpan di kolom pesan.
- **BE `handlers/kelola_pengguna.php` L230–245 — `req_pass_milik_oki()`.** Bagian line 230 sampai 245 mendefinisikan gerbang kepemilikan tiket. Mekanisme: `ambil_atau_404('SELECT … FROM v_request_password_detail WHERE id_request_password=:id AND id_organisasi_pemohon=:org' + $extra)`; bila `$wajibAktif`, tambah subquery `EXISTS (anggota_organisasi … status_aktif)` sehingga tiket peminjam nonaktif dianggap tidak ada. Nantinya dipakai proses & konfirmasi. Mekanisme: filter OKI + status aktif → **404** (bukan 403), konsisten dengan prinsip kebocoran data.
- **BE `handlers/kelola_pengguna.php` L247–267 — `h_rp_list()` & `h_rp_detail()`.** Bagian line 247 sampai 267 menyajikan daftar/detail tiket untuk PJ. Mekanisme: daftar difilter `id_organisasi_pemohon = org`, plus syarat `(status='Dikonfirmasi' OR anggota masih aktif)` (**L252–255**), urut `Menunggu` dulu (**L261**). Nantinya PJ melihat antrean tiket. Mekanisme: syarat status-atau-aktif mencegah tiket peminjam nonaktif menggantung.

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L765–805 — `sp_proses_request_password` (buat token).** Bagian line 765 sampai 805 mendefinisikan `CREATE FUNCTION sp_proses_request_password(p_id_request, p_pj_nim, p_id_organisasi) RETURNS text`. Mekanisme: **L769–772** wajib `p_id_organisasi` + `fn_pastikan_pj`; **L774–777** `SELECT r.status, r.nim … FOR UPDATE` (kunci baris, cegah dua PJ memproses bersamaan); **L779–784** pastikan peminjam masih anggota aktif OKI PJ, else 'Request password tidak ditemukan'; **L786** bila sudah `Dikonfirmasi` → 'Request sudah dikonfirmasi'; **L788–793** invalidasi token lama milik peminjam yang belum terpakai; **L795** `v_token := encode(gen_random_bytes(32),'hex')` (64 heks); **L796–803** `UPDATE … SET token_hash = encode(digest(v_token,'sha256'),'hex'), token_kedaluwarsa = now() + interval '7 days', token_dipakai_pada = NULL, status='Dikonfirmasi', diproses_oleh=…, dikonfirmasi_pada=now()`; **L804** `RETURN v_token`. Nantinya token asli dipakai FE membentuk tautan. Mekanisme: **hanya hash `sha256` disimpan** → bocornya DB tak langsung memberi token yang bisa dipakai; token asli muncul sekali.
- **DB `01_skema_final.sql` L807–835 — `sp_konfirmasi_request_password`.** Bagian line 807 sampai 835 mendefinisikan `CREATE FUNCTION sp_konfirmasi_request_password(p_id_request, p_pj_nim, p_pesan, p_id_organisasi) RETURNS void`. Mekanisme: **L811–814** wajib org + `fn_pastikan_pj`; **L816–819** ambil `nim, token_hash … FOR UPDATE`; **L821–826** verifikasi keanggotaan aktif; **L828** bila `token_hash IS NULL` → 'Proses (setujui) request terlebih dahulu untuk membuat tautan'; **L829–834** `UPDATE … SET status='Dikonfirmasi', pesan_terkirim = COALESCE(p_pesan, …), diproses_oleh = COALESCE(...), dikonfirmasi_pada = COALESCE(...)`. Nantinya `pesan_terkirim` menyimpan pesan (yang sudah disamarkan BE). Mekanisme: `COALESCE` menjaga nilai lama tetap bila parameter NULL.

---

## Fitur 5 — Reset Password via Token (Publik)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Halaman publik reset password dari tautan WhatsApp |
| Fungsinya? | Mengganti password memakai token — **tanpa login** |
| Cara kerjanya? | Cek token dulu (tidak mengonsumsi) → baru `POST` ganti password yang mengonsumsi token |
| Cara pakainya? | Buka `…/reset-password?token=…` → isi password baru 2× → *Simpan* → diarahkan login |
| Alurnya? | `cekTokenReset` → `GET …/cek` → (valid) submit → `POST /api/reset-password` → SP → `200` |
| Kaitannya? | Berpasangan dengan Fitur 4; seluruh kebenaran di tabel `request_password`; rate-limit |
| Mengapa? | **Cek vs pakai dipisah** (user bisa buka halaman tanpa "membakar" token); `FOR UPDATE` cegah balapan |

**Telusur Baris (FE)**

- **FE `pages/reset-password.js` L136–236 — `mount()` (cek token saat halaman dibuka).** Bagian line 136 sampai 236 mendefinisikan `mount()` yang di sini berfungsi memverifikasi tautan **sebelum** user mengisi form. Mekanisme: **L224** `await cekTokenReset({ token })`; bila gagal → tampilkan keadaan "tautan tidak valid". Nantinya form hanya muncul bila token valid. Mekanisme: memanggil endpoint **cek** (baca saja) sehingga tautan tidak terpakai hanya karena halaman dibuka.
- **FE `pages/reset-password.js` L193–215 — `submitHandler()`.** Bagian line 193 sampai 215 mendefinisikan pengendali submit form password baru. Mekanisme: membaca `passwordBaru` & `konfirmasiPassword`, memanggil aksi reset, menampilkan galat per-field bila ada. Nantinya sukses memunculkan dialog lalu mengarahkan ke login. Mekanisme: validasi klien cermin dari `h_reset_password` (min 8, konfirmasi sama).
- **FE `pages/reset-password.js` L165–186 — aksi `confirm-reset-password`.** Bagian line 165 sampai 186 menggunakan blok handler yang di sini berfungsi memanggil service reset. Mekanisme: **L167** `resetPassword({ token, passwordBaru, konfirmasiPassword })`; **L176–179** bila galat `TAUTAN_TIDAK_VALID` → tampilkan keadaan tautan tak valid. Nantinya token yang sudah dipakai akan ditolak di sini. Mekanisme: menangani kode galat khusus agar pesan tepat.
- **FE `pages/reset-password.js` L83–134 — `render()`.** Bagian line 83 sampai 134 mendefinisikan perender halaman: tiga keadaan (memuat, valid, tidak valid). Nantinya UI menyesuaikan hasil cek token. Mekanisme: render berbasis state (SSR-safe, tanpa efek samping level atas).
- **FE `services/auth.js` L720–735 & L742–778 — `cekTokenReset()` & `resetPassword()`.** Bagian line 720 sampai 778 mendefinisikan dua service. Mekanisme: **L720–735** `cekTokenReset` → `apiFetch('/api/reset-password/cek?token='+encodeURIComponent(token))` (mock menolak token berawalan `dipakai/expired/invalid`); **L742–778** `resetPassword` memvalidasi (min 8, konfirmasi sama) lalu `apiFetch('/api/reset-password', { method:'POST', body:{ token, passwordBaru, konfirmasiPassword } })`. Nantinya pesan sukses "… Silakan login dengan password baru." Mekanisme: **cek** dan **pakai** memakai dua service berbeda → jelas mana yang mengonsumsi token.

**Telusur Baris (BE)**

- **BE `handlers/akun.php` L236–259 — `h_cek_token_reset()` (baca saja).** Bagian line 236 sampai 259 mendefinisikan `function h_cek_token_reset(array $p): void` yang di sini berfungsi **memeriksa** validitas token tanpa mengonsumsinya. Mekanisme: **L238–241** ambil `qs('token')`, tolak jika kosong/terlalu panjang; **L243** `rl_check('reset-cek-ip:…', 30, 900)`; **L245–253** `SELECT 1 … WHERE token_hash = :h AND status IN ('Menunggu','Dikonfirmasi') AND token_dipakai_pada IS NULL AND token_kedaluwarsa > now()` dengan `['h'=>hash('sha256',$token)]` — **SHA-256 heks di PHP identik dengan `encode(digest(token,'sha256'),'hex')` di Postgres** (**L244**); **L254–257** bila tak ada → `fail(400,'TAUTAN_TIDAK_VALID', …)`; **L258** `json_out(['valid'=>true])`. Nantinya FE bisa membuka halaman berkali-kali tanpa membakar token. Mekanisme: tidak ada `UPDATE` di fungsi ini — murni pembacaan.
- **BE `handlers/akun.php` L261–286 — `h_reset_password()` (mengonsumsi token).** Bagian line 261 sampai 286 mendefinisikan `function h_reset_password(array $p): void`. Mekanisme: **L264–273** validasi `token` wajib + `passwordBaru` ≥ 8 + `konfirmasiPassword` sama; **L275** `rl_check('reset-ip:…', 10, 900)`; **L276–284** `db_one('SELECT sp_reset_password_dengan_token(...)')`; bila `P0001` + pesan mengandung "Tautan" → `rl_hit(...)` + `fail(400,'TAUTAN_TIDAK_VALID', pg_message($e))`; **L285** `json_out(['message'=>'Password berhasil diubah. Silakan login dengan password baru.'])`. Nantinya password peminjam tergantikan. Mekanisme: rate-limit `reset-ip` (10/15 menit) mencegah brute force token.

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L838–853 — `sp_reset_password_dengan_token`.** Bagian line 838 sampai 853 mendefinisikan `CREATE FUNCTION sp_reset_password_dengan_token(p_token, p_password_baru) RETURNS void`. Mekanisme: **L842** `IF length(p_password_baru) < 8 → RAISE EXCEPTION`; **L843–849** `SELECT id_request_password, nim … WHERE token_hash = encode(digest(p_token,'sha256'),'hex') AND status IN ('Menunggu','Dikonfirmasi') AND token_dipakai_pada IS NULL AND token_kedaluwarsa > now() FOR UPDATE`; **L850** bila `NOT FOUND` → `RAISE EXCEPTION 'Tautan tidak valid, sudah dipakai, atau kedaluwarsa'`; **L851** `UPDATE pengguna SET password_hash = crypt(p_password_baru, gen_salt('bf',10)) WHERE nim = v_nim` (bcrypt, konsisten dengan CHECK L45); **L852** `UPDATE request_password SET status='Dikonfirmasi', token_dipakai_pada = now() WHERE id_request_password = v_id`. Nantinya token tak bisa dipakai dua kali. Mekanisme: `FOR UPDATE` mencegah dua permintaan paralel memakai token yang sama; `token_dipakai_pada=now()` menutupnya permanen.

---

## Fitur 6 — Kelola Pengguna (Tambah / Ubah Role / Status)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | PJ mengelola **keanggotaan OKI-nya**: menambah anggota, mengubah role, aktif/nonaktif |
| Fungsinya? | Mengatur siapa anggota OKI & perannya; identitas global tetap milik pemilik akun |
| Cara kerjanya? | FE cek NIM (autofill) → `POST` tambah / `PUT` ubah role / `PUT` status → BE → SP |
| Cara pakainya? | PJ buka *Kelola Pengguna* → *Tambah* (isi NIM; autofill bila sudah ada) → atau ubah role/toggle |
| Alurnya? | page → service → `GET …/{nim}/cek` / `POST` / `PUT …` → handler → `sp_tambah/ubah_pengguna`, `sp_set_status_akun` |
| Kaitannya? | Berpusat pada `anggota_organisasi`; semua SP menerima `id_organisasi` = OKI aktif PJ |
| Mengapa? | Pisah "akun global" ↔ "keanggotaan OKI"; user OKI lain → **404**; PJ tak boleh ubah NIM/nama/WA |

**Telusur Baris (FE)**

- **FE `pages/kelola-pengguna.js` L1461–1511 — `runNimCheck()`.** Bagian line 1461 sampai 1511 mendefinisikan `runNimCheck()` yang di sini berfungsi memeriksa NIM sebelum form diisi. Mekanisme: **L1482** `cekNimPengguna(nim)`; **L1488–1511** menafsirkan status: `already_in_oki` (sudah ada di OKI ini), `found` (ada di OKI lain → tampilkan daftar OKI lain + autofill nama/WA), `not_found` (akun baru → minta nama/WA). Nantinya mengisi otomatis field nama/WA. Mekanisme: memanggil endpoint `…/{nim}/cek` yang menyajikan `okiLain`.
- **FE `pages/kelola-pengguna.js` L1813–1856 & L1770–1792 — `confirm-add-user` & `confirm-edit-user`.** Bagian line 1770 sampai 1856 mendefinisikan dua aksi simpan. Mekanisme: **L1817** `addMockUser(data)` (tambah/tau link); **L1774** `updateMockUser(nim, { role })` (ubah role). Nantinya tabel pengguna di-refresh. Mekanisme: `addMockUser` menampilkan pesan berbeda bila akun sudah ada ("ditautkan") vs baru ("Password awal sama dengan NIM").
- **FE `pages/kelola-pengguna.js` L1730–1756 — aksi `confirm-status-change`.** Bagian line 1730 sampai 1756 menggunakan blok handler toggle aktif/nonaktif. Mekanisme: **L1734** `updateMockUser(nim, { statusAkun })`. Nantinya status keanggotaan berubah. Mekanisme: tombol nonaktif-diri dicegah di FE, dan BE/DB juga menolaknya (berlapis).
- **FE `services/users.js` L29–64, L72–205, L207–262 — `getUsers`, `updateMockUser`, `cekNimPengguna`, `addMockUser`.** Bagian line 29 sampai 262 mendefinisikan service pengguna. Mekanisme: **L137–205** `cekNimPengguna` → `GET /api/kelola-pengguna/{nim}/cek`; **L207–262** `addMockUser` → `POST /api/kelola-pengguna`; **L72–135** `updateMockUser` memilih `PUT …/{nim}` (role) atau `PUT …/{nim}/status` (statusAkun). Nantinya bentuk respons `{ data }` dipakai tabel. Mekanisme: satu service, tiga endpoint sesuai jenis perubahan.

**Telusur Baris (BE)**

- **BE `handlers/kelola_pengguna.php` L53–118 — `h_kuser_cek_nim()`.** Bagian line 53 sampai 118 mendefinisikan `function h_kuser_cek_nim(array $p): void`. Mekanisme: **L57–61** wajib `^\d{12}$` (NIM tepat 12 digit) else 422; **L63–77** bila NIM tak ada di `pengguna` → kembalikan `terdaftar:false` + `okiLain:[]`; **L80–107** bila ada, ambil semua keanggotaan `anggota_organisasi`; pisahkan yang di OKI ini (`statusDiOkiIni`) vs OKI lain (`okiLain` dengan `logoUrl` via `storage_url`); **L109–117** `json_out(...)`. Nantinya FE meng-autofill nama/WA. Mekanisme: hanya memaparkan OKI yang **sudah diikuti NIM** itu (bukan semua OKI), sehingga tidak membocorkan data OKI yang tak relevan.
- **BE `handlers/kelola_pengguna.php` L127–155 — `h_kuser_tambah()`.** Bagian line 127 sampai 155 mendefinisikan `function h_kuser_tambah(array $p): void`. Mekanisme: **L131–134** NIM wajib 12 digit; **L135–137** `$sudahAda` cek `pengguna`; **L138–140** nama/WA **hanya wajib bila akun belum ada** (`!$sudahAda`); **L143–147** `sp_tambah_pengguna(pj_nim, nim, nama, org, role, wa)` — parameter `org` = **OKI PJ**, bukan dari klien; **L148–154** pesan berbeda untuk tautkan vs tambah baru + data hasil. Nantinya keanggotaan baru muncul di OKI PJ. Mekanisme: `org` diambil dari `me()['id_organisasi']` sehingga PJ hanya bisa menambah ke OKInya.
- **BE `handlers/kelola_pengguna.php` L158–204 — `h_kuser_ubah()` (tolak ubah identitas).** Bagian line 158 sampai 204 mendefinisikan `function h_kuser_ubah(array $p): void`. Mekanisme: **L166–171** bila body memuat `nim` dan berbeda → `$err['nim']='NIM tidak dapat diubah oleh PJ'`; **L172–177** nama berbeda → "hanya dapat diubah oleh pemilik akun"; **L178–183** WA berbeda → idem (perbandingan via `wa_norm_digits`); **L184** role; **L187–199** `sp_ubah_pengguna(...)` **selalu mengirim nilai lama** untuk nim/nama/wa (jadi tak ada perubahan identitas); **L200–203** balasan + data. Nantinya hanya `role` keanggotaan yang berubah. Mekanisme: menolak di BE **dan** di DB (SP membandingkan `IS DISTINCT FROM`).
- **BE `handlers/kelola_pengguna.php` L207–224 — `h_kuser_status()`.** Bagian line 207 sampai 224 mendefinisikan `function h_kuser_status(array $p): void`. Mekanisme: **L211–213** bila `nim === me()['nim']` → `fail(400,'SELF_DISABLE_FORBIDDEN','Tidak dapat menonaktifkan akun sendiri')`; **L214** `pengguna_milik_oki($nim)` (kepemilikan OKI, else 404); **L216** `f_bool('statusAkun')`; **L219–222** `sp_set_status_akun(...)`. Nantinya status keanggotaan berubah. Mekanisme: larangan menonaktifkan diri dilakukan **dua lapis** (BE + `sp_set_status_akun`).
- **BE `handlers/kelola_pengguna.php` L19–26 & L120–124 — `pengguna_milik_oki()` & `wa_norm_digits()`.** Bagian line 19 sampai 26 mendefinisikan gerbang kepemilikan (`ambil_atau_404(... WHERE nim=:nim AND id_organisasi=:org ...)` → **404** bila OKI lain); **L120–124** `wa_norm_digits()` menormalkan nomor (`62…`→`0…`) untuk perbandingan. Nantinya dipakai detail/ubah/status. Mekanisme: 404 (bukan 403) = "keberadaan user OKI lain tidak dibocorkan".

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L858–883 — `sp_tambah_pengguna`.** Bagian line 858 sampai 883 mendefinisikan `CREATE FUNCTION sp_tambah_pengguna(p_pj_nim, p_nim, p_nama, p_id_organisasi, p_role DEFAULT 'Peminjam', p_no_whatsapp DEFAULT '') RETURNS varchar`. Mekanisme: **L864** `PERFORM fn_pastikan_pj(p_pj_nim, p_id_organisasi)`; **L865** `v_ada := EXISTS(SELECT 1 FROM pengguna WHERE nim = p_nim)`; **L867–875** bila akun belum ada → wajib nama & WA, lalu `INSERT INTO pengguna (nim, nama_pengguna, no_whatsapp)` (password default diisi trigger); **L877–878** `INSERT INTO anggota_organisasi (nim, id_organisasi, role, status_aktif) VALUES (…, true)`; **L881–882** `EXCEPTION WHEN unique_violation → 'Pengguna sudah terdaftar di OKI ini'`. Nantinya keanggotaan baru aktif. Mekanisme: satu SP menangani dua kasus (akun baru vs tautkan) dengan aman.
- **DB `01_skema_final.sql` L885–912 — `sp_ubah_pengguna`.** Bagian line 885 sampai 912 mendefinisikan `CREATE FUNCTION sp_ubah_pengguna(...) RETURNS void`. Mekanisme: **L891** `fn_pastikan_pj`; **L893–899** pastikan pengguna ada **dan** keanggotaan di OKI ini ada (`FOR UPDATE`), else 'Pengguna tidak ditemukan'; **L901–905** bila `nim_baru`/`nama`/`wa` berbeda dari nilai lama → `RAISE EXCEPTION 'PJ hanya dapat mengubah role keanggotaan di OKI ini'`; **L907–911** `UPDATE anggota_organisasi SET role = p_role … WHERE nim = p_nim_lama AND id_organisasi = p_id_organisasi`. Nantinya hanya role berubah. Mekanisme: perbandingan `IS DISTINCT FROM` di DB = jaring pengaman kedua setelah BE.
- **DB `01_skema_final.sql` L914–934 — `sp_set_status_akun`.** Bagian line 914 sampai 934 mendefinisikan `CREATE FUNCTION sp_set_status_akun(p_pj_nim, p_nim, p_aktif, p_id_organisasi) RETURNS void`. Mekanisme: **L918–921** wajib org + `fn_pastikan_pj`; **L923–926** pastikan keanggotaan ada (`FOR UPDATE`); **L928** bila `p_nim = p_pj_nim AND NOT p_aktif` → `'Anda tidak dapat menonaktifkan akun sendiri'`; **L930–933** `UPDATE anggota_organisasi SET status_aktif = p_aktif … WHERE nim AND id_organisasi`. Nantinya user `status_aktif=false` tak bisa login di OKI itu (lihat `fn_login`). Mekanisme: perubahan hanya menyentuh **baris keanggotaan OKI ini**, bukan akun global.

---

## Fitur 7 — Ubah Data Akun Pribadi (Semua User)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Setiap pengguna mengelola **identitas globalnya sendiri**: nama, WA, password |
| Fungsinya? | Mengganti nama tampilan, memperbarui WA, atau mengganti password (verifikasi password lama) |
| Cara kerjanya? | FE kirim → `POST /api/ubah-*` → BE validasi → SP/UUID → **terbitkan token baru** |
| Cara pakainya? | Pengguna buka *Profil* → ubah nama/WA/password → *Simpan* |
| Alurnya? | profil.js → auth.js → `POST /api/ubah-*` (guard `user`) → load_user → sesi_baru → `200 {token,…}` |
| Kaitannya? | `auth.php` (`me`, `load_user`, `sesi_baru`), state sesi FE (menyimpan token baru) |
| Mengapa? | Memisahkan hak (PJ ≠ identitas; user ≠ role); terbit token baru agar sesi tetap valid |

**Telusur Baris (FE)**

- **FE `pages/profil.js` L512–549 — `submitHandler` form password.** Bagian line 512 sampai 549 mendefinisikan pengendali submit form ubah password. Mekanisme: **L540** `cekPassword(passwordSaatIni)` untuk verifikasi awal di klien, lalu memanggil `ubahPassword` pada konfirmasi. Nantinya password tergantikan + sesi tetap berjalan. Mekanisme: memeriksa password lama lebih dulu memberi umpan balik cepat.
- **FE `pages/profil.js` L446–498 — aksi `confirm-password` / `confirm-wa` / `confirm-nama`.** Bagian line 446 sampai 498 mendefinisikan tiga aksi simpan. Mekanisme: **L448** `ubahPassword({ passwordLama, passwordBaru })`; **L469** `ubahWhatsapp({ noWhatsapp })`; **L487** `ubahNama({ namaPengguna })`. Nantinya state sesi FE diperbarui dengan token baru dari respons. Mekanisme: ketiga aksi menangani pembaruan `state/session.js` setelah sukses.
- **FE `services/auth.js` L448–543 — `cekPassword()` & `ubahPassword()`.** Bagian line 448 sampai 543 mendefinisikan verifikasi & ubah password. Mekanisme: **L448–491** `cekPassword` → `POST /api/cek-password`; **L498–543** `ubahPassword` → `POST /api/ubah-password` dengan body `{ passwordLama, passwordBaru, konfirmasiPassword }`, lalu **menyimpan `token`/`expiresAt`/`user`** baru dari respons. Nantinya sesi tidak perlu login ulang. Mekanisme: respons menyertakan sesi baru (`sesi_baru`) sehingga FE menimpa token lama.
- **FE `services/auth.js` L550–630 — `ubahNama()` & `ubahWhatsapp()`.** Bagian line 550 sampai 630 mendefinisikan dua service. Mekanisme: **L550–590** `ubahNama` → `POST /api/ubah-nama { namaPengguna }`; **L597–630** `ubahWhatsapp` → `POST /api/ubah-whatsapp { noWhatsapp }`; keduanya memperbarui state sesi dari respons. Nantinya nama/WA tersimpan. Mekanisme: sama seperti ubah password, BE mengembalikan sesi baru.

**Telusur Baris (BE)**

- **BE `handlers/akun.php` L111–152 — `h_ubah_password()`.** Bagian line 111 sampai 152 mendefinisikan `function h_ubah_password(array $p): void`. Mekanisme: **L134** `rl_check('ubahpw:…')`; **L136** `db_one('SELECT sp_ubah_password(...)')` (verifikasi password lama + update hash); **L146–151** `$u = load_user(...)`, lalu `json_out(array_merge(['message'=>'Password berhasil diubah'], sesi_baru($u)))` — **menerbitkan token baru**. Nantinya FE menyimpan token baru dan sesi tetap valid. Mekanisme: password berubah → token lama gugur (karena `updated_at`/`diubah_epoch` berubah), jadi BE **wajib** menerbitkan sesi baru (lihat Fase 2).
- **BE `handlers/akun.php` L188–228 — `h_ubah_nama()` & `h_ubah_whatsapp()`.** Bagian line 188 sampai 228 mendefinisikan dua fungsi yang di sini berfungsi mengubah identitas global. Mekanisme: **L188–204** validasi `namaPengguna` (≤ 100) → `UPDATE pengguna SET nama_pengguna=…, updated_at=now() WHERE nim=:nim` → `load_user` + `sesi_baru` (**L203**); **L206–228** validasi WA (min 8 digit) → `UPDATE pengguna SET no_whatsapp=…` → `sesi_baru` (**L227**). Nantinya nilai baru tampil di header/profil. Mekanisme: ini **satu-satunya jalur** yang boleh mengubah identitas global — PJ dilarang (Fitur 6).
- **BE `handlers/akun.php` L71–109 & L10–13 — `h_cek_password()` & `sesi_baru()`.** Bagian line 71 sampai 109 mendefinisikan verifikasi password; **L10–13** `sesi_baru()` membuat token+expiry baru. Nantinya `sesi_baru` dipakai ketiga endpoint ubah di atas. Mekanisme: satu fungsi terbit-sesi dipakai ulang → konsisten.

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L704–718 — `sp_ubah_password`.** Bagian line 704 sampai 718 mendefinisikan `CREATE FUNCTION sp_ubah_password(p_nim, p_password_lama, p_password_baru) RETURNS void`. Mekanisme: **L708–711** `SELECT password_hash … WHERE nim`; bila `NOT FOUND` atau `v_hash <> crypt(p_password_lama, v_hash)` → `RAISE EXCEPTION 'Password saat ini salah'`; **L712** min 8 karakter; **L713–715** password baru ≠ lama; **L716** `UPDATE pengguna SET password_hash = crypt(p_password_baru, gen_salt('bf',10))`; **L717** `UPDATE request_password SET token_dipakai_pada = now() WHERE nim = p_nim AND token_dipakai_pada IS NULL` — **menggugurkan token reset yang belum terpakai**. Nantinya password baru berlaku. Mekanisme: verifikasi memakai `crypt` (bcrypt) yang sama dengan penyimpanan; menggugurkan token reset mencegah tautan lama tetap berfungsi setelah ganti password.

---

## Fitur 8 — Kelola Inventaris (CRUD + Foto)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | PJ mengelola barang inventaris OKInya, lengkap foto & kategori |
| Fungsinya? | Tambah/ubah/hapus barang; hapus bersifat **lunak** (soft delete) |
| Cara kerjanya? | FE kirim multipart/JSON → BE validasi + cek unik + `storage_put` → INSERT/UPDATE/SP hapus |
| Cara pakainya? | PJ buka *Kelola Inventaris* → *Tambah Barang* → isi form + foto → simpan; edit/hapus dari baris |
| Alurnya? | form → service (FormData) → `POST/PUT/DELETE /api/kelola-inventaris…` → handler → SP/mapping → `201/200` |
| Kaitannya? | `storage.php` (bucket publik `inventaris`), `helpers.php`, `v_inventaris` |
| Mengapa? | Soft delete menjaga riwayat; SP tolak hapus saat peminjaman aktif; `SET` dari daftar literal anti-injeksi |

**Telusur Baris (FE)**

- **FE `pages/kelola-inventaris-form.js` L1012–1063 — `executeSubmitForm()`.** Bagian line 1012 sampai 1063 mendefinisikan `executeSubmitForm()` yang di sini berfungsi memilih jalur tambah atau ubah. Mekanisme: **L1031** `updateInventaris(id, payload)` (mode edit); **L1039** `createInventaris(user, payload)` (mode tambah); **L1049–1058** menampilkan galat per-field dari `err.errors` (mis. `namaBarang`, `idKategori`, `INVENTARIS_SUDAH_ADA`). Nantinya PJ melihat pesan tepat di bawah field. Mekanisme: satu fungsi menangani dua mode via flag.
- **FE `services/inventaris-kelola.js` L160–326 — `createInventaris` / `updateInventaris` / `deleteInventaris`.** Bagian line 160 sampai 326 mendefinisikan tiga fungsi kelola; **L32–38** men-delegasi ke `services/inventaris.js` untuk jalur nyata (non-mock). Mekanisme: mode mock mengubah store lokal; mode nyata memanggil `inventaris.js`. Nantinya FE tak perlu tahu mode aktif. Mekanisme: pemisahan mock vs nyata dijaga di satu tempat.
- **FE `services/inventaris.js` L462–567 — `createInventaris(user, payload)`.** Bagian line 462 sampai 567 mendefinisikan pembuatan barang. Mekanisme: **L463–501** jalur non-mock: bila ada foto berkas → bangun `FormData` (`foto`, `namaBarang`, `idKategori`, `totalUnit`, `kondisi`, `deskripsi`), jika tidak → kirim JSON; **L...** `apiFetch('/api/kelola-inventaris', { method:'POST', ... })`. Nantinya BE menerimanya sebagai `$_POST`+`$_FILES`. Mekanisme: multipart hanya saat ada foto, agar payload ringan.
- **FE `services/inventaris.js` L576–643 & L741–748 — `updateInventaris` & `deleteInventaris`.** Bagian line 576 sampai 643 mendefinisikan pengubahan; **L741–748** penghapusan. Mekanisme: update non-mock — bila ada foto baru → `POST …/{id}` **multipart** (L614–617), bila tidak → `PUT …/{id}` **JSON** (L637–640); delete → `DELETE /api/kelola-inventaris/{id}` (L742–748). Nantinya barang terbarui/terhapus lunak. Mekanisme: pemilihan metode bergantung ada/tidaknya berkas — pola yang sama seperti Fase 3 pengambilan.

**Telusur Baris (BE)**

- **BE `handlers/kelola_inventaris.php` L115–145 — `h_ki_tambah()`.** Bagian line 115 sampai 145 mendefinisikan `function h_ki_tambah(array $p): void`. Mekanisme: **L119–124** validasi nama (rapikan spasi, ≤ 100), kategori (`f_int`), totalUnit (1–999), kondisi (`f_enum`), deskripsi, foto (`upload_validasi('foto', MIME_GAMBAR, false, …)` — opsional); **L126** `kategori_harus_ada($kat)`; **L127** `inventaris_pastikan_nama_unik(org, nama)` (case-insensitive per OKI); **L129** `storage_put('inventaris', $foto)` (bucket **publik**); **L130–137** `INSERT … RETURNING id_inventaris` dibungkus `bersihkan_jika_gagal` (**L131**) agar file dihapus bila insert gagal; **L138–143** `EXCEPTION WHEN 23505 → inventaris_duplikat()` (409 `INVENTARIS_SUDAH_ADA`). Nantinya barang muncul di katalog OKI lain. Mekanisme: pengecekan unik ganda (SP-like BE + constraint `uq_inventaris_nama_oki`).
- **BE `handlers/kelola_inventaris.php` L151–232 — `h_ki_ubah()` (SET dinamis).** Bagian line 151 sampai 232 mendefinisikan `function h_ki_ubah(array $p): void`. Mekanisme: **L160–192** membangun `$set` **hanya dari field yang dikirim**, tiap potongan berupa **literal SQL** (`'nama_barang = :nama'`, `'kondisi = CAST(:kond AS kondisi_barang)'`, dst.) — **L216** menegaskan tak ada input pengguna yang masuk ke teks SQL; **L193–195** tangani `hapusFoto` + foto baru; **L200–202** bila tak ada perubahan → 422; **L208–214** `storage_put` foto baru atau `foto_path = NULL`; **L217–221** `UPDATE … SET <implode set> WHERE id AND org AND deleted_at IS NULL` via `bersihkan_jika_gagal`; **L228–230** `storage_delete($lama['foto_path'])` setelah sukses. Nantinya foto lama tak menumpuk. Mekanisme: `SET` dari daftar literal → update parsial tanpa risiko injeksi.
- **BE `handlers/kelola_inventaris.php` L234–241 — `h_ki_hapus()`.** Bagian line 234 sampai 241 mendefinisikan `function h_ki_hapus(array $p): void`. Mekanisme: **L236–237** `inv_milik_saya($id)` (kepemilikan OKI, else 404); **L239** `db_one('SELECT sp_hapus_inventaris(CAST(:id AS integer), CAST(:nim AS varchar))')`; **L240** balasan. Nantinya soft delete. Mekanisme: handler **tipis** — aturan hapus di SP.
- **BE `handlers/kelola_inventaris.php` L17–78 — `inv_milik_saya`, `kategori_harus_ada`, `inventaris_nama_dari_body`, `inventaris_duplikat`, `inventaris_pastikan_nama_unik`.** Bagian line 17 sampai 78 mendefinisikan lima pembantu. Mekanisme: **L17–24** kepemilikan (`v_inventaris WHERE id AND id_organisasi=org` → 404); **L26–31** kategori harus ada & belum deleted; **L34–50** rapikan & batasi nama (≤ 100); **L52–60** galat 409 `INVENTARIS_SUDAH_ADA`; **L63–78** cek unik `lower(nama_barang)` per OKI (`AND id_inventaris <> :id` saat edit). Nantinya semua handler memakainya. Mekanisme: pembantu kecil yang dipakai berulang (tambah + ubah).
- **BE `handlers/kelola_inventaris.php` L80–112 — `h_ki_list()` & `h_ki_detail()`.** Bagian line 80 sampai 112 menyajikan daftar/detail. Mekanisme: daftar difilter `id_organisasi = me()['id_organisasi']` + filter kategori/kondisi/ketersediaan + `filter_cari` (**L83–97**); detail menyertakan `jadwal` peminjaman aktif (**L104–110**) dari `v_peminjaman_detail`. Nantinya PJ melihat jadwal sebelum menghapus. Mekanisme: filter OKI = PJ hanya lihat barang sendiri.

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L937–949 — `sp_hapus_inventaris` (soft delete).** Bagian line 937 sampai 949 mendefinisikan `CREATE FUNCTION sp_hapus_inventaris(p_id_inventaris, p_pj_nim) RETURNS void`. Mekanisme: **L941** `SELECT id_organisasi INTO v_org FROM inventaris WHERE id_inventaris=… AND deleted_at IS NULL FOR UPDATE`; **L942** bila tak ada → 'Barang tidak ditemukan'; **L943** `PERFORM fn_pastikan_pj(p_pj_nim, v_org)`; **L944–947** bila masih ada peminjaman aktif (`Diajukan/Disetujui/Dipinjam/Pengembalian`) → `RAISE EXCEPTION 'Barang tidak dapat dihapus karena masih memiliki peminjaman aktif atau terjadwal'`; **L948** `UPDATE inventaris SET deleted_at = now()`. Nantinya barang hilang dari aktif tetapi barisnya tetap ada. Mekanisme: soft delete menjaga integritas FK riwayat peminjaman; SP menolak hapus saat peminjaman hidup.
- **DB `01_skema_final.sql` L69–84 — struktur `inventaris` + `uq_inventaris_nama_oki`.** Bagian line 69 sampai 84 (lihat Bagian 0b) memberi kolom `foto_path`, `deleted_at`, dan constraint unik per OKI. Nantinya `deleted_at IS NULL` menyaring barang aktif. Mekanisme: unique partial = nama unik selama aktif.

---

## Fitur 9 — Kelola Kategori (Global)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Pengelolaan kategori barang yang bersifat **global** (dipakai semua OKI) |
| Fungsinya? | Tambah/ubah/hapus kategori; semua PJ boleh mengelola |
| Cara kerjanya? | FE list/tambah/ubah/hapus → BE rapikan nama + UNIQUE 23505 → 409; hapus via SP |
| Cara pakainya? | PJ buka *Kelola Kategori* → tambah/edit/hapus; bila terpakai tombol hapus dinonaktifkan |
| Alurnya? | page → service → `POST/PUT/DELETE /api/kelola-kategori…` → handler → INSERT/UPDATE atau `sp_hapus_kategori` |
| Kaitannya? | Beda dari fitur lain: kategori **tidak** difilter OKI, tetapi SP tetap minta PJ sah |
| Mengapa? | Global hindari duplikasi; soft delete jaga barang lama; **409 + jumlahBarang** untuk dialog informatif |

**Telusur Baris (FE)**

- **FE `pages/kelola-kategori.js` L850–876 — aksi `submit-form-dialog`.** Bagian line 850 sampai 876 menggunakan blok handler yang di sini berfungsi memvalidasi nama kategori lalu membuka konfirmasi. Mekanisme: memakai `validateNamaKategori`/`normalizeNamaKategori` (lib) sehingga aturan sama dengan BE (maks 30). Nantinya dialog konfirmasi memanggil simpan. Mekanisme: validasi klien cermin dari `kategori_nama_dari_body`.
- **FE `pages/kelola-kategori.js` L889–943 — aksi `confirm-submit-kategori`.** Bagian line 889 sampai 943 mendefinisikan simpan kategori. Mekanisme: **L895** `updateKategori(id, { namaKategori })` (mode edit); **L908** `createKategori({ namaKategori })` (mode tambah); menangani galat `KATEGORI_SUDAH_ADA` (409) di field nama. Nantinya daftar di-refresh. Mekanisme: satu aksi dua mode via flag dialog.
- **FE `pages/kelola-kategori.js` L969–1011 — aksi `confirm-delete-kategori`.** Bagian line 969 sampai 1011 mendefinisikan penghapusan. Mekanisme: **L975** `deleteKategori(id)`; **L992** mendeteksi galat `KATEGORI_DIPAKAI` → tampilkan dialog "Kategori Tidak Bisa Dihapus" memakai `jumlahBarang`. Nantinya tombol hapus dinonaktifkan bila `bisa_dihapus=false`. Mekanisme: memanfaatkan 409 + `jumlahBarang` untuk dialog informatif, bukan sekadar error.
- **FE `services/kategori.js` L96–127 & L139–368 — `getKategoriDenganJumlah`, `createKategori`, `updateKategori`, `deleteKategori`.** Bagian line 96 sampai 368 mendefinisikan service kategori. Mekanisme: **L96–127** `getKategoriDenganJumlah` → `GET /api/kelola-kategori` (membaca `jumlah_barang`/`bisa_dihapus`); **L139–214** create → `POST`; **L224–315** update → `PUT …/{id}`; **L325–368** delete → `DELETE …/{id}` dengan penanganan 409 `KATEGORI_DIPAKAI` (**L352–361**). Nantinya tabel menampilkan jumlah barang per kategori. Mekanisme: bentuk galat 409 disamakan agar FE punya satu logika.

**Telusur Baris (BE)**

- **BE `handlers/kelola_kategori.php` L9–25 — `kategori_nama_dari_body()`.** Bagian line 9 sampai 25 mendefinisikan perapian & validasi nama. Mekanisme: **L14** ambil mentah (maks 1000 agar bisa memeriksa sendiri); **L16** `trim(preg_replace('/\s+/u',' ', $nama))` — rapatkan spasi tepi & ganda **sama seperti FE**; **L17–21** kosong → wajib; `mb_strlen > 30` → maks 30; **L23** `validasi_selesai`. Nantinya nama konsisten (menghindari "Kamera " vs "Kamera"). Mekanisme: menormalisasi dulu, baru mengukur panjang — urutan yang benar.
- **BE `handlers/kelola_kategori.php` L32–44 — `h_kk_list()`.** Bagian line 32 sampai 44 mendefinisikan `function h_kk_list(array $p): void`. Mekanisme: **L34–40** subquery `LEFT JOIN inventaris … deleted_at IS NULL` menghitung `jumlah_barang` + `bisa_dihapus = (COUNT = 0)`; **L41–43** `filter_cari` + `list_out(paginate(…))`. Nantinya FE tahu kategori mana yang bisa dihapus. Mekanisme: agregasi di SQL (bukan N+1) → satu query untuk halaman.
- **BE `handlers/kelola_kategori.php` L46–79 — `h_kk_tambah()` & `h_kk_ubah()`.** Bagian line 46 sampai 79 mendefinisikan tambah/ubah. Mekanisme: **L50** `INSERT INTO kategori … RETURNING id_kategori`; **L65–68** `UPDATE kategori SET nama_kategori=… WHERE id AND deleted_at IS NULL`; keduanya menangkap `EXCEPTION WHEN 23505 → kategori_sudah_ada()` (409 `KATEGORI_SUDAH_ADA`, **L27–30**); ubah juga 404 bila `$n === 0` (**L75–77**). Nantinya nama unik tanpa membedakan besar/kecil (indeks `uq_kategori_nama`). Mekanisme: `unique_violation` diterjemahkan ke HTTP 409 yang bermakna.
- **BE `handlers/kelola_kategori.php` L81–119 — `h_kk_hapus()`.** Bagian line 81 sampai 119 mendefinisikan penghapusan. Mekanisme: **L84–88** `ambil_atau_404` kategori aktif; **L92–95** `db_one('SELECT sp_hapus_kategori(...)')`; **L96–115** terjemahkan `P0001`: pesan "Kategori tidak ditemukan" → 404; pesan "masih digunakan" → `fail(409,'KATEGORI_DIPAKAI', …, ['jumlahBarang' => (string)$jml])` (**L104–112**) setelah menghitung `COUNT(*)`; **L118** sukses. Nantinya FE menerima `jumlahBarang` untuk dialog. Mekanisme: BE mengayakan galat dengan data konteks (pola "error yang informatif").

**Telusur Baris (DB)**

- **DB `01_skema_final.sql` L951–964 — `sp_hapus_kategori`.** Bagian line 951 sampai 964 mendefinisikan `CREATE FUNCTION sp_hapus_kategori(p_id_kategori, p_pj_nim, p_id_organisasi) RETURNS void`. Mekanisme: **L954–957** wajib org + `PERFORM fn_pastikan_pj(...)` (kategori global, tapi **syarat otorisasi tetap: pemanggil harus PJ sah**); **L958–959** `SELECT 1 FROM kategori WHERE id AND deleted_at IS NULL FOR UPDATE`, else 'Kategori tidak ditemukan'; **L960–962** bila masih ada inventaris aktif yang memakai (`id_kategori=… AND deleted_at IS NULL`) → `RAISE EXCEPTION 'Kategori masih digunakan oleh barang inventaris aktif'`; **L963** `UPDATE kategori SET deleted_at = now()`. Nantinya kategori yang sudah dipakai barang terhapus tetap valid untuk riwayat. Mekanisme: soft delete + cek pemakaian melindungi integritas kategorisasi.
- **DB `01_skema_final.sql` L60–67 — struktur `kategori` + `uq_kategori_nama`.** Bagian line 60 sampai 67 (lihat Bagian 0b). Nantinya nama unik case-insensitive (indeks unik). Mekanisme: constraint menjamin aturan unik juga saat akses bersamaan.

---

## Fitur 10 — Penyajian Berkas (Storage & URL Bertanda Tangan)

**Kartu Fitur (7 pertanyaan)**

| Pertanyaan | Jawaban singkat |
| :--- | :--- |
| Ini bagian apa? | Lapisan yang mengubah `path` di DB menjadi URL siap-pakai untuk FE |
| Fungsinya? | Berkas **publik** (foto barang, logo OKI) diakses langsung; **privat** (pengambilan, kondisi, lampiran PJ) lewat URL bertanda tangan berumur terbatas |
| Cara kerjanya? | `storage_url()` meng-URL-kan `*_path` → driver `local` pakai `…/api/berkas/{path}?exp&sig`; `supabase` pakai signed URL |
| Cara pakainya? | FE cukup memakai `*_url` dari respons API di `<img>`/tautan |
| Alurnya? | handler membaca PATH → `storage_url(path)` → FE menampilkan; akses diverifikasi `h_berkas` |
| Kaitannya? | Menjembatani **semua** fitur ber-unggahan (Fitur 1, 8, dan Fase 3) |
| Mengapa? | Signed URL memungkinkan `<img>` (tanpa header token) tetap mengakses berkas privat; `realpath` cegah path traversal |

**Telusur Baris (BE)**

- **BE `storage.php` L133–136 — `file_sig()` (tanda tangan HMAC).** Bagian line 133 sampai 136 mendefinisikan `file_sig(string $path, int $exp): string` yang di sini berfungsi menghasilkan tanda tangan berkas. Mekanisme: `hash_hmac('sha256', "$path|$exp", env('TOKEN_SECRET'))` — menggabungkan **path + waktu kedaluwarsa** dengan kunci rahasia. Nantinya nilai ini menjadi parameter `sig` di URL. Mekanisme: tanpa `TOKEN_SECRET` (hanya di server), pihak lain tak bisa memalsukan tanda tangan untuk path/exp lain.
- **BE `storage.php` L139–171 — `storage_url()` (path → URL).** Bagian line 139 sampai 171 mendefinisikan `function storage_url(?string $path): ?string`. Mekanisme: **L141–147** cache statis (path yang sama tidak di-URL-kan dua kali); **L148–153** driver `local`: `$exp = time()+3600` lalu URL `base/api/berkas/<path>?exp=$exp&sig=file_sig($path,$exp)`; **L154–158** driver `supabase` + `storage_is_public`: URL objek publik; **L159–170** berkas privat: minta **signed URL** ke Supabase (`expiresIn: 3600`), bila gagal → `null` + `error_log`. Nantinya FE menerima URL siap pakai. Mekanisme: satu fungsi menyembunyikan perbedaan driver.
- **BE `storage.php` L19–22 — `storage_is_public()`.** Bagian line 19 sampai 22 menetapkan awalan path yang **publik** (`inventaris/`, `organisasi/`) vs **privat** (`pengambilan/`, `kondisi/`, `lampiran-pj/`). Nantinya memutuskan jalur URL (langsung vs signed). Mekanisme: klasifikasi berbasis awalan path — sederhana dan konsisten.
- **BE `handlers/akun.php` L308–330 — `h_berkas()` (menyajikan berkas lokal).** Bagian line 308 sampai 330 mendefinisikan `function h_berkas(array $p): void` yang di sini berfungsi **memverifikasi tanda tangan sebelum menyerahkan file**. Mekanisme: **L310–312** hanya untuk driver `local`; **L313–315** ambil `path`, `exp`, `sig`; **L316** `if ($exp < time() || !hash_equals(file_sig($path,$exp), $sig)) → fail(403)` — **`hash_equals`** mencegah timing attack; **L319–321** `realpath` file & pastikan benar-benar di dalam `storage/uploads` (cegah **path traversal** `../../`); **L324–328** set header MIME/length/cache + `readfile`, lalu `exit`. Nantinya `<img src="…/api/berkas/…?exp&sig">` menampilkan gambar. Mekanisme: rute ini ber-tipe `public` karena otorisasinya lewat **tanda tangan**, bukan token — file tetap tampil meski tag `<img>` di tab lain tidak menyertakan header Authorization.
- **BE `storage.php` L10–12, L51–131 — konstanta & fungsi unggah.** Bagian line 10 sampai 12 menetapkan `UPLOAD_MAKS_BYTE`, `MIME_GAMBAR`, `MIME_LAMPIRAN`. **L51–78** `upload_validasi()` memeriksa wajib/tidak, MIME **nyata** (finfo), ukuran; **L81–106** `storage_put()` menyimpan; **L109–131** `storage_delete()` menghapus dengan pengecekan `realpath` (**L128**). Nantinya dipakai Fitur 1 (lampiran) dan Fitur 8 (foto). Mekanisme: validasi MIME nyata (bukan hanya ekstensi) menutup unggahan berkas menyamar.

**Telusur Baris (FE)**

- **Semua handler yang memetakan `*_path` → `*_url`.** Bagian ini bukan satu file, tetapi pola: `inv_map` (`kelola_inventaris.php`), `pengguna_map` (`kelola_pengguna.php`), `req_pj_map`/`req_pj_detail_map` (`pengajuan_pj.php`), dan `urlkan`/`camelize` memanggil `storage_url` pada kolom berakhiran `_path`. Nantinya FE hanya membaca `fotoUrl`/`lampiranUrl`/`logoUrl`. Mekanisme: pemetaan terpusat di BE → FE tak perlu tahu driver storage.

---

## 11. Ringkasan Alur (Satu Tabel)

| # | Aksi | FE (page → service) | Endpoint | BE handler | SP / Trigger | Hasil |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Ajukan PJ | `pengajuan-pj.js` → `createRequestPj` | `POST /api/pengajuan-pj` | `h_pengajuan_pj_buat` | `sp_ajukan_pj` + `trg_request_pj_validasi` | `Menunggu` |
| 2 | Proses PJ | `kelola-pengajuan-pj.js` → `updateMockRequestPjStatus` | `…/{id}/setujui`\|`tolak` | `h_kj_setujui`/`h_kj_tolak` | `sp_proses_request_pj` + `trg_request_pj_proses` | **role naik** |
| 3 | Lupa password | `login.js` → `lupaPassword` | `POST /api/lupa-password` | `h_lupa_password` | `sp_ajukan_lupa_password` (+captcha/rate-limit) | tiket `Menunggu` |
| 4 | PJ proses/konfirmasi | `kelola-pengguna.js` → `proses/konfirmasiRequestPassword` | `…/request-password/{id}/proses`\|`konfirmasi` | `h_rp_proses`/`h_rp_konfirmasi` | `sp_proses_request_password`/`sp_konfirmasi_request_password` | token sekali pakai |
| 5 | Reset password | `reset-password.js` → `cekTokenReset`/`resetPassword` | `GET …/cek`, `POST /api/reset-password` | `h_cek_token_reset`/`h_reset_password` | `sp_reset_password_dengan_token` | password baru |
| 6 | Kelola pengguna | `kelola-pengguna.js` → `cekNimPengguna`/`addMockUser`/`updateMockUser` | `…/cek`, `POST`/`PUT …` | `h_kuser_*` | `sp_tambah/ubah_pengguna`, `sp_set_status_akun` | keanggotaan |
| 7 | Ubah akun pribadi | `profil.js` → `ubahNama`/`-Whatsapp`/`-Password` | `POST /api/ubah-*` | `h_ubah_*` | `sp_ubah_password` / UPDATE `pengguna` | identitas + token baru |
| 8 | Kelola inventaris | `kelola-inventaris*.js` → `*Inventaris` | `/api/kelola-inventaris…` | `h_ki_*` | `sp_hapus_inventaris` (+soft delete) | barang |
| 9 | Kelola kategori | `kelola-kategori.js` → `*Kategori` | `/api/kelola-kategori…` | `h_kk_*` | `sp_hapus_kategori` | kategori |
| 10 | Penyajian berkas | (semua yang menampilkan `*_url`) | `GET /api/berkas/{path}` | `h_berkas` | — (tanda tangan HMAC) | berkas |

---

## 12. Rangkuman 7 Pertanyaan (per fitur)

| Fitur | Bagian apa | Fungsi | Benang merah "mengapa" |
| :--- | :--- | :--- | :--- |
| 1 Ajukan PJ | Self-service role | Buat `request_pj` + lampiran | Unique partial = 1 menunggu; validasi role di DB |
| 2 Proses PJ | Keputusan PJ | Setujui/Tolak | Role dinaikkan trigger → selalu konsisten |
| 3 Lupa password | Pemulihan akun | Kirim permintaan ke PJ | Pesan seragam (anti-enumerasi) + captcha + rate-limit |
| 4 Request password | PJ menindaklanjuti | Buat token + tautan WA | Hanya hash disimpan; token sekali pakai |
| 5 Reset password | Halaman publik | Ganti password via token | Cek vs pakai dipisah; `FOR UPDATE` cegah balapan |
| 6 Kelola pengguna | PJ kelola anggota | Tambah/ubah role/status | Pisah akun global ↔ keanggotaan OKI; 404 untuk OKI lain |
| 7 Akun pribadi | Semua user | Ubah nama/WA/password | Pisah hak; terbit ulang token setelah perubahan |
| 8 Kelola inventaris | PJ kelola barang | CRUD + foto | Soft delete + tolak hapus saat peminjaman aktif |
| 9 Kelola kategori | PJ kelola kategori | CRUD kategori global | Global tanpa duplikasi; 409 + jumlahBarang |
| 10 Berkas | Penyajian file | PATH → URL aman | Signed URL + cek path traversal |

---

## 13. Titik Lanjut

Setelah fitur pendukung dikuasai, fase berikutnya adalah **Fase 5 — Database Mendalam**: menelaah skema dari sisi DB secara menyeluruh — ERD, semua tabel & constraint, seluruh view, fungsi `fn_*`, trigger function, dan 18 SP `sp_*` — mengacu pada [PENJELASAN_DATABASE_DETAIL.md](PENJELASAN_DATABASE_DETAIL.md). Dilanjutkan **Fase 6 — Cross-cutting** (keamanan/RLS, storage, observability) dan **Fase 7 — Skenario Presentasi**. Bila diminta, versi mendetail Fase 5 dapat dibuat mengikuti pola baris-per-baris yang sama seperti dokumen ini.
