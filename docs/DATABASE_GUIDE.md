# DATABASE GUIDE PINJEMDULU
### Panduan Komprehensif Arsitektur Database: Triggers, Functions, Views, & Stored Procedures

> **DBMS:** PostgreSQL 15+ (Supabase)  
> **Berkas Skema Terkait:** [`BE/database/01_skema_final.sql`](../BE/database/01_skema_final.sql) & [`BE/database/03_wajibkan_no_whatsapp.sql`](../BE/database/03_wajibkan_no_whatsapp.sql)  
> **Prinsip Desain:** *Database-First Integrity* (Aturan bisnis dan integritas data ditegakkan di level mesin database melalui 3NF, Constraints, Triggers, Views, Functions, dan Stored Procedures).

---

## 📋 Daftar Isi

1. [Ringkasan Arsitektur & Pemetaan Objek](#1-ringkasan-arsitektur--pemetaan-objek)
2. [Triggers & Trigger Functions](#2-triggers--trigger-functions)
   - [trg_pengguna_password / trg_pengguna_password_default](#1-trg_pengguna_password--trg_pengguna_password_default)
   - [trg_set_updated_at (Pembaruan Otomatis Timestamp)](#2-trg_set_updated_at-trg_pengguna_updated-trg_inventaris_updated-trg_peminjaman_updated-trg_pengembalian_updated)
   - [trg_peminjaman_validasi / trg_validasi_peminjaman](#3-trg_peminjaman_validasi--trg_validasi_peminjaman)
   - [trg_peminjaman_transisi / trg_peminjaman_transisi](#4-trg_peminjaman_transisi--trg_peminjaman_transisi)
   - [trg_inventaris_total / trg_validasi_ubah_inventaris](#5-trg_inventaris_total--trg_validasi_ubah_inventaris)
   - [trg_pengembalian_validasi / trg_validasi_pengembalian](#6-trg_pengembalian_validasi--trg_validasi_pengembalian)
   - [trg_pengembalian_sinkron / trg_pengembalian_sinkron](#7-trg_pengembalian_sinkron--trg_pengembalian_sinkron)
   - [trg_request_pj_validasi / trg_request_pj_validasi](#8-trg_request_pj_validasi--trg_request_pj_validasi)
   - [trg_request_pj_proses / trg_request_pj_proses](#9-trg_request_pj_proses--trg_request_pj_proses)
   - [trg_log_status (Audit Trail Perubahan Status)](#10-trg_log_status-trg_log_peminjaman-trg_log_pengembalian-trg_log_request_pj-trg_log_request_pass)
3. [Views & Materialized Views](#3-views--materialized-views)
   - [v_inventaris](#1-v_inventaris)
   - [v_katalog_inventaris](#2-v_katalog_inventaris)
   - [v_jadwal_peminjaman](#3-v_jadwal_peminjaman)
   - [v_peminjaman_detail](#4-v_peminjaman_detail)
   - [v_pengembalian_detail](#5-v_pengembalian_detail)
   - [v_request_pj_detail](#6-v_request_pj_detail)
   - [v_request_password_detail](#7-v_request_password_detail)
   - [v_pengguna](#8-v_pengguna)
   - [v_dashboard_peminjam](#9-v_dashboard_peminjam)
   - [v_dashboard_pj](#10-v_dashboard_pj)
   - [mv_rekap_peminjaman_bulanan (Materialized View)](#11-mv_rekap_peminjaman_bulanan)
   - [mv_barang_terpopuler (Materialized View)](#12-mv_barang_terpopuler)
4. [Helper & Calculation Functions](#4-helper--calculation-functions)
   - [fn_hari_ini](#1-fn_hari_ini)
   - [fn_kalender_ketersediaan](#2-fn_kalender_ketersediaan)
   - [fn_maks_unit_tersedia](#3-fn_maks_unit_tersedia)
   - [fn_jadwal_berdekatan](#4-fn_jadwal_berdekatan)
   - [fn_pastikan_pj](#5-fn_pastikan_pj)
   - [fn_login](#6-fn_login)
5. [Stored Procedures & Business Functions](#5-stored-procedures--business-functions)
   - [sp_ubah_password](#1-sp_ubah_password)
   - [sp_ajukan_lupa_password](#2-sp_ajukan_lupa_password)
   - [sp_proses_request_password](#3-sp_proses_request_password)
   - [sp_konfirmasi_request_password](#4-sp_konfirmasi_request_password)
   - [sp_reset_password_dengan_token](#5-sp_reset_password_dengan_token)
   - [sp_tambah_pengguna](#6-sp_tambah_pengguna)
   - [sp_ubah_pengguna](#7-sp_ubah_pengguna)
   - [sp_set_status_akun](#8-sp_set_status_akun)
   - [sp_hapus_inventaris](#9-sp_hapus_inventaris)
   - [sp_ajukan_peminjaman](#10-sp_ajukan_peminjaman)
   - [sp_proses_peminjaman](#11-sp_proses_peminjaman)
   - [sp_pengambilan_barang](#12-sp_pengambilan_barang)
   - [sp_ajukan_pengembalian](#13-sp_ajukan_pengembalian)
   - [sp_setujui_pengembalian](#14-sp_setujui_pengembalian)
   - [sp_tolak_pengembalian](#15-sp_tolak_pengembalian)
   - [sp_ajukan_pj](#16-sp_ajukan_pj)
   - [sp_proses_request_pj](#17-sp_proses_request_pj)
   - [sp_refresh_laporan](#18-sp_refresh_laporan-native-procedure)
6. [Prinsip Desain & Alasan Pendekatan Database-First](#6-prinsip-desain--alasan-pendekatan-database-first)

---

## 1. Ringkasan Arsitektur & Pemetaan Objek

Sistem PinjemDulu menerapkan arsitektur *Database-First Integrity*. Seluruh tabel dirancang memenuhi Normalisasi Bentuk Ketiga (3NF) dengan 9 tabel operasional:
1. `organisasi`: Menyimpan data OKI (Organisasi Kemahasiswaan Intra) di Politeknik Negeri Malang.
2. `pengguna`: Menyimpan akun mahasiswa peminjam dan penanggung jawab (PJ).
3. `kategori`: Klasifikasi jenis barang inventaris.
4. `inventaris`: Aset fisik milik OKI yang dapat dipinjamkan.
5. `peminjaman`: Transaksi pengajuan peminjaman barang antar-OKI.
6. `pengembalian`: Proses verifikasi fisik pengembalian dan sanksi.
7. `request_pj`: Pengajuan mahasiswa untuk dipromosikan menjadi PJ OKI.
8. `request_password`: Tiket permintaan reset password via WhatsApp PJ.
9. `log_aktivitas`: Jejak audit otomatis riwayat perpindahan status seluruh transaksi.

### Tabel Ringkasan Kuantitas Objek

| Kategori Objek | Jumlah | Daftar Objek Utama |
| :--- | :---: | :--- |
| **Trigger Events** | **16** | Dipasang pada tabel `pengguna`, `inventaris`, `peminjaman`, `pengembalian`, `request_pj`, `request_password`. |
| **Trigger Functions** | **10** | Fungsi PL/pgSQL yang dieksekusi secara otomatis oleh trigger event. |
| **Standard Views** | **10** | Abstraksi query JOIN kompleks dan penyaring data aman non-kredensial (`security_invoker`). |
| **Materialized Views** | **2** | Caching agregasi data historis manajerial (`mv_rekap_peminjaman_bulanan`, `mv_barang_terpopuler`). |
| **Query & Helper Functions** | **6** | Fungsi kalkulasi ketersediaan, filter tanggal WIB, login hash, dan verifikasi role. |
| **Stored Procedures (`sp_*`)**| **17** | Operasi atomik proses bisnis (ACID transactions) yang dipanggil backend via RPC. |
| **Native Procedure** | **1** | Prosedur refresh laporan (`CALL sp_refresh_laporan()`). |

---

## 2. Triggers & Trigger Functions

Trigger dan fungsinya bertindak sebagai benteng pertahanan integritas bisnis tingkat pertama (*database-enforced rules*). Aturan ini dieksekusi otomatis oleh PostgreSQL di lapisan penyimpanan data, sehingga tidak dapat dibypass oleh API, skrip backend, maupun manipulasi HTTP request.

---

### 1. `trg_pengguna_password` / `trg_pengguna_password_default`

* **Nama:** `trg_pengguna_password` (Trigger) yang memanggil fungsi `trg_pengguna_password_default()`.
* **Table Terkait:** `pengguna`
* **Fungsi:** Menjamin setiap pengguna baru yang didaftarkan memiliki password terenkripsi. Jika kolom `password_hash` dibiarkan kosong (`NULL` atau string kosong `''`) saat proses `INSERT`, fungsi trigger akan secara otomatis membangkitkan hash bcrypt dari NIM pengguna (`crypt(NEW.nim, gen_salt('bf', 10))`).
* **Dampak atau Hasil:**
  * Pengguna baru langsung dapat melakukan login pertama kali menggunakan NIM masing-masing sebagai password awal.
  * Mencegah adanya akun "tanpa password" (*null credential*).
  * Bersinergi dengan constraint `ck_pengguna_hash` yang menolak password dalam bentuk teks polos (*plaintext*).
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Jika pembentukan password default hanya ditaruh di backend, ada risiko celah saat pendaftaran masal (*bulk import*), seeder, atau query langsung ke basis data yang menghasilkan akun tanpa hash valid. Trigger `BEFORE INSERT` memastikan garansi 100% pada level mesin database bahwa kolom `password_hash` selalu terisi hash bcrypt 60 karakter yang valid sebelum baris tersimpan ke disk fisik.

---

### 2. `trg_set_updated_at` (`trg_pengguna_updated`, `trg_inventaris_updated`, `trg_peminjaman_updated`, `trg_pengembalian_updated`)

* **Nama:** `trg_set_updated_at()` (Trigger Function generik) yang dipasang pada:
  1. `trg_pengguna_updated` pada tabel `pengguna`
  2. `trg_inventaris_updated` pada tabel `inventaris`
  3. `trg_peminjaman_updated` pada tabel `peminjaman`
  4. `trg_pengembalian_updated` pada tabel `pengembalian`
* **Table Terkait:** `pengguna`, `inventaris`, `peminjaman`, `pengembalian`
* **Fungsi:** Mengisi kolom `updated_at` secara otomatis dengan timestamp waktu server terkini (`now()`) setiap kali ada baris data yang mengalami perubahan (`BEFORE UPDATE`).
* **Dampak atau Hasil:**
  * Kolom `updated_at` selalu akurat merefleksikan waktu terakhir record dimodifikasi tanpa mengandalkan backend untuk mengirimkan parameter waktu.
  * Mempermudah pelacakan audit dan pengurutan data riwayat teranyar.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Mengeliminasi kelalaian developer backend menuliskan `updated_at = now()` di setiap query `UPDATE`. Menjamin konsistensi audit waktu di level DBMS.

---

### 3. `trg_peminjaman_validasi` / `trg_validasi_peminjaman`

* **Nama:** `trg_peminjaman_validasi` (Trigger) yang memanggil fungsi `trg_validasi_peminjaman()`.
* **Table Terkait:** `peminjaman`, `inventaris`, `pengguna`
* **Fungsi:** Menjalankan serangkaian validasi bisnis yang ketat sebelum data pengajuan peminjaman baru disimpan ke tabel `peminjaman` (`BEFORE INSERT`):
  1. Mereset status menjadi `'Diajukan'`, tanggal pengajuan ke `fn_hari_ini()`, dan mengosongkan kolom pemrosesan PJ.
  2. Memverifikasi peminjam: akun harus ditemukan dan berstatus aktif (`status_akun = true`).
  3. Mengunci baris barang terkait menggunakan klausa `FOR UPDATE` untuk mencegah persaingan data (*race condition*).
  4. Memvalidasi kelaikan barang: barang tidak boleh berstatus `Rusak` dan tidak boleh di-soft-delete.
  5. Mencegah peminjaman internal: mahasiswa dilarang meminjam inventaris milik OKI-nya sendiri (`v_inv.id_organisasi <> v_user.id_organisasi`).
  6. Memvalidasi rentang tanggal: tanggal mulai peminjaman minimal H+2 dari tanggal pengajuan (`tgl_mulai >= fn_hari_ini() + 2`) dan tanggal selesai tidak boleh sebelum tanggal mulai.
  7. Memvalidasi kuota harian: memanggil `fn_kalender_ketersediaan()` untuk memastikan sisa unit di setiap hari sepanjang rentang peminjaman (termasuk buffer H-1 persiapan dan H+1 pengecekan) mencukupi jumlah unit yang diminta.
* **Dampak atau Hasil:**
  * Mencegah terjadinya *overbooking* unit barang akibat pengajuan bersamaan oleh beberapa peminjam.
  * Menolak pengajuan ilegal secara instan dengan melempar exception pesan error yang jelas ke lapisan aplikasi.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Validasi benturan kuota harian bersifat rentan jika hanya divalidasi di backend (karena adanya latensi jaringan dan potensi *race conditions* saat dua mahasiswa submit di detik yang sama). Dengan trigger `BEFORE INSERT` yang memanggil `FOR UPDATE` pada baris inventaris, PostgreSQL melakukan konkurensi locking serial: transaksi kedua akan menunggu hingga transaksi pertama selesai, lalu mengecek sisa kuota riil. Hal ini memberikan jaminan mutlak anti-overbooking.

---

### 4. `trg_peminjaman_transisi` / `trg_peminjaman_transisi`

* **Nama:** `trg_peminjaman_transisi` (Trigger) yang memanggil fungsi `trg_peminjaman_transisi()`.
* **Table Terkait:** `peminjaman`, `inventaris`
* **Fungsi:** Bertindak sebagai mesin status terbatas (*Finite State Machine*) yang membatasi alur perubahan kolom `status` pada tabel `peminjaman` (`BEFORE UPDATE OF status`).
  * Jalur perubahan status yang sah:
    * `Diajukan` -> `Disetujui`
    * `Diajukan` -> `Ditolak`
    * `Disetujui` -> `Dipinjam`
    * `Dipinjam` -> `Pengembalian`
    * `Pengembalian` -> `Selesai`
  * Mewajibkan identitas PJ pemroses tercatat (`diproses_oleh IS NOT NULL`) saat status berubah menjadi `Disetujui` atau `Ditolak`.
  * Saat barang diambil (`Dipinjam`), otomatis merekam snapshot kondisi fisik barang saat itu (`kondisi_sebelum`) dari tabel `inventaris` dan mencatat tanggal pengambilan barang.
* **Dampak atau Hasil:**
  * Menghilangkan celah manipulasi status (misalnya dari `Diajukan` langsung melompat ke `Dipinjam` atau `Selesai`).
  * Menjamin tersedianya data baseline kondisi barang sebelum dibawa oleh peminjam.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Transisi status transaksi adalah inti integritas alur operasional. Jika ditaruh di backend, bug query atau akses manual dapat merusak konsistensi siklus hidup peminjaman. Trigger menjamin siklus hidup transaksi berjalan satu arah (*forward-only lifecycle*) dan snapshot kondisi barang tercatat secara atomik.

---

### 5. `trg_inventaris_total` / `trg_validasi_ubah_inventaris`

* **Nama:** `trg_inventaris_total` (Trigger) yang memanggil fungsi `trg_validasi_ubah_inventaris()`.
* **Table Terkait:** `inventaris`, `peminjaman`
* **Fungsi:** Mencegah penurunan jumlah unit total barang (`total_unit`) pada tabel `inventaris` ke angka yang lebih rendah dari puncak pemakaian unit yang telah terjadwal atau sedang dipinjam aktif di masa mendatang (`BEFORE UPDATE OF total_unit WHEN NEW.total_unit < OLD.total_unit`).
* **Dampak atau Hasil:**
  * PJ tidak dapat secara keliru mengurangi jumlah unit barang jika barang tersebut sudah terlanjur disetujui untuk dipinjam mahasiswa lain.
  * Menggagalkan potensi wanprestasi peminjaman akibat pengurangan aset sepihak.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Melindungi integritas kuota lintas tabel. Mengurangi unit pada inventaris berdampak langsung pada kuota peminjaman yang sedang berjalan. Trigger ini memastikan ketersediaan barang di masa depan tetap terlindungi tanpa mewajibkan backend melakukan kalkulasi agregasi kompleks setiap kali PJ mengedit profil inventaris.

---

### 6. `trg_pengembalian_validasi` / `trg_validasi_pengembalian`

* **Nama:** `trg_pengembalian_validasi` (Trigger) yang memanggil fungsi `trg_validasi_pengembalian()`.
* **Table Terkait:** `pengembalian`, `peminjaman`
* **Fungsi:** Memvalidasi pengajuan pengembalian barang baru pada tabel `pengembalian` (`BEFORE INSERT`):
  * Memastikan transaksi peminjaman induk terkait benar-benar berstatus `'Dipinjam'`.
  * Memaksa nilai status awal selalu `'Menunggu'`.
* **Dampak atau Hasil:**
  * Mahasiswa tidak dapat mengajukan pengembalian untuk transaksi yang belum disetujui, belum diambil, ditolak, atau sudah selesai.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Menegakkan dependensi antar-tabel (*inter-table relationship prerequisite*). Mencegah data yatim (*orphan state*) pada tabel pengembalian.

---

### 7. `trg_pengembalian_sinkron` / `trg_pengembalian_sinkron`

* **Nama:** `trg_pengembalian_sinkron` (Trigger) yang memanggil fungsi `trg_pengembalian_sinkron()`.
* **Table Terkait:** `pengembalian`, `peminjaman`, `inventaris`
* **Fungsi:** Melakukan sinkronisasi otomatis status lintas tabel secara *cascade* (`AFTER INSERT OR UPDATE OF status ON pengembalian`):
  1. Jika status pengembalian menjadi `'Menunggu'`, tabel `peminjaman` terkait otomatis diperbarui menjadi `'Pengembalian'`.
  2. Jika status pengembalian disetujui (`'Dikembalikan'`), kondisi fisik barang pada tabel `inventaris` diperbarui mengikuti evaluasi fisik saat kembali (`kondisi_kembali`), dan status tabel `peminjaman` otomatis diselesaikan (`'Selesai'`), yang seketika melepaskan penahanan kuota barang.
* **Dampak atau Hasil:**
  * Status peminjaman dan kondisi inventaris selalu sinkron secara otomatis dalam satu transaksi basis data.
  * Menghilangkan inkonsistensi di mana pengembalian sudah disetujui tetapi status peminjaman masih tertinggal sebagai `Dipinjam`.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Menjamin sifat atomisitas (ACID). Jika proses sinkronisasi ini dilakukan melalui multiple query di backend (misal: update pengembalian, lalu update peminjaman, lalu update inventaris), kegagalan jaringan atau server crash di tengah-tengah query akan menyebabkan data korup (*partial update*). Trigger menjamin seluruh perubahan lintas tabel dieksekusi tuntas di satu transaksi database engine.

---

### 8. `trg_request_pj_validasi` / `trg_request_pj_validasi`

* **Nama:** `trg_request_pj_validasi` (Trigger) yang memanggil fungsi `trg_request_pj_validasi()`.
* **Table Terkait:** `request_pj`, `pengguna`
* **Fungsi:** Memverifikasi kelaikan akun mahasiswa sebelum mengajukan diri menjadi Penanggung Jawab OKI (`BEFORE INSERT ON request_pj`):
  * Memastikan pemohon adalah pengguna aktif (`status_akun = true`) dan saat ini ber-role `'Peminjam'`.
  * Mengeset status pengajuan default menjadi `'Menunggu'`.
* **Dampak atau Hasil:**
  * Mahasiswa yang sudah berstatus PJ atau akun yang dinonaktifkan tidak dapat mengajukan permohonan PJ baru.
  * Bersinergi dengan *Partial Unique Index* `uq_request_pj_menunggu` yang membatasi 1 mahasiswa hanya boleh memiliki 1 pengajuan aktif yang berstatus `Menunggu`.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Menjamin integritas aturan promosi hak akses akun di level terdalam sistem otorisasi database.

---

### 9. `trg_request_pj_proses` / `trg_request_pj_proses`

* **Nama:** `trg_request_pj_proses` (Trigger) yang memanggil fungsi `trg_request_pj_proses()`.
* **Table Terkait:** `request_pj`, `pengguna`
* **Fungsi:** Mengotomatiskan promosi hak akses pengguna saat verifikasi pengajuan PJ disetujui (`BEFORE UPDATE OF status ON request_pj`):
  * Memvalidasi bahwa pengajuan yang diproses sebelumnya berstatus `'Menunggu'`.
  * Mengisi timestamp eksekusi keputusan (`diproses_pada = now()`).
  * Jika keputusan status adalah `'Disetujui'`, trigger langsung menjalankan `UPDATE pengguna SET role = 'Penanggung Jawab' WHERE nim = NEW.nim`.
* **Dampak atau Hasil:**
  * Peran pengguna langsung naik menjadi `Penanggung Jawab` secara instan dan permanen pada saat verifikasi disetujui oleh PJ peninjau.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Promosi hak akses (*privilege elevation*) adalah operasi sensitif. Memisahkan update status tiket dan update role pengguna di backend berisiko menyebabkan kondisi tidak sinkron (tiket disetujui tapi hak akses akun gagal naik). Trigger menjamin keduanya terjadi bersamaan secara atomik.

---

### 10. `trg_log_status` (Audit Trail Perubahan Status)

* **Nama:** `trg_log_status()` (Trigger Function generik dengan argumen nama Primary Key) yang dipasang pada:
  1. `trg_log_peminjaman` pada tabel `peminjaman` (`AFTER INSERT OR UPDATE OF status`)
  2. `trg_log_pengembalian` pada tabel `pengembalian` (`AFTER INSERT OR UPDATE OF status`)
  3. `trg_log_request_pj` pada tabel `request_pj` (`AFTER INSERT OR UPDATE OF status`)
  4. `trg_log_request_pass` pada tabel `request_password` (`AFTER INSERT OR UPDATE OF status`)
* **Table Terkait:** `log_aktivitas`, `peminjaman`, `pengembalian`, `request_pj`, `request_password`
* **Fungsi:** Mencatat jejak audit (*audit trail*) otomatis ke tabel `log_aktivitas` setiap kali ada pergeseran status transaksi. Menyimpan nama tabel, ID record, status lama, status baru, aktor pemroses/pemohon, dan waktu kejadian (`now()`).
* **Dampak atau Hasil:**
  * Terbentuk riwayat audit forensik yang lengkap, tidak dapat dimanipulasi, dan transparan untuk seluruh daur hidup transaksi sistem PinjemDulu.
* **Alasan Mengapa Dibuat Trigger:**
  * **Alasan Pemilihan Trigger:** Prinsip *Non-Repudiation* (anti-penyangkalan). Jika logging diletakkan di aplikasi, developer bisa lupa menyematkan log pada handler tertentu, atau log terlewat saat terjadi error. Trigger menjamin pencatatan ke `log_aktivitas` tidak pernah terlewat setiap kali ada perubahan status data di database.

---

## 3. Views & Materialized Views

View menyederhanakan kueri multi-tabel yang kompleks, meningkatkan keamanan dengan menyembunyikan kolom sensitif (`password_hash`, token rahasia), dan mengabstraksikan kalkulasi status bisnis langsung di database. Seluruh view dikonfigurasi dengan `security_invoker = true`.

---

### 1. `v_inventaris`

* **Nama:** `v_inventaris`
* **Table Terkait:** `inventaris`, `kategori`, `organisasi`, `peminjaman`
* **Fungsi:** Menyajikan daftar lengkap barang inventaris milik setiap OKI beserta kalkulasi ketersediaan stok fisik per hari ini (`fn_hari_ini()`). Digunakan pada menu *Kelola Inventaris* oleh Penanggung Jawab.
* **Dampak atau Hasil:**
  * Menghitung secara dinamis:
    * `unit_keluar`: Total unit yang sedang berada di luar kampus (status `Dipinjam` atau `Pengembalian`).
    * `jumlah_tersedia`: `total_unit - unit_keluar`.
    * `ketersediaan`: Label `'Tersedia'` jika `jumlah_tersedia > 0`, dan `'Dipinjam'` jika unit habis terpakai.
  * Menyaring barang yang telah dihapus secara logis (`deleted_at IS NULL`).
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Menghindari redundansi penulisan subquery agregasi stok di berbagai endpoint backend. Menjamin PJ melihat data ketersediaan barang real-time tanpa risiko kesalahan perhitungan manual di sisi frontend atau PHP.

---

### 2. `v_katalog_inventaris`

* **Nama:** `v_katalog_inventaris`
* **Table Terkait:** Menginduk pada `v_inventaris` (`inventaris`, `kategori`, `organisasi`, `peminjaman`)
* **Fungsi:** Menyuplai data katalog eksplorasi barang untuk peminjam umum.
* **Dampak atau Hasil:**
  * Mengisolasi data katalog dengan menyaring hanya barang yang berkondisi `'Baik'` (`WHERE kondisi = 'Baik'`).
  * Backend tinggal menambahkan klausul `WHERE id_organisasi <> <OKI user>` agar mahasiswa meminjam barang antar-OKI.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Mengurangi kompleksitas filter pada antarmuka publik. Memastikan barang rusak tidak pernah bocor ke tampilan katalog peminjam.

---

### 3. `v_jadwal_peminjaman`

* **Nama:** `v_jadwal_peminjaman`
* **Table Terkait:** `peminjaman`
* **Fungsi:** Menampilkan jadwal penggunaan barang aktif pada modal kalender/detail barang bagi publik.
* **Dampak atau Hasil:**
  * Mengambil data peminjaman berstatus `'Disetujui'`, `'Dipinjam'`, dan `'Pengembalian'`.
  * Mengabstraksi status internal `'Pengembalian'` menjadi label ramah pengguna `'Dipinjam'`.
  * Menyembunyikan identitas peminjam (NIM/Nama) sehingga privasi mahasiswa terlindungi.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Mengamankan privasi data peminjam (*data masking/privasi*) dan menstandarisasi label status yang ditampilkan pada komponen kalender frontend.

---

### 4. `v_peminjaman_detail`

* **Nama:** `v_peminjaman_detail`
* **Table Terkait:** `peminjaman`, `pengguna`, `organisasi`, `inventaris`, `kategori`
* **Fungsi:** Pintu gerbang utama data operasional transaksi peminjaman (menggabungkan informasi peminjam, OKI peminjam, inventaris, OKI pemilik barang, kategori, logistik pengambilan, hingga profil PJ pemroses).
* **Dampak atau Hasil:**
  * Menggabungkan 6 tabel ke dalam satu struktur baris komprehensif.
  * Backend Peminjam cukup memfilter `WHERE nim_peminjam = :nim`.
  * Backend Penanggung Jawab cukup memfilter `WHERE id_organisasi_pemilik = :org`.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Mencegah developer menulis ulang query `JOIN` 6 tabel berulang-ulang di berbagai file handler backend (`pengajuan_saya.php`, `kelola_peminjaman.php`, `laporan.php`). Meningkatkan kecepatan kueri dan kemudahan *maintenance*.

---

### 5. `v_pengembalian_detail`

* **Nama:** `v_pengembalian_detail`
* **Table Terkait:** `pengembalian`, `peminjaman`, `pengguna`, `organisasi`, `inventaris`, `kategori`
* **Fungsi:** Menyajikan data lengkap verifikasi pengembalian barang, kondisi barang saat dikembalikan, sanksi/denda, serta mendeteksi peminjaman yang telah melewati tenggat (*overdue/Terlambat*).
* **Dampak atau Hasil:**
  * Menggunakan konstruksi `UNION ALL`:
    1. Mengambil baris aktual dari tabel `pengembalian` yang sudah diajukan oleh peminjam.
    2. Menghasilkan baris sintetis/virtual untuk peminjaman yang berstatus `'Dipinjam'` namun tanggal hari ini telah melewati tanggal selesai peminjaman (`fn_hari_ini() > tgl_selesai`), dan langsung memberikan label status dinamis `'Terlambat'`.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Mendeteksi status `'Terlambat'` secara dinamis dan real-time tanpa perlu membuat cron job atau background worker berkala untuk mengubah status database secara fisik. Status terlambat langsung terhitung otomatis saat data ditarik.

---

### 6. `v_request_pj_detail`

* **Nama:** `v_request_pj_detail`
* **Table Terkait:** `request_pj`, `pengguna`, `organisasi`
* **Fungsi:** Menyajikan rekapitulasi data tiket pengajuan mahasiswa yang ingin naik peran (*upgrade role*) menjadi Penanggung Jawab OKI.
* **Dampak atau Hasil:**
  * Menggabungkan informasi pemohon, file berkas lampiran SK/rekomendasi, organisasi pemohon, serta identitas PJ yang memverifikasi.
  * Mengonversi timestamp pemrosesan ke zona waktu WIB (`Asia/Jakarta`) sebagai tanggal keputusan resmi.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Memusatkan logika pemantauan verifikasi promosi role di satu view terpadu untuk kebutuhan menu verifikasi PJ maupun riwayat pengajuan peminjam.

---

### 7. `v_request_password_detail`

* **Nama:** `v_request_password_detail`
* **Table Terkait:** `request_password`, `pengguna`, `organisasi`
* **Fungsi:** Menyuplai data antrean tiket permohonan reset password pada menu PJ (*Kelola Pengguna > List Request Password*).
* **Dampak atau Hasil:**
  * Menampilkan informasi nama pemohon, nomor WhatsApp, tanggal permintaan, status konfirmasi, dan draft pesan WhatsApp.
  * **Secara ketat mengecualikan kolom `token_hash`** sehingga hash token reset tidak dapat dibaca oleh antarmuka daftar.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Mengisolasi keamanan (*security projection*). Mencegah paparan token hash ke lapisan presentasi web.

---

### 8. `v_pengguna`

* **Nama:** `v_pengguna`
* **Table Terkait:** `pengguna`, `organisasi`
* **Fungsi:** Menampilkan direktori anggota pengguna untuk keperluan menu *Kelola Pengguna* oleh Penanggung Jawab.
* **Dampak atau Hasil:**
  * Menggabungkan data pengguna dengan identitas organisasi dan logo OKI.
  * **Mengecualikan kolom `password_hash`**.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Menjamin kepatuhan standar keamanan data; kolom kredensial sensitif `password_hash` tidak akan pernah dikirim ke API backend manajemen pengguna maupun browser klien.

---

### 9. `v_dashboard_peminjam`

* **Nama:** `v_dashboard_peminjam`
* **Table Terkait:** `pengguna`, `peminjaman`, `request_pj`, `pengembalian`
* **Fungsi:** Menghitung 6 metrik kartu ringkasan pada dashboard mahasiswa peminjam (Total Peminjaman, Total Pengajuan PJ, Disetujui, Ditolak, Dikembalikan, dan Terlambat).
* **Dampak atau Hasil:**
  * Menggunakan subquery teragregasi per NIM dengan teknik `CROSS JOIN LATERAL` dan agregasi kondisional `FILTER (WHERE ...)`.
  * Dashboard peminjam cukup memanggil satu kueri: `SELECT * FROM v_dashboard_peminjam WHERE nim = :nim`.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Menghilangkan beban jaringan; menggantikan 5 sampai 6 kueri `COUNT(*)` terpisah menjadi 1 panggilan kueri agregat yang efisien di database.

---

### 10. `v_dashboard_pj`

* **Nama:** `v_dashboard_pj`
* **Table Terkait:** `organisasi`, `v_peminjaman_detail`, `v_inventaris`, `pengembalian`, `request_pj`, `request_password`, `inventaris`
* **Fungsi:** Menghitung seluruh angka badge notifikasi pada sidebar navigasi dan kartu indikator dashboard Penanggung Jawab per organisasi.
* **Dampak atau Hasil:**
  * Menghitung secara real-time: pengajuan pinjam baru, barang rusak, barang tersedia, pengembalian terlambat, total unit aset, antrean persetujuan PJ, pengembalian menunggu, dan request password menunggu.
* **Alasan Mengapa Dibuat View:**
  * **Alasan Pemilihan View:** Memungkinkan navigasi sidebar PJ menampilkan badge notifikasi secara reaktif hanya dengan satu baris hasil kueri berbasis ID organisasi.

---

### 11. `mv_rekap_peminjaman_bulanan` (Materialized View)

* **Nama:** `mv_rekap_peminjaman_bulanan`
* **Table Terkait:** `peminjaman`, `inventaris`, `organisasi`, `pengembalian`
* **Fungsi:** Menyajikan rekapitulasi data manajerial peminjaman per bulan per OKI (total pengajuan, total disetujui, total ditolak, total unit dipinjam, dan total keterlambatan).
* **Dampak atau Hasil:**
  * Hasil agregasi berat disimpan secara fisik di disk PostgreSQL, dilengkapi indeks unik `uq_mv_rekap ON (id_organisasi_pemilik, bulan)`.
  * Kueri laporan bulanan selesai dieksekusi dalam hitungan milidetik (< 5 ms).
* **Alasan Mengapa Dibuat Materialized View:**
  * **Alasan Pemilihan Materialized View:** Memisahkan beban operasional harian (*OLTP*) dengan beban analitik manajerial (*OLAP*). Menghindari proses *full-table scan* terhadap ribuan baris riwayat peminjaman setiap kali menu laporan manajerial dibuka.

---

### 12. `mv_barang_terpopuler` (Materialized View)

* **Nama:** `mv_barang_terpopuler`
* **Table Terkait:** `inventaris`, `kategori`, `peminjaman`
* **Fungsi:** Menghasilkan peringkat (*ranking*) inventaris yang paling sering dipinjam per organisasi pemilik untuk analisis utilisasi aset.
* **Dampak atau Hasil:**
  * Menggunakan *Window Function* `RANK() OVER (PARTITION BY i.id_organisasi ORDER BY COUNT(p.id_peminjaman) DESC)`.
  * Hasil peringkat tersimpan secara statis di disk database dengan indeks unik `uq_mv_populer ON (id_inventaris)`.
* **Alasan Mengapa Dibuat Materialized View:**
  * **Alasan Pemilihan Materialized View:** Perhitungan fungsi window `RANK()` dan agregasi peminjaman lintas waktu memerlukan alokasi komputasi CPU dan memori yang intensif. Menggunakan Materialized View menjamin performa dashboard analitik tetap optimal.

---

## 4. Helper & Calculation Functions

Fungsi database memusatkan logika kalkulasi ketersediaan kuota, konversi waktu wilayah kampus, autentikasi aman, dan pencegahan eskalasi hak akses antar-organisasi.

---

### 1. `fn_hari_ini`

* **Nama:** `fn_hari_ini() -> date`
* **Table Terkait:** Tidak terikat langsung ke tabel (fungsi sistem waktu).
* **Fungsi:** Mengembalikan tanggal hari ini berdasarkan zona waktu resmi kampus, yaitu Waktu Indonesia Barat (`Asia/Jakarta`).
* **Dampak atau Hasil:**
  * Menghasilkan tanggal yang seragam di seluruh operasi default kolom, pengecekan H+2, perhitungan denda, dan validasi kalender.
* **Alasan Mengapa Dibuat Function:**
  * **Alasan Pemilihan Function:** Mencegah perbedaan zona waktu antara server database (yang umumnya tersetel UTC) dengan waktu lokal pengguna di Indonesia. Fungsi ini dideklarasikan `STABLE` sehingga PostgreSQL dapat mengoptimalkan eksekusinya dalam batch query.

---

### 2. `fn_kalender_ketersediaan`

* **Nama:** `fn_kalender_ketersediaan(p_id_inventaris integer, p_dari date, p_sampai date, p_kecuali integer DEFAULT NULL)`
* **Table Terkait:** `inventaris`, `peminjaman`
* **Fungsi:** Membangkitkan deret kalender harian menggunakan fungsi bawaan `generate_series()` untuk menghitung ketersediaan unit barang pada rentang tanggal tertentu.
* **Dampak atau Hasil:**
  * Mengembalikan tabel dengan kolom: `tanggal`, `total_unit`, `unit_dipinjam`, `unit_persiapan`, `terpakai`, `sisa_unit`, dan label `penanda` (`'Tersedia'`, `'Persiapan/pengecekan'`, `'Sebagian terpakai'`, atau `'Tidak tersedia'`).
  * Memperhitungkan waktu buffer H-1 persiapan dan H+1 pengecekan, serta menahan kuota barang yang terlambat kembali.
* **Alasan Mengapa Dibuat Function:**
  * **Alasan Pemilihan Function:** Logika kalender kuota dipakai di dua tempat penting: antarmuka kalender frontend dan trigger validasi pencegah *overbooking*. Membungkusnya menjadi satu database function menjamin prinsip *Single Source of Truth*: kalender yang dilihat peminjam di layar sama persis dengan aturan validasi saat tombol submit ditekan.

---

### 3. `fn_maks_unit_tersedia`

* **Nama:** `fn_maks_unit_tersedia(p_id_inventaris integer, p_mulai date, p_selesai date) -> integer`
* **Table Terkait:** `inventaris`, `peminjaman`
* **Fungsi:** Menghitung kapasitas unit terendah (*bottleneck capacity*) yang masih bebas dipinjam di sepanjang rentang tanggal yang dipilih.
* **Dampak atau Hasil:**
  * Mengembalikan integer nilai sisa unit paling minimal sepanjang tanggal mulai hingga tanggal selesai.
* **Alasan Mengapa Dibuat Function:**
  * **Alasan Pemilihan Function:** Memvalidasi input field kuantitas barang pada formulir peminjaman di frontend secara instan dan akurat.

---

### 4. `fn_jadwal_berdekatan`

* **Nama:** `fn_jadwal_berdekatan(p_id_inventaris integer, p_mulai date, p_selesai date) -> boolean`
* **Table Terkait:** `peminjaman`
* **Fungsi:** Mengecek apakah tanggal pengajuan yang dipilih berdekatan atau bersinggungan langsung dengan peminjaman lain (dalam radius buffer 1 hari).
* **Dampak atau Hasil:**
  * Mengembalikan nilai `true` jika jadwal berdekatan, memicu dialog peringatan ramah pada frontend agar peminjam berkoordinasi dengan peminjam sebelumnya.
* **Alasan Mengapa Dibuat Function:**
  * **Alasan Pemilihan Function:** Mengenkapsulasi evaluasi irisan interval tanggal (`tgl_blok_mulai <= p_selesai + 1 AND tgl_blok_selesai >= p_mulai - 1`) di level query SQL yang terindeks (`idx_peminjaman_kuota`).

---

### 5. `fn_pastikan_pj`

* **Nama:** `fn_pastikan_pj(p_nim varchar, p_id_organisasi integer DEFAULT NULL) -> integer`
* **Table Terkait:** `pengguna`
* **Fungsi:** Berfungsi sebagai *Authorization Guard* internal database. Memvalidasi bahwa aktor yang menjalankan perintah ber-role `'Penanggung Jawab'`, akun berstatus aktif, dan (jika parameter organisasi diisi) memastikan aktor memiliki wewenang sah atas ID organisasi yang dikelola.
* **Dampak atau Hasil:**
  * Mengembalikan ID organisasi aktor jika valid.
  * Melempar exception SQL error jika aktor bukan PJ atau mencoba mengakses data milik OKI lain (*cross-tenant violation*).
* **Alasan Mengapa Dibuat Function:**
  * **Alasan Pemilihan Function:** Keamanan multi-tenant. Dengan menempatkan pengecekan wewenang di dalam fungsi database, tidak ada satu pun Stored Procedure manajemen yang dapat dieksekusi secara ilegal oleh mahasiswa biasa atau PJ dari organisasi lain, meskipun backend mengalami celah kebocoran parameter ID.

---

### 6. `fn_login`

* **Nama:** `fn_login(p_nim varchar, p_password text)`
* **Table Terkait:** `pengguna`, `organisasi`
* **Fungsi:** Memverifikasi kredensial login pengguna secara aman langsung di mesin PostgreSQL.
* **Dampak atau Hasil:**
  * Mengomparasi password input dengan hash bcrypt menggunakan `crypt(p_password, u.password_hash)`.
  * Mengembalikan data profil dan organisasi jika otentik.
  * Melempar pesan exception generik `'NIM atau password salah'` (mencegah teknik *user enumeration*).
* **Alasan Mengapa Dibuat Function:**
  * **Alasan Pemilihan Function:** Proteksi kredensial. Teks hash password bcrypt pengguna tidak pernah perlu ditarik keluar dari database ke memori web server PHP untuk dibandingkan. Seluruh proses verifikasi hash terjadi di memori internal PostgreSQL.

---

## 5. Stored Procedures & Business Functions

Seluruh alur transaksi bisnis dibungkus ke dalam Stored Procedure / Function PL/pgSQL. Hal ini menjamin transaksi ACID, kompatibel penuh dengan RPC database, serta mencegah manipulasi logika bisnis dari luar.

---

### 1. `sp_ubah_password`

* **Nama:** `sp_ubah_password(p_nim varchar, p_password_lama text, p_password_baru text)`
* **Table Terkait:** `pengguna`, `request_password`
* **Fungsi:** Mengubah password pengguna melalui menu profil.
* **Dampak atau Hasil:**
  * Memvalidasi password saat ini, membatasi panjang password baru minimal 8 karakter, memperbarui hash bcrypt, serta **secara otomatis membatalkan seluruh token reset password yang belum terpakai**.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Menjamin atomisitas perubahan password dan pembatalan tiket lupa password yang menggantung secara bersamaan.

---

### 2. `sp_ajukan_lupa_password`

* **Nama:** `sp_ajukan_lupa_password(p_nim varchar, p_no_whatsapp varchar) -> integer`
* **Table Terkait:** `pengguna`, `request_password`
* **Fungsi:** Memproses permohonan tiket lupa password oleh mahasiswa peminjam.
* **Dampak atau Hasil:**
  * Menormalkan format nomor telepon, mencocokkan nomor WhatsApp input dengan database, menginvalidadasikan token lama, dan memasukkan tiket ke tabel `request_password` berstatus `'Menunggu'`.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Memusatkan logika pembersihan nomor, validasi kecocokan identitas, dan penanganan konflik tiket aktif (`ON CONFLICT ... DO UPDATE`) dalam satu panggilan aman.

---

### 3. `sp_proses_request_password`

* **Nama:** `sp_proses_request_password(p_id_request integer, p_pj_nim varchar) -> text`
* **Table Terkait:** `request_password`, `pengguna`
* **Fungsi:** Mengeksekusi persetujuan permohonan reset password oleh Penanggung Jawab OKI.
* **Dampak atau Hasil:**
  * Memverifikasi wewenang PJ melalui `fn_pastikan_pj()`.
  * Membatalkan token lama, membangkitkan token acak 32-byte kriptografis aman (`gen_random_bytes`), menyimpan hash SHA-256 token tersebut ke database (`token_hash`), menetapkan kedaluwarsa 7 hari, dan **hanya mengembalikan token mentah satu kali kepada PJ** untuk diteruskan via WhatsApp.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Keamanan kriptografi tingkat tinggi (*zero-knowledge storage*). Database hanya menyimpan hash SHA-256 dari token, sedangkan token asli dikirimkan ke PJ secara langsung saat eksekusi prosedur ini.

---

### 4. `sp_konfirmasi_request_password`

* **Nama:** `sp_konfirmasi_request_password(p_id_request integer, p_pj_nim varchar, p_pesan text)`
* **Table Terkait:** `request_password`, `pengguna`
* **Fungsi:** Mencatat bukti konfirmasi pengiriman tautan WhatsApp oleh PJ.
* **Dampak atau Hasil:**
  * Menyimpan salinan pesan yang dikirimkan dan mencatat timestamp konfirmasi akhir.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Menjamin PJ yang mengonfirmasi berasal dari organisasi yang sama dan memvalidasi bahwa tautan sudah dibangkitkan sebelumnya.

---

### 5. `sp_reset_password_dengan_token`

* **Nama:** `sp_reset_password_dengan_token(p_token text, p_password_baru text)`
* **Table Terkait:** `pengguna`, `request_password`
* **Fungsi:** Memproses penggantian password melalui tautan publik menggunakan token unik.
* **Dampak atau Hasil:**
  * Mencari baris token berdasarkan hash SHA-256 (`token_hash = encode(digest(p_token, 'sha256'), 'hex')`), memastikan token belum pernah dipakai (`token_dipakai_pada IS NULL`) dan belum kedaluwarsa (`token_kedaluwarsa > now()`).
  * Mengubah password akun menjadi hash bcrypt baru dan membakar token (`token_dipakai_pada = now()`).
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mencegah serangan *replay attack* (token hanya dapat digunakan tepat satu kali). Klausa `FOR UPDATE` mengunci baris token saat dibaca, sehingga token tidak dapat dieksekusi ganda secara bersamaan.

---

### 6. `sp_tambah_pengguna`

* **Nama:** `sp_tambah_pengguna(p_pj_nim varchar, p_nim varchar, p_nama varchar, p_id_organisasi integer, p_role role_pengguna, p_no_whatsapp varchar)`
* **Table Terkait:** `pengguna`
* **Fungsi:** Mendaftarkan akun mahasiswa baru oleh Penanggung Jawab.
* **Dampak atau Hasil:**
  * Memverifikasi hak akses PJ via `fn_pastikan_pj()`.
  * Memvalidasi bahwa nomor WhatsApp tidak boleh kosong (`03_wajibkan_no_whatsapp.sql`).
  * Menyimpan baris baru yang secara otomatis memicu pembuatan password default hash dari NIM oleh trigger.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mengisolasi pembuatan akun agar PJ hanya bisa menambahkan mahasiswa ke dalam organisasinya sendiri, bukan ke organisasi lain.

---

### 7. `sp_ubah_pengguna`

* **Nama:** `sp_ubah_pengguna(p_pj_nim varchar, p_nim_lama varchar, p_nim_baru varchar, p_nama varchar, p_id_organisasi integer, p_role role_pengguna, p_no_whatsapp varchar)`
* **Table Terkait:** `pengguna`
* **Fungsi:** Mengubah data profil pengguna oleh Penanggung Jawab.
* **Dampak atau Hasil:**
  * Menjamin pengguna tidak dipindahkan ke OKI lain.
  * Mendukung pembaruan NIM berantai secara aman (*ON UPDATE CASCADE* pada seluruh relasi tabel).
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Memastikan integritas multi-tenant dan memproteksi agar PJ tidak mengubah akun di luar organisasinya.

---

### 8. `sp_set_status_akun`

* **Nama:** `sp_set_status_akun(p_pj_nim varchar, p_nim varchar, p_aktif boolean)`
* **Table Terkait:** `pengguna`
* **Fungsi:** Mengaktifkan atau menonaktifkan status akun pengguna.
* **Dampak atau Hasil:**
  * Memperbarui kolom `status_akun`.
  * Memblokir PJ agar tidak dapat menonaktifkan akun miliknya sendiri secara sengaja maupun tidak sengaja.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mencegah situasi *lockout* (di mana PJ terakhir di suatu OKI menonaktifkan akunnya sendiri sehingga organisasi kehilangan administrator).

---

### 9. `sp_hapus_inventaris`

* **Nama:** `sp_hapus_inventaris(p_id_inventaris integer, p_pj_nim varchar)`
* **Table Terkait:** `inventaris`, `peminjaman`
* **Fungsi:** Menghapus barang inventaris secara logis (*soft delete*).
* **Dampak atau Hasil:**
  * Memeriksa keterkaitan transaksi: barang ditolak dihapus jika masih memiliki riwayat peminjaman yang aktif atau terjadwal (`Diajukan`, `Disetujui`, `Dipinjam`, `Pengembalian`).
  * Mengisi kolom `deleted_at = now()`.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Menjaga keutuhan riwayat laporan peminjaman historis (*referential data preservation*) dan mencegah penghapusan aset yang sedang berada di tangan peminjam.

---

### 10. `sp_ajukan_peminjaman`

* **Nama:** `sp_ajukan_peminjaman(p_nim varchar, p_id_inventaris integer, p_jumlah integer, p_tgl_mulai date, p_tgl_selesai date, p_keperluan varchar) -> integer`
* **Table Terkait:** `peminjaman`
* **Fungsi:** Pintu masuk pembuatan formulir permohonan peminjaman barang oleh mahasiswa.
* **Dampak atau Hasil:**
  * Memasukkan data pengajuan baru yang seketika mengaktifkan seluruh rantai validasi ketat pada trigger `trg_peminjaman_validasi`.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Menyeragamkan titik masuk pembuatan transaksi peminjaman ke satu prosedur terstandar.

---

### 11. `sp_proses_peminjaman`

* **Nama:** `sp_proses_peminjaman(p_id_peminjaman integer, p_pj_nim varchar, p_aksi text, p_alasan text DEFAULT NULL)`
* **Table Terkait:** `peminjaman`, `inventaris`
* **Fungsi:** Memproses persetujuan (`'Setujui'`) atau penolakan (`'Tolak'`) pengajuan peminjaman oleh PJ pemilik barang.
* **Dampak atau Hasil:**
  * Mengunci baris peminjaman dengan `FOR UPDATE OF p`.
  * Memastikan aksi hanya dijalankan oleh PJ pemilik aset (`fn_pastikan_pj`).
  * Jika disetujui: memvalidasi ulang kuota ketersediaan barang pada saat keputusan diambil.
  * Jika ditolak: mewajibkan pengisian alasan penolakan secara jelas.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mengeliminasi *double-approval* dan benturan persetujuan kuota secara simultan melalui mekanisme *row-level locking*.

---

### 12. `sp_pengambilan_barang`

* **Nama:** `sp_pengambilan_barang(p_id_peminjaman integer, p_pj_nim varchar, p_tanggal date, p_foto_path text)`
* **Table Terkait:** `peminjaman`, `inventaris`
* **Fungsi:** Memproses serah terima fisik barang dari PJ kepada mahasiswa peminjam di sekretariat OKI.
* **Dampak atau Hasil:**
  * Memvalidasi bahwa peminjaman telah berstatus `'Disetujui'`.
  * Memperbarui status menjadi `'Dipinjam'`, mencatat tanggal pengambilan fisik, dan menyimpan bukti foto serah terima. Trigger otomatis mencatat kondisi awal barang.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Menjamin tahap logistik serah terima terdokumentasi lengkap dan sah secara prosedural sebelum barang dibawa keluar.

---

### 13. `sp_ajukan_pengembalian`

* **Nama:** `sp_ajukan_pengembalian(p_id_peminjaman integer, p_nim varchar) -> integer`
* **Table Terkait:** `pengembalian`, `peminjaman`
* **Fungsi:** Digunakan oleh peminjam untuk mengajukan pengembalian barang atau mengajukan kembali setelah permohonan pengembalian sebelumnya ditolak.
* **Dampak atau Hasil:**
  * Jika pengembalian sebelumnya ditolak: mereset baris pengembalian menjadi `'Menunggu'` untuk ditinjau ulang.
  * Jika pengajuan baru: membuat baris baru di tabel `pengembalian`, yang otomatis memicu trigger untuk mengubah status peminjaman menjadi `'Pengembalian'`.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mengelola daur hidup siklus pengembalian ulang (*resubmission*) dalam satu entitas record yang sama tanpa menduplikasi data riwayat.

---

### 14. `sp_setujui_pengembalian`

* **Nama:** `sp_setujui_pengembalian(p_id_pengembalian integer, p_pj_nim varchar, p_jumlah integer, p_tanggal date, p_kondisi kondisi_barang, p_foto_path text, p_sanksi text DEFAULT NULL)`
* **Table Terkait:** `pengembalian`, `peminjaman`, `inventaris`
* **Fungsi:** Verifikasi fisik penerimaan barang kembali oleh Penanggung Jawab.
* **Dampak atau Hasil:**
  * Memastikan jumlah barang yang kembali cocok 100% dengan jumlah yang dipinjam.
  * Memperbarui status menjadi `'Dikembalikan'`, mencatat kondisi akhir (`Baik`/`Rusak`), bukti foto, dan sanksi denda (jika ada).
  * Memicu trigger untuk mengubah status peminjaman menjadi `'Selesai'` dan memperbarui status kondisi inventaris.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Menjamin seluruh efek domino dari selesainya peminjaman (kuota kembali lepas, kondisi aset terbarui, dan status transaksi selesai) dieksekusi secara terkoordinasi dan atomik.

---

### 15. `sp_tolak_pengembalian`

* **Nama:** `sp_tolak_pengembalian(p_id_pengembalian integer, p_pj_nim varchar, p_alasan text)`
* **Table Terkait:** `pengembalian`, `peminjaman`
* **Fungsi:** Menolak pengajuan pengembalian (misalnya karena unit fisik kurang lengkap atau kelengkapan kabel tertinggal).
* **Dampak atau Hasil:**
  * Memperbarui status pengembalian menjadi `'Ditolak'` dan menyimpan catatan alasan penolakan wajib. Peminjaman tetap berada pada penanganan peminjam.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Memberikan akuntabilitas dan alasan tertulis yang jelas kepada peminjam atas alasan fisik mengapa pengembalian barang belum dapat diterima oleh PJ.

---

### 16. `sp_ajukan_pj`

* **Nama:** `sp_ajukan_pj(p_nim varchar, p_lampiran_path text) -> integer`
* **Table Terkait:** `request_pj`, `pengguna`
* **Fungsi:** Mendaftarkan permohonan promosi hak akses menjadi Penanggung Jawab dengan melampirkan berkas Surat Keputusan / rekomendasi.
* **Dampak atau Hasil:**
  * Menyimpan berkas permohonan ke tabel `request_pj` berstatus `'Menunggu'`.
  * Menolak pengajuan jika masih ada permohonan sebelumnya yang belum diproses.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mencegah *spamming* pengajuan promosi role dan memvalidasi keabsahan status pemohon.

---

### 17. `sp_proses_request_pj`

* **Nama:** `sp_proses_request_pj(p_id_request integer, p_pj_nim varchar, p_aksi text, p_alasan text DEFAULT NULL)`
* **Table Terkait:** `request_pj`, `pengguna`
* **Fungsi:** Memproses tiket permohonan promosi role PJ oleh PJ yang sedang menjabat di OKI terkait.
* **Dampak atau Hasil:**
  * Mengunci baris permohonan dengan `FOR UPDATE`.
  * Memverifikasi bahwa pemroses adalah PJ dari organisasi yang sama dengan pemohon.
  * Jika disetujui: memperbarui status menjadi `'Disetujui'` yang memicu trigger promosi role seketika.
  * Jika ditolak: mencatat status `'Ditolak'` beserta catatan evaluasi penolakan.
* **Alasan Mengapa Dibuat Stored Procedure:**
  * **Alasan Pemilihan Stored Procedure:** Mengamankan proses suksesi kepengurusan organisasi intra kampus agar hanya dapat disahkan oleh pengurus aktif dari organisasi yang bersangkutan.

---

### 18. `sp_refresh_laporan` (Native Procedure)

* **Nama:** `sp_refresh_laporan()` (Dipanggil melalui sintaks SQL: `CALL sp_refresh_laporan();`)
* **Table Terkait:** `mv_rekap_peminjaman_bulanan`, `mv_barang_terpopuler`
* **Fungsi:** Menyegarkan isi data fisik kedua Materialized View secara konkuren tanpa mengunci pembacaan data (*non-blocking refresh*).
* **Dampak atau Hasil:**
  * Menjalankan:
    ```sql
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_rekap_peminjaman_bulanan;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_barang_terpopuler;
    ```
  * Data analitik manajerial diperbarui dengan snapshot data terkini tanpa mengganggu query baca yang sedang berjalan dari antarmuka dashboard.
* **Alasan Mengapa Dibuat Stored Procedure (Native `PROCEDURE`):**
  * **Alasan Pemilihan Native Procedure:** Perintah `REFRESH MATERIALIZED VIEW` di PostgreSQL tidak dapat dijalankan di dalam fungsi PL/pgSQL biasa (`FUNCTION`) yang berjalan dalam konteks sub-transaksi kueri `SELECT`. Prosedur dengan kata kunci `CREATE PROCEDURE` memungkinkan kontrol transaksi penuh dan dapat dijadwalkan secara otomatis setiap 30 menit melalui ekstensi `pg_cron` maupun dipanggil manual melalui endpoint pemeliharaan sistem.

---

## 6. Prinsip Desain & Alasan Pendekatan Database-First

Mengapa PinjemDulu memilih mengimplementasikan aturan bisnis pada Trigger, View, Function, dan Stored Procedure dibandingkan hanya menuliskannya di lapisan kode PHP Backend?

| Sudut Pandang | Pendekatan Aplikasi Saja (App-Level) | Pendekatan Database-First PinjemDulu |
| :--- | :--- | :--- |
| **Integritas Kuota & Overbooking** | Rentan terhadap *Race Condition*. Jika 2 pengguna menekan tombol pinjam bersamaan, pengecekan PHP dapat membaca kuota sama-sama tersedia sebelum salah satu sempat menyimpan ke DB. | **Aman 100% via Konkurensi Locking.** Trigger `trg_peminjaman_validasi` mengeksekusi `FOR UPDATE` di baris inventaris, memproses validasi secara serial dan konsisten. |
| **Keamanan Kredensial** | Hash password dan token rahasia ditarik ke memori PHP, berisiko bocor saat terjadi dump error, logging debug, atau celah API. | **Terenkapsulasi Penuh.** Fungsi `fn_login` dan `sp_reset_password_dengan_token` mengolah hash secara internal. View mengecualikan field sensitif. |
| **Konsistensi Transisi Status** | Kode PHP di berbagai handler dapat salah mengupdate status secara acak (misal melompat dari Diajukan ke Selesai). | **Mesin Status Terkunci.** Trigger FSM menolak transisi status ilegal di level database engine tanpa peduli dari mana perintah UPDATE berasal. |
| **Isolasi Multi-Tenant Organisasi** | Mengandalkan developer menuliskan `WHERE id_organisasi = ...` secara benar di setiap query SQL aplikasi. | **Diproteksi Guard Database.** Fungsi `fn_pastikan_pj()` memverifikasi wewenang aktor di setiap eksekusi prosedur manajemen data. |
| **Performa Kueri & Agregasi** | Aplikasi menjalankan puluhan kueri terpisah untuk merangkai data dashboard dan riwayat peminjaman. | **Efisien & Ter-cache.** Menggunakan *Views* gabungan 6 tabel terindeks dan *Materialized Views* untuk laporan analitik secepat kilat. |
| **Audit Forensik Data** | Tergantung pada baris logging manual di script controller; rawan terlewat jika terjadi error. | **Audit Trail Otomatis.** Trigger `trg_log_status` menjamin setiap perpindahan status transaksi tercatat ke `log_aktivitas` tanpa kecuali. |

---
*Dokumen ini merupakan panduan resmi arsitektur basis data PinjemDulu.*  
*Hak Cipta © 2026 Tim Pengembang PinjemDulu - Politeknik Negeri Malang.*
