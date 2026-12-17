# KONTEKS — Pekerjaan Penyusunan "Penjelasan Presentasi" PinjemDulu

> **Dokumen serah-terima konteks.** Untuk agent/sesi berikutnya yang melanjutkan tugas ini. Baca ini dulu sebelum mulai agar tidak mengulang pekerjaan.

---

## 1. Tujuan Pekerjaan yang Sedang Berjalan

Pengguna akan **mempresentasikan seluruh modul dan mekanisme PinjemDulu** (sistem peminjaman inventaris OKI kampus), dari awal sampai akhir. Permintaannya: menyusun **alur belajar bertahap (7 fase)**, lalu **tiap fase dijadikan satu dokumen penjelasan rinci**.

**Format penjelasan yang WAJIB dipakai di setiap blok kode** (permintaan verbatim pengguna), menjawab 7 pertanyaan:

1. Blok kode ini **bagian apa**?
2. **Fungsinya** buat apa?
3. **Cara kerjanya** gimana?
4. **Cara pakainya** gimana?
5. **Alurnya** (flow)?
6. **Kaitannya** dengan yang lain?
7. **Mengapa pakai itu** (alasan desain)?

---

## 2. Alur Belajar 7 Fase (kerangka utama)

| Fase | Judul | Status dokumen |
| :--- | :--- | :--- |
| Fase 0 | Orientasi (arsitektur besar, peta repo) | Belum dibuat |
| **Fase 1** | Pondasi Frontend (FE) | ✅ **SELESAI** |
| **Fase 2** | Pondasi Backend & Database | ✅ **SELESAI** |
| **Fase 3** | Alur Utama (siklus peminjaman end-to-end) | ✅ **SELESAI** |
| **Fase 4** | Alur Non-Mandatory / pendukung | ✅ **SELESAI** |
| Fase 5 | Database mendalam | Tercakup lewat dokumen DB detail ([PENJELASAN_DATABASE_DETAIL.md](PENJELASAN_DATABASE_DETAIL.md)) |
| **Fase 6** | Cross-cutting (keamanan, RLS, storage, dst.) | ✅ **SELESAI** |
| **Fase 7** | Skenario Presentasi | ✅ **SELESAI** |

> Catatan: definisi 7 fase ini **tidak ada di repo**; sumbernya adalah memory session (kurikulum yang disepakati). Jangan cari di dalam repo.

---

## 3. Dokumen yang Sudah Dihasilkan (semua di folder `docs/`)

| Dokumen | Isi ringkas |
| :--- | :--- |
| [PENJELASAN_DATABASE_DETAIL.md](PENJELASAN_DATABASE_DETAIL.md) | ERD (Mermaid + teks), 6 enum, 10 tabel lengkap kolom+constraint, 9 view, 6 `fn_*` + 13 trigger function + 18 SP `sp_*`, 20 trigger, mesin status, alur migrasi 01→10, keamanan RLS/REVOKE. |
| [PENJELASAN_FASE_1_PONDASI_FE.md](PENJELASAN_FASE_1_PONDASI_FE.md) | Bagian 0 (arsitektur FE + peta folder) lalu per-file 7 pertanyaan: `index.html`, `env.js`+`config.js`, `ui/html.js`, `state/store.js`+`session.js`, `services/client.js`, `router.js`+`lib/route-guard.js`, `main.js`, `lib/constants.js`+`navigation.js`. |
| [PENJELASAN_FASE_2_PONDASI_BE_DB.md](PENJELASAN_FASE_2_PONDASI_BE_DB.md) | Bagian 0 (arsitektur BE + peta folder) lalu per-file 7 pertanyaan: `public/index.php`, `.htaccess`, `bootstrap.php`, `db.php`, `helpers.php`, `auth.php`, `storage.php`, `routes.php`, + pola handler & pemanggilan `v_*`/`sp_*`/`fn_*`. |
| [PENJELASAN_FASE_3_ALUR_UTAMA.md](PENJELASAN_FASE_3_ALUR_UTAMA.md) | Siklus peminjaman end-to-end (5 langkah, tiap langkah 7 pertanyaan): ajukan → proses PJ → pengambilan → ajukan pengembalian → konfirmasi PJ. Termasuk peta mesin status, cara baca view, dan alasan `Terlambat` dihitung (bukan disimpan). |
| [PENJELASAN_FASE_4_ALUR_PENDUKUNG.md](PENJELASAN_FASE_4_ALUR_PENDUKUNG.md) | Fitur non-mandatory (10 sub-alur, tiap sub-alur 7 pertanyaan): ajukan & proses jadi PJ, lupa/request/reset password, kelola pengguna (cek NIM multi-OKI), ubah akun pribadi, kelola inventaris (soft delete), kelola kategori, penyajian berkas (signed URL). |
| [PENJELASAN_FASE_6_CROSS_CUTTING.md](PENJELASAN_FASE_6_CROSS_CUTTING.md) | 13 aspek lintas-potong (tiap aspek 7 pertanyaan): auth token, isolasi multi-OKI, RLS+REVOKE, validasi input, kontrak respons, rate-limit/captcha, storage, konfigurasi, audit, CORS, waktu, deployment, pengujian. |
| [PENJELASAN_FASE_7_SKENARIO_PRESENTASI.md](PENJELASAN_FASE_7_SKENARIO_PRESENTASI.md) | Naskah demo siap pakai: checklist persiapan, peta layar→rute→endpoint→objek DB, 6 babak demo (0–5) dengan narasi & titik tonjolkan, 10 titik unggulan, bank Q&A penguji + catatan kejujuran, pembuka/penutup, kontingensi. |

---

## 4. Konteks Proyek (fakta teknis kunci)

- **Arsitektur**: SPA Vanilla JS (FE) ⇄ REST PHP murni (BE) ⇄ PostgreSQL/Supabase (DB). Tanpa framework, tanpa Composer/bundler.
- **Lokasi produksi**: FE/BE di `https://pinjemdulu.cloud`; DB di Supabase (project `zltxpgimxpxvkipaeivq`).
- **Dev**: FE `http://127.0.0.1:5500`, BE `localhost:8000` (`php -S localhost:8000 -t public public/index.php`).
- **DB (fakta akurat, sudah diverifikasi ulang)**: 10 tabel, 6 enum, 9 view (`security_invoker`), 6 fungsi `fn_*`, 13 trigger function, **20 trigger**, **18 SP `sp_*`**.
  - ⚠️ Dokumen lama [DOKUMENTASI_DATABASE_OBJECTS.md](DOKUMENTASI_DATABASE_OBJECTS.md) mencatat **16 trigger / 17 SP** dan melewatkan `sp_hapus_kategori`. **Angka yang benar adalah 20 / 18.**
- **Siklus peminjaman**: `Diajukan → Disetujui → Dipinjam → (Pengembalian) → Selesai` (+ `Ditolak`). Status **`Terlambat` TIDAK disimpan** di DB — dihitung di view `v_pengembalian_detail`.
- **Prinsip arsitektur inti**: **aturan bisnis hidup di DATABASE** (trigger + SP `RAISE EXCEPTION`), BE hanya memanggil `v_*`/`sp_*`/`fn_*` dan menerjemahkan galat lewat `map_pg_error` (SQLSTATE `P0001` → HTTP 422).
- **Migrasi multi-OKI dua tahap**: `07_multi_oki.sql` (buat `anggota_organisasi`) → `08_hapus_kolom_lama_pengguna.sql` (hapus kolom lama di `pengguna`).

---

## 5. File Sumber yang Sudah Dibaca (agar tidak diulang)

**FE (Fase 1–4)**: `index.html`, `env.js`, `js/config.js`, `js/main.js`, `js/router.js`, `js/lib/route-guard.js`, `js/lib/navigation.js`, `js/lib/constants.js`, `js/state/store.js`, `js/state/session.js`, `js/ui/html.js`, `js/services/{client,auth,peminjaman,pengembalian,pengajuan-pj,users,inventaris-kelola,kategori,request-pj,badge,organisasi}.js`, `js/pages/{keranjang,kelola-peminjaman,kelola-pengembalian,kelola-pengguna,kelola-pengajuan-pj,kelola-inventaris,kelola-inventaris-form,kelola-kategori,profil,reset-password,login,pengajuan-pj,peminjaman,pengembalian}.js`.

**BE (Fase 2–4)**: `public/index.php`, `public/.htaccess`, `src/bootstrap.php`, `src/db.php`, `src/helpers.php`, `src/auth.php`, `src/storage.php`, `src/routes.php`, `src/handlers/{_util,akun,katalog,pengajuan_saya,pengajuan_pj,kelola_peminjaman,kelola_pengembalian,kelola_pengajuan_pj,kelola_pengguna,kelola_inventaris,kelola_kategori}.php`, `.env.example`.

**DB (Fase 2–4)**: `database/01_skema_final.sql` (enum; tabel `peminjaman`/`pengembalian`/`request_pj`/`request_password`/`anggota_organisasi`; view `v_peminjaman_detail`/`v_pengembalian_detail`/`v_katalog_inventaris`/`v_inventaris`/`v_pengguna`/`v_request_pj_detail`/`v_request_password_detail`/`v_dashboard_pj`; trigger `trg_validasi_peminjaman`/`trg_peminjaman_transisi`/`trg_pengembalian_validasi`/`trg_pengembalian_sinkron`/`trg_request_pj_validasi`/`trg_request_pj_proses`/`trg_log_status`; fungsi `fn_login`/`fn_kalender_ketersediaan`/`fn_maks_unit_tersedia`/`fn_jadwal_berdekatan`/`fn_pastikan_pj`/`fn_hari_ini`; SP `sp_ajukan_peminjaman`/`sp_proses_peminjaman`/`sp_pengambilan_barang`/`sp_ajukan_pengembalian`/`sp_setujui_pengembalian`/`sp_tolak_pengembalian`/`sp_ubah_password`/`sp_ajukan_lupa_password`/`sp_proses_request_password`/`sp_konfirmasi_request_password`/`sp_reset_password_dengan_token`/`sp_tambah_pengguna`/`sp_ubah_pengguna`/`sp_set_status_akun`/`sp_hapus_inventaris`/`sp_hapus_kategori`/`sp_ajukan_pj`/`sp_proses_request_pj`).

---

## 6. Keputusan & Klarifikasi Penting

- **"Fase 1" awalnya ambigu** → diklarifikasi via `AskUserQuestion`; pengguna memilih **"Pondasi Frontend (FE)"** dan mempercayakan pemilihan blok kode ke asisten.
- Dokumen ditulis dalam **Bahasa Indonesia**, gaya: heading bernomor, tabel "perumpamaan", definisi kode + fenced code block asli dari repo, dan penutup "Titik Lanjut" ke fase berikutnya.
- Setiap dokumen fase ditutup dengan arahan fase berikutnya, dan tiap dokumen **tidak memulai fase berikutnya tanpa konfirmasi** pengguna.

---

## 7. Langkah Berikutnya (next step)

**Seluruh 7 fase selesai.** Ringkasannya: Fase 1 (Pondasi FE), Fase 2 (Pondasi BE & DB), Fase 3 (Alur Utama), Fase 4 (Alur Pendukung), Fase 5 (Database Mendalam — tercakup di [PENJELASAN_DATABASE_DETAIL.md](PENJELASAN_DATABASE_DETAIL.md)), Fase 6 (Cross-cutting), dan Fase 7 (Skenario Presentasi) — semuanya sudah tersedia di folder `docs/`.

**Catatan penomoran:** kurikulum hanya sampai **Fase 7**. Bila pengguna meminta "Fase 8", konfirmasikan dulu — kemungkinan yang dimaksud adalah fase penutup (Fase 7) atau fase baru di luar kurikulum.

Langkah opsional di luar 7 fase (bukan bagian presentasi): gladi bersih babak 0–5, lembar contekan 1 halaman (peta layar + Q&A), dan penyesuaian durasi.

---

## 8. Catatan Operasional (bukan bagian presentasi)

Beberapa pengingat lama yang belum dieksekusi (di luar scope penjelasan, tapi relevan):
- Kembalikan `BE/.env` ke kredensial **DB Development** (sempat menunjuk produksi).
- Amankan/hapus `scratch/audit_prod/backup_prod_20261207_184953.json` bila masih ada.
- Bersihkan skrip scratch (`scratch/dryrun_10.php`, `scratch/backup_data.php`).
- Tambah PJ untuk 21 OKI yang belum punya; lengkapi keanggotaan untuk 4 user tanpa OKI.
