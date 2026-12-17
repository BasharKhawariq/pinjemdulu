# PENJELASAN FASE 1 — PONDASI FRONTEND (FE) — VERSI MENDETAIL (Baris per Baris)

> **Dokumen ini adalah versi MENDETAIL dari [PENJELASAN_FASE_1_PONDASI_FE.md](PENJELASAN_FASE_1_PONDASI_FE.md).**
> Tujuannya: **mendampingi file aslinya**. Buka file `.js`/`.html` di kiri editor, buka dokumen ini di kanan. Semua **nomor baris (L…)** di sini mengacu pada **isi file saat ini** (dicek ulang), supaya pembaca bisa menunjuk baris yang sama persis.
>
> Nomor baris merujuk ke kondisi file saat dokumen ini dibuat. Bila file diedit, nomor bisa bergeser sedikit — patokannya tetap **nama fungsi/identifier**, bukan hanya angka.

---

## 0. Cara Memakai Dokumen Ini (Side-by-Side)

**Ini bagian apa.** Panduan teknis membaca: bagaimana menaruh file dan dokumen berdampingan.

**Fungsinya buat apa.** Agar presentasi/penjelasan menjadi sinkron: menunjuk baris kode di kiri, membaca narasinya di kanan.

**Cara kerjanya.**
1. Buka file target (mis. `FE/js/main.js`) di panel kiri.
2. Buka dokumen ini di panel kanan, gulir ke bagian bernama sama.
3. Setiap bagian diawali **"Kartu File"** (path + jumlah baris + peran) dan **"Peta Bagian"** (tabel rentang baris).
4. Telusuri **"Telusur Baris"**: setiap entri menyebut rentang `L…–L…` disertai penjelasan.
5. Tiap file ditutup **"Kartu 7 Pertanyaan"** (ringkasan untuk diucapkan).

**Urutan baca (samai urutan muat aplikasi, dari "awal" ke "akhir").**

| # | File | Baris | Peran singkat |
| :--- | :--- | :--- | :--- |
| 1 | [`index.html`](../FE/index.html) | 51 | Shell statis + titik pasang |
| 2 | [`env.js`](../FE/env.js) | 9 | Nilai konfigurasi runtime |
| 3 | [`js/config.js`](../FE/js/config.js) | 44 | Pembaca konfigurasi (browser & Node) |
| 4 | [`js/lib/constants.js`](../FE/js/lib/constants.js) | 221 | Kamus enum/status |
| 5 | [`js/lib/navigation.js`](../FE/js/lib/navigation.js) | 385 | Menu, judul, hak akses |
| 6 | [`js/ui/html.js`](../FE/js/ui/html.js) | 83 | Template aman (anti-XSS) |
| 7 | [`js/state/store.js`](../FE/js/state/store.js) | 216 | Pembungkus storage + fallback memori |
| 8 | [`js/state/session.js`](../FE/js/state/session.js) | 162 | Sesi & token (hybrid multi-tab) |
| 9 | [`js/services/client.js`](../FE/js/services/client.js) | 184 | Klien HTTP tunggal |
| 10 | [`js/lib/route-guard.js`](../FE/js/lib/route-guard.js) | 158 | Aturan akses (murni) |
| 11 | [`js/router.js`](../FE/js/router.js) | 187 | Hash router |
| 12 | [`js/main.js`](../FE/js/main.js) | 725 | Orkestrator shell (entry point) |

> **Catatan cakupan.** Yang dibahas adalah file pondasi Fase 1. File lain yang *dipanggil* oleh pondasi tapi materi fase lain — mis. [`js/state/keranjang.js`](../FE/js/state/keranjang.js), [`js/ui/sidebar.js`](../FE/js/ui/sidebar.js), [`js/ui/navbar.js`](../FE/js/ui/navbar.js), [`js/services/auth.js`](../FE/js/services/auth.js), dan `js/pages/*` — hanya disebut sebagai "pihak yang memakai pondasi", bukan dianalisis isinya di sini.

---

## 1. `index.html` — Shell Statis (51 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/index.html` |
| Jumlah baris | 51 |
| Peran | Satu-satunya dokumen HTML; rangka kosong berisi titik pasang |
| Bergantung pada | `env.js`, `vendor/lottie.min.js`, `js/main.js`, `css/tokens.css`, `css/app.css` |
| Dipakai oleh | Browser (dokumen pertama yang dimuat) |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L1–7 | Deklarasi dokumen + meta |
| L9–18 | Favicon, font Poppins, stylesheet |
| L20–27 | `<body>` + skip link aksesibilitas |
| L29–37 | Shell: sidebar + konten + navbar + `<main id="app">` + footer |
| L39–40 | Container drawer (mobile) |
| L42–49 | Tiga `<script>`: `env.js` → `lottie` → `main.js` |

**Telusur Baris**

- **L1–7 — Deklarasi dokumen dan metadata.** Bagian line 1 sampai 7 memakai syntax `<!DOCTYPE html>` yang berfungsi menandai dokumen sebagai HTML5 agar browser masuk ke mode standar (bukan "quirks mode"), disusul `<html lang="id">` yang berfungsi menetapkan bahasa dokumen (dipakai pembaca layar dan mesin terjemah). Baris 4–6 mengisi `<head>` dengan `<meta charset="UTF-8" />` (penetapan pengodean karakter agar teks Indonesia/emoji tidak rusak), `<meta name="viewport" content="width=device-width, initial-scale=1.0" />` (agar lebar tata letak mengikuti lebar perangkat — prasyarat kelas responsif `sm:` yang dipakai shell), dan `<meta name="description" ...>` (ringkasan singkat untuk mesin pencari/tautan yang dibagikan). Baris 7 `<title>PinjemDulu - Inventaris OKI Kampus</title>` adalah judul tab yang bersifat sementara: nantinya akan ditimpa `renderShell()` di `main.js` (bagian 12, L399–400) lewat `document.title = \`${title} | PinjemDulu ...\``. Mekanismenya: dokumen dimuat sekali, judul awal tampil sepersekian detik lalu digantikan JavaScript.
- **L9–18 — Aset tampilan.** Baris 9 `<link rel="icon" ... href="assets/favicon.ico" />` berfungsi memasang ikon tab. Baris 12–13 memakai `<link rel="preconnect" ...>` menuju `fonts.googleapis.com` dan `fonts.gstatic.com`; syntax ini berfungsi membuka koneksi (DNS/TLS) lebih awal ke server font sehingga teks muncul lebih cepat — ini optimasi performa yang nantinya membuat rendering shell terasa instan. Baris 14 memuat keluarga font Poppins dengan daftar bobot 300 sampai 800. Baris 17–18 memuat dua lembar gaya lokal: `css/tokens.css` (variabel desain CSS, mis. warna/tema) dan `css/app.css` (hasil build Tailwind yang sudah jadi). Mekanismenya: browser mengunduh CSS di `<head>` sebelum menggambar konten, sehingga kelas seperti `bg-zinc-50` pada shell sudah punya definisi saat dipakai.
- **L20–27 — Body dan skip link aksesibilitas.** Baris 20 `<body class="bg-background text-foreground antialiased">` berfungsi menetapkan warna dasar halaman lewat kelas Tailwind (`antialiased` menghaluskan tepi huruf). Baris 22–27 memasang tautan `<a href="#app" class="sr-only focus:not-sr-only focus:fixed focus:top-4 ...">Lewati ke konten utama</a>`: secara default tersembunyi (`sr-only`), tetapi muncul saat menerima fokus keyboard (`focus:not-sr-only`), dan sasarannya adalah `#app`. Fungsinya murni aksesibilitas — pengguna keyboard/pembaca layar dapat melompati seluruh menu dan langsung ke isi. Mekanismenya: saat tautan di-Tab lalu di-Enter, browser menggulir dan memberi fokus ke elemen ber-id `app` (yang di L34 diberi `tabindex="-1"` supaya memang bisa difokus).
- **L29–37 — Shell utama (kerangka yang terlihat).** Baris 30 `<div id="shell-root" class="flex min-h-screen w-full bg-zinc-50 text-zinc-900">` adalah pembungkus flex setinggi minimal satu layar. Di dalamnya terpasang tujuh titik pasang:
  - **L31** `<div id="sidebar-container"></div>` — **titik pasang sidebar**; kosong di HTML, dan nantinya diisi `renderSidebar()` oleh `main.js` (`sidebarContainer.innerHTML = ...`, L402–414).
  - **L32** `<div id="content-container" class="flex min-w-0 flex-1 flex-col">` — kolom kanan yang menampung navbar + konten + footer; `flex-1` membuatnya mengisi sisa lebar, `min-w-0` mencegah konten lebar mendorong tata letak. Kelas ini juga ditimpa `renderShell()` saat mode login (L389, L396).
  - **L33** `<div id="navbar-container" class="sticky top-0 z-50"></div>` — **titik pasang navbar**; `sticky top-0 z-50` berfungsi menempelkan navbar di tepi atas sekaligus menahannya di atas elemen lain saat menggulir (inilah mengapa `setupModalScrollLock` menghindari `body` fixed).
  - **L34** `<main id="app" class="min-w-0 flex-1 p-4 sm:p-7" tabindex="-1"></main>` — **titik pasang isi halaman**, elemen terpenting: setiap modul `pages/*` dirender ke sini (`appRoot.innerHTML = targetModule.render(pageCtx)` di `router.js` L174). Kelas `p-4 sm:p-7` memberi padding responsif, sehingga halaman di dalamnya **tidak boleh** menambah padding sendiri (aturan "tanpa padding ganda"). `tabindex="-1"` membuat elemen dapat difokus secara programatik — dipakai skip link di L22 dan `playPageEnter()`.
  - **L35** `<div id="footer-container"></div>` — titik pasang footer (`footerContainer.innerHTML = renderFooter()`).
- **L39–40 — Drawer mobile.** `<div id="drawer-container"></div>` (L40) adalah wadah navigasi untuk layar kecil, di luar `#shell-root` agar bisa melayang menutupi layar. Nantinya diisi `renderMobileDrawer()` dan dibuka/ditutup lewat aksi `open-drawer`/`close-drawer` yang ditangani event delegation di `main.js` (L597–604).
- **L42–49 — Urutan pemuatan script (krusial).** Urutan tiga blok `<script>` di sini menentukan aplikasi berjalan benar:
  - **L43** `<script src="env.js"></script>` — **wajib pertama**. Karena ini skrip klasik (bukan `type="module"`), ia dieksekusi sinkron lebih dulu sehingga `window.__ENV__` sudah terisi sebelum modul apa pun dimuat. Fungsinya memasok alamat API & flag mock ke `config.js`.
  - **L46** `<script src="vendor/lottie.min.js"></script>` — memuat player animasi Lottie (`window.lottie`) yang nanti dipakai `setupLottieLoading()` di `main.js` (L229–300).
  - **L49** `<script type="module" src="js/main.js"></script>` — **entry point ES Module**. Atribut `type="module"` membuat skrip otomatis "defer" (dievaluasi setelah dokumen selesai di-parse) dan mengaktifkan `import`/`export`. Mekanismenya: setelah DOM siap, `main.js` menjalankan `initApp()` yang mengisi seluruh container di atas.

**Rujukan silang.** Ketujuh titik pasang L30–40 dicari `main.js` dengan `document.getElementById(...)` pada L304–310 (dan `if (!mainEl) return;` di L312). Kelas shell L30/L32/L34 juga ditimpa `renderShell()` (L388–397) ketika berpindah mode login vs aplikasi. Kelas `p-4 sm:p-7` (L34) adalah alasan aturan "halaman tidak menambah padding".

**Kartu 7 Pertanyaan**

1. **Bagian apa** — shell statis aplikasi.
2. **Fungsi** — menyediakan 7 titik pasang + urutan pemuatan aset.
3. **Cara kerja** — dimuat sekali oleh browser; JS mengisi container.
4. **Cara pakai** — tak dipanggil langsung; jaga urutan `env.js` sebelum `main.js`.
5. **Alur** — dokumen dimuat → `env.js` → `lottie` → `main.js` (module).
6. **Kaitan** — semua container di sini dipakai `main.js`/`router.js`.
7. **Mengapa** — aplikasi vanilla butuh rangka HTML statis; `tabindex="-1"` + skip link demi aksesibilitas.

---

## 2. `env.js` — Konfigurasi Runtime (9 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/env.js` |
| Jumlah baris | 9 |
| Peran | Menyediakan `window.__ENV__` (diisi manual saat deploy) |
| Bergantung pada | — (skrip klasik, bukan module) |
| Dipakai oleh | `js/config.js` |

**Telusur Baris**

- **L1 — Menempelkan objek konfigurasi ke `window`.** Baris ini memakai syntax `window.__ENV__ = {` yang berfungsi membuat variabel global `window.__ENV__`. Karena file ini dimuat sebagai skrip **klasik** (dipanggil di `index.html` L43 tanpa `type="module"`), ia dieksekusi sinkron sebelum skrip module apa pun, sehingga ketika `js/config.js` nanti membaca `window.__ENV__`, nilainya sudah ada. Mekanismenya: `window` adalah objek global peramban; menempelkan objek ke sini adalah cara paling sederhana "menitipkan" konfigurasi lintas file tanpa `import`.
- **L3 — `API_BASE_URL` (alamat backend).** Baris `API_BASE_URL: 'https://pinjemdulu.cloud'` berfungsi mendeklarasikan alamat basis backend yang akan disambung FE. Nilai ini nantinya dibaca `config.js` (L9–10) dan diteruskan ke `client.js` (`getApiBaseUrl`, L59–61) sebagai awalan setiap URL `/api/...`. Komentar di ujung baris (`//jangan diubah ke localhost:8000 pls`) adalah pengingat operasional: di produksi biarkan menunjuk domain asli, bukan localhost.
- **L8 — `ENABLE_MOCK` (saklar mode simulasi).** Baris `ENABLE_MOCK: false` berfungsi menentukan apakah FE memakai API nyata atau data mock lokal. Nilai `false` = pakai API nyata (default integrasi); `true` = mode simulasi tanpa backend. Flag ini nantinya dibaca `config.js` (`resolveEnableMock`) lalu dipakai `client.js` (`isMockEnabled`) dan `navigation.js` (menghitung badge dari data mock). Mekanismenya: satu boolean mengubah sumber data di banyak tempat sekaligus.
- **L9 — Penutup objek.** Baris `};` menutup literal objek sekaligus mengakhiri pernyataan penugasan ke `window.__ENV__`. Setelah baris ini dieksekusi, `window.__ENV__` resmi tersedia untuk seluruh modul aplikasi.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — sumber nilai konfigurasi (data, bukan logika).
2. **Fungsi** — memberi tahu FE ke backend mana harus bicara & apakah pakai mock.
3. **Cara kerja** — diset di `window` sebelum modul; dibaca `config.js`.
4. **Cara pakai** — ubah dua nilai ini untuk berpindah target (prod / dev / mock).
5. **Alur** — halaman buka → `env.js` mengisi `window.__ENV__`.
6. **Kaitan** — dibaca `js/config.js`; hasilnya dipakai `services/client.js`.
7. **Mengapa** — dipisah dari logika agar konfigurasi dapat berbeda per lingkungan tanpa mengubah kode.

---

## 3. `js/config.js` — Pembaca Konfigurasi (44 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/config.js` |
| Jumlah baris | 44 |
| Peran | Menormalkan konfigurasi untuk **browser** dan **Node** (test runner) |
| Bergantung pada | `window.__ENV__`, `process.env` |
| Dipakai oleh | `js/services/client.js` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L1–4 | Komentar kepala |
| L6 | Deteksi lingkungan (`isBrowser`) |
| L8–16 | `resolveApiBaseUrl()` |
| L18–39 | `resolveEnableMock()` |
| L41–44 | Ekspor `ENV` |

**Telusur Baris**

- **L6 — Deteksi lingkungan (`isBrowser`).** Baris `const isBrowser = typeof window !== 'undefined';` berfungsi menandai apakah kode sedang berjalan di browser atau di Node.js. Syntax `typeof window` dipakai (bukan `window` langsung) karena menyebut identifier yang belum ada akan melempar `ReferenceError`, sedangkan `typeof` aman. Nilai `isBrowser` ini nantinya menjadi cabang utama di dua resolver di bawah.
- **L8–16 — `resolveApiBaseUrl()` (memilih alamat backend).** Fungsi ini berjenjang memakai syntax `if` berturut-turut: **L9–10** bila `isBrowser` dan `window.__ENV__?.API_BASE_URL` bertipe string → kembalikan nilai itu (jalur produksi, dari `env.js`); **L12–13** bila bukan browser tetapi `process.env.API_BASE_URL` ada → pakai itu (jalur Node/test runner); **L15** bila dua-duanya tidak ada → fallback `'http://localhost:8000'`. Operator `?.` (opsional chaining) mencegah error bila `window.__ENV__` belum diisi. Mekanismenya: fungsi dipanggil sekali saat modul dimuat, hasilnya disimpan di `ENV.API_BASE_URL`.
- **L18–39 — `resolveEnableMock()` (memutuskan mode mock).** Fungsi ini memakai percabangan yang lebih hati-hati karena nilai bisa datang dalam beberapa tipe. **L20–25** (browser): bila `window.__ENV__.ENABLE_MOCK` bertipe boolean → pakai langsung; bila bertipe string → dianggap `true` hanya jika `toLowerCase() === 'true'`; selain itu **`false`** (default browser = pakai API nyata). **L28–35** (Node): membaca `process.env.ENABLE_MOCK` lalu `NEXT_PUBLIC_USE_MOCK`, masing-masing dibandingkan `=== 'true'`. **L38** fallback Node = **`true`**, supaya unit test tidak menembak jaringan sungguhan. Mekanismenya: tipe input dinormalkan agar konfigurasi bisa ditulis sebagai boolean atau string tanpa membingungkan pemanggil.
- **L41–44 — `export const ENV` (nilai final).** Blok ini memakai syntax `export const ENV = { ... }` yang berfungsi mengekspor satu objek `{ API_BASE_URL, ENABLE_MOCK }` ke modul lain. Kedua resolver dipanggil **di sini dan hanya sekali** saat modul dimuat, sehingga nilai konsisten sepanjang umur aplikasi. Nantinya `client.js` mengimpor `ENV` ini (L6) untuk `getApiBaseUrl()` dan `isMockEnabled()`.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — penerjemah konfigurasi mentah → nilai siap pakai.
2. **Fungsi** — satu-satunya tempat yang tahu cara membaca `__ENV__`/`process.env`.
3. **Cara kerja** — deteksi browser vs Node lalu pilih sumber nilainya.
4. **Cara pakai** — `import { ENV } from '../config.js';`
5. **Alur** — modul dimuat → dua resolver dijalankan → `ENV` siap.
6. **Kaitan** — dikonsumsi `services/client.js` (`getApiBaseUrl`, `isMockEnabled`).
7. **Mengapa** — membuat konfigurasi **test-able tanpa DOM**.

---

## 4. `js/lib/constants.js` — Kamus Enum & Status (221 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/lib/constants.js` |
| Jumlah baris | 221 |
| Peran | Satu sumber kebenaran istilah (peran, status, kondisi, akun) |
| Bergantung pada | — (modul murni) |
| Dipakai oleh | `lib/route-guard.js`, `lib/navigation.js`, `pages/*` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L1–4 | `ROLES` |
| L15–23 | `STATUS_PEMINJAMAN` (nilai API snake_case) |
| L29–37 | `LABEL_STATUS_PEMINJAMAN` (label per konteks) |
| L44–46 | `_STATUS_KEY_BY_VALUE` (map terbalik) |
| L52–60 | `LABEL_UMUM` |
| L75–97 | `getStatusLabel(status, konteks)` |
| L103–111 | `STATUS_PEMINJAMAN_VARIANT` (warna badge) |
| L113 | `BADGE_VARIANT_DEFAULT` |
| L125–131 | `STATUS_MENAHAN_BARANG` |
| L133–149 | `STATUS_PEMINJAMAN_ALIAS` |
| L156–160 | `normalizeStatusPeminjaman()` |
| L166–169 | `KONDISI_BARANG` |
| L175–178 | `LABEL_KONDISI` |
| L180–183 | `STATUS_AKUN` |
| L185–195 | `STATUS_REQUEST_PJ` + variant |
| L197–198 | `MAKS_DURASI_HARI`, `MAKS_HARI_KE_DEPAN` |
| L200–219 | `NAV_PEMINJAM`, `NAV_PJ` |
| L221 | `AUTH_STORAGE_KEY` |

**Telusur Baris**

- **L1–4 — `ROLES` (kamus peran).** Blok `export const ROLES = { PEMINJAM: 'peminjam', PENANGGUNG_JAWAB: 'penanggung_jawab' };` berfungsi menjadi satu-satunya sumber nama peran. Semua keputusan izin (route-guard, navigation) membandingkan terhadap konstanta ini, bukan menulis string `'peminjam'` mentah. Mekanismenya: kalau kelak nama peran di backend berubah, cukup ubah satu baris di sini.
- **L15–23 — `STATUS_PEMINJAMAN` (nilai status sesuai kontrak API).** Blok ini memetakan **kunci internal** (`DIAJUKAN`, `DISETUJUI`, …) ke **nilai API snake_case** (`menunggu_persetujuan`, `disetujui`, `ditolak`, `sedang_dipinjam`, `menunggu_pengembalian`, `selesai`, `terlambat`). Syntax `{ KUNCI: 'nilai' }` sengaja dipertahankan agar kode lain tetap menulis `STATUS_PEMINJAMAN.DIAJUKAN` (tidak rusak), sementara isi yang dikirim/diterima dari API mengikuti kontrak. Komentar L9–13 menjelaskan keputusan desain ini. Nantinya nilai ini dipakai `route-guard`, `navigation`, dan semua halaman.
- **L29–37 — `LABEL_STATUS_PEMINJAMAN` (teks tampilan).** Blok ini memetakan tiap kunci status ke label Bahasa Indonesia yang benar-benar tampil (mis. `Dipinjam`, `Menunggu`, `Dikembalikan`). Fungsinya memisahkan **kode** (dipakai logika) dari **teks** (dipakai UI). Komentar L25–28 menegaskan label bisa berbeda menurut konteks — karena itu ada `getStatusLabel()` di bawah.
- **L44–46 — `_STATUS_KEY_BY_VALUE` (peta terbalik).** Baris ini memakai `Object.fromEntries(Object.entries(STATUS_PEMINJAMAN).map(([k, v]) => [v, k]))` yang berfungsi membalik peta menjadi `nilai API → kunci internal` (mis. `'selesai' → 'DIKEMBALIKAN'`). Ia dibungkus `Object.freeze` agar tidak bisa diubah. Nantinya `getStatusLabel` memakai peta ini untuk mencari label dari status mentah.
- **L52–60 — `LABEL_UMUM` (label cadangan).** Objek ini memetakan **nilai API** (`[STATUS_PEMINJAMAN.DIAJUKAN]: 'Menunggu Persetujuan'`, dst.) ke label umum. Fungsinya: bila status tampil di luar tab konteksnya (mis. kartu ringkasan), tetap ada teks human-readable. Mekanismenya: kunci dihitung dengan computed property `[STATUS_PEMINJAMAN.X]` supaya konsisten dengan sumbernya.
- **L75–97 — `getStatusLabel(status, konteks)`.** Fungsi ini berfungsi menerjemahkan status mentah menjadi label tampil. Alurnya: **L76** bila bukan string → kembalikan apa adanya; **L77–78** cari `key = _STATUS_KEY_BY_VALUE[status]`, bila tak dikenal kembalikan status mentah (tidak melempar error); **L81–93** bila `konteks === 'peminjaman'` dan kuncinya salah satu dari DIAJUKAN/DISETUJUI/DITOLAK/DIPINJAM → pakai `LABEL_STATUS_PEMINJAMAN[key]`; bila `konteks === 'pengembalian'` dan kuncinya MENUNGGU_KONFIRMASI_PENGEMBALIAN/DIKEMBALIKAN/TERLAMBAT → idem; **L96** jika tak ada label spesifik, ambil dari `LABEL_UMUM`, dan sebagai jalan terakhir status mentah. Nantinya halaman pengajuan memanggil fungsi ini agar label status "Menunggu" berbeda arti di tab Peminjaman vs Pengembalian.
- **L103–111 — `STATUS_PEMINJAMAN_VARIANT` (warna badge).** Objek ini memetakan nilai status ke salah satu variant visual `info/success/danger/warning` (mis. `disetujui → 'success'`, `ditolak → 'danger'`). Fungsinya memberi tahu komponen badge/chip warna mana yang dipakai tanpa logika warna tersebar di UI. `BADGE_VARIANT_DEFAULT` (L113) adalah nilai untuk status tak dikenal.
- **L125–131 — `STATUS_MENAHAN_BARANG` (status yang mengunci barang).** Array ini memuat status yang "menahan" barang sehingga ikut hitung kuota ketersediaan: DIAJUKAN, DISETUJUI, DIPINJAM, MENUNGGU_KONFIRMASI_PENGEMBALIAN, TERLAMBAT. Yang **tidak** menahan: DITOLAK dan DIKEMBALIKAN (selesai). Komentar L118–123 mengutip kontrak API sebagai dasar. Nantinya dipakai logika ketersediaan/kuota di halaman katalog.
- **L133–149 — `STATUS_PEMINJAMAN_ALIAS` (kamus normalisasi).** Objek `Object.freeze({...})` ini memetakan banyak penulisan bebas (`diajukan`, `menunggu persetujuan`, `dipinjam`, `sedang_dipinjam`, `menunggu`, `selesai`, `dikembalikan`, …) ke nilai enum kanonik. Fungsinya menyerap perbedaan sumber data (API vs mock vs input manual) sehingga status apa pun dikenali sebagai satu nilai baku.
- **L156–160 — `normalizeStatusPeminjaman(status)`.** Fungsi ini berfungsi mengubah string status apa pun menjadi nilai enum: **L157** bila bukan string → `''`; **L158** `status.trim().toLowerCase()`; **L159** cari di `STATUS_PEMINJAMAN_ALIAS`, bila tak ada kembalikan string yang sudah dirapikan itu. Mekanismenya: normalisasi + lookup, tanpa melempar error, sehingga aman dipakai pada data mentah dari mana pun.
- **L166–178 — Kondisi barang.** `KONDISI_BARANG` (L166–169) mendefinisikan enum `baik`/`rusak`; `LABEL_KONDISI` (L175–178) memetakan keduanya ke label tampil `'Baik'`/`'Rusak'`. Fungsinya sama seperti status: komponen tidak menulis string literal kondisi.
- **L180–195 — Status akun & request PJ.** `STATUS_AKUN` (L180–183) berisi `aktif`/`nonaktif` (dipakai untuk memblokir akun yang dinonaktifkan). `STATUS_REQUEST_PJ` (L185–189) berisi `menunggu`/`disetujui`/`ditolak`, dan `STATUS_REQUEST_PJ_VARIANT` (L191–195) memetakannya ke warna badge (`warning`/`success`/`danger`).
- **L197–198 — Batas durasi.** `MAKS_DURASI_HARI` dan `MAKS_HARI_KE_DEPAN` bernilai `null`. Fungsinya: menyatakan bahwa batas durasi/hari pengajuan **tidak** ditetapkan di FE melainkan dikelola backend, sehingga FE tidak perlu memvalidasi angka-angka itu sendiri.
- **L200–219 — Daftar menu ringkas.** `NAV_PEMINJAM` (L200–209) dan `NAV_PJ` (L211–219) berbentuk array `{ title, href }`. Ini versi ringkas/legacy; menu **aktual** yang dirender sidebar ada di `lib/navigation.js` (bagian 5). Keduanya disimpan sebagai dokumentasi bentuk menu per peran.
- **L221 — `AUTH_STORAGE_KEY`.** Baris `export const AUTH_STORAGE_KEY = 'pinjam-dulu-user';` menyediakan kunci penyimpanan identitas legacy. Fungsinya menjaga kompatibilitas kode lama yang membaca kunci ini; penyimpanan sesi modern memakai `state/session.js` dengan kunci `pd:v1:session`.

**Rujukan silang.** `NAV_PEMINJAM`/`NAV_PJ` (L200–219) adalah versi ringkas; menu **aktual** yang dipakai sidebar ada di `lib/navigation.js` (bagian 5). `route-guard.js` memakai `ROLES` (L1).

**Kartu 7 Pertanyaan**

1. **Bagian apa** — kamus istilah bersama.
2. **Fungsi** — mencegah string literal tersebar & salah ketik.
3. **Cara kerja** — konstanta + sedikit fungsi pemetaan murni.
4. **Cara pakai** — `import { STATUS_PEMINJAMAN, getStatusLabel } from '../lib/constants.js';`
5. **Alur** — nilai datang (dari API) → dinormalisasi → dipetakan ke label/warna.
6. **Kaitan** — dipakai route-guard, navigation, dan semua halaman.
7. **Mengapa** — kontrak API bisa berubah; dengan satu sumber, perubahan cukup di satu file.

---

## 5. `js/lib/navigation.js` — Menu, Judul, Hak Akses (385 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/lib/navigation.js` |
| Jumlah baris | 385 |
| Peran | Definisi menu sidebar (per peran), judul halaman, jumlah badge, hak akses |
| Bergantung pada | `lib/constants.js`, `data/peminjaman.js`, `data/request-pj.js`, `services/client.js` |
| Dipakai oleh | `ui/sidebar.js`, `ui/navbar.js`, `main.js` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L1–4 | Import |
| L6–31 | `liveBadgeCounts` + set/reset |
| L37–79 | Notifikasi "sudah dibaca" (localStorage) |
| L91–94 | `ROLE_LABEL` |
| L96–120 | Item anak "Pengajuan Saya" |
| L122–148 | Item anak "Pengelolaan" |
| L153–185 | `NAV_PEMINJAM` (menu lengkap peminjam) |
| L191–230 | `NAV_PENANGGUNG_JAWAB` (menu PJ) |
| L237–255 | `withBadges()` |
| L263–298 | `getNavForRole(role)` |
| L306–320 | `isActivePath()` |
| L327–349 | `getPageTitle(hash)` |
| L356–365 | `getInitials()` |
| L373–385 | `canAccess()` |

**Telusur Baris**

- **L6–31 — Badge "langsung" dari API.** Baris 6–13 mendeklarasikan `liveBadgeCounts`, sebuah objek yang memetakan **key menu** (mis. `'nav-kelola-peminjaman'`) ke angka notifikasi yang **diambil dari API** (bukan mock). `setLiveBadgeCounts(counts)` (L15–20) berfungsi menimpa nilai ini dengan `{ ...liveBadgeCounts, ...counts }` lalu memancarkan event `CustomEvent('pd:notifications-changed')` agar sidebar render ulang. `resetLiveBadgeCounts()` (L22–31) mengembalikan semua ke `0`, dipanggil saat logout. Mekanismenya: izin dari sumber data nyata hanya "menitipkan angka" ke sini, sementara rendering menu tetap ditangani fungsi di bawah.
- **L37–89 — State "sudah dibaca" (localStorage).** Baris 37 menetapkan kunci `pd:v1:notifications-read`. `readNotificationState()` (L39–45) memakai `JSON.parse(window.localStorage.getItem(...) || '{}')` di dalam `try/catch` (aman bila storage penuh/diblokir). `notificationItemId` (L47–49) dan `notificationReadKey` (L51–55) menyusun identitas unik item (`id::status`). `markNotificationsRead(groupKey, statuses, items)` (L58–79) menandai item tertentu sebagai sudah dibaca lalu memancarkan `pd:notifications-changed`. `countUnreadStatus(items, statuses, groupKey)` (L81–89) menghitung item berstatus tertentu yang **belum** ada di daftar "sudah dibaca". Inilah mekanisme yang membuat badge mengecil setelah tab dibuka.
- **L91–94 — `ROLE_LABEL`.** Objek `Object.freeze` yang memetakan `ROLES.PEMINJAM → 'Peminjam'` dan `ROLES.PENANGGUNG_JAWAB → 'PJ Inventaris'`. Fungsinya menyediakan teks peran untuk sidebar/header tanpa menulis string di tempat lain.
- **L96–120 — Anak menu "Pengajuan Saya".** Dua konstanta (`PENGAJUAN_SAYA_PEMINJAM_CHILDREN` dan `PENGAJUAN_SAYA_PJ_CHILDREN`) berisi item `{ key, label, href }` untuk "Peminjaman" (`#/pengajuan-saya/peminjaman`) dan "Pengembalian" (`#/pengajuan-saya/pengembalian`). Bentuknya identik untuk peminjam & PJ; `key` inilah yang nanti dicocokkan dengan hitungan badge.
- **L122–148 — Anak menu "Pengelolaan".** `PENGELOLAAN_CHILDREN` berisi lima item area PJ: Kelola Inventaris, Kelola Peminjaman, Kelola Pengembalian, List Pengajuan PJ, Kelola Pengguna — masing-masing ber-`key` (mis. `'nav-kelola-peminjaman'`) yang menjadi kunci badge.
- **L153–185 — `NAV_PEMINJAM` (struktur menu peminjam).** Array `Object.freeze` berisi item menu peminjam: Dashboard (`#/dashboard-peminjam`), Inventaris (`#/inventaris`), **Pengajuan Saya** bertipe `type: 'group'` dengan `children` (menu bertingkat), Pengajuan PJ, dan Tata Tertib. Setiap item punya `key` (untuk badge) dan `icon` (nama ikon, dirender `ui/icons.js`).
- **L191–230 — `NAV_PENANGGUNG_JAWAB` (struktur menu PJ).** Sama seperti peminjam, ditambah satu grup **Pengelolaan** (`type: 'group'`, L212–217) ber-`children` `PENGELOLAAN_CHILDREN`. Komentar L187–190 menyebut rujukan desain sidebar PJ.
- **L237–255 — `withBadges(items, counts)`.** Fungsi ini berfungsi menyuntikkan angka `badge` ke item menu berdasarkan `counts`. Mekanismenya: untuk setiap item, badge lama dibuang lebih dulu (destructuring `const { badge: _oldBadge, ...itemWithoutBadge } = item`) agar nilainya selalu segar; item tanpa `children` dikembalikan apa adanya; untuk item bergrup, setiap anak dihitung `Math.max(0, Number(counts[child.key]) || 0)` dan diberi `badge` bila `> 0`; lalu total anak dijumlahkan dan dipasang sebagai `badge` grup. Rancangan penting: bila total nol, **tidak** ada badge yang dirender.
- **L263–298 — `getNavForRole(role)` (memilih sumber hitungan).** Fungsi ini berfungsi mengembalikan menu siap-render untuk peran tertentu. Alurnya: **L266–286** bila `isMockEnabled()` true → hitung `counts` dari data mock lewat `countUnreadStatus(...)` (mis. `nav-kelola-peminjaman` = jumlah status DIAJUKAN, `nav-list-pengajuan-pj` = request PJ MENUNGGU); **L287–289** bila tidak mock → pakai `liveBadgeCounts`; **L291–297** kembalikan `withBadges(NAV_PEMINJAM, counts)` untuk peminjam, `withBadges(NAV_PENANGGUNG_JAWAB, counts)` untuk PJ, atau `[]`. Nantinya `ui/sidebar.js` memanggil fungsi ini.
- **L306–320 — `isActivePath(itemHref, currentHash)`.** Fungsi ini berfungsi menandai menu mana yang sedang aktif. Mekanismenya: helper `normalize` (L308–314) menyeragamkan bentuk path (menambah `#`/`/`, membuang slash akhir), lalu **L318** cocok persis atau **L319** `current.startsWith(\`${target}/\`)` — sehingga saat berada di `#/pengajuan-saya/peminjaman`, item induk `#/pengajuan-saya` ikut dianggap aktif.
- **L327–349 — `getPageTitle(hash)` (judul & ikon halaman).** Fungsi ini memetakan hash menjadi `{ title, icon }` lewat rangkaian `if` dan `RegExp.test` (mis. `#/keranjang → { title:'Keranjang', icon:'ShoppingCart' }`, `#/inventaris/:id → 'Inventaris'`, `#/inventaris/:id/ajukan → 'Ajukan Peminjaman'`). L328 membersihkan query/trailing slash dan memberi default `#/dashboard-peminjam`. Nantinya `renderShell()` memakai `title` untuk `document.title` dan `renderNavbar` memakainya sebagai judul header.
- **L356–365 — `getInitials(nama)`.** Fungsi ini menghasilkan 1–2 huruf inisial: bila satu kata → ambil 2 huruf pertama; bila lebih → huruf pertama kata ke-1 dan ke-2, semuanya di-`toUpperCase()`. Fungsinya memberi teks avatar tanpa memuat gambar.
- **L373–385 — `canAccess(role, hash)` (cermin aturan izin).** Fungsi ini berfungsi memeriksa apakah suatu peran boleh membuka hash tertentu. Mekanismenya: **L374–376** tanpa peran → hanya `#/login`/root; **L377–380** Peminjam → `false` bila hash diawali `#/kelola`, selain itu `true`; **L381–383** PJ → selalu `true`. Ini mencerminkan logika `route-guard.js` (bagian 10) dan dipakai untuk keputusan tampilan cepat.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — konfigurasi navigasi & judul (murni).
2. **Fungsi** — menentukan menu per peran, badge notifikasi, judul halaman, dan hak akses.
3. **Cara kerja** — struktur menu tetap + perhitungan badge dari data/hitungan langsung.
4. **Cara pakai** — `getNavForRole(user.role)` (sidebar), `getPageTitle(hash)` (navbar).
5. **Alur** — shell render → hitung badge → sisipkan ke item → tandai aktif.
6. **Kaitan** — dipakai `ui/sidebar.js`, `ui/navbar.js`, `main.js`; sejalan dengan `route-guard.js`.
7. **Mengapa** — menu & judul terpusat → sidebar/navbar konsisten; badge "membaca data" di satu tempat.

---

## 6. `js/ui/html.js` — Mesin Template + Anti-XSS (83 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/ui/html.js` |
| Jumlah baris | 83 |
| Peran | Tagged template `html\`\`` + kelas `SafeHtml` + escaping XSS |
| Bergantung pada | — |
| Dipakai oleh | Hampir semua `ui/*` dan `pages/*` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L6–14 | `class SafeHtml` |
| L22–26 | `raw()` |
| L34–43 | `escapeHtml()` |
| L50–61 | `interpolateValue()` (internal) |
| L73–82 | `html()` (tagged template) |

**Telusur Baris**

- **L6–14 — `class SafeHtml` (pembungkus "sudah aman").** Kelas ini berfungsi menandai sebuah string sebagai HTML yang **sudah dipercaya** sehingga tidak di-escape lagi. Konstruktornya (L7–9) menyimpan `this.content` dengan normalisasi `String(content === null || undefined ? '' : content)`. Metode `toString()` (L11–13) mengembalikan `this.content`. Inilah kunci yang membuat `appRoot.innerHTML = html\`...\`` bekerja: ketika string ditempel ke `innerHTML`, JavaScript otomatis memanggil `toString()`. Mekanismenya: jenis kelas ini menjadi "penanda tipe" yang dicek fungsi lain (`instanceof SafeHtml`) untuk membedakan HTML tepercaya vs data biasa.
- **L22–26 — `raw(str)` (menandai HTML tepercaya).** Fungsi ini berfungsi membungkus string menjadi `SafeHtml`. Alurnya: **L23** bila sudah `SafeHtml` → kembalikan apa adanya (tidak dibungkus ganda); **L24** bila `null`/`undefined`/`false` → `SafeHtml('')`; **L25** selain itu → `new SafeHtml(str)`. Nantinya dipakai saat kita memang ingin menyisipkan HTML internal (mis. ikon SVG) yang tak boleh di-escape.
- **L34–43 — `escapeHtml(value)` (sanitasi karakter berbahaya).** Fungsi ini berfungsi mengubah karakter yang berbahaya bagi HTML menjadi entitasnya. Mekanismenya: **L35** `null`/`undefined`/`false` → `''`; **L36** bila `SafeHtml` → kembalikan `value.content` (sudah aman); **L37–42** ubah `&`→`&amp;`, `<`→`&lt;`, `>`→`&gt;`, `"`→`&quot;`, `'`→`&#39;` lewat rantai `.replace(...)`. Urutan penting: `&` diganti lebih dulu agar entitas lain tidak di-double-escape. Fungsinya mencegah data pengguna menjadi tag/skrip yang dieksekusi (anti-XSS).
- **L50–61 — `interpolateValue(val)` (aturan per tipe nilai).** Fungsi internal ini adalah **titik keamanan inti**, berfungsi memutuskan bagaimana sebuah nilai dinamis disisipkan ke template. Mekanismenya: **L51–53** `null`/`undefined`/`false` → `''` (mencegah teks "undefined"/"false" muncul); **L54–56** bila `Array` → setiap elemen di-`interpolateValue` lalu digabung `join('')` (praktis untuk merender daftar hasil `.map()`); **L57–59** bila `SafeHtml` → disisipkan apa adanya; **L60** selain itu → `escapeHtml(val)`. Karena default-nya escape, pola `html\`...\`` aman *by default*.
- **L73–82 — `html(strings, ...values)` (tagged template).** Fungsi ini adalah **tagged template literal**: dipanggil sebagai `html\`...\``. Mekanismenya: **L74** mulai `result = ''`; **L75–80** iterasi tiap potongan statis `strings[i]` dan menambahkan hasil `interpolateValue(values[i])` untuk tiap nilai dinamis; **L81** membungkus hasil akhir `new SafeHtml(result)`. Nilai balikan `SafeHtml` inilah yang aman ditempel ke `innerHTML` dan bisa disarangkan (nested) tanpa escape ganda.

**Contoh pemakaian (untuk diucapkan).**

```js
import { html, raw } from '../ui/html.js';

const nama = '<script>alert(1)</script>';
const markup = html`
  <div class="card">${nama}</div>          <!-- otomatis di-escape (aman) -->
  ${raw('<strong>tebalkan</strong>')}        <!-- HTML mentah yang kita percaya -->
`;
appRoot.innerHTML = markup;                  // SafeHtml → string
```

**Kartu 7 Pertanyaan**

1. **Bagian apa** — mesin template + sanitasi.
2. **Fungsi** — menghasilkan HTML dengan escaping aman secara default (anti-XSS).
3. **Cara kerja** — iterasi `strings`+`values`; escape per tipe nilai.
4. **Cara pakai** — `html\`...${data}...\``; `raw()` hanya untuk HTML internal.
5. **Alur** — data → `html\`\`` → `SafeHtml` → `.innerHTML`.
6. **Kaitan** — dipakai semua komponen & halaman.
7. **Mengapa** — tanpa framework, XSS dicegah lewat pola yang aman *by default*.

---

## 7. `js/state/store.js` — Pembungkus Storage (216 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/state/store.js` |
| Jumlah baris | 216 |
| Peran | Satu API ke `localStorage`/`sessionStorage` + fallback memori |
| Bergantung pada | `window.localStorage`/`sessionStorage` |
| Dipakai oleh | `state/session.js`, `state/keranjang.js` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L7–11 | `KEY_PREFIX` + `memoryStores` |
| L13–15 | `getMemoryStore()` |
| L17–39 | `getWebStorage()` (uji tulis probe) |
| L50–83 | `loadFrom()` |
| L93–95 | `load()` |
| L102–112 | `isQuotaExceededError()` |
| L122–145 | `saveTo()` |
| L154–156 | `save()` |
| L164–178 | `removeFrom()` |
| L185–187 | `remove()` |
| L189–205 | `clearPrefixedKeys()` |
| L211–216 | `reset()` |

**Telusur Baris**

- **L7–15 — Prefix & penyimpanan memori.** Baris 7 `const KEY_PREFIX = 'pd:v1:';` berfungsi memberi namespace pada semua kunci agar mudah dibedakan/dihapus. Baris 8–11 membuat `memoryStores` = objek berisi dua `Map` (`local`, `session`) sebagai cadangan bila web storage tidak tersedia (Node, mode privat). `getMemoryStore(storageType)` (L13–15) mengembalikan `Map` yang sesuai. Mekanismenya: setiap operasi selalu menulis ke `Map` juga, sehingga data tetap "ada" walau storage browser gagal.
- **L17–39 — `getWebStorage(type)` (memilih storage + uji tulis).** Fungsi ini berfungsi mendapatkan `localStorage`/`sessionStorage` yang **benar-benar bisa dipakai**. Alurnya: **L18–20** di Node (`typeof window === 'undefined'`) → `null`; **L21–27** ambil `window[prop]` di dalam `try/catch` (bisa melempar karena kebijakan browser); **L28–30** bila kosong → `null`; **L31–35** **uji tulis**: `setItem('__pd_probe__','1')` lalu `removeItem` — bila melempar (mode privat/penuh) → `null`. Hasilnya: pemanggil tahu apakah harus jatuh ke memori. Mekanisme "probe" ini mencegah aplikasi gagal total di browser yang memblokir storage.
- **L50–83 — `loadFrom(type, key, seed)` (membaca).** Fungsi ini berfungsi memuat data JSON dari storage dengan rantai fallback. Alurnya: **L51–53** susun `fullKey` + ambil `storage` & `mem`; **L55–70** bila storage ada → `getItem`; jika `raw !== null` → `JSON.parse(raw)` (L58–59); bila belum ada dan ada `seed` → jalankan `seed` (bila fungsi dipanggil) lalu `saveTo` & kembalikan (L61–65); bila parse gagal → `catch` (L67–69) lanjut ke memori; **L72–74** cek `mem.has(fullKey)`; **L76–80** bila tetap kosong tapi ada `seed` → simpan & kembalikan; **L82** terakhir `null`. Nantinya `session.js` memakai ini untuk membaca sesi/token.
- **L102–112 — `isQuotaExceededError(err)` (mengenali error kuota lintas-browser).** Fungsi ini berfungsi mendeteksi apakah error berasal dari penyimpanan penuh. Mekanismenya: memeriksa beberapa penanda sekaligus — `err.name === 'QuotaExceededError'`/`'NS_ERROR_DOM_QUOTA_REACHED'`, `err.code === 22`/`1014`, `err.number === -2147024882`, atau pesan memuat `/quota/i`. Ini perlu karena tiap browser memberi error berbeda.
- **L122–145 — `saveTo(type, key, value)` (menulis).** Fungsi ini berfungsi menyimpan nilai JSON + cadangan memori. Alurnya: **L123–125** susun `fullKey` + ambil storage/mem; **L127–141** bila storage ada → `setItem(fullKey, JSON.stringify(value))` dalam `try`; bila error kuota (`isQuotaExceededError`) → lempar `Error` berpesan Bahasa Indonesia dengan `error.code = 'QUOTA_EXCEEDED'` (L132–137) supaya UI bisa menampilkan pesan ramah; error non-kuota diabaikan (L139); **L143–144** selalu `mem.set(fullKey, value)` lalu kembalikan `value`. Mekanismenya: nilai balikan = nilai tersimpan, memudahkan pemakaian berantai.
- **L164–178 — `removeFrom(type, key)` (menghapus satu kunci).** Fungsi ini berfungsi menghapus data dari storage (dalam `try/catch`) sekaligus dari `Map` memori (`mem.delete(fullKey)`), sehingga kedua sumber sinkron. `remove()` (L185–187) adalah pintasan untuk `'local'`.
- **L189–205 — `clearPrefixedKeys(storage)` (hapus massal ber-prefix).** Fungsi ini berfungsi menghapus **semua** kunci yang berawalan `pd:v1:`. Mekanismenya: kumpulkan dulu `storage.key(i)` yang cocok ke `toRemove` (L192–198), baru dihapus (L199–201) — koleksi dulu agar indeks `storage` tidak bergeser saat penghapusan. Semua dibungkus `try/catch`.
- **L211–216 — `reset()` (kembali ke kondisi kosong).** Fungsi ini berfungsi mengosongkan seluruh data aplikasi: memanggil `clearPrefixedKeys` untuk `local` dan `session` (L212–213) lalu `memoryStores.local.clear()` & `memoryStores.session.clear()` (L214–215). Hasilnya penyimpanan kembali "belum ada", sehingga panggilan `load` berikutnya memakai `seed` lagi. Nantinya dipakai di skenario uji/coba bersih.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — lapisan penyimpanan tunggal.
2. **Fungsi** — menyimpan/memuat JSON dengan satu API & namespace rapi.
3. **Cara kerja** — pilih web storage bila ada, jika tidak pakai `Map` memori.
4. **Cara pakai** — `store.saveTo('local','foo',{a:1})`, `store.loadFrom('local','foo')`.
5. **Alur** — tulis → `JSON.stringify` → storage (+memori); baca → parse (fallback memori).
6. **Kaitan** — dipakai `session.js`/`keranjang.js`.
7. **Mengapa** — menyembunyikan beda browser vs Node; kunci ber-prefix mudah di-`reset()`.

---

## 8. `js/state/session.js` — Sesi & Token (162 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/state/session.js` |
| Jumlah baris | 162 |
| Peran | Sumber kebenaran "siapa yang login" & token (hybrid multi-tab) |
| Bergantung pada | `state/store.js` |
| Dipakai oleh | `services/client.js`, `main.js`, `lib/route-guard.js` (via user) |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L10–13 | Import + `SESSION_KEY`/`TOKEN_KEY` |
| L15–26 | `readHybrid()` |
| L28–31 | `writeBoth()` |
| L33–36 | `removeBoth()` |
| L38–46 | `dispatchSessionChange()` |
| L52–67 | `getToken()` / `setToken()` |
| L73–84 | `getUser()` / `getCurrentUser()` |
| L92–101 | `updateUser()` |
| L109–123 | `login()` |
| L128–132 | `logout()` |
| L140–154 | `expireSession()` |
| L159–162 | `_resetSession()` (test) |

**Telusur Baris**

- **L12–13 — Kunci sesi & token.** `export const SESSION_KEY = 'session'` dan `TOKEN_KEY = 'token'` berfungsi menjadi nama logis; karena `store.js` menambahkan prefix, keduanya tersimpan sebagai `pd:v1:session` dan `pd:v1:token`. Fungsinya: memisahkan data identitas (`user`) dari token JWT.
- **L15–26 — `readHybrid(key)` (inti pola multi-tab).** Fungsi ini berfungsi membaca nilai dengan prioritas **tab ini** lebih dulu. Mekanismenya: **L16–19** ambil dari `sessionStorage` (`store.loadFrom('session', key)`); bila ada (`!== null`) → pakai itu; **L20–24** bila kosong, ambil dari `localStorage` lalu **salin ke `sessionStorage`** (`store.saveTo('session', key, sharedVal)`) dan kembalikan; **L25** bila dua-duanya kosong → `null`. Konsekuensi penting: tab baru langsung mewarisi sesi terakhir, tetapi setelah itu tiap tab punya salinannya sendiri (independen).
- **L28–36 — `writeBoth` / `removeBoth` (sinkron dua storage).** `writeBoth(key, value)` (L28–31) menulis ke `sessionStorage` **dan** `localStorage`; `removeBoth(key)` (L33–36) menghapus dari keduanya. Fungsinya menjamin sesi "tab ini" dan "salinan bersama" selalu selaras saat login/logout.
- **L38–46 — `dispatchSessionChange(detail)` (memancarkan event).** Fungsi ini berfungsi memberitahu seluruh aplikasi bahwa sesi berubah. Mekanismenya: bila `window` tersedia, panggil `window.dispatchEvent(new CustomEvent('pd:session-change', { detail }))`. `detail` berisi objek `user` saat login/perubahan, atau `null` saat logout — inilah sinyal yang ditangkap `main.js` (L656–667) untuk render ulang.
- **L52–67 — `getToken()` / `setToken()`.** `getToken()` (L52–55) membaca token lewat `readHybrid(TOKEN_KEY)` dan mengembalikan `token || null`. `setToken(token)` (L61–67) berfungsi menyimpan atau menghapus token: **L62–63** bila token valid bertipe string → `writeBoth(TOKEN_KEY, token)`; **L64–65** selain itu → `removeBoth(TOKEN_KEY)`. Nantinya `client.js` memanggil `getToken()` untuk mengisi header `Authorization`.
- **L73–84 — `getUser()` / `getCurrentUser()`.** `getUser()` (L73–76) mengambil identitas aktif lewat `readHybrid(SESSION_KEY)` dan mengembalikan `user || null`. `getCurrentUser()` (L82–84) adalah **alias** untuk kompatibilitas modul lama yang memanggil nama berbeda. Fungsinya: satu API identitas untuk seluruh aplikasi.
- **L92–101 — `updateUser(user, { dispatch })` (perbarui profil).** Fungsi ini berfungsi memperbarui snapshot profil **tanpa** menyentuh token. Mekanismenya: **L93–95** bila `user` bukan objek → lempar `Error`; **L96** `writeBoth(SESSION_KEY, user)`; **L97–99** bila `options.dispatch` true → panggil `dispatchSessionChange(user)`; **L100** kembalikan `user`. Nantinya dipakai setelah halaman Profil menyimpan perubahan.
- **L109–123 — `login(user, token)` (menyimpan sesi).** Fungsi ini berfungsi menyimpan sesi login (atau hasil switch OKI). Alurnya: **L110–112** validasi `user`; **L114** tentukan `resolvedToken = token || user.token || null`; **L115–117** bila ada token → `setToken(resolvedToken)`; **L119** `writeBoth(SESSION_KEY, user)`; **L120** `dispatchSessionChange(user)` agar shell render ulang; **L122** kembalikan `user`. Mekanismenya: token dan identitas tersimpan di kedua storage lalu event dipancarkan.
- **L128–132 — `logout()` (keluar eksplisit).** Fungsi ini berfungsi membersihkan sesi: `removeBoth(SESSION_KEY)` + `removeBoth(TOKEN_KEY)` lalu `dispatchSessionChange(null)`. Karena event ber-`detail null`, `main.js` akan mereset badge dan mengarahkan ke `#/login`.
- **L140–154 — `expireSession(failedToken)` (token ditolak 401).** Fungsi ini berfungsi "mengeluarkan" sesi ketika backend menolak token, dengan hati-hati agar tidak memutus tab lain. Alurnya: **L141–142** baca `tabToken` (session) dan `sharedToken` (local); **L144–145** hapus sesi & token **tab ini** selalu; **L147** `targetToken = failedToken || tabToken`; **L148–151** salinan `localStorage` **hanya** dihapus bila token bersama sama dengan token gagal (`!targetToken || !sharedToken || sharedToken === targetToken`) — sehingga bila tab lain sudah login dengan token lebih baru, sesinya aman; **L153** `dispatchSessionChange(null)`. Mekanisme inilah yang mencegah "logout masal" lintas tab.

**Rujukan silang.** `services/client.js` memanggil `getToken()` & `expireSession()` (bagian 9). `main.js` mendengarkan `pd:session-change` (bagian 12, L656–667). `route-guard` memakai `user` untuk keputusan redirect.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — memori sesi & token.
2. **Fungsi** — menyimpan/membaca identitas + JWT dengan sifat multi-tab.
3. **Cara kerja** — baca hybrid (tab → salinan bersama), tulis ke keduanya; pancarkan event.
4. **Cara pakai** — `login(user, token)`, `getUser()`, `logout()`.
5. **Alur** — login → `setToken`+tulis sesi → event; akses → `getToken` (hybrid).
6. **Kaitan** — client (header Authorization), main (render ulang), route-guard (izin).
7. **Mengapa** — satu pengguna bisa beda OKI per tab; tab baru tetap login tanpa paksa ulang.

---

## 9. `js/services/client.js` — Klien HTTP Tunggal (184 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/services/client.js` |
| Jumlah baris | 184 |
| Peran | Satu gerbang semua panggilan backend |
| Bergantung pada | `js/config.js`, `state/session.js` |
| Dipakai oleh | semua `services/*` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L6–10 | Import + state modul |
| L12–26 | `notifyLoadingState()` |
| L32–34 | `getPendingRequestsCount()` |
| L40–53 | `isMockEnabled()` / `setMockEnabled()` |
| L59–61 | `getApiBaseUrl()` |
| L68–70 | `delay()` |
| L79–183 | `apiFetch()` (fungsi utama) |

**Telusur Baris `apiFetch()`**

- **L80 — `notifyLoadingState(1)` (nyalakan indikator).** Baris pembuka `try` ini menaikkan `pendingRequestsCount` sebesar 1 lewat `notifyLoadingState(1)`. Fungsinya memberi tahu UI bahwa ada request berjalan: `notifyLoadingState` (L12–26) menaikkan hitungan, lalu memancarkan `CustomEvent('pd:loading-state', { detail: { active, count } })`. Nantinya `main.js` (L686–711) menyalakan spinner navbar & progress bar.
- **L82–86 — Menyusun URL final.** Mekanismenya: **L82** `getApiBaseUrl().replace(/\/+$/, '')` membuang semua slash di akhir agar tidak muncul `//`; **L83** bila `endpoint` tidak diawali `/` → ditambah `/`; **L84–86** bila endpoint sudah absolut (`http://`/`https://`) → pakai apa adanya, selain itu gabungkan `baseUrl + cleanEndpoint`. Fungsinya: pemanggil boleh menulis `'/api/x'` atau `'api/x'` atau URL penuh, hasilnya tetap benar.
- **L88 — Membuat `Headers`.** Baris `const headers = new Headers(options.headers || {});` berfungsi menyalin header dari pemanggil ke objek `Headers` yang bisa dimodifikasi. Ini titik tunggal tempat header dirakit sebelum ditambah token/Content-Type.
- **L91–98 — Menyisipkan token JWT otomatis.** Mekanismenya: **L92** bila pemanggil belum menetapkan `Authorization` → **L93** ambil `getToken()` dari `state/session.js`; **L94–97** bila ada token → simpan ke `sentAuthToken` (untuk keperluan deteksi expire nanti) lalu `headers.set('Authorization', \`Bearer ${token}\`)`. Fungsinya: setiap request ke API privat otomatis terautentikasi tanpa pemanggil menulisnya manual.
- **L101–117 — Menangani body & `Content-Type`.** Mekanismenya: **L102–103** deteksi apakah body adalah `FormData` atau `Blob`; **L105–117** bila body ada: untuk `FormData`/`Blob` → `headers.delete('Content-Type')` agar browser mengisi sendiri termasuk `boundary` (penting untuk unggah berkas); untuk objek biasa → set `application/json` bila belum ada lalu `JSON.stringify(finalBody)`; untuk tipe lain → cukup set `Content-Type`. Fungsinya: satu tempat menormalkan body agar tidak salah kirim.
- **L125 — Mengirim request.** Baris `const response = await fetch(url, fetchOptions);` mengeksekusi panggilan HTTP. `fetchOptions` (L119–123) menyebar `...options` lalu menimpa `headers` & `body` yang sudah dirapikan.
- **L128–130 — Kasus 204 No Content.** Bila `response.status === 204` → langsung `return null`. Fungsinya: endpoint seperti `DELETE` mengembalikan tanpa badan respons; jangan mencoba memparse.
- **L133–149 — Memparse respons.** Mekanismenya: **L133** baca `content-type`; **L136–141** bila JSON → `await response.json()` (dengan `try/catch` → `null`); **L142–148** bila bukan → `await response.text()` lalu `JSON.parse(text)` (juga dalam `try/catch`). Fungsinya: aplikasi tahan terhadap server yang mengembalikan JSON walau content-type-nya tidak ideal.
- **L152–178 — Menangani kegagalan HTTP (4xx/5xx).** Ini bagian penanganan error. Mekanismenya: **L153–157** susun `message` berjenjang (`data.message` → teks → `statusText` → fallback); **L159–164** buat `Error` lalu tempelkan metadata `statusCode`, `status`, `code`, `errors` (galat validasi per-field), dan `data`; **L166–168** tandai `isPublicAuthEndpoint` (`/api/login`, `/api/reset-password`) — endpoint yang wajar gagal tanpa sesi; **L169–171** `isActiveSessionExpired` = status 401, atau 403 dengan `code === 'AKUN_NONAKTIF'` pada `/api/me`; **L173–175** bila token memang dikirim, bukan endpoint publik, dan sesi kedaluwarsa → panggil `expireSession(sentAuthToken)`; **L177** `throw error` agar pemanggil bisa menangkap. Fungsinya: sesi yang tak valid langsung dibersihkan otomatis.
- **L181–183 — `finally` (matikan indikator).** Blok `finally` selalu dijalankan (sukses maupun error) dan memanggil `notifyLoadingState(-1)` untuk menurunkan hitungan request, sehingga spinner/progress bar padam saat semua request selesai. Mekanismenya: penghitungan `+1`/`-1` yang seimbang mencegah indikator "nyangkut menyala".

**Kartu 7 Pertanyaan**

1. **Bagian apa** — klien HTTP terpusat.
2. **Fungsi** — wrapp `fetch`: URL, token, header, parsing, error, loading, expire.
3. **Cara kerja** — langkah L80–183 di atas.
4. **Cara pakai** — `await apiFetch('/api/inventaris', { method:'GET' })`.
5. **Alur** — service → `apiFetch` → config (URL) + session (token) + event loading.
6. **Kaitan** — semua `services/*` di atasnya; `main.js` menyimak `pd:loading-state`.
7. **Mengapa** — hindari duplikasi logika token/error; satu titik perbaikan saat protokol berubah.

---

## 10. `js/lib/route-guard.js` — Aturan Akses Murni (158 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/lib/route-guard.js` |
| Jumlah baris | 158 |
| Peran | `(hash, user) → redirect \| render` (tanpa DOM) |
| Bergantung pada | `lib/constants.js` (`ROLES`) |
| Dipakai oleh | `js/router.js` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L6 | Import `ROLES` |
| L13–24 | `isPenanggungJawab(user)` |
| L31–33 | `getDefaultRouteForUser(user)` |
| L40–157 | `resolveRoute({ hash, user })` |

**Telusur Baris**

- **L13–24 — `isPenanggungJawab(user)` (deteksi PJ yang toleran).** Fungsi ini berfungsi menjawab "apakah pengguna ini PJ?" dengan menerima **banyak bentuk data**. Mekanismenya: **L14** bila bukan objek → `false`; **L15** ambil `roleText` dari `user.role || user.roleAsli` lalu `trim().toLowerCase()`; **L16–23** kembalikan `true` bila salah satu terpenuhi — `user.isPj`, `user.is_pj`, `user.role === ROLES.PENANGGUNG_JAWAB`, atau `roleText` bernilai `'penanggung jawab'`/`'penanggung_jawab'`/`'pj'`. Tujuannya agar kode tahan terhadap variasi bentuk data dari API tanpa menyentuh setiap halaman.
- **L31–33 — `getDefaultRouteForUser(user)` (halaman awal per peran).** Fungsi ini mengembalikan `'#/dashboard-pj'` bila `isPenanggungJawab(user)` true, selain itu `'#/inventaris'`. Fungsinya menentukan ke mana pengguna diarahkan setelah login atau saat membuka root.
- **L40–157 — `resolveRoute({ hash, user })` (otak keputusan).** Fungsi murni ini mengembalikan `{ type: 'redirect', to }` atau `{ type: 'render', route, params }`. Urutan keputusannya:
  - **L41–42** normalisasi input: `rawHash` di-`trim`, lalu `cleanHash` membuang query (`split('?')[0]`) dan slash akhir (`replace(/\/+$/, '')`); default `'#/'`.
  - **L44–46** `#/reset-password` **selalu** boleh dirender — karena tautan reset password harus dapat dibuka walau belum login.
  - **L49–54** **belum login**: bila hash `#/login` → render `login`; selain itu → redirect ke `#/login` (gate utama).
  - **L57–59** **sudah login** tetapi membuka `#/login`/`#/`/kosong → redirect ke `getDefaultRouteForUser(user)` (pindah ke dashboard sesuai peran).
  - **L62–64** **Peminjam** membuka hash `#/kelola...` → redirect ke `#/inventaris` (larangan area pengelolaan).
  - **L67–79** dashboard silang: `#/dashboard-peminjam` diakses PJ → redirect ke `#/dashboard-pj`, dan sebaliknya peminjam di `#/dashboard-pj` → `#/dashboard-peminjam`.
  - **L81–154** pencocokan rute sah satu per satu: `#/inventaris`, `#/keranjang`, `#/pengajuan-saya/peminjaman`, `#/pengajuan-saya/pengembalian`, `#/pengajuan-pj`, `#/tata-tertib`, `#/profil`, lalu tiga pola regex — `/^#\/inventaris\/([^/]+)\/ajukan$/` (L109–112), `/^#\/inventaris\/([^/]+)$/` (L114–117), dan `/^#\/kelola\/inventaris\/([^/]+)\/ubah$/` (L143–150) — yang mengisi `params: { id: decodeURIComponent(match[1]) }`. Sisanya rute `#/kelola/*` statis (L119–154).
  - **L157** bila tak ada yang cocok → `{ type: 'render', route: 'notfound' }`.
  Mekanismenya: karena keputusan ini murni (tanpa DOM), router cukup memanggilnya lalu mengeksekusi hasilnya — mudah diuji dan dipahami.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — otak aturan akses (murni).
2. **Fungsi** — memutuskan render/redirect berdasarkan login & peran.
3. **Cara kerja** — cek berurutan (L44→L157).
4. **Cara pakai** — dipakai `router.js`, bukan halaman; `isPenanggungJawab` juga dipakai tempat lain.
5. **Alur** — router memberi `(hash,user)` → guard memberi keputusan.
6. **Kaitan** — router → guard → `constants.ROLES`.
7. **Mengapa** — tanpa DOM → mudah diuji; aturan izin terpisah dari eksekusi.

---

## 11. `js/router.js` — Hash Router (187 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/router.js` |
| Jumlah baris | 187 |
| Peran | Memetakan hash → modul halaman; siklus render/mount/unmount |
| Bergantung pada | `lib/route-guard.js`, semua `pages/*` |
| Dipakai oleh | `js/main.js` |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L5–27 | Import (guard + 22 modul halaman) |
| L29–52 | `MODULES` (kamus rute → modul) |
| L59–70 | `parseQueryParams()` |
| L77–88 | `navigate()` |
| L90–93 | State modul saat ini |
| L95–114 | `unmountCurrentPage()` |
| L122–187 | `handleRouteChange()` |

**Telusur Baris**

- **L5–27 — Import (daftar halaman dalam bentuk kode).** Baris 5 mengimpor `resolveRoute` dari `lib/route-guard.js`, lalu L6–27 mengimpor satu modul per halaman dengan syntax `import * as XxxPage from './pages/xxx.js'`. Fungsinya: setiap berkas halaman diekspor sebagai "namespace" yang nantinya dipanggil `render`/`mount`/`unmount`-nya. Daftar import ini praktis adalah **peta halaman** aplikasi.
- **L29–52 — `MODULES` (kamus rute → modul).** Objek ini memetakan **nama rute** (string yang dihasilkan `resolveRoute`) ke modul halaman. Contoh penting: `'kelola-inventaris-tambah'` dan `'kelola-inventaris-ubah'` (L48–49) menunjuk **modul sama** (`KelolaInventarisFormPage`), karena satu formulir melayani dua mode. Nantinya `handleRouteChange` mengambil `MODULES[routeName]` untuk tahu halaman mana yang dirender.
- **L59–70 — `parseQueryParams(hash)` (mengurai query di hash).** Fungsi ini berfungsi mengubah bagian setelah `?` pada hash menjadi objek biasa. Mekanismenya: **L60–62** bila tak ada `?` → `{}`; **L64** `new URLSearchParams(hash.slice(qIndex + 1))`; **L65–68** iterasi `searchParams.entries()` mengisi `result[key] = value`. Nantinya dipakai untuk filter katalog (mis. `#/inventaris?kategori=3&cari=meja`).
- **L77–88 — `navigate(targetPath, replace)` (pindah rute).** Fungsi ini berfungsi mengubah hash URL. Mekanismenya: **L78** tidak jalan di Node; **L80** tambahkan `#` bila belum ada; **L81–84** bila `replace` true → ubah `url.hash` lalu `window.location.replace(url.href)` (tak menambah riwayat back); **L85–87** selain itu → `window.location.hash = formatted` (menambah riwayat). Perubahan hash memicu event `hashchange` yang ditangani `main.js`.
- **L90–93 — State modul (variabel tingkat-file).** Baris 90–92 menyimpan `currentPageModule` (modul yang sedang tampil), `currentUnmountFn` (fungsi pembersih yang dikembalikan `mount`), dan `lastHashSeen` (hash sebelumnya). Baris 93 menetapkan kunci `sessionStorage` `'pinjemdulu:last-kelola-inventaris-tab'` untuk mengingat sub-tab terakhir. Fungsinya: router perlu "ingat" apa yang sedang tampil untuk membersihkannya saat pindah.
- **L95–114 — `unmountCurrentPage(appRoot)` (bersihkan halaman lama).** Fungsi ini berfungsi melepas halaman lama **sebelum** yang baru dipasang. Mekanismenya: **L96–103** bila `currentUnmountFn` berupa fungsi → panggil dalam `try/catch`; **L105–111** bila modul lama punya `unmount` → panggil `currentPageModule.unmount(appRoot)` (dibungkus `try/catch`); **L113** `currentPageModule = null`. `try/catch` dipakai agar error di satu halaman tidak menghalangi navigasi.
- **L122–187 — `handleRouteChange(appRoot, ctx, onRouteResolved)` (fungsi utama router).** Inti pekerjaan router, dengan alur:
  - **L123–126** kondisi awal: keluar bila Node/tanpa `appRoot`; ambil `currentHash` & `user` dari `ctx`.
  - **L128–147** logika "ingat sub-tab" Kelola Inventaris ↔ Kelola Kategori: bila berpindah **masuk** ke `#/kelola/inventaris` dari luar, dan `sessionStorage` menyimpan `#/kelola/kategori`, maka `currentHash` dipulihkan ke kategori (L134–142); lalu sub-tab terakhir dicatat (L144–146) dan `lastHashSeen` diperbarui (L147). Semua dalam `try/catch` karena sessionStorage bisa diblokir.
  - **L149–154** panggil `resolveRoute({ hash, user })`; bila hasilnya `redirect` → `unmountCurrentPage(appRoot)` lalu `navigate(resolution.to, true)` dan `return` (berhenti; rute baru akan ditangani siklus berikutnya).
  - **L156–157** tentukan `routeName` dan `targetModule = MODULES[routeName] || NotFoundPage` (fallback).
  - **L159–161** `unmountCurrentPage(appRoot)` lalu set `currentPageModule = targetModule`.
  - **L163–171** bangun `pageCtx` = `{ ...ctx, route, path: currentHash, cleanPath, params, query: parseQueryParams(currentHash), user }` — inilah **kontrak** yang diterima setiap halaman.
  - **L173–175** bila modul punya `render` → `appRoot.innerHTML = targetModule.render(pageCtx)` (mengisi HTML; nilai `SafeHtml` otomatis jadi string).
  - **L177–182** bila modul punya `mount` → `await targetModule.mount(appRoot, pageCtx)` (memasang event & mengambil data); bila `mount` mengembalikan fungsi dan modul belum berubah, simpan sebagai `currentUnmountFn`.
  - **L184–186** bila `onRouteResolved` diberikan → panggil dengan `pageCtx`.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — router SPA berbasis hash.
2. **Fungsi** — memilih & merender halaman, mengelola daur hidup.
3. **Cara kerja** — resolve rute → unmount → render → mount.
4. **Cara pakai** — `navigate('#/inventaris/12')`; halaman mengekspor `render`/`mount`/`unmount`.
5. **Alur** — hashchange → `handleRouteChange` → guard → render/mount.
6. **Kaitan** — dipanggil `main.js`; memakai `route-guard` & `pages/*`.
7. **Mengapa** — hash tak butuh konfigurasi server; back/forward "gratis".

---

## 12. `js/main.js` — Orkestrator Shell (725 baris)

**Kartu File**

| Atribut | Isi |
| :--- | :--- |
| Path | `FE/js/main.js` |
| Jumlah baris | 725 |
| Peran | Entry point: menyiapkan shell, event global, routing |
| Bergantung pada | `state/session`, `state/keranjang`, `services/auth`, `services/badge`, `ui/*`, `router`, `lib/navigation` |
| Dipakai oleh | `index.html` (satu-satunya pemanggil) |

**Peta Bagian**

| Baris | Bagian |
| :--- | :--- |
| L1–16 | Header + import |
| L18–22 | `initApp()` mulai + guard |
| L23–222 | `setupModalScrollLock()` (kunci scroll saat modal) |
| L224 | panggil `setupModalScrollLock()` |
| L226–300 | `setupLottieLoading()` (animasi indikator) |
| L302 | panggil `setupLottieLoading()` |
| L304–312 | Ambil 7 titik pasang |
| L314–325 | State klien (collapsed, drawer, oki, dll.) |
| L327–362 | Modal konfirmasi logout (open/close) |
| L364–371 | `playPageEnter()` |
| L373–434 | `renderShell()` |
| L436–473 | `setSidebarCollapsed()` |
| L475–491 | `closeSidebarSubmenus()` |
| L493–507 | `persistSidebarGroupState()` |
| L509–523 | `route()` |
| L525–630 | Event delegation `click` |
| L632–648 | Tombol Escape (`keydown`) |
| L650–654 | `hashchange` → `route()` |
| L656–667 | `pd:session-change` |
| L669–674 | `pd:peminjaman-changed` |
| L676–679 | `pd:notifications-changed` |
| L681–684 | `pd:keranjang-changed` |
| L686–711 | `pd:loading-state` |
| L713–716 | `checkSession()` + `route()` |
| L719–725 | Bootstrap (DOMContentLoaded) |

**Telusur Baris**

- **L6–16 — Import (peta ketergantungan main.js).** Baris 6–16 menarik semua yang dibutuhkan orkestrator: sesi (`getUser`, `logout`), keranjang (`getKeranjangCount`), layanan auth (`checkSession`, `switchOki`), komponen UI (`renderSidebar`/`renderMobileDrawer` + kunci storage sidebar, `renderNavbar`, `renderFooter`, `renderModal`, `renderIcon`), router (`handleRouteChange`, `navigate`), judul halaman (`getPageTitle`), dan badge (`refreshBadges`, `resetLiveBadgeCounts`). Membaca daftar ini memberi gambaran lengkap "apa saja yang diorkestrasi".
- **L19 — Guard lingkungan.** Baris `if (typeof document === 'undefined') return;` berfungsi menghentikan `initApp` bila tidak ada DOM (mis. saat modul di-import test runner) sehingga tidak error.
- **L23–222 — `setupModalScrollLock()` (pengunci scroll saat modal).** Subsistem tersendiri agar perilaku modal terasa "native". Rinciannya:
  - **L28–33** menyiapkan `saved` (overflow, overscroll, padding, `locked`) untuk menyimpan status sebelum dikunci.
  - **L35–45** dua helper: `snapshotProperty` (rekam nilai+priority sebuah properti CSS) & `restoreProperty` (kembalikan atau hapus) — dipakai agar penguncian tidak merusak gaya asli.
  - **L47–51** menetapkan `modalRootSelector` (daftar selektor modal: `[data-modal-backdrop]`, `dialog[open]`, dll.), helper `prefersReducedMotion`, dan `WeakSet` dialog yang sudah dianimasikan.
  - **L53–67** `prepareExitClone` & `removeExitCloneLater`: membuat "salinan visual" modal yang dihapus agar animasi keluar tetap tampil (salinan diberi `aria-hidden`/`inert` dan ID-nya dibuang supaya tidak bentrok), lalu dibuang setelah 560 ms.
  - **L69–80** `hasReplacementDialog`: mendeteksi apakah ada dialog pengganti (agar tidak menganimasi keluar ganda saat modal A digantikan B).
  - **L82–110** `animateNativeDialogExit`: membuat overlay + clone `<dialog>` saat dialog native ditutup, menganimasikan keluarnya.
  - **L112–128** `animateRemovedModal`: jalur untuk modal non-`<dialog>` yang node-nya dihapus dari DOM.
  - **L130–143** `collectModalRoots` (mengumpulkan elemen modal dari node yang berubah) dan `hasActivePopup` (apakah ada popup aktif).
  - **L145–168** `lockPageScroll`: kunci `overflow: hidden` di `<html>`, hitung lebar scrollbar, kompensasi lewat `padding-right` pada `body` supaya layout tidak "melompat". Komentar L156–158 menjelaskan mengapa `body` **tidak** dibuat fixed (agar navbar sticky tetap stabil).
  - **L170–182** `unlockPageScroll` & `syncScrollLock` (memutuskan kunci/buka berdasarkan `hasActivePopup`).
  - **L184–209** `MutationObserver` memantau `open/class/style/aria-hidden` dan node yang dilepas → memicu animasi keluar & sinkronisasi lock.
  - **L211–221** listener `close`/`toggle` (untuk dialog yang ditutup lewat `close()`) plus sinkronisasi awal.
- **L229–300 — `setupLottieLoading()` (animasi indikator loading).** Fungsi ini memasang animasi Lottie pada setiap elemen `[data-pd-lottie]`. Mekanismenya: **L233–239** `collect` mengumpulkan elemen target; **L241–277** `mount` memuat animasi via `window.lottie.loadAnimation` (menyimpan referensi di `el._pdLottieAnim`), menghormati `prefers-reduced-motion` (L248: cukup spinner statis), dan menyediakan `restoreFallback` bila aset gagal dimuat (event `data_failed`); **L279–289** `unmount` menghancurkan animasi (`destroy()`) saat elemen dilepas — mencegah kebocoran memori/CPU; **L291–299** `MutationObserver` memasang/menghancurkan otomatis untuk konten dinamis, plus pemasangan awal.
- **L304–312 — Mengambil tujuh titik pasang.** Baris 304–310 memakai `document.getElementById` untuk `shell-root`, `sidebar-container`, `content-container`, `navbar-container`, `footer-container`, `drawer-container`, dan `app`. Baris 312 `if (!mainEl) return;` menghentikan inisialisasi bila shell tidak ada (HTML tidak sesuai).
- **L314–325 — State klien.** **L314–319** `collapsed` dibaca dari `localStorage` (kunci `STORAGE_KEY_SIDEBAR`, dibungkus `try/catch`); **L321–325** state lain: `drawerOpen`, `logoutTrigger`, `okiMenuOpen`, `okiSwitching`, `okiSwitchError`. Fungsinya menyimpan kondisi UI antar-render tanpa perlu framework.
- **L327–362 — Modal konfirmasi logout.** `closeLogoutConfirm({ restoreFocus })` (L327–333) menghapus `#logout-confirm-modal` dan mengembalikan fokus ke tombol pemicu; `openLogoutConfirm(trigger)` (L335–362) menyusun modal lewat `renderModal({...})` (judul, deskripsi, dua aksi Batal/Keluar), menyisipkannya ke `document.body`, lalu memfokus tombol Batal. Mekanismenya: aksi tombol ditangani event delegation global lewat `data-action`.
- **L364–371 — `playPageEnter(el)` (animasi masuk halaman).** Hapus class `pd-page-in`, paksa reflow dengan `void el.offsetWidth`, lalu tambah class itu lagi — trik klasik agar animasi CSS terpicu ulang setiap rute berubah.
- **L373–434 — `renderShell()` (mengisi seluruh shell).** Fungsi ini menentukan mode **login** vs **aplikasi**. Mekanismenya: **L375–377** simpan posisi scroll menu sidebar sebelum render ulang; **L379–381** hitung `user`, `currentHash`, dan `isLoginView` (di `#/login`/`#/reset-password` atau belum ada user); **L383–392** mode login: kosongkan semua container, ubah class shell menjadi layar penuh (mis. `min-h-[100dvh]`), set `<title>` "Masuk | …", lalu `return`; **L395–397** mode aplikasi: kembalikan class shell standar; **L399–400** `document.title` dari `getPageTitle`; **L402–433** isi `sidebar` (`renderSidebar` + pulihkan scroll + persist grup bila collapsed), `navbar` (`renderNavbar` termasuk jumlah keranjang), `drawer` (`renderMobileDrawer`), dan `footer` (`renderFooter`).
- **L436–473 — `setSidebarCollapsed(nextCollapsed, { persist })`.** Mengubah lebar sidebar **langsung di DOM** (via `data-collapsed`) tanpa render ulang, supaya transisi CSS mulus. Mekanismenya: **L439–447** set state + (bila `persist`) simpan ke `localStorage`; **L449–453** bila `#app-sidebar` belum ada → panggil `renderShell()`; **L455–463** set atribut `data-collapsed` dan perbarui `aria-label`/`aria-expanded` tombol; **L465–472** bila mengecil → tutup menu OKI, hapus listbox, tutup submenu, dan persist status grup.
- **L475–491 — `closeSidebarSubmenus(aside)`.** Menutup semua submenu: untuk setiap tombol `[data-action="toggle-group"]`, set `data-open="false"` pada `.pd-sb-sub`, `aria-expanded="false"`, dan kembalikan ikon chevron ke `ChevronDown` lewat `renderIcon`. Fungsinya mengembalikan tampilan submenu ke kondisi tertutup tanpa render ulang.
- **L493–507 — `persistSidebarGroupState()`.** Mengumpulkan status buka/tutup tiap grup (`aria-expanded`) ke objek `groups`, lalu menggabung & menyimpan ke `localStorage` (`STORAGE_KEY_SIDEBAR_GROUPS`) dalam `try/catch`. Fungsinya membuat preferensi buka/tutup menu bertahan antar sesi.
- **L509–523 — `route()` (inti navigasi).** Urutan langkahnya: `persistSidebarGroupState()` (simpan status submenu) → tutup drawer bila terbuka → `renderShell()` → ambil `user` & `refreshBadges().catch(()=>{})` bila login → `await handleRouteChange(mainEl, { user })` (render halaman baru) → `renderShell()` lagi (badge terbaru) → `playPageEnter(mainEl)` (animasi masuk).
- **L525–630 — Event delegation `click` (satu listener untuk semua aksi).** Mekanismenya: **L527–549** bila klik bukan pada `[data-action]`: tutup modal logout bila diklik di luar, tutup drawer bila mengeklik tautan `#/`, dan tutup menu OKI bila klik di luar switcher; **L551–555** baca `action` dan tutup menu OKI lebih dulu; lalu cabang aksi: **L556–557** `toggle-sidebar` → `setSidebarCollapsed`; **L558–569** `toggle-oki-menu` → buka/tutup (bila sidebar terkuncup, lebarkan dulu); **L570–596** `select-oki` → abaikan bila OKI sama, selain itu set `okiSwitching`, panggil `switchOki(orgId)`, tangani sukses (tutup) & gagal (tampilkan `okiSwitchError`); **L597–604** `open-drawer`/`close-drawer`; **L605–620** `toggle-group` → buka/tutup submenu lewat `data-open` tanpa render ulang + persist + rotate chevron; **L621–629** `logout`/`cancel-logout`/`confirm-logout` (yang terakhir memanggil `logout()` lalu `navigate('#/login')`).
- **L632–648 — Tombol Escape (`keydown`).** Menutup berurutan: modal logout → menu OKI → drawer. Mekanismenya mencerminkan prioritas "tutup yang paling atas dulu".
- **L650–654 — `hashchange`.** Mereset state menu OKI (`okiMenuOpen=false`, `okiSwitchError=''`) lalu memanggil `route()`. Inilah yang membuat navigasi hash langsung merender halaman baru.
- **L656–667 — `pd:session-change`.** Mereset drawer/OKI; lalu **L661–665** bila event tanpa `detail` → `resetLiveBadgeCounts()`, bila ada → `refreshBadges()`; terakhir `route()`. Fungsinya menyinkronkan UI setiap kali sesi berubah (login/logout/switch OKI).
- **L669–684 — Event data.** `pd:peminjaman-changed` (L671–674) → `refreshBadges()` + `renderShell()`; `pd:notifications-changed` (L677–679) → `renderShell()`; `pd:keranjang-changed` (L682–684) → `renderShell()`. Fungsinya menyegarkan badge/keranjang saat data berubah.
- **L686–711 — `pd:loading-state`.** Membaca `detail.active` lalu menampilkan/menyembunyikan `#navbar-loading-indicator` (kelas `hidden`/`inline-flex`) dan `#global-progress-bar` (kelas `opacity-0`/`opacity-100`). Inilah penerima event dari `client.js` (bagian 9, L12–26).
- **L713–716 — Sinkronisasi awal.** `checkSession()` (verifikasi sesi ke backend) → bila valid `refreshBadges()`; lalu `route()` pertama dijalankan. Fungsinya memastikan sesi tersimpan masih sah sebelum menampilkan shell.
- **L719–725 — Bootstrap.** Bila `document.readyState === 'loading'` → tunggu `DOMContentLoaded` untuk memanggil `initApp`; selain itu langsung `initApp()`. Mekanismenya menjamin DOM sudah siap sebelum pencarian titik pasang dilakukan.

**Kartu 7 Pertanyaan**

1. **Bagian apa** — entry point / orkestrator.
2. **Fungsi** — mengikat state, routing, render shell, dan event global.
3. **Cara kerja** — `initApp` menyiapkan sub-sistem lalu `route()` mengisi `#app`.
4. **Cara pakai** — tak diimpor; dipicu browser; developer menambah `data-action` atau memancarkan `pd:*`.
5. **Alur** — lihat diagram "Alur end-to-end" di bawah.
6. **Kaitan** — menarik sesi, keranjang, auth, badge, ui/*, router, navigation.
7. **Mengapa** — tanpa framework, main.js berperan "framework buatan sendiri" agar halaman cukup fokus ke kontennya.

**Alur end-to-end (dari buka situs sampai halaman tampil).**

```text
buka index.html
  → muat env.js (isi window.__ENV__)
  → muat js/main.js (module)
     → DOMContentLoaded → initApp()
        → setupModalScrollLock(); setupLottieLoading()
        → ambil 7 mount point
        → checkSession()  (sinkron sesi ke backend)
        → route()
           → renderShell()          (login-view atau app-view)
           → refreshBadges()
           → handleRouteChange(mainEl,{user})
              → resolveRoute()      (redirect atau render?)
              → render(appRoot)     (halaman isi #app; html`` + apiFetch)
              → mount(appRoot)      (pasang event & ambil data via services)
           → renderShell()          (badge terbaru)
           → playPageEnter(mainEl)  (animasi pd-page-in)
```

---

## 13. Tabel Kaitan Antar-File (Ringkas untuk Presentasi)

| Dari | Memanggil / Bergantung pada | Untuk apa |
| :--- | :--- | :--- |
| `index.html` | `env.js`, `js/main.js` | Titik pasang & memuat entry |
| `js/main.js` | `state/session`, `state/keranjang`, `services/auth`, `services/badge`, `ui/*`, `router`, `lib/navigation` | Mengorkestrasi shell & routing |
| `js/router.js` | `lib/route-guard`, `pages/*` | Memutuskan & merender halaman |
| `lib/route-guard.js` | `lib/constants` | Aturan redirect berbasis peran |
| `pages/*` | `ui/html`, `services/*`, `state/*` | Menyusun tampilan & mengambil data |
| `services/*` | `services/client`, `config` | Memanggil API dengan token |
| `services/client.js` | `config`, `state/session` | URL, header JWT, loading, expire |
| `state/session.js` | `state/store` | Simpan user & token (hybrid) |
| `ui/*` | `ui/html` | Membangun HTML aman |
| `lib/navigation.js` | `lib/constants` | Menu/judul/hak akses |

---

## 14. Titik Lanjut

Dokumen ini adalah **versi mendetail dari Fase 1**. Untuk fase berikutnya, gunakan dokumen masing-masing:

- **Fase 2** — [PENJELASAN_FASE_2_PONDASI_BE_DB.md](PENJELASAN_FASE_2_PONDASI_BE_DB.md) (pondasi backend & DB).
- Versi ringkasan Fase 1 — [PENJELASAN_FASE_1_PONDASI_FE.md](PENJELASAN_FASE_1_PONDASI_FE.md).

Bila ingin pola "mendetail baris-per-baris" yang sama diterapkan pada file Fase 2 (mis. `public/index.php`, `bootstrap.php`, `db.php`, `auth.php`), beri arahan lanjutan.
