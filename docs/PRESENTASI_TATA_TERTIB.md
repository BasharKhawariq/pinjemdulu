# Panduan Presentasi: Tata Tertib

## Tujuan fitur

Halaman Tata Tertib membantu pengguna memahami aturan sebelum mengajukan peminjaman, menggunakan barang, dan mengembalikannya. Fitur ini adalah halaman informasi, bukan proses transaksi peminjaman.

## Batas cakupan

- **Termasuk:** menampilkan pengantar dan bagian-bagian tata tertib; tombol daftar isi menggulir ke bagian yang dipilih.
- **Tidak termasuk:** mengajukan atau menyetujui peminjaman, menyimpan perubahan, atau mengambil data melalui API.
- Pengguna harus sudah login agar dapat membuka halaman ini.

## Alur end-to-end

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant User as "Pengguna"
    participant Router as "Frontend Router"
    participant Guard as "Route Guard"
    participant Page as "Halaman Tata Tertib"
    participant Data as "Data Statis"

    User->>Router: Buka #/tata-tertib
    Router->>Guard: Periksa rute dan sesi
    alt Belum login
        Guard-->>Router: Arahkan ke #/login
        Router-->>User: Tampilkan halaman login
    else Sudah login
        Guard-->>Router: Pilih route tata-tertib
        Router->>Page: Render halaman
        Page->>Data: Baca judul dan bagian aturan
        Data-->>Page: Kembalikan konten statis
        Page-->>User: Tampilkan pengantar, daftar isi, dan aturan
        User->>Page: Pilih bagian pada daftar isi
        Page-->>User: Gulir ke bagian yang dipilih
    end
```

### Langkah teknis

1. Pengguna memilih menu Tata Tertib. Rute `#/tata-tertib` didaftarkan di [router](../FE/js/router.js), [route guard](../FE/js/lib/route-guard.js), dan [navigasi](../FE/js/lib/navigation.js).
2. Route guard memastikan pengguna sudah login. Jika belum, pengguna diarahkan ke halaman login.
3. [Halaman](../FE/js/pages/tata-tertib.js) membaca objek `TATA_TERTIB` dari [data tata tertib](../FE/js/data/tata-tertib.js), lalu menyusun judul, pengantar, daftar isi, dan bagian aturan.
4. Konten aturan dirender di frontend. Saat tombol daftar isi diklik, halaman menggulir ke bagian terkait; tombol digunakan agar hash URL SPA tidak berubah.

## Frontend, backend, dan database

| Lapisan | Peran pada fitur |
|---|---|
| FE: `pages/tata-tertib.js` | Merender konten dan menangani klik daftar isi. |
| FE: `data/tata-tertib.js` | Sumber teks aturan; ini data statis yang diimpor langsung oleh halaman. |
| Router, route guard, navigasi | Menghubungkan menu dan rute serta memastikan pengguna sudah login. |
| BE | Tidak ada endpoint khusus untuk membaca atau mengubah Tata Tertib. |
| DB | Tidak ada tabel atau query khusus untuk halaman ini. |

Artinya, untuk fitur ini alurnya berhenti di frontend. Mengubah isi aturan berarti mengubah data statis di `FE/js/data/tata-tertib.js`, bukan mengubah data melalui aplikasi.

## Isi dan aturan yang perlu diketahui

Data saat ini memiliki empat bagian:

1. Ketentuan Pengajuan Peminjaman.
2. Ketentuan Penggunaan Barang.
3. Ketentuan Pengembalian.
4. Ketentuan Keterlambatan.

**Catatan sebelum presentasi:** komentar di file data menyatakan bagian D tentang keterlambatan masih berupa draf. Konfirmasikan isi tersebut dengan tim sebelum menyebutnya sebagai aturan final.

## Demo dan narasi singkat

1. Login, lalu buka menu Tata Tertib.
2. Tunjukkan pengantar dan daftar isi.
3. Klik salah satu bagian; tunjukkan halaman bergulir ke aturan tersebut.
4. Jelaskan bahwa konten membantu menyamakan pemahaman pengguna, sementara pengajuan dan persetujuan peminjaman berlangsung di fitur lain.

**Contoh narasi:** “Tata Tertib adalah halaman informasi yang menjelaskan aturan dari pengajuan sampai pengembalian. Pengguna dapat memilih bagian dari daftar isi untuk langsung membaca aturan yang diperlukan. Kontennya bersifat statis dan tidak membuat transaksi peminjaman.”

## Berkas sumber

- [Halaman Tata Tertib](../FE/js/pages/tata-tertib.js)
- [Data Tata Tertib](../FE/js/data/tata-tertib.js)
- [Router](../FE/js/router.js)
- [Route guard](../FE/js/lib/route-guard.js)
- [Navigasi](../FE/js/lib/navigation.js)
- [Tes Tata Tertib](../FE/tests/tata-tertib.test.js)
