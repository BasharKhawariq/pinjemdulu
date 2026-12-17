# Penjelasan Fase 4 — Alur Non-Mandatory (Fitur Pendukung)

> **Fase 4 dari alur belajar PinjemDulu.** Fase 1–3 membahas pondasi FE, pondasi BE/DB, dan siklus utama peminjaman. Fase 4 membahas **fitur-fitur di luar siklus inti** — yang membuat sistem bisa dipakai sehari-hari: naik role jadi PJ, lupa/reset password, kelola pengguna, kelola inventaris & kategori, serta penyajian berkas.
>
> Format tetap sama, 7 pertanyaan: **ini bagian apa → fungsinya → cara kerja → cara pakai → alurnya → kaitannya → mengapa dipakai**.

---

## 0. Gambaran: Fitur Pendukung & Peta Alur

Fitur di bawah ini **tidak wajib** untuk menyelesaikan satu peminjaman, tetapi wajib untuk mengoperasikan sistem (menambah barang, mengelola anggota, memulihkan akun).

| # | Fitur | Aktor | Endpoint kunci |
| :--- | :--- | :--- | :--- |
| 1 | Ajukan naik role jadi PJ | Peminjam | `POST /api/pengajuan-pj` |
| 2 | Proses pengajuan PJ (setujui/tolak) | PJ | `POST /api/kelola-pengajuan-pj/{id}/setujui`\|`tolak` |
| 3 | Lupa password (self-service) | Publik | `POST /api/lupa-password` |
| 4 | Request password oleh PJ | PJ | `POST /api/kelola-pengguna/request-password/{id}/proses`\|`konfirmasi` |
| 5 | Reset password via token | Publik | `POST /api/reset-password` |
| 6 | Kelola pengguna (tambah/ubah/status) | PJ | `POST`/`PUT /api/kelola-pengguna…` |
| 7 | Ubah data akun pribadi | Semua user | `POST /api/ubah-nama`\|`-whatsapp`\|`-password` |
| 8 | Kelola inventaris (CRUD + foto) | PJ | `/api/kelola-inventaris…` |
| 9 | Kelola kategori | PJ | `/api/kelola-kategori…` |
| 10 | Penyajian berkas | Publik (bertanda tangan) | `GET /api/berkas/{path}` |

Benang merah fitur ini: **fokus pada identitas & kepemilikan OKI**. Hampir semua SP menerima `p_pj_nim` + `p_id_organisasi` dan memanggil `fn_pastikan_pj()` untuk memastikan aktornya PJ sah dari OKI yang bersangkutan.

---

## 1. Pengajuan Naik Role menjadi PJ

**Ini bagian apa.** Alur self-service seorang Peminjam mengajukan diri menjadi PJ ([`pengajuan-pj.js`](../FE/js/pages/pengajuan-pj.js), service [`request-pj.js`](../FE/js/services/request-pj.js)).

**Fungsinya buat apa.** Membuat baris `request_pj` berstatus `Menunggu` dengan lampiran surat rekomendasi. Saat disetujui PJ lain, role keanggotaan otomatis naik (`Peminjam → Penanggung Jawab`).

**Cara kerjanya.**
- **FE**: `createRequestPj({ lampiranFile }, sesi)` membangun `FormData` (`lampiran`) → `POST /api/pengajuan-pj` (akses `peminjam`).
- **BE** ([`pengajuan_pj.php::h_pengajuan_pj_buat`](../BE/src/handlers/pengajuan_pj.php#L48-L69)): validasi `upload_validasi('lampiran', MIME_LAMPIRAN …)`, **cek awal** apakah sudah ada pengajuan `Menunggu` (agar tidak mengunggah sia-sia), simpan berkas → `storage_put('lampiran-pj', …)` → panggil SP.
- **DB** ([`sp_ajukan_pj`](../BE/database/01_skema_final.sql#L1098-L1111)): `INSERT INTO request_pj …`; `EXCEPTION WHEN unique_violation` → `'Masih ada pengajuan PJ yang menunggu keputusan'`. Trigger [`trg_request_pj_validasi`](../BE/database/01_skema_final.sql#L615-L631) menolak bila pemohon bukan Peminjam aktif di OKI itu, dan memaksa `status='Menunggu'`.

**Cara pakainya.** Peminjam membuka menu *Pengajuan PJ* → mengunggah surat rekomendasi → *Kirim*.

**Alurnya.**
```
pengajuan-pj.js → createRequestPj() → POST /api/pengajuan-pj (multipart)
  → h_pengajuan_pj_buat(): upload_validasi → cek duplikat → storage_put('lampiran-pj')
    → sp_ajukan_pj() → trg_request_pj_validasi (harus Peminjam aktif, status Menunggu)
  → 201 {idRequest}
```

**Kaitannya.** Menyentuh `storage.php` (lampiran bucket privat), `helpers.php` (`upload_validasi`, `bersihkan_jika_gagal`), dan `routes.php` (akses `peminjam`). Hasil: `request_pj` `Menunggu`.

**Mengapa pakai itu.** **Constraint unique partial** (`uq_request_pj_menunggu`) menegakkan "satu pengajuan menunggu per OKI" di level DB — pengaman yang tak bisa dilewati klien. Validasi role di trigger (bukan hanya BE) memastikan aturan tetap berlaku apa pun jalur inputnya.

---

## 2. Proses Pengajuan PJ (PJ Menyetujui/Menolak)

**Ini bagian apa.** Sisi PJ memutus pengajuan ([`kelola-pengajuan-pj.js`](../FE/js/pages/kelola-pengajuan-pj.js)).

**Fungsinya buat apa.** Mengubah `request_pj` `Menunggu → Disetujui|Ditolak`. **Saat disetujui, role pemohon naik otomatis**.

**Cara kerjanya.**
- **FE**: `updateMockRequestPjStatus(id, 'Disetujui'|'Ditolak', alasan)` → `POST …/{id}/setujui`/`tolak`.
- **BE** ([`kelola_pengajuan_pj.php`](../BE/src/handlers/kelola_pengajuan_pj.php)): `req_pj_milik_oki($id)` (kepemilikan OKI, else 404) → `sp_proses_request_pj(id, pj_nim, 'Setujui'|'Tolak', alasan)`.
- **DB** ([`sp_proses_request_pj`](../BE/database/01_skema_final.sql#L1113-L1133)): `FOR UPDATE`, `fn_pastikan_pj(p_pj_nim, v_org)`, cek `status='Menunggu'`, lalu `UPDATE … SET status='Disetujui'`. Trigger [`trg_request_pj_proses`](../BE/database/01_skema_final.sql#L633-L648) menaikkan role:
```sql
IF NEW.status = 'Disetujui' THEN
  UPDATE anggota_organisasi SET role = 'Penanggung Jawab'
  WHERE nim = NEW.nim AND id_organisasi = NEW.id_organisasi_pemohon;
END IF;
```

**Cara pakainya.** PJ membuka *Kelola Pengajuan PJ* → membuka surat → *Setujui* atau *Tolak* (wajib alasan).

**Alurnya.**
```
kelola-pengajuan-pj.js → updateMockRequestPjStatus(id,'Disetujui')
  → POST /api/kelola-pengajuan-pj/{id}/setujui (guard 'pj')
    → h_kj_setujui(): req_pj_milik_oki() → sp_proses_request_pj()
      → trg_request_pj_proses: anggota_organisasi.role = 'Penanggung Jawab'
    → 200 {message}
```

**Kaitannya.** Bergantung pada `auth.php` (guard `pj` + `me()['id_organisasi']`), `helpers.php`, dan tabel `anggota_organisasi`. Karena keanggotaan berubah, token lama pemohon otomatis tak berkuasa (lihat invalidasi `iat` vs `diubah_epoch` di Fase 2).

**Mengapa pakai itu.** **Peran dinaikkan oleh trigger, bukan oleh kode BE** → perubahan role tak bisa "lupa diupdate" dan tetap konsisten bila ada jalur lain yang mengubah status. Otoritas PJ dicek di SP (`fn_pastikan_pj`) sebagai pertahanan berlapis.

---

## 3. Lupa Password (Self-Service)

**Ini bagian apa.** Pemulihan akun tanpa login ([`login.js`](../FE/js/pages/login.js) tombol *Lupa Password*, service [`auth.js::lupaPassword`](../FE/js/services/auth.js#L637)).

**Fungsinya buat apa.** Peminjam mengirim permintaan reset ke PJ OKI-nya, dengan verifikasi NIM + nomor WhatsApp, dan **captcha**.

**Cara kerjanya.**
- **FE**: kumpulkan `nim`, `noWhatsapp` (input otomatis `+62`, di-split per 4 angka), `captchaToken` → `POST /api/lupa-password`.
- **BE** ([`akun.php::h_lupa_password`](../BE/src/handlers/akun.php#L154-L185)): validasi format, **rate-limit** (`rl_check('lupa-ip:…', 10, 900)`), `captcha_verify()` (Turnstile), lalu panggil SP.
- **DB** ([`sp_ajukan_lupa_password`](../BE/database/01_skema_final.sql#L721-L762)): normalisasi nomor (`62…`→`0…`), cocokkan dengan `pengguna.no_whatsapp` (bila kosong, diisi otomatis), batalkan token lama, `INSERT … ON CONFLICT (nim) WHERE status='Menunggu' DO UPDATE` → mengembalikan `id_request_password` untuk diteruskan ke PJ OKI pemohon.

**Cara pakainya.** Di halaman login → *Lupa Password* → isi NIM + WA → selesaikan captcha → *Kirim*.

**Alurnya.**
```
login.js → auth.js lupaPassword() → POST /api/lupa-password (publik)
  → h_lupa_password(): rl_check → captcha_verify → sp_ajukan_lupa_password()
  → 201 {message:'Permintaan ubah password dikirim ke PJ OKI Anda'}
```

**Kaitannya.** Berinteraksi dengan `auth.php` (`captcha_verify`), `helpers.php` (`rl_*`, `pg_state`, `pg_message`), dan tabel `request_password`. BE memetakan pesan SP: "NIM tidak terdaftar" → **404**, "Nomor WhatsApp…" → **400**.

**Mengapa pakai itu.** **Pesan seragam: NIM salah dan password salah dibalas sama** (lihat juga `fn_login`) → mencegah penyerang menebak NIM mana yang ada. **Rate-limit + captcha** menahan penyalahgunaan. **Normalisasi nomor** menghindari gagal-verifikasi hanya karena format `+62` vs `0`.

---

## 4. Request Password oleh PJ (Proses & Konfirmasi)

**Ini bagian apa.** Sisi PJ menindaklanjuti permintaan lupa password ([`kelola-pengguna.js`](../FE/js/pages/kelola-pengguna.js), service [`users.js`](../FE/js/services/users.js)).

**Fungsinya buat apa.** Membuat **token reset sekali pakai** dan menyiapkan **tautan + pesan WhatsApp** yang dikirim PJ ke peminjam.

**Cara kerjanya.**
- **Proses** — BE [`h_rp_proses`](../BE/src/handlers/kelola_pengguna.php#L273-L292): `req_pass_milik_oki($id, true)` (harus OKI PJ & anggota masih aktif) → `sp_proses_request_password(...)` yang **mengembalikan token asli SEKALI**:
```php
$token = db_val("SELECT sp_proses_request_password(:id, :nim, :org)", …);
$tautan = rtrim(env('FRONTEND_URL'),'/') . '/reset-password?token=' . $token;
$waUrl  = 'https://wa.me/' . wa_internasional($req['no_whatsapp']) . '?text=' . rawurlencode($pesan);
```
- **DB** ([`sp_proses_request_password`](../BE/database/01_skema_final.sql#L765-L805)): men-generate `gen_random_bytes(32)` → simpan **hash** `sha256`, set `token_kedaluwarsa = now() + 7 days` (praktisnya tautan diumumkan berlaku 24 jam), status `Dikonfirmasi`, dan **invalidasi token lama** milik peminjam itu.
- **Konfirmasi** — BE [`h_rp_konfirmasi`](../BE/src/handlers/kelola_pengguna.php#L295-L311): menyimpan pesan yang dikirim (token mentah disamarkan `[token disembunyikan]` via regex 64-heks) lalu `sp_konfirmasi_request_password`.

**Cara pakainya.** PJ membuka *Kelola Pengguna → Request Password* → *Proses* → salin tautan / klik *Kirim via WhatsApp* → *Konfirmasi* setelah terkirim.

**Alurnya.**
```
kelola-pengguna.js → users.js prosesRequestPassword(id) → POST …/{id}/proses
  → h_rp_proses(): req_pass_milik_oki(aktif) → sp_proses_request_password() → RETURN token mentah
  → 200 {tautanReset, pesan, waUrl}
→ konfirmasiRequestPassword(id,pesan) → POST …/{id}/konfirmasi
  → h_rp_konfirmasi(): samarkan token → sp_konfirmasi_request_password()
```

**Kaitannya.** Bergantung pada `auth.php` (guard `pj`), `storage.php`/`env` (`FRONTEND_URL`), dan SP `sp_proses_request_password`. Endpoint terkait: `GET …/request-password` (daftar) dan `…/{id}` (detail) untuk FE.

**Mengapa pakai itu.**
- **Hanya hash token yang disimpan** (`sha256`) → bocornya DB tak langsung memberi token yang bisa dipakai. Token asli muncul sekali di respons.
- **Token sekali pakai + masa berlaku** → tautan yang sudah dipakai/kedaluwarsa otomatis ditolak.
- **Pesan disamarkan** → PJ diharapkan mengirim tautan via WA, bukan menyimpannya di kolom pesan; BE mencegah token ikut tersimpan.

---

## 5. Reset Password via Token

**Ini bagian apa.** Halaman publik reset password ([`reset-password.js`](../FE/js/pages/reset-password.js), service [`auth.js`](../FE/js/services/auth.js#L720)).

**Fungsinya buat apa.** Mengganti password memakai token dari tautan WA — **tanpa login**.

**Cara kerjanya.**
- **Cek token dulu** — `GET /api/reset-password/cek?token=…` → [`h_cek_token_reset`](../BE/src/handlers/akun.php#L236-L259): **hanya baca** (tidak mengonsumsi token). PHP mencocokkan `hash('sha256',$token)` dengan `token_hash` di DB — identik dengan `encode(digest(token,'sha256'),'hex')` di Postgres.
- **Ganti password** — `POST /api/reset-password { token, passwordBaru, konfirmasiPassword }` → [`h_reset_password`](../BE/src/handlers/akun.php#L261-L286) → `sp_reset_password_dengan_token`:
```sql
SELECT … FROM request_password
 WHERE token_hash = encode(digest(p_token,'sha256'),'hex')
   AND status IN ('Menunggu','Dikonfirmasi') AND token_dipakai_pada IS NULL AND token_kedaluwarsa > now()
 FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Tautan tidak valid, sudah dipakai, atau kedaluwarsa'; END IF;
UPDATE pengguna SET password_hash = crypt(p_password_baru, gen_salt('bf',10)) WHERE nim = v_nim;
UPDATE request_password SET status='Dikonfirmasi', token_dipakai_pada = now() WHERE …;
```

**Cara pakainya.** Pengguna membuka tautan `…/reset-password?token=…` → sistem mengecek validitas → memasukkan password baru dua kali → *Simpan* → diarahkan login.

**Alurnya.**
```
reset-password.js cek awal → cekTokenReset() → GET /api/reset-password/cek
  → h_cek_token_reset(): SELECT (tidak mengonsumsi) → 200 {valid:true}
→ submit → resetPassword() → POST /api/reset-password
  → h_reset_password(): rl_check → sp_reset_password_dengan_token()
     → verifikasi hash token → update password_hash (bcrypt) → token_dipakai_pada=now()
  → 200 {message:'… Silakan login dengan password baru.'}
```

**Kaitannya.** Berpasangan dengan fitur #4 (yang membuat token). Token bersifat *stateless* bagi FE — seluruh kebenaran ada di tabel `request_password`. Rate-limit `reset-ip` (10/15 menit) mencegah brute force token.

**Mengapa pakai itu.** **Cek vs pakai dipisah** → user bisa membuka halaman beberapa kali untuk memastikan tautan benar tanpa "membakar" token; token baru dikonsumsi saat password benar-benar diubah. **Token di-hash dengan sha256** dan **`FOR UPDATE`** mencegah dua permintaan paralel memakai token yang sama.

---

## 6. Kelola Pengguna (Tambah / Ubah / Status)

**Ini bagian apa.** PJ mengelola **keanggotaan OKI-nya**: menambah anggota, mengubah role keanggotaan, mengaktifkan/menonaktifkan akun ([`kelola-pengguna.js`](../FE/js/pages/kelola-pengguna.js), [`users.js`](../FE/js/services/users.js)).

**Fungsinya buat apa.** Mengatur siapa saja anggota satu OKI dan perannya. Data identitas **global** (nama, WA, password) dikelola pemilik akun, bukan PJ.

**Cara kerjanya.**
- **Cek NIM (pra-isi form)** — `GET /api/kelola-pengguna/{nim}/cek` → [`h_kuser_cek_nim`](../BE/src/handlers/kelola_pengguna.php#L53-L118): cari apakah NIM sudah ada (di `pengguna` maupun `anggota_organisasi`), tampilkan nama/WA untuk autofill + daftar **OKI lain** yang sudah diikuti. (NIM wajib tepat 12 digit.)
- **Tambah** — `POST /api/kelola-pengguna` → [`h_kuser_tambah`](../BE/src/handlers/kelola_pengguna.php#L127-L155) → [`sp_tambah_pengguna`](../BE/database/01_skema_final.sql#L858-L883):
```sql
PERFORM fn_pastikan_pj(p_pj_nim, p_id_organisasi);
IF NOT EXISTS(pengguna nim) THEN  -- akun baru → password default = NIM (di-hash trigger)
  INSERT INTO pengguna (nim, nama_pengguna, no_whatsapp) VALUES (…); END IF;
INSERT INTO anggota_organisasi (nim, id_organisasi, role, status_aktif) VALUES (…);
```
- **Ubah role** — `PUT /api/kelola-pengguna/{nim}` → `sp_ubah_pengguna` yang **menolak** perubahan NIM/nama/WA dari PJ (`RAISE EXCEPTION 'PJ hanya dapat mengubah role keanggotaan di OKI ini'`).
- **Aktif/nonaktif** — `PUT …/{nim}/status` → `sp_set_status_akun`; melarang menonaktifkan akun sendiri.

**Cara pakainya.** PJ membuka *Kelola Pengguna* → *Tambah* (isi NIM; jika sudah ada, nama/WA terisi otomatis) → atau ubah role / toggle status pada baris anggota.

**Alurnya.**
```
kelola-pengguna.js
  → cekNimPengguna(nim) → GET …/{nim}/cek       (autofill + daftar OKI lain)
  → addMockUser(data)   → POST /api/kelola-pengguna        → sp_tambah_pengguna()
  → updateMockUser(nim,{role}) → PUT …/{nim}                → sp_ubah_pengguna()
  → PUT …/{nim}/status → sp_set_status_akun()
```

**Kaitannya.** Berpusat pada tabel `anggota_organisasi` (relasi user↔OKI). Semua SP menerima `p_id_organisasi` = **OKI aktif PJ** (`me()['id_organisasi']`), sehingga PJ hanya bisa menyentuh keanggotaan di OKInya. Data dibaca dari view `v_pengguna` yang difilter `id_organisasi`.

**Mengapa pakai itu.**
- **Pemisahan "akun global" vs "keanggotaan OKI"** → satu orang bisa jadi anggota beberapa OKI; identitas tak terduplikasi.
- **PJ dibatasi tegas**: melihat user OKI lain → **404** (bukan 403, agar keberadaannya tak bocor); mengubah nama/WA/NIM → ditolak. Ini konsisten dengan prinsip "keberadaan data OKI lain tidak dibocorkan" di seluruh BE.

---

## 7. Ubah Data Akun Pribadi

**Ini bagian apa.** Setiap pengguna mengelola **identitas globalnya sendiri**: nama, nomor WhatsApp, dan password ([`profil.js`](../FE/js/pages/profil.js), service [`auth.js`](../FE/js/services/auth.js#L498)).

**Fungsinya buat apa.** Mengganti nama tampilan, memperbarui WA, atau mengubah password (dengan verifikasi password lama).

**Cara kerjanya.**
- **Ubah password** — [`h_ubah_password`](../BE/src/handlers/akun.php#L111-L152): validasi (min 8, beda dari lama, konfirmasi cocok) → `sp_ubah_password` (verifikasi password lama via `crypt`, update hash bcrypt, tandai token lama gugur) → **terbitkan token baru** lewat `sesi_baru($u)` agar sesi berjalan tetap valid.
- **Ubah nama/WA** — `UPDATE pengguna …` langsung (inilah satu-satunya jalur yang boleh mengubah identitas global) → lalu `sesi_baru()` untuk menyegarkan token.

**Cara pakainya.** Pengguna membuka *Profil* → ubah nama/WA/password → *Simpan*.

**Alurnya.**
```
profil.js → auth.js ubahPassword/ubahNama/ubahWhatsapp → POST /api/ubah-* (guard 'user')
  → h_ubah_*(): validasi → sp_ubah_password / UPDATE pengguna → load_user() → sesi_baru()
  → 200 {message, token, expiresAt, user}   // FE menyimpan token baru
```

**Kaitannya.** Bergantung pada `auth.php` (`me`, `load_user`, `sesi_baru`) dan `state/session.js` di FE (menyimpan token baru). Perubahan password juga meng-invalidasi token lama (karena `updated_at` berubah) — makanya BE menerbitkan token baru.

**Mengapa pakai itu.** **Memisahkan hak**: PJ tak bisa mengubah identitas orang, dan user tak bisa mengubah perannya sendiri. **Terbit ulang token** setelah perubahan data penting mencegah sesi "basi" sekaligus tetap membolehkan user melanjutkan tanpa login ulang.

---

## 8. Kelola Inventaris (CRUD + Foto)

**Ini bagian apa.** PJ mengelola barang inventaris OKInya ([`kelola-inventaris.js`](../FE/js/pages/kelola-inventaris.js), [`kelola-inventaris-form.js`](../FE/js/pages/kelola-inventaris-form.js), service [`inventaris-kelola.js`](../FE/js/services/inventaris-kelola.js)).

**Fungsinya buat apa.** Menambah, mengubah, menghapus barang, lengkap dengan foto dan kategori. Hapus bersifat **lunak** (soft delete) agar riwayat peminjaman utuh.

**Cara kerjanya.**
- **Tambah** — `POST /api/kelola-inventaris` (multipart) → [`h_ki_tambah`](../BE/src/handlers/kelola_inventaris.php#L115-L145): validasi nama (rapikan spasi, maks 100), kategori harus ada, `inventaris_pastikan_nama_unik` (unik per-OKI, case-insensitive), `storage_put('inventaris', …)` (bucket **publik**), lalu `INSERT … RETURNING id_inventaris`. `unique_violation` (23505) → **409** `INVENTARIS_SUDAH_ADA`.
- **Ubah** — `PUT`/`POST …/{id}` → [`h_ki_ubah`](../BE/src/handlers/kelola_inventaris.php#L151-L232): membangun `SET` hanya dari field yang dikirim (kolom SQL literal, **tidak** dari input pengguna), kelola foto (ganti/hapus), hapus foto lama dengan `storage_delete`.
- **Hapus** — `DELETE …/{id}` → [`h_ki_hapus`](../BE/src/handlers/kelola_inventaris.php#L234-L241) → [`sp_hapus_inventaris`](../BE/database/01_skema_final.sql#L937-L949): tolak bila masih ada peminjaman aktif/terjadwal (`Diajukan/Disetujui/Dipinjam/Pengembalian`), lalu `SET deleted_at = now()`.

**Cara pakainya.** PJ membuka *Kelola Inventaris* → *Tambah Barang* → isi form + unggah foto → simpan; untuk edit/hapus gunakan aksi pada baris.

**Alurnya.**
```
kelola-inventaris-form.js → inventaris-kelola.js createInventaris() (FormData)
  → POST /api/kelola-inventaris (guard 'pj')
    → h_ki_tambah(): validasi → cek unik → storage_put('inventaris') → INSERT … RETURNING
  → 201 {idInventaris}
DELETE → h_ki_hapus() → sp_hapus_inventaris() → soft delete (deleted_at)
```

**Kaitannya.** Menyentuh `storage.php`, `helpers.php` (`f_*`, `upload_validasi`, `bersihkan_jika_gagal`, `pg_state`), dan `v_inventaris`. `me()['id_organisasi']` selalu jadi filter/pemilik.

**Mengapa pakai itu.**
- **Soft delete** → barang "terhapus" tidak menghapus riwayat peminjaman yang merujuknya (integritas FK).
- **SP menolak hapus saat ada peminjaman aktif** → mencegah data menggantung; FE menerima pesan jelas.
- **`SET` dibangun dari daftar literal** → mencegah injeksi tanpa mengorbankan update parsial.

---

## 9. Kelola Kategori

**Ini bagian apa.** Pengelolaan kategori barang, yang bersifat **global** (dipakai semua OKI) ([`kelola-kategori.js`](../FE/js/pages/kelola-kategori.js), service [`kategori.js`](../FE/js/services/kategori.js)).

**Fungsinya buat apa.** Menambah/mengubah/menghapus kategori. Semua PJ boleh mengelola (kategori bukan milik satu OKI).

**Cara kerjanya.**
- **Daftar** — `GET /api/kelola-kategori` → [`h_kk_list`](../BE/src/handlers/kelola_kategori.php#L32-L44): subquery menghitung `jumlah_barang` per kategori + flag `bisa_dihapus` (jumlah 0).
- **Tambah/ubah** — `h_kk_tambah`/`h_kk_ubah`: nama dirapikan (maks 30), `unique_violation` (23505) → **409** `KATEGORI_SUDAH_ADA`.
- **Hapus** — `DELETE …/{id}` → [`h_kk_hapus`](../BE/src/handlers/kelola_kategori.php#L81-L119) → [`sp_hapus_kategori`](../BE/database/01_skema_final.sql#L951-L964): tolak bila masih dipakai barang aktif (`'Kategori masih digunakan…'`); BE mengubahnya menjadi **409** `KATEGORI_DIPAKAI` beserta `jumlahBarang` untuk dialog FE; jika tidak → soft delete.

**Cara pakainya.** PJ membuka *Kelola Kategori* → tambah/edit/hapus. Bila kategori terpakai, tombol hapus dinonaktifkan & memunculkan dialog "Kategori Tidak Bisa Dihapus".

**Alurnya.**
```
kelola-kategori.js → kategori.js createKategori/updateKategori/deleteKategori
  → POST / PUT / DELETE /api/kelola-kategori…
    → h_kk_*(): validasi → INSERT/UPDATE, atau sp_hapus_kategori()
  → 200/201, atau 409 KATEGORI_DIPAKAI {jumlahBarang}
```

**Kaitannya.** Berbeda dari fitur lain, kategori **tidak** difilter OKI (global). Namun `sp_hapus_kategori` tetap memanggil `fn_pastikan_pj` dengan OKI aktif sebagai syarat otorisasi (siapa pun PJ-nya, yang penting PJ sah).

**Mengapa pakai itu.** Kategori global menghindari duplikasi ("Kamera" di tiap OKI) dan memudahkan pencarian lintas OKI. Soft delete menjaga barang yang sudah terhapus tetap punya kategori valid. **409 + jumlahBarang** memberi FE informasi cukup untuk membangun dialog yang informatif, bukan sekadar error.

---

## 10. Penyajian Berkas (Storage & URL Bertanda Tangan)

**Ini bagian apa.** Lapisan yang mengubah `path` di DB menjadi URL yang bisa dibuka FE, baik di driver `local` maupun `supabase` (lihat [`storage.php`](../BE/src/storage.php), dibahas pondasinya di Fase 2).

**Fungsinya buat apa.** Menyajikan foto/lampiran dengan aman: yang **publik** (foto barang, logo OKI) bisa diakses langsung; yang **privat** (foto pengambilan, kondisi, lampiran PJ) hanya lewat **URL bertanda tangan** berumur terbatas.

**Cara kerjanya.**
- `urlize()`/`storage_url()` mengubah `foto_path` → `foto_url` pada respons JSON (lihat semua handler yang memakai `inv_map`, `pengguna_map`, `req_pj_map`).
- **Driver `local`**: URL menunjuk `GET /api/berkas/{path}?exp=…&sig=…`. Handler [`h_berkas`](../BE/src/handlers/akun.php#L308-L330) memverifikasi `hash_equals(file_sig($path,$exp), $sig)` + masa berlaku, lalu — penting untuk keamanan — memastikan `realpath` file benar-benar di dalam `storage/uploads` sebelum `readfile()`.
- **Driver `supabase`**: file publik via URL publik; file privat via **signed URL** (service_role hanya di server).

**Cara pakainya.** FE cukup memakai `foto_url`/`lampiran_url` dari respons API di `<img>`/tautan; tak perlu tahu drivernya.

**Alurnya.**
```
handler membaca PATH dari DB → storage_url(path)
  ├─ lokal  : /api/berkas/{path}?exp&sig → h_berkas() verifikasi tanda tangan → readfile
  └─ supabase: signed URL (privat) / URL publik (inventaris, organisasi)
FE: <img src="fotoUrl">
```

**Kaitannya.** Menjembatani semua fitur ber-unggahan (inventaris #8, pengambilan, pengembalian, lampiran PJ #1, logo). Rute `/api/berkas/{path}` bertipe `public` karena otorisasinya lewat **tanda tangan**, bukan token — file foto masih bisa tampil meski sesi FE di tab lain tidak menyertakan header Authorization pada `<img>`.

**Mengapa pakai itu.** **URL bertanda tangan** memungkinkan file privat disajikan lewat `<img>` biasa (yang tak mengirim header token) tanpa membuka akses publik permanen. **Pengecekan `realpath`** mencegah *path traversal* (`../../etc/passwd`). **Driver abstrak** membuat kode tak berubah saat pindah dari local ke Supabase.

---

## 11. Ringkasan Alur (Satu Tabel)

| # | Aksi | FE (page → service) | Endpoint | BE handler | SP / Trigger | Hasil |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Ajukan PJ | `pengajuan-pj.js` → `createRequestPj` | `POST /api/pengajuan-pj` | `h_pengajuan_pj_buat` | `sp_ajukan_pj` + `trg_request_pj_validasi` | `Menunggu` |
| 2 | Proses PJ | `kelola-pengajuan-pj.js` → `updateMockRequestPjStatus` | `…/{id}/setujui`\|`tolak` | `h_kj_setujui`/`h_kj_tolak` | `sp_proses_request_pj` + `trg_request_pj_proses` | **role naik** |
| 3 | Lupa password | `login.js` → `lupaPassword` | `POST /api/lupa-password` | `h_lupa_password` | `sp_ajukan_lupa_password` (+ captcha, rate-limit) | `request_password` `Menunggu` |
| 4 | PJ proses/konfirmasi | `kelola-pengguna.js` → `proses/konfirmasiRequestPassword` | `…/request-password/{id}/proses`\|`konfirmasi` | `h_rp_proses`/`h_rp_konfirmasi` | `sp_proses_request_password`/`sp_konfirmasi_request_password` | token sekali pakai |
| 5 | Reset password | `reset-password.js` → `cekTokenReset`/`resetPassword` | `GET …/cek`, `POST /api/reset-password` | `h_cek_token_reset`/`h_reset_password` | `sp_reset_password_dengan_token` | password baru |
| 6 | Kelola pengguna | `kelola-pengguna.js` → `cekNimPengguna`/`addMockUser`/`updateMockUser` | `…/cek`, `POST`/`PUT …` | `h_kuser_*` | `sp_tambah/ubah_pengguna`, `sp_set_status_akun` | keanggotaan |
| 7 | Ubah akun pribadi | `profil.js` → `ubahNama`/`-Whatsapp`/`-Password` | `POST /api/ubah-*` | `h_ubah_*` | `sp_ubah_password` / UPDATE `pengguna` | identitas + token baru |
| 8 | Kelola inventaris | `kelola-inventaris*.js` → `*Inventaris` | `/api/kelola-inventaris…` | `h_ki_*` | `sp_hapus_inventaris` (+ soft delete) | barang |
| 9 | Kelola kategori | `kelola-kategori.js` → `*Kategori` | `/api/kelola-kategori…` | `h_kk_*` | `sp_hapus_kategori` | kategori |
| 10 | Penyajian berkas | (semua yang menampilkan `*_url`) | `GET /api/berkas/{path}` | `h_berkas` | — (tanda tangan HMAC) | berkas |

---

## 12. Rangkuman 7 Pertanyaan (per fitur)

| Fitur | Bagian apa | Fungsi | Benang merah "mengapa" |
| :--- | :--- | :--- | :--- |
| 1 Ajukan PJ | Self-service role | Buat `request_pj` + lampiran | Unique partial = 1 pengajuan menunggu; validasi role di DB |
| 2 Proses PJ | Keputusan PJ | Setujui/Tolak | Role dinaikkan trigger → selalu konsisten |
| 3 Lupa password | Pemulihan akun | Kirim permintaan ke PJ | Pesan seragam (anti-enumerasi) + captcha + rate-limit |
| 4 Request password | PJ menindaklanjuti | Buat token + tautan WA | Hanya hash disimpan; token sekali pakai |
| 5 Reset password | Halaman publik | Ganti password via token | Cek vs pakai dipisah; `FOR UPDATE` cegah balapan |
| 6 Kelola pengguna | PJ kelola anggota | Tambah/ubah role/status | Pisah akun global ↔ keanggotaan OKI; 404 untuk OKI lain |
| 7 Akun pribadi | Semua user | Ubah nama/WA/password | Pisah hak; terbit ulang token setelah perubahan |
| 8 Kelola inventaris | PJ kelola barang | CRUD + foto | Soft delete + tolak hapus saat peminjaman aktif |
| 9 Kelola kategori | PJ kelola kategori | CRUD kategori global | Global agar tanpa duplikasi; 409 + jumlahBarang |
| 10 Berkas | Penyajian file | PATH → URL aman | Signed URL + cek path traversal |

---

## 13. Titik Lanjut

Setelah fitur pendukung dikuasai, fase berikutnya adalah **Fase 5 — Database Mendalam**: menelaah skema dari sisi DB secara menyeluruh — ERD, semua tabel & constraint, seluruh view, fungsi `fn_*`, trigger function, dan 18 SP `sp_*` — mengacu pada [PENJELASAN_DATABASE_DETAIL.md](PENJELASAN_DATABASE_DETAIL.md). Dilanjutkan **Fase 6 — Cross-cutting** (keamanan/RLS, storage, observability) dan **Fase 7 — Skenario Presentasi**.
