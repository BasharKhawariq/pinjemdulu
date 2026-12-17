# Penjelasan Detail Database PinjemDulu

Dokumen rujukan tunggal untuk lapisan basis data PinjemDulu: **ERD, struktur tabel/kolom, view, stored procedure/fungsi, trigger, dan alur migrasi.**

- **DBMS:** PostgreSQL (Supabase) — mendukung `generated column`, `ENUM`, `security_invoker` view, `pgcrypto`.
- **Skema utama:** [`BE/database/01_skema_final.sql`](../BE/database/01_skema_final.sql)
- **Skema terpasang:** `public` (+ ekstensi `pgcrypto` di schema `extensions`).
- **Prinsip:** *database-first integrity* — aturan bisnis kritis (kuota, H+2, transisi status, otorisasi PJ, hashing password) dijamin di level DB, bukan hanya di FE/BE.

> Dokumen pelengkap: [`DOKUMENTASI_DATABASE_OBJECTS.md`](./DOKUMENTASI_DATABASE_OBJECTS.md) (narasi per objek), [`DATABASE_GUIDE.md`](./DATABASE_GUIDE.md).

---

## 1. ERD (Entity Relationship Diagram)

### 1.1 Diagram (Mermaid)

```mermaid
erDiagram
    organisasi ||--o{ anggota_organisasi : "punya anggota"
    pengguna   ||--o{ anggota_organisasi : "terdaftar di"
    organisasi ||--o{ inventaris          : "memiliki"
    kategori   ||--o{ inventaris          : "mengelompokkan"
    organisasi ||--o{ peminjaman          : "OKI peminjam"
    pengguna   ||--o{ peminjaman          : "mengajukan"
    inventaris ||--o{ peminjaman          : "dipinjam"
    peminjaman ||--o| pengembalian        : "0..1 pengembalian"
    pengguna   ||--o{ request_pj          : "mengajukan PJ"
    organisasi ||--o{ request_pj          : "OKI tujuan"
    pengguna   ||--o{ request_password    : "lupa password"

    organisasi {
        int      id_organisasi PK
        varchar  nama_organisasi
        varchar  singkatan
        text     logo_path
        bytea    icon
    }
    pengguna {
        varchar  nim PK
        varchar  nama_pengguna
        varchar  no_whatsapp
        text     password_hash
        timestamptz created_at
        timestamptz updated_at
    }
    anggota_organisasi {
        int      id_anggota PK
        varchar  nim FK
        int      id_organisasi FK
        enum     role
        boolean  status_aktif
    }
    kategori {
        int      id_kategori PK
        varchar  nama_kategori
        timestamptz deleted_at
    }
    inventaris {
        int      id_inventaris PK
        int      id_organisasi FK
        int      id_kategori FK
        varchar  nama_barang
        int      total_unit
        enum     kondisi
        text     deskripsi
        text     foto_path
        timestamptz deleted_at
    }
    peminjaman {
        int      id_peminjaman PK
        varchar  nim FK
        int      id_organisasi_peminjam FK
        int      id_inventaris FK
        int      jumlah_pinjam
        date     tanggal_pengajuan
        date     tgl_mulai
        date     tgl_selesai
        date     tgl_blok_mulai "generated"
        date     tgl_blok_selesai "generated"
        enum     status
        varchar  diproses_oleh FK
        date     tanggal_pengambilan
        enum     kondisi_sebelum
    }
    pengembalian {
        int      id_pengembalian PK
        int      id_peminjaman FK "UNIQUE"
        enum     status
        date     tanggal_diajukan
        int      jumlah_dikembalikan
        date     tanggal_pengembalian
        enum     kondisi_kembali
        text     sanksi
        varchar  diproses_oleh FK
    }
    request_pj {
        int      id_request PK
        varchar  nim FK
        int      id_organisasi_pemohon FK
        text     lampiran_path
        enum     status
        date     tanggal_request
        varchar  diproses_oleh FK
        timestamptz diproses_pada
    }
    request_password {
        int      id_request_password PK
        varchar  nim FK
        varchar  no_whatsapp
        enum     status
        text     token_hash
        timestamptz token_kedaluwarsa
        timestamptz token_dipakai_pada
        text     pesan_terkirim
        varchar  diproses_oleh FK
    }
    log_aktivitas {
        bigint   id_log PK
        text     tabel
        text     id_record
        text     status_lama
        text     status_baru
        varchar  oleh
        timestamptz waktu
    }
```

### 1.2 Diagram teks (ringkas)

```
organisasi 1───∞ anggota_organisasi ∞───1 pengguna          (keanggotaan multi-OKI)
organisasi 1───∞ inventaris ∞───1 kategori                   (barang per OKI)
pengguna   1───∞ peminjaman ∞───1 inventaris                 (transaksi inti)
organisasi 1───∞ peminjaman (id_organisasi_peminjam)         (OKI peminjam ≠ OKI pemilik)
peminjaman 1───0..1 pengembalian                             (UNIQUE id_peminjaman)
pengguna   1───∞ request_pj ∞───1 organisasi                 (naik role PJ)
pengguna   1───∞ request_password                             (lupa password)
log_aktivitas ←── trigger audit dari 4 tabel transaksi
```

**Relasi khas:** semua foreign key memakai `ON UPDATE CASCADE ON DELETE RESTRICT` — data master (OKI, pengguna, barang) tidak boleh terhapus selama masih direferensikan. Penghapusan barang/kategori dilakukan sebagai **soft delete** (`deleted_at`).

---

## 2. ENUM (6 Tipe)

| Enum | Nilai | Dipakai di |
| :--- | :--- | :--- |
| `role_pengguna` | `Peminjam`, `Penanggung Jawab` | `anggota_organisasi.role` |
| `kondisi_barang` | `Baik`, `Rusak` | `inventaris.kondisi`, `pengembalian.kondisi_kembali`, `peminjaman.kondisi_sebelum` |
| `status_peminjaman` | `Diajukan`, `Disetujui`, `Dipinjam`, `Ditolak`, `Pengembalian`, `Selesai` | `peminjaman.status` |
| `status_pengembalian` | `Menunggu`, `Dikembalikan`, `Ditolak` | `pengembalian.status` |
| `status_request_pj` | `Menunggu`, `Disetujui`, `Ditolak` | `request_pj.status` |
| `status_request_password` | `Menunggu`, `Dikonfirmasi` | `request_password.status` |

> **Catatan penting:** status **`Terlambat` TIDAK disimpan** — dihitung otomatis di view `v_pengembalian_detail` dari `tgl_selesai < fn_hari_ini()` untuk peminjaman yang masih `Dipinjam`.

---

## 3. Tabel & Kolom (10 Tabel)

### 3.1 `organisasi` — data OKI (tenant)

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_organisasi` | `integer GENERATED ALWAYS AS IDENTITY` | **PK** |
| `nama_organisasi` | `varchar(100) NOT NULL` | UNIQUE |
| `singkatan` | `varchar(20) NOT NULL` | UNIQUE (dipakai badge UI) |
| `logo_path` | `text` | path logo di storage |
| `icon` | `bytea` | ikon biner (opsional) |

### 3.2 `pengguna` — akun (identitas global)

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `nim` | `varchar(20)` | **PK** |
| `nama_pengguna` | `varchar(100) NOT NULL` | CHECK tidak blank |
| `no_whatsapp` | `varchar(20) NOT NULL` | CHECK tidak blank; format `+62812...` |
| `password_hash` | `text NOT NULL` | **CHECK regex bcrypt** `^\$2[abxy]\$[0-9]{2}\$.{53}$` → insert polos ditolak |
| `created_at` / `updated_at` | `timestamptz NOT NULL DEFAULT now()` | `updated_at` di-refresh trigger |

> Password default = NIM; `password_hash` boleh kosong saat INSERT → trigger meng-hash otomatis (lihat §6).

### 3.3 `anggota_organisasi` — keanggotaan per OKI (kunci multi-OKI)

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_anggota` | `integer IDENTITY` | **PK** |
| `nim` | `varchar(20) NOT NULL` | FK → `pengguna` |
| `id_organisasi` | `integer NOT NULL` | FK → `organisasi` |
| `role` | `role_pengguna NOT NULL DEFAULT 'Peminjam'` | role **per OKI** |
| `status_aktif` | `boolean NOT NULL DEFAULT true` | aktif/nonaktif **per OKI** |
| `created_at` / `updated_at` | `timestamptz` | |

**UNIQUE `(nim, id_organisasi)`** → satu NIM bisa tergabung di banyak OKI, dengan role & status berbeda di tiap OKI.

### 3.4 `kategori` — kategori barang (soft delete)

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_kategori` | `integer IDENTITY` | **PK** |
| `nama_kategori` | `varchar(30) NOT NULL` | CHECK tidak blank |
| `deleted_at` | `timestamptz` | NULL = aktif |

**UNIQUE INDEX** `uq_kategori_nama (lower(nama_kategori)) WHERE deleted_at IS NULL`.

### 3.5 `inventaris` — barang per OKI (soft delete)

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_inventaris` | `integer IDENTITY` | **PK** |
| `id_organisasi` | `integer NOT NULL` | FK → `organisasi` (pemilik) |
| `id_kategori` | `integer NOT NULL` | FK → `kategori` |
| `nama_barang` | `varchar(100) NOT NULL` | CHECK tidak blank |
| `total_unit` | `integer NOT NULL` | CHECK `BETWEEN 1 AND 999` |
| `kondisi` | `kondisi_barang NOT NULL DEFAULT 'Baik'` | |
| `deskripsi` | `text` | |
| `foto_path` | `text` | |
| `deleted_at` | `timestamptz` | NULL = aktif |
| `created_at` / `updated_at` | `timestamptz` | |

**UNIQUE INDEX** `uq_inventaris_nama_oki (id_organisasi, lower(nama_barang)) WHERE deleted_at IS NULL` → 1 nama barang aktif = 1 entri per OKI.

### 3.6 `peminjaman` — transaksi inti

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_peminjaman` | `integer IDENTITY` | **PK** |
| `nim` | `varchar(20) NOT NULL` | FK → `pengguna` (peminjam) |
| `id_organisasi_peminjam` | `integer NOT NULL` | FK → `organisasi` (OKI peminjam, wajib ≠ OKI pemilik) |
| `id_inventaris` | `integer NOT NULL` | FK → `inventaris` |
| `jumlah_pinjam` | `integer NOT NULL` | CHECK `> 0` |
| `tanggal_pengajuan` | `date NOT NULL DEFAULT fn_hari_ini()` | |
| `tgl_mulai` / `tgl_selesai` | `date NOT NULL` | rentang pinjam |
| `keperluan` | `varchar(255) NOT NULL` | CHECK tidak blank |
| `status` | `status_peminjaman NOT NULL DEFAULT 'Diajukan'` | mesin status, lihat §7 |
| `diproses_oleh` | `varchar(20)` | FK → `pengguna` (PJ pemroses) |
| `alasan_penolakan` | `text` | wajib bila `Ditolak` |
| `tanggal_pengambilan` | `date` | diisi trigger saat `Dipinjam` |
| `foto_pengambilan_path` | `text` | bukti serah terima |
| `kondisi_sebelum` | `kondisi_barang` | snapshot kondisi barang saat diambil |
| `tgl_blok_mulai` | `date GENERATED ALWAYS AS (tgl_mulai - 1) STORED` | 1 hari persiapan |
| `tgl_blok_selesai` | `date GENERATED ALWAYS AS (tgl_selesai + 1) STORED` | 1 hari pengecekan |
| `created_at` / `updated_at` | `timestamptz` | |

**CHECK:**
- `ck_pinjam_rentang`: `tgl_selesai >= tgl_mulai`
- `ck_pinjam_h2`: `tgl_mulai >= tanggal_pengajuan + 2` (**minimal H+2**)
- `ck_pinjam_tolak`: bila `Ditolak` → `alasan_penolakan` & `diproses_oleh` wajib
- `ck_pinjam_ambil`: bila `Dipinjam/Pengembalian/Selesai` → `tanggal_pengambilan` wajib

### 3.7 `pengembalian` — 1 peminjaman : 0..1 pengembalian

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_pengembalian` | `integer IDENTITY` | **PK** |
| `id_peminjaman` | `integer NOT NULL UNIQUE` | FK → `peminjaman` (relasi 1:0..1) |
| `status` | `status_pengembalian NOT NULL DEFAULT 'Menunggu'` | |
| `tanggal_diajukan` | `date NOT NULL DEFAULT fn_hari_ini()` | |
| `jumlah_dikembalikan` | `integer` | CHECK `> 0` |
| `tanggal_pengembalian` | `date` | |
| `kondisi_kembali` | `kondisi_barang` | update kondisi inventaris saat selesai |
| `foto_kondisi_path` | `text` | |
| `sanksi` | `text` | denda/keterangan |
| `alasan_penolakan` | `text` | wajib bila `Ditolak` |
| `diproses_oleh` | `varchar(20)` | FK → `pengguna` |
| `created_at` / `updated_at` | `timestamptz` | |

**CHECK:** `ck_kembali_lengkap` (bila `Dikembalikan` → jumlah, tanggal, kondisi, pemroses wajib), `ck_kembali_tolak` (bila `Ditolak` → alasan & pemroses wajib).

### 3.8 `request_pj` — pengajuan naik role PJ

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_request` | `integer IDENTITY` | **PK** |
| `nim` | `varchar(20) NOT NULL` | FK → `pengguna` (pemohon) |
| `id_organisasi_pemohon` | `integer NOT NULL` | FK → `organisasi` (OKI tujuan) — snapshot saat pengajuan |
| `lampiran_path` | `text NOT NULL` | surat rekomendasi (validasi ukuran di BE) |
| `status` | `status_request_pj NOT NULL DEFAULT 'Menunggu'` | |
| `tanggal_request` | `date NOT NULL DEFAULT fn_hari_ini()` | |
| `diproses_oleh` | `varchar(20)` | FK → `pengguna` |
| `diproses_pada` | `timestamptz` | diisi trigger; sumber "Tanggal Disetujui" |
| `alasan_penolakan` | `text` | wajib bila `Ditolak` |

**UNIQUE INDEX** `uq_request_pj_menunggu (nim, id_organisasi_pemohon) WHERE status = 'Menunggu'`.

### 3.9 `request_password` — tiket lupa password

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_request_password` | `integer IDENTITY` | **PK** |
| `nim` | `varchar(20) NOT NULL` | FK → `pengguna` |
| `no_whatsapp` | `varchar(20) NOT NULL` | CHECK `^[0-9+]{8,20}$` |
| `status` | `status_request_password NOT NULL DEFAULT 'Menunggu'` | |
| `tanggal_request` | `date NOT NULL DEFAULT fn_hari_ini()` | |
| `token_hash` | `text` | **SHA-256** token (token asli tidak disimpan) |
| `token_kedaluwarsa` | `timestamptz` | 7 hari sejak dibuat |
| `token_dipakai_pada` | `timestamptz` | token sekali pakai |
| `pesan_terkirim` | `text` | salinan pesan WA PJ |
| `diproses_oleh` | `varchar(20)` | FK → `pengguna` |
| `dikonfirmasi_pada` | `timestamptz` | |

**UNIQUE INDEX** `uq_request_password_menunggu (nim) WHERE status = 'Menunggu'` (alias `ON CONFLICT (nim) WHERE status = 'Menunggu'` di SP).

### 3.10 `log_aktivitas` — audit trail (diisi trigger)

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_log` | `bigint IDENTITY` | **PK** |
| `tabel` | `text NOT NULL` | tabel sumber |
| `id_record` | `text NOT NULL` | PK record sumber (mis. `id_peminjaman`) |
| `status_lama` / `status_baru` | `text` | nilai status sebelum/sesudah |
| `oleh` | `varchar(20)` | pemroses/pemohon |
| `waktu` | `timestamptz NOT NULL DEFAULT now()` | |

---

## 4. View (9 View — semua `security_invoker = true`)

Semua view **tidak mengekspos `password_hash`/`token_hash`** dan hak akses baris mengikuti pemanggil.

| # | View | Sumber | Fungsi singkat |
| :--: | :--- | :--- | :--- |
| 1 | `v_inventaris` | `inventaris` + `kategori` + `organisasi` + `peminjaman` + `fn_kalender_ketersediaan` | Barang + `unit_keluar`, `jumlah_tersedia` (sisa kuota **hari ini**), `ketersediaan` (`Tersedia`/`Dipinjam`). Hanya barang aktif. |
| 2 | `v_katalog_inventaris` | `v_inventaris` | `WHERE kondisi='Baik'` — katalog peminjam. BE menambah `id_organisasi <> <OKI user>`. |
| 3 | `v_peminjaman_detail` | `peminjaman`+`pengguna`+`organisasi`×2+`inventaris` | Detail lengkap transaksi (peminjam, OKI peminjam/pemilik, barang, pemroses, alasan tolak, foto). |
| 4 | `v_pengembalian_detail` | `pengembalian`+`v_peminjaman_detail`+`pengguna` **UNION ALL** | Baris pengembalian + baris virtual status **`Terlambat`** (peminjaman `Dipinjam` yang lewat `tgl_selesai`). Menyertakan `no_whatsapp` peminjam. |
| 5 | `v_request_pj_detail` | `request_pj`+`pengguna`+`organisasi` | Daftar pengajuan PJ + tanggal diproses (WIB). |
| 6 | `v_request_password_detail` | `request_password`+`pengguna`+`anggota_organisasi`+`organisasi` | Tiket lupa password untuk PJ (tanpa `token_hash`). |
| 7 | `v_pengguna` | `anggota_organisasi`+`pengguna`+`organisasi` | Daftar pengguna per OKI **tanpa** `password_hash`; menyertakan `role` & `status_akun`. |
| 8 | `v_dashboard_peminjam` | `anggota_organisasi` + LATERAL agregat `peminjaman`/`request_pj`/`v_pengembalian_detail` | 1 baris per (NIM, OKI): total peminjaman, disetujui, ditolak, pengajuan PJ, dikembalikan, terlambat. |
| 9 | `v_dashboard_pj` | `organisasi` + subquery | Angka kartu + badge sidebar PJ per OKI: pengajuan, rusak, tersedia, terlambat, total unit, persetujuan PJ, pengembalian menunggu, request password menunggu. |

---

## 5. Fungsi & Stored Procedure

> **Catatan desain:** proses bisnis ditulis sebagai **FUNCTION plpgsql** (prefix `sp_`), bukan `CREATE PROCEDURE`, karena PostgREST/Supabase `rpc()` hanya bisa memanggil function. BE memanggilnya via `SELECT sp_xxx(...)`.

### 5.1 Helper & fungsi logic (6 `fn_*`)

| Fungsi | Signature | Fungsi singkat |
| :--- | :--- | :--- |
| `fn_hari_ini()` | `→ date` | Tanggal hari ini zona **Asia/Jakarta** (server Supabase UTC) |
| `fn_kalender_ketersediaan(...)` | `(id_inventaris, dari, sampai, kecuali) → TABLE(tanggal, total_unit, unit_dipinjam, unit_persiapan, terpakai, sisa_unit, penanda)` | Kalender ketersediaan harian; dipakai FE **dan** trigger validasi kuota |
| `fn_maks_unit_tersedia(...)` | `(id_inventaris, mulai, selesai) → integer` | Maks unit yang bisa dipinjam pada rentang (MIN sisa_unit) |
| `fn_jadwal_berdekatan(...)` | `(id_inventaris, mulai, selesai) → boolean` | Ada jadwal peminjaman beririsan/berdekatan? |
| `fn_pastikan_pj(nim, id_organisasi?)` | `→ integer` | **Guard otorisasi PJ**; mengembalikan id OKI atau RAISE. Cegah akses lintas OKI |
| `fn_login(nim, password)` | `→ TABLE(nim, nama_pengguna, role, id_organisasi, nama_organisasi, singkatan)` | Verifikasi bcrypt via `crypt()`; pesan seragam (anti user-enumeration); hanya keanggotaan aktif; prioritas role PJ |

### 5.2 Trigger function (13)

`trg_pengguna_password_default`, `trg_set_updated_at`, `trg_validasi_peminjaman`, `trg_peminjaman_transisi`, `trg_validasi_ubah_inventaris`, `trg_validasi_kategori_inventaris`, `trg_normalisasi_nama_kategori`, `trg_normalisasi_nama_inventaris`, `trg_validasi_pengembalian`, `trg_pengembalian_sinkron`, `trg_request_pj_validasi`, `trg_request_pj_proses`, `trg_log_status` — lihat tabel trigger §6.

### 5.3 Stored procedure bisnis (18 `sp_*`)

**Autentikasi & password**

| SP | Signature | Fungsi |
| :--- | :--- | :--- |
| `sp_ubah_password` | `(nim, password_lama, password_baru)` | Ganti password; verifikasi lama; min 8 char; membatalkan token reset yang belum dipakai |
| `sp_ajukan_lupa_password` | `(nim, no_whatsapp) → integer` | Buat tiket; normalisasi nomor `62…`↔`0…`; batalkan token lama; `ON CONFLICT` per Menunggu |
| `sp_proses_request_password` | `(id_request, pj_nim, id_organisasi) → text` | PJ setujui; generate token 32 byte (64 hex), SHA-256, expiry **7 hari**, kembalikan token asli **sekali** |
| `sp_konfirmasi_request_password` | `(id_request, pj_nim, pesan, id_organisasi)` | Simpan pesan WA & tandai konfirmasi |
| `sp_reset_password_dengan_token` | `(token, password_baru)` | Reset via token sekali pakai (cek hash, expiry, `token_dipakai_pada`) |

**Kelola pengguna (PJ)**

| SP | Signature | Fungsi |
| :--- | :--- | :--- |
| `sp_tambah_pengguna` | `(pj_nim, nim, nama, id_organisasi, role, no_whatsapp) → varchar` | Tambah pengguna ke OKI PJ; buat `pengguna` bila belum ada; bias `unique_violation` → "sudah terdaftar" |
| `sp_ubah_pengguna` | `(pj_nim, nim_lama, nim_baru, nama, id_organisasi, role, no_whatsapp)` | PJ hanya boleh mengubah **role keanggotaan** di OKI-nya |
| `sp_set_status_akun` | `(pj_nim, nim, aktif, id_organisasi)` | Aktif/nonaktif keanggotaan; blokir menonaktifkan akun sendiri |

**Inventaris & kategori**

| SP | Signature | Fungsi |
| :--- | :--- | :--- |
| `sp_hapus_inventaris` | `(id_inventaris, pj_nim)` | Soft delete; tolak bila masih ada peminjaman aktif/terjadwal |
| `sp_hapus_kategori` | `(id_kategori, pj_nim, id_organisasi)` | Soft delete; tolak bila masih dipakai barang aktif |

**Peminjaman**

| SP | Signature | Fungsi |
| :--- | :--- | :--- |
| `sp_ajukan_peminjaman` | `(nim, id_inventaris, jumlah, tgl_mulai, tgl_selesai, keperluan, id_organisasi_peminjam) → integer` | Peminjam ajukan; seluruh validasi di trigger `trg_validasi_peminjaman` |
| `sp_proses_peminjaman` | `(id_peminjaman, pj_nim, aksi['Setujui'/'Tolak'], alasan?)` | PJ setujui (validasi kuota ulang) / tolak (alasan wajib) |
| `sp_pengambilan_barang` | `(id_peminjaman, pj_nim, tanggal, foto_path)` | Status `Disetujui → Dipinjam`; catat tanggal/foto; `kondisi_sebelum` diisi trigger |

**Pengembalian**

| SP | Signature | Fungsi |
| :--- | :--- | :--- |
| `sp_ajukan_pengembalian` | `(id_peminjaman, nim) → integer` | Ajukan (baru) atau ajukan ulang setelah `Ditolak` |
| `sp_setujui_pengembalian` | `(id_pengembalian, pj_nim, jumlah, tanggal, kondisi, foto, sanksi?)` | Jumlah harus sama dengan `jumlah_pinjam`; trigger update kondisi barang & selesaikan peminjaman |
| `sp_tolak_pengembalian` | `(id_pengembalian, pj_nim, alasan)` | Tolak dengan alasan wajib |

**Pengajuan PJ**

| SP | Signature | Fungsi |
| :--- | :--- | :--- |
| `sp_ajukan_pj` | `(nim, lampiran_path, id_organisasi_pemohon) → integer` | Peminjam ajukan naik role PJ; cegah pengajuan ganda Menunggu |
| `sp_proses_request_pj` | `(id_request, pj_nim, aksi, alasan?)` | PJ setujui/tolak; trigger naikkan role saat disetujui |

---

## 6. Trigger (20) & Aturan Bisnis yang Dijamin

| # | Trigger | Waktu | Tabel | Aksi kunci |
| :--: | :--- | :--- | :--- | :--- |
| 1 | `trg_pengguna_password` | BEFORE INSERT | `pengguna` | Isi `password_hash` otomatis = bcrypt(NIM) bila kosong |
| 2–6 | `trg_pengguna_updated`, `trg_anggota_updated`, `trg_inventaris_updated`, `trg_peminjaman_updated`, `trg_pengembalian_updated` | BEFORE UPDATE | 5 tabel | Refresh `updated_at` |
| 7 | `trg_peminjaman_validasi` | BEFORE INSERT | `peminjaman` | Set `Diajukan`+`tanggal_pengajuan`; validasi: akun aktif di OKI, barang ada & ≠ Rusak, **bukan barang OKI sendiri**, **`tgl_mulai ≥ H+2`**, rentang valid, **kuota unit cukup per hari** (lock `FOR UPDATE` anti over-booking) |
| 8 | `trg_peminjaman_transisi` | BEFORE UPDATE OF status | `peminjaman` | **Finite state machine** transisi whitelist; `diproses_oleh` wajib saat Setujui/Tolak; snapshot `kondisi_sebelum` & `tanggal_pengambilan` saat `Dipinjam` |
| 9 | `trg_inventaris_total` | BEFORE UPDATE OF total_unit | `inventaris` | Tolak penurunan `total_unit` di bawah puncak pemakaian peminjaman aktif/terjadwal |
| 10 | `trg_inventaris_kategori` | BEFORE INSERT/UPDATE | `inventaris` | Barang aktif tak boleh pakai kategori soft-deleted |
| 11 | `trg_kategori_normalisasi` | BEFORE INSERT/UPDATE | `kategori` | Rapikan spasi nama (anti-duplikat "A  B" vs "A B") |
| 12 | `trg_inventaris_normalisasi` | BEFORE INSERT/UPDATE | `inventaris` | Rapikan spasi nama barang |
| 13 | `trg_pengembalian_validasi` | BEFORE INSERT | `pengembalian` | Hanya untuk peminjaman `Dipinjam`; set `Menunggu` |
| 14 | `trg_pengembalian_sinkron` | AFTER INSERT/UPDATE OF status | `pengembalian` | `Menunggu`→ peminjaman `Pengembalian`; `Dikembalikan`→ update `inventaris.kondisi` + peminjaman `Selesai` |
| 15 | `trg_request_pj_validasi` | BEFORE INSERT | `request_pj` | Hanya `Peminjam` aktif di OKI tsb; set `Menunggu` |
| 16 | `trg_request_pj_proses` | BEFORE UPDATE OF status | `request_pj` | Set `diproses_pada`; saat `Disetujui` → naikkan `anggota_organisasi.role` menjadi PJ |
| 17–20 | `trg_log_peminjaman`, `trg_log_pengembalian`, `trg_log_request_pj`, `trg_log_request_pass` | AFTER INSERT/UPDATE OF status | 4 tabel | Tulis audit ke `log_aktivitas` (hanya bila status berubah) |

> Tidak ada trigger `DELETE`/`TRUNCATE`. Penghapusan data master via FK `ON DELETE RESTRICT` ditolak; barang/kategori dihapus via soft delete.

---

## 7. Mesin Status (Siklus Peminjaman)

```
                 (PJ setujui)          (PJ serah terima)     (peminjam ajukan)
  Diajukan ──► Disetujui ──► Dipinjam ──► Pengembalian ──► Selesai
     │                          ▲              │
     │ (PJ tolak)               │ (PJ tolak pengembalian)
     ▼                          └──────────────┘
  Ditolak                        (kembali ke Dipinjam)

  Terlambat = status HITUNGAN (view), muncul saat Dipinjam & tgl_selesai < hari ini.
```

Transisi sah (di-enforce `trg_peminjaman_transisi`): `Diajukan→Disetujui`, `Diajukan→Ditolak`, `Disetujui→Dipinjam`, `Dipinjam→Pengembalian`, `Pengembalian→Selesai`.

Status yang **menahan kuota** (`fn_kalender_ketersediaan`, `idx_peminjaman_kuota`): `Disetujui`, `Dipinjam`, `Pengembalian`. Unit terlambat tetap menahan kuota sampai benar-benar dikembalikan.

---

## 8. Alur Migrasi (01 → 10)

Semua file ada di [`BE/database/`](../BE/database). Urutannya **wajib** dijalankan berurutan pada database yang sudah ada.

| File | Judul | Tujuan |
| :--- | :--- | :--- |
| `01_skema_final.sql` | **Skema Final** | Basis tunggal: ekstensi `pgcrypto` → 6 ENUM → tabel (urutan FK) → indeks → fungsi `fn_*` → 9 view → 16 trigger → 17 SP → RLS/REVOKE → data uji. Idempoten (dijalankan sebagai skema dari nol). |
| `02_pengujian.sql` | Pengujian Integritas & Contoh Query | Bagian A: uji otomatis (harus gagal/berhasil) dibungkus `BEGIN…ROLLBACK` → tabel `hasil = LULUS`. Bagian B: contoh query aplikasi. Tidak mengubah data seed. |
| `03_wajibkan_no_whatsapp.sql` | Wajibkan No. WhatsApp | Sebelum mengubah kolom, **membatalkan diri** bila masih ada `pengguna.no_whatsapp` kosong (menyuruh isi dulu), lalu menegakkan NOT NULL/format. |
| `04_soft_delete_kategori.sql` | Soft Delete Kategori | Tambah `kategori.deleted_at`; ubah unique menjadi `lower(nama_kategori) WHERE deleted_at IS NULL`; perbarui `trg_validasi_kategori_inventaris`. |
| `05_unik_nama_inventaris_per_oki.sql` | Unik Nama Inventaris per OKI | Tolak dulu bila ada duplikat nama aktif per OKI; buat unique index `(id_organisasi, lower(nama_barang)) WHERE deleted_at IS NULL`. |
| `06_pengembalian_nomor_whatsapp.sql` | No. WA di Pengembalian | `CREATE OR REPLACE VIEW v_pengembalian_detail` menambahkan kolom `no_whatsapp` di akhir. |
| `07_multi_oki.sql` | Multi-OKI (Tahap 1) | Buat tabel `anggota_organisasi` + indeks/trigger; migrasikan role & status dari kolom lama `pengguna`; kolom lama ditandai deprecated (belum dihapus) agar transisi aman. |
| `08_hapus_kolom_lama_pengguna.sql` | Cleanup Multi-OKI (Tahap 2b) | Setelah handler BE ter-deploy & checklist API Tahap 2 lolos: hapus kolom deprecated (`pengguna.id_organisasi`, `role`, `status_akun`) & fallback transisi; sesuaikan SP (mis. `sp_tambah_pengguna`). |
| `09_hapus_laporan_dan_view_tak_terpakai.sql` | Hapus Objek Laporan | `DROP` objek turunan fitur laporan tanpa UI: `sp_refresh_laporan()`, `mv_rekap_peminjaman_bulanan`, `mv_barang_terpopuler`, `v_jadwal_peminjaman`. Tidak menyentuh tabel/data. |
| `10_bersihkan_data_operasional.sql` | Bersihkan Data Operasional | **TRUNCATE** 9 tabel operasional (`pengguna`, `anggota_organisasi`, `kategori`, `inventaris`, `peminjaman`, `pengembalian`, `request_pj`, `request_password`, `log_aktivitas`) `RESTART IDENTITY CASCADE`; **mempertahankan `organisasi`**. Prasyarat: backup dulu. |

### Urutan eksekusi yang benar

```
01 ─► 02 (opsional, uji) ─► 03 ─► 04 ─► 05 ─► 06 ─► 07 ─► [deploy BE Tahap 2] ─► 08 ─► 09 ─► 10 (reset data, opsional)
```

**Catatan operasional:**
- `07` dan `08` adalah dua tahap migrasi multi-OKI yang **dipisah** agar BE sempat menyesuaikan sebelum kolom lama dihapus.
- `10` bersifat **mereset data** (bukan perubahan struktur) — jalankan hanya saat ingin memulai data bersih; `organisasi` tetap utuh sehingga anggota pertama tiap OKI dapat ditambahkan manual.
- Semua file dibungkus `BEGIN…COMMIT`, aman untuk di-dry-run dalam `BEGIN…ROLLBACK`.

---

## 9. Keamanan & Akses

1. **RLS aktif tanpa policy** di seluruh tabel `public` (loop `DO` di file 01) → tidak ada akses langsung lewat `anon`/`authenticated`.
2. **REVOKE** semua hak dari `PUBLIC, anon, authenticated` (tabel, sequence, fungsi/routine) + `ALTER DEFAULT PRIVILEGES`; **GRANT ALL** hanya ke `service_role` (dipakai BE via koneksi Postgres/service_role).
3. **View `security_invoker = true`** → hak baris mengikuti pemanggil; kolom sensitif (`password_hash`, `token_hash`) tidak pernah diekspos.
4. **Isolasi multi-tenant** ditegakkan `fn_pastikan_pj()` di setiap SP milik PJ → PJ OKI A tidak bisa menyentuh data OKI B.
5. **Kredensial diproses di DB**: bcrypt (`crypt`/`gen_salt`) untuk password, SHA-256 (`digest`) untuk token reset; token asli hanya keluar sekali (saat PJ menekan Setujui).

---

## 10. Aturan Bisnis Kunci (ringkas)

| Aturan | Ditegakkan oleh |
| :--- | :--- |
| Pengajuan pinjam minimal **H+2** | `ck_pinjam_h2` + `trg_validasi_peminjaman` |
| Unit **tidak boleh over-booking** per hari | `fn_kalender_ketersediaan` + lock `FOR UPDATE` di trigger/SP |
| Barang **Rusak** tak bisa dipinjam | `trg_validasi_peminjaman` + `v_katalog_inventaris` |
| **Tidak boleh meminjam barang OKI sendiri** | `trg_validasi_peminjaman` |
| `total_unit` tak boleh < pemakaian aktif | `trg_inventaris_total` |
| Transisi status hanya yang sah | `trg_peminjaman_transisi` |
| Kondisi barang diperbarui saat pengembalian | `trg_pengembalian_sinkron` |
| Naik role PJ otomatis saat disetujui | `trg_request_pj_proses` |
| Password default = NIM (bcrypt otomatis) | `trg_pengguna_password_default` + `ck_pengguna_hash` |
| Audit semua perubahan status | `trg_log_status` (4 tabel → `log_aktivitas`) |
| Riwayat aman saat hapus barang/kategori | soft delete (`deleted_at`) + FK `ON DELETE RESTRICT` |
