# Panduan Presentasi: Profil Pengguna

## Tujuan fitur

Profil menampilkan identitas dan informasi akun pengguna yang sedang login. Pemilik akun dapat mengubah nama, nomor WhatsApp, dan password; perubahan data identitas tidak dilakukan dari modul Kelola Pengguna oleh PJ.

## Batas cakupan

- **Termasuk:** melihat identitas akun, mengubah nama, mengubah nomor WhatsApp, dan mengganti password milik sendiri.
- **Tidak termasuk:** mengelola akun pengguna lain atau memproses permintaan reset password dari PJ; itu dibahas di Kelola Pengguna & Password.
- Halaman menggunakan pengguna aktif yang diberikan aplikasi dan memanggil API untuk perubahan yang disimpan.

## Alur end-to-end

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant User as "Pengguna"
    participant Main as "App dan Session"
    participant Page as "Halaman Profil"
    participant Service as "Auth Service FE"
    participant API as "Backend API"
    participant Handler as "Handler Akun"
    participant DB as "PostgreSQL"

    User->>Main: Buka #/profil setelah login
    Main->>Page: Berikan data pengguna aktif
    Page-->>User: Tampilkan identitas dan informasi akun
    alt Ubah nama atau WhatsApp
        User->>Page: Isi perubahan dan konfirmasi
        Page->>Service: Panggil ubahNama atau ubahWhatsapp
        Service->>API: Kirim request dengan token sesi
        API->>Handler: Validasi sesi dan input
        Handler->>DB: Perbarui data pengguna
        DB-->>Handler: Perubahan tersimpan
        Handler-->>Service: Kembalikan data dan sesi baru
        Service-->>Page: Perbarui snapshot pengguna
        Page-->>User: Tampilkan nilai baru
    else Ubah password
        User->>Page: Isi password lama, baru, dan konfirmasi
        Page->>Service: Periksa password dan aturan form
        Service->>API: Verifikasi password lama
        API->>Handler: Cek kredensial akun aktif
        Handler->>DB: Verifikasi hash password
        DB-->>Handler: Hasil verifikasi
        Handler-->>Page: Password lama valid atau galat
        User->>Page: Konfirmasi penggantian password
        Page->>Service: Kirim password baru
        Service->>API: POST perubahan password
        API->>Handler: Validasi ulang dan simpan
        Handler->>DB: Jalankan sp_ubah_password
        DB-->>Handler: Password diperbarui
        Handler-->>Service: Kembalikan token sesi baru
        Service-->>Page: Tampilkan hasil perubahan
    end
```

## Rincian menurut lapisan

### 1. Frontend

- [App utama](../FE/js/main.js) memeriksa sesi saat aplikasi dimulai dan meneruskan pengguna aktif ketika router merender halaman.
- [Router](../FE/js/router.js) memetakan `#/profil` ke [halaman Profil](../FE/js/pages/profil.js); [route guard](../FE/js/lib/route-guard.js) hanya merendernya untuk pengguna yang sudah login.
- Halaman menampilkan nama, NIM, organisasi, peran, WhatsApp, dan password tersamarkan. Tombol edit membuka modal, bukan mengubah data langsung.
- Untuk nama dan WhatsApp, halaman mengirim nilai baru melalui service, lalu memperbarui tampilan setelah respons berhasil.
- Untuk password, FE memeriksa field wajib, panjang minimal, kecocokan konfirmasi, dan bahwa password baru berbeda dari password lama. Setelah pre-check berhasil, pengguna mengonfirmasi perubahan.

### 2. Service dan API

[Auth service FE](../FE/js/services/auth.js) menyediakan fungsi `ubahNama`, `ubahWhatsapp`, `cekPassword`, dan `ubahPassword`. Request berjalan melalui [API client](../FE/js/services/client.js), yang menyertakan token sesi pada request terautentikasi.

Backend menerima request melalui rute akun di [routes.php](../BE/src/routes.php):

- `POST /api/ubah-nama`
- `POST /api/ubah-whatsapp`
- `POST /api/cek-password`
- `POST /api/ubah-password`

Keempatnya memerlukan sesi pengguna. Backend mengambil identitas pemilik akun dari sesi, bukan mempercayai NIM yang dikirim dari form.

### 3. Backend dan database

[Handler akun](../BE/src/handlers/akun.php) memvalidasi input dan memeriksa sesi. Perubahan nama dan WhatsApp memperbarui baris pengguna yang sedang login, kemudian memuat ulang data akun dan menerbitkan sesi/token baru.

Pengecekan password lama dilakukan sebelum pengguna mengonfirmasi perubahan. Pada penyimpanan akhir, handler memanggil `sp_ubah_password`. Fungsi database memverifikasi password lama lagi, menolak password baru yang terlalu pendek atau sama dengan password lama, lalu menyimpan hash password baru. Password tidak disimpan sebagai teks biasa. Definisi fungsi berada di [skema database](../BE/database/01_skema_final.sql).

## Aturan dan penanganan hasil

- Nama wajib diisi; backend membatasi panjangnya maksimal 100 karakter.
- Nomor WhatsApp divalidasi format dan panjangnya di backend; FE juga mencegah nilai kosong, terlalu pendek, atau sama dengan nomor sebelumnya.
- Password baru minimal 8 karakter, harus cocok dengan konfirmasi, dan tidak boleh sama dengan password lama.
- Password lama diverifikasi sebelum perubahan; password salah menghasilkan galat validasi, bukan perubahan sukses.
- Jika akun atau sesi sudah tidak valid, backend mengembalikan galat autentikasi dan FE tidak seharusnya menampilkan perubahan sebagai berhasil.
- Nama dan WhatsApp adalah data profil global pemilik akun; peran/keanggotaan organisasi bukan field yang dapat diedit dari halaman ini.

## Demo dan narasi singkat

1. Tampilkan profil dan jelaskan data mana yang hanya informasi, seperti NIM dan peran.
2. Demo ubah nama atau nomor WhatsApp, lalu tunjukkan nilai yang diperbarui.
3. Jika ingin menunjukkan perubahan password, demonstrasikan validasi password lama dan konfirmasi sebelum simpan.

**Contoh narasi:** “Profil mengambil identitas pengguna dari sesi yang aktif. Saat nama atau WhatsApp diubah, halaman mengirim perubahan ke API dan backend memperbarui akun tersebut. Untuk password, backend memverifikasi password lama dan menyimpan password baru dalam bentuk hash.”

## Berkas sumber

- [Halaman Profil](../FE/js/pages/profil.js)
- [Auth service FE](../FE/js/services/auth.js)
- [Session FE](../FE/js/state/session.js)
- [API client FE](../FE/js/services/client.js)
- [App utama](../FE/js/main.js)
- [Route guard](../FE/js/lib/route-guard.js)
- [Rute API](../BE/src/routes.php)
- [Handler akun](../BE/src/handlers/akun.php)
- [Auth backend](../BE/src/auth.php)
- [Skema dan fungsi database](../BE/database/01_skema_final.sql)
