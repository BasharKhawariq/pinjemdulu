# Panduan Presentasi: Kelola Pengguna dan Request Password

## Tujuan fitur

Modul ini memberi PJ alat untuk mengelola keanggotaan pengguna di OKI yang sedang aktif dan menangani permintaan reset password. Data identitas global seperti nama dan nomor WhatsApp tetap dikelola oleh pemilik akun melalui Profil.

## Batas cakupan

- **Daftar pengguna:** melihat, mencari, memfilter, menambah atau menautkan akun, mengubah peran keanggotaan, dan mengaktifkan/nonaktifkan keanggotaan.
- **Request password:** pengguna mengajukan lupa password; PJ membuat tautan reset dan mengirimkannya melalui WhatsApp; pengguna mengganti password dari tautan.
- **Batas akses:** PJ hanya dapat mengelola pengguna dan permintaan yang berada dalam cakupan OKI-nya.

## Alur utama: pengguna meminta reset password

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant User as "Pemilik Akun"
    participant PJ as "PJ"
    participant FE as "Frontend"
    participant API as "Backend API"
    participant DB as "PostgreSQL"
    participant WA as "WhatsApp"

    User->>FE: Kirim NIM, WhatsApp, dan CAPTCHA
    FE->>API: POST /api/lupa-password
    API->>DB: Validasi NIM dan WhatsApp lalu simpan request
    DB-->>API: Request Menunggu
    API-->>FE: Permintaan diterima
    FE-->>User: Tampilkan konfirmasi
    PJ->>FE: Buka tab List Request Password
    FE->>API: GET daftar request password
    API->>DB: Baca request dalam cakupan OKI PJ
    DB-->>API: Daftar request
    API-->>FE: Data request
    FE-->>PJ: Tampilkan daftar request
    PJ->>FE: Setujui dan proses request
    FE->>API: POST proses request
    API->>DB: Buat token acak dan simpan hash
    DB-->>API: Token mentah untuk tautan
    API-->>FE: Tautan reset dan pesan WhatsApp
    FE-->>PJ: Tampilkan pratinjau pesan
    PJ->>WA: Kirim tautan secara manual
    WA-->>User: Terima tautan reset
    User->>FE: Buka tautan reset
    FE->>API: GET /api/reset-password/cek
    API->>DB: Periksa hash, kedaluwarsa, dan status pemakaian
    DB-->>API: Hasil validasi token
    API-->>FE: Status token
    FE-->>User: Tampilkan form jika token valid
    User->>FE: Kirim password baru dan konfirmasi
    FE->>API: POST /api/reset-password
    API->>DB: Simpan hash password dan tandai token dipakai
    DB-->>API: Password berhasil diubah
    API-->>FE: Respons sukses
    FE-->>User: Tampilkan konfirmasi reset
```

## Rincian alur request password

1. **Pengguna mengajukan lupa password.** Halaman login mengirim NIM, WhatsApp, dan CAPTCHA ke `POST /api/lupa-password`. Backend membatasi percobaan, memvalidasi input, lalu database memeriksa kecocokan NIM dan WhatsApp. Fungsi `sp_ajukan_lupa_password` membuat atau memperbarui request berstatus Menunggu.
2. **PJ melihat request.** Tab List Request Password memanggil service daftar request. Backend membatasi daftar ke OKI PJ melalui `v_request_password_detail`.
3. **PJ memproses request.** Setelah konfirmasi di UI, `prosesRequestPassword` memanggil `POST /api/kelola-pengguna/request-password/{id}/proses`. Backend memeriksa bahwa PJ berwenang dan pemohon merupakan anggota aktif OKI tersebut.
4. **Database membuat token.** `sp_proses_request_password` menghasilkan token acak 32 byte. Database menyimpan SHA-256 token, bukan token mentah, dan menonaktifkan token lama yang belum dipakai. Token mentah dikembalikan sekali untuk membentuk tautan reset.
5. **PJ mengirim tautan.** FE menyiapkan teks pesan dan tautan WhatsApp. PJ meninjau pesan, membuka WhatsApp, lalu mengonfirmasi bahwa pesan telah dikirim. Aplikasi menyiapkan tautan; pengiriman WhatsApp bukan dilakukan otomatis oleh backend.
6. **Pengguna mereset password.** Halaman [reset password](../FE/js/pages/reset-password.js) memeriksa token saat dibuka tanpa mengonsumsinya. Saat form dikirim, backend memvalidasi ulang token dan konfirmasi password. Database menyimpan hash password baru dan menandai token sebagai sudah dipakai.

Implementasi utama alur ini berada di [halaman Kelola Pengguna](../FE/js/pages/kelola-pengguna.js), [service pengguna](../FE/js/services/users.js), [service auth](../FE/js/services/auth.js), [handler Kelola Pengguna](../BE/src/handlers/kelola_pengguna.php), [handler akun](../BE/src/handlers/akun.php), serta fungsi pada [skema database](../BE/database/01_skema_final.sql).

## Alur daftar dan pengelolaan pengguna

- PJ membuka `#/kelola/pengguna`; [route guard](../FE/js/lib/route-guard.js) membatasi area `#/kelola/*` kepada PJ. Rute API terkait juga ditandai khusus PJ di [routes.php](../BE/src/routes.php).
- Frontend memanggil service untuk mengambil daftar, detail, dan pemeriksaan NIM. Hasil ditampilkan dengan pencarian, filter peran/status, pagination, serta modal tambah/edit.
- Saat PJ menambah NIM, FE memeriksa apakah NIM sudah terdaftar. Jika sudah ada, akun tersebut dapat ditautkan ke OKI PJ tanpa membuat identitas baru. Jika belum ada, nama dan WhatsApp diminta; akun baru mendapat password awal yang sama dengan NIM.
- Backend menyimpan identitas global di `pengguna`, sedangkan peran dan status aktif per organisasi disimpan di `anggota_organisasi`. `sp_tambah_pengguna`, `sp_ubah_pengguna`, dan `sp_set_status_akun` menerapkan aturan tersebut.
- PJ hanya dapat mengubah peran keanggotaan di OKI aktif. Nama, NIM, dan WhatsApp dikelola oleh pemilik akun melalui Profil. PJ juga tidak boleh menonaktifkan akunnya sendiri.

## Frontend, backend, dan database

| Lapisan | Tanggung jawab |
|---|---|
| FE: `pages/kelola-pengguna.js` | Tab daftar pengguna/request password, pencarian/filter, modal, dan interaksi PJ. |
| FE: `services/users.js` | Mengirim request daftar pengguna, pemeriksaan NIM, perubahan pengguna, dan pemrosesan request password. |
| FE: `services/auth.js` dan halaman login/reset | Mengajukan lupa password, memeriksa token, dan mengirim password baru. |
| BE: `routes.php` | Memetakan request ke handler dan menentukan kebutuhan akses PJ/user/publik. |
| BE: `handlers/kelola_pengguna.php` | Validasi, batas OKI, CRUD keanggotaan, membuat tautan reset, dan konfirmasi pengiriman. |
| BE: `handlers/akun.php` dan `auth.php` | Menangani lupa/reset password, verifikasi sesi, serta pemeriksaan peran. |
| DB: `pengguna`, `anggota_organisasi`, `request_password` | Menyimpan identitas global, keanggotaan per OKI, dan siklus request/token reset. |
| DB: view dan stored function | `v_pengguna`/`v_request_password_detail` menyediakan data baca; `sp_tambah_pengguna`, `sp_ubah_pengguna`, `sp_set_status_akun`, dan fungsi request password menerapkan aturan dan perubahan data. |

## Aturan bisnis dan catatan penting

- NIM saat menambahkan pengguna harus tepat 12 digit.
- Akun yang sudah ada ditautkan ke OKI; identitas global tidak diduplikasi.
- Perubahan peran/status berlaku pada keanggotaan di OKI PJ, bukan otomatis mengubah data pengguna di semua OKI.
- PJ tidak boleh menonaktifkan akun sendiri. Data milik OKI lain tidak boleh diakses melalui endpoint pengelolaan PJ.
- Token reset dibuat acak, hanya hash SHA-256-nya disimpan, dapat dipakai satu kali, dan token lama yang belum dipakai dibatalkan saat token baru dibuat.
- Password reset minimal 8 karakter dan disimpan sebagai hash; token diperiksa saat tautan dibuka dan diperiksa ulang saat password dikirim.
- **Masa berlaku token perlu dikonfirmasi sebelum dipresentasikan:** handler menyiapkan pesan dan `berlakuSampai` 24 jam, tetapi `sp_proses_request_password` pada skema saat ini menyimpan `token_kedaluwarsa` 7 hari. Jangan menyebut durasi tertentu sebagai fakta yang sudah konsisten sebelum tim menyepakatinya.
- Ada detail status yang juga layak diklarifikasi: prosedur `sp_proses_request_password` sudah mengubah status request menjadi Dikonfirmasi saat token dibuat, sementara UI masih meminta PJ mengirim pesan lalu menekan konfirmasi pengiriman. Jelaskan sebagai tahapan UI; jangan menyamakan status tersebut dengan bukti bahwa WhatsApp benar-benar terkirim.

## Demo dan narasi presentasi

1. Tunjukkan tab List Pengguna dan jelaskan bahwa data dibatasi ke OKI PJ.
2. Tunjukkan satu contoh tambah/tautkan akun atau perubahan peran/status.
3. Buka tab List Request Password dan jelaskan alur persetujuan PJ serta pesan WhatsApp.
4. Jelaskan bahwa token mentah hanya diberikan untuk tautan, sedangkan database menyimpan hash; pengguna mengatur password baru melalui halaman reset.
5. Hindari mengklaim masa berlaku 24 jam atau 7 hari sampai ketidaksesuaian implementasi dikonfirmasi.

**Contoh narasi:** “PJ mengelola keanggotaan pengguna di OKI-nya, bukan mengambil alih seluruh profil pengguna. Untuk lupa password, pengguna meminta bantuan dengan NIM dan WhatsApp. PJ memproses dan mengirim tautan reset; tokennya sekali pakai, dan database menyimpan hash token untuk memvalidasi proses reset.”

## Berkas sumber

- [Halaman Kelola Pengguna](../FE/js/pages/kelola-pengguna.js)
- [Service pengguna](../FE/js/services/users.js)
- [Service auth](../FE/js/services/auth.js)
- [Halaman Login](../FE/js/pages/login.js)
- [Halaman Reset Password](../FE/js/pages/reset-password.js)
- [Session FE](../FE/js/state/session.js)
- [Route guard](../FE/js/lib/route-guard.js)
- [Rute API](../BE/src/routes.php)
- [Handler Kelola Pengguna](../BE/src/handlers/kelola_pengguna.php)
- [Handler akun](../BE/src/handlers/akun.php)
- [Auth backend](../BE/src/auth.php)
- [Skema dan stored function](../BE/database/01_skema_final.sql)
- [Pengujian database request password](../BE/database/02_pengujian.sql)
- [Tes UI Kelola Pengguna](../FE/tests/ui-multi-oki.test.js)
