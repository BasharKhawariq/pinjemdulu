# Penjelasan Fase 1 — Pondasi Frontend (FE) PinjemDulu

> **Fase 1 dari alur belajar PinjemDulu.** Tujuan fase ini: memahami *kerangka* aplikasi FE sebelum masuk ke halaman/fitur. Tanpa memahami fase ini, sulit menjelaskan "kenapa halaman X bisa muncul".
>
> Semua kode yang dibahas ada di folder [`FE/`](../FE). Cara membaca tiap blok di bawah selalu mengikuti 7 pertanyaan: **ini bagian apa → fungsinya → cara kerja → cara pakai → alurnya → kaitannya → mengapa dipakai**.

---

## 0. Gambaran Besar: Arsitektur FE

PinjemDulu FE adalah **SPA (Single Page Application) tanpa framework** — murni Vanilla JavaScript (ES Modules) + Tailwind CSS. Tidak ada React/Vue, tidak ada bundler. Browser langsung memuat modul `.js` via `<script type="module">`.

Konsekuensinya, "framework"nya harus dibangun sendiri dari beberapa pondasi:

| Pondasi | File penanggung jawab | Perumpamaan |
| :--- | :--- | :--- |
| **Shell / kerangka halaman** | `index.html` + `js/main.js` | Rangka rumah (dinding, atap, pintu) |
| **Konfigurasi runtime** | `env.js` + `js/config.js` | Meteran listrik (sumber daya & mode) |
| **Mesin template + keamanan** | `js/ui/html.js` | Cetakan & sterilisasi bahan |
| **Memori & sesi** | `js/state/store.js` + `js/state/session.js` | Lemari arsip + KTP penyimpan |
| **Jembatan ke backend** | `js/services/client.js` | Kurir + protokol kirim-terima |
| **Peta jalan (routing)** | `js/router.js` + `js/lib/route-guard.js` | Papan petunjuk + satpam |
| **Kamus** | `js/lib/constants.js` + `js/lib/navigation.js` | Buku istilah & daftar menu |

### Peta folder FE (yang relevan)

```
FE/
├─ index.html          ← shell statis (hanya 1 halaman fisik)
├─ env.js              ← window.__ENV__ (diisi saat deploy)
├─ css/
│  ├─ tokens.css       ← variabel desain (warna, radius, dll.)
│  └─ app.css          ← Tailwind prebuilt + animasi (pd-page-in, pd-rise-in)
└─ js/
   ├─ main.js          ← ENTRY POINT / orkestrator
   ├─ router.js        ← hash router
   ├─ config.js        ← pembaca konfigurasi (browser & Node)
   ├─ lib/             ← logika murni & konfigurasi (tanpa DOM)
   │  ├─ constants.js      (enum & status)
   │  ├─ navigation.js     (menu, judul halaman, hak akses)
   │  └─ route-guard.js    (aturan redirect)
   ├─ state/           ← memori aplikasi
   │  ├─ store.js          (localStorage/sessionStorage + fallback memori)
   │  ├─ session.js        (user + token JWT)
   │  └─ keranjang.js      (state keranjang)
   ├─ services/        ← pemanggil API (client.js + service per-domain)
   ├─ ui/              ← komponen tampilan (html.js, sidebar, navbar, modal, …)
   └─ pages/           ← satu file = satu halaman (render + mount)
```

---

## 1. `index.html` — Shell Statis Aplikasi

**Ini bagian apa.** Satu-satunya file HTML. Ia bukan "halaman", melainkan **rangka kosong** (shell) yang container-nya diisi JavaScript.

```html
<div id="shell-root" class="flex min-h-screen w-full bg-zinc-50 text-zinc-900">
  <div id="sidebar-container"></div>
  <div id="content-container" class="flex min-w-0 flex-1 flex-col">
    <div id="navbar-container" class="sticky top-0 z-50"></div>
    <main id="app" class="min-w-0 flex-1 p-4 sm:p-7" tabindex="-1"></main>
    <div id="footer-container"></div>
  </div>
</div>
<div id="drawer-container"></div>

<script src="env.js"></script>
<script src="vendor/lottie.min.js"></script>
<script type="module" src="js/main.js"></script>
```

**Fungsinya.** Menyediakan 7 **titik pasang (mount point)** yang masing-masing punya `id`: `sidebar-container`, `navbar-container`, `app` (isi halaman), `footer-container`, `drawer-container`, `shell-root`, `content-container`. JS akan meng-`innerHTML` ke titik-titik ini.

**Cara kerjanya.** Halaman dirender sekali oleh browser; setelah itu FE *tidak pernah* memuat HTML baru dari server. Navigasi antar-halaman = JS mengganti isi `#app`.

**Cara pakai.** Kamu tidak memanggil file ini secara langsung. Yang perlu kamu tahu: **urutan script** penting — `env.js` **harus** lebih dulu (mengisi `window.__ENV__`), baru `js/main.js` (karena `config.js` membaca `window.__ENV__`).

**Kaitannya.** `main.js` mencari elemen-elemen ini lewat `document.getElementById(...)`. Kelas Tailwind di sini (mis. `p-4 sm:p-7` di `#app`) menentukan padding konten semua halaman — inilah alasan halaman di dalamnya **tidak boleh menambah padding sendiri** (menyebabkan padding ganda).

**Mengapa begini.** Karena aplikasi vanilla, "shell" harus ada secara statis. `tabindex="-1"` di `<main>` agar bisa difokus via aksesibilitas; link "Lewati ke konten utama" untuk pembaca layar.

---

## 2. `env.js` + `js/config.js` — Konfigurasi Runtime

**Ini bagian apa.** Dua lapis konfigurasi: `env.js` (nilai yang diisi saat deploy) dan `config.js` (pembaca yang menormalkan nilainya untuk browser *dan* Node).

```js
// env.js
window.__ENV__ = {
  API_BASE_URL: 'https://pinjemdulu.cloud', // jangan diubah ke localhost:8000 pls
  ENABLE_MOCK: false, // true = mode simulasi lokal
};
```

```js
// js/config.js (inti)
function resolveApiBaseUrl() {
  if (isBrowser && typeof window.__ENV__?.API_BASE_URL === 'string') return window.__ENV__.API_BASE_URL;
  if (typeof process !== 'undefined' && process.env?.API_BASE_URL) return process.env.API_BASE_URL;
  return 'http://localhost:8000';
}
export const ENV = { API_BASE_URL: resolveApiBaseUrl(), ENABLE_MOCK: resolveEnableMock() };
```

**Fungsinya.** Menentukan **ke mana data dikirim**: ke backend produksi (`pinjemdulu.cloud`), backend dev (`localhost:8000`), atau mode mock (data palsu lokal).

**Cara kerjanya.** `config.js` melakukan **deteksi lingkungan**: di browser ia pakai `window.__ENV__`; di Node (test runner) ia pakai `process.env`; kalau tidak ada, jatuh ke default `localhost:8000`. `ENABLE_MOCK` default `false` di browser (pakai API nyata) dan `true` di Node (agar unit test tidak menembak jaringan).

**Cara pakai.** Ubah `env.js` untuk memindah target backend:
- Konsumsi backend produksi → `API_BASE_URL: 'https://pinjemdulu.cloud'`, `ENABLE_MOCK: false` (kondisi sekarang).
- Uji ke backend lokal → `API_BASE_URL: 'http://localhost:8000'`.
- Demo tanpa backend → `ENABLE_MOCK: true`.

**Kaitannya.** `services/client.js` memanggil `getApiBaseUrl()` (dari config) untuk menyusun URL. `services/auth.js` memakai `isMockEnabled()` untuk memilih jalur mock vs API nyata. **Semua** service bergantung pada config ini.

**Mengapa pisah dua file.** `env.js` = "data" (rincian mesin; sering berbeda antar-lingkungan dan tidak ikut di-bundle), `config.js` = "logika pembacaan" (satu-satunya tempat yang tahu cara membaca, termasuk saat dites di Node). Ini membuat kode test-able tanpa DOM.

---

## 3. `js/ui/html.js` — Mesin Template + Anti-XSS

**Ini bagian apa.** Pondasi paling sering dipakai. Karena tidak ada React, semua UI dibangun sebagai **string HTML**. File ini menyediakan *tagged template* `html` dan kelas `SafeHtml`.

```js
export function html(strings, ...values) {
  let result = '';
  for (let i = 0; i < strings.length; i++) {
    result += strings[i];
    if (i < values.length) result += interpolateValue(values[i]); // escape default
  }
  return new SafeHtml(result);
}
```

**Fungsinya.** Menghasilkan HTML dengan **escaping otomatis**: setiap `${nilai}` dari data pengguna otomatis di-escape (`<` → `&lt;`, dst.), sehingga input berbahaya tidak bisa menyuntik skrip (mencegah **XSS**).

**Cara kerjanya.**
1. `html\`...\`` mengiterasi potongan teks statis (`strings`) dan nilai dinamis (`values`).
2. Tiap nilai dilewatkan `interpolateValue()`:
   - `null`/`undefined`/`false` → string kosong (tidak muncul "undefined").
   - `Array` → digabung (anak-anaknya ikut di-escape) — praktis untuk me-render daftar.
   - `SafeHtml` (hasil `html\`\`` bersarang atau `raw()`) → disisipkan **apa adanya** (tidak di-escape ganda).
   - Selain itu → `escapeHtml()`.
3. Hasil akhir dibungkus `new SafeHtml(result)`.

**Cara pakai.**
```js
import { html, raw } from '../ui/html.js';

const nama = '<script>alert(1)</script>';
const markup = html`
  <div class="card">${nama}</div>            <!-- otomatis di-escape (aman) -->
  ${raw('<strong>tebalkan</strong>')}          <!-- sengaja HTML mentah (hati-hati) -->
`;
appRoot.innerHTML = markup;                    // SafeHtml otomatis jadi string
```
Gunakan `raw()` **hanya** untuk HTML yang kamu sendiri susun (bukan data pengguna).

**Alurnya.** Data dari service → dimasukkan ke `html\`\`` → `SafeHtml` → `.innerHTML = ...`. Rantai ini terjadi di *setiap* halaman.

**Kaitannya.** Diimpor hampir semua `ui/*` dan `pages/*`. `pages/inventaris.js`, `pages/keranjang.js`, dst. semuanya menyusun tampilan dengan `html\`\``. `.toString()` dipakai test (`FE/tests`) untuk memeriksa output.

**Mengapa pakai ini.** Tanpa framework, kamu kehilangan proteksi XSS. Daripada mengandalkan disiplin manual menulis `escapeHtml()` di mana-mana (mudah lupa), pola *tagged template* membuat **aman secara default** dan eksplisit hanya ketika perlu HTML mentah.

---

## 4. `js/state/store.js` + `js/state/session.js` — Memori & Sesi

### 4.1 `store.js` — Pembungkus penyimpanan

**Ini bagian apa.** Lapisan tunggal ke `localStorage`/`sessionStorage` dengan **fallback ke memori**.

**Fungsinya.** Menyimpan/memuat JSON dengan satu API (`loadFrom`, `saveTo`, `removeFrom`), semua kunci otomatis ber-prefix `pd:v1:`.

**Cara kerjanya.** `getWebStorage()` mengecek ketersediaan storage (uji tulis `__pd_probe__`); jika ada → pakai, jika tidak (mode privat/Node) → pakai `Map` memori. Nilai selalu `JSON.stringify`/`JSON.parse`. Handler khusus melempar error `QUOTA_EXCEEDED` bila browser kehabisan ruang.

**Cara pakai.**
```js
import * as store from './state/store.js';
store.saveTo('local', 'foo', { a: 1 });
const foo = store.loadFrom('local', 'foo'); // { a: 1 }
```

**Kaitannya.** Dipakai `session.js` dan `keranjang.js`. Karena ada fallback memori, unit test bisa jalan di Node tanpa DOM.

**Mengapa.** Menyembunyikan perbedaan browser vs Node, dan mengelompokkan semua kunci ke satu namespace (`pd:v1:`) agar mudah di-reset (`store.reset()`).

### 4.2 `session.js` — Sesi login & token

**Ini bagian apa.** Sumber kebenaran "siapa yang sedang login" dan token JWT-nya.

**Fungsinya.** Menyimpan `user` + `token` dengan **pola hybrid multi-tab**:
- `sessionStorage` (`pd:v1:session`, `pd:v1:token`) → identitas **per-tab** (independen).
- `localStorage` → salinan agar tab baru/restart browser tetap login.

**Cara kerjanya.**
- `getToken()`/`getUser()` → `readHybrid()`: utamakan nilai tab; kalau kosong, ambil dari localStorage lalu salin ke tab.
- `writeBoth()` menulis ke kedua storage; `removeBoth()` menghapus keduanya.
- `login(user, token)` → set token + simpan user + **`dispatchSessionChange(user)`** (memancarkan event `pd:session-change`).
- `logout()` → hapus sesi + token + pancarkan event `null`.
- `expireSession(failedToken)` → dipanggil saat token ditolak (401/akun nonaktif); hanya menghapus salinan localStorage bila tokennya sama dengan yang gagal, agar tab lain yang lebih baru tidak ikut logout.

**Cara pakai.**
```js
import { login, getUser, logout } from './state/session.js';
login(userObj, token);   // setelah berhasil autentikasi
const user = getUser();  // di mana pun butuh identitas aktif
```

**Kaitannya.** `services/client.js` memanggil `getToken()` untuk menyisipkan header `Authorization` dan `expireSession()` saat 401. `main.js` mendengarkan `pd:session-change` untuk me-render ulang shell. `route-guard.js` menentukan redirect berdasarkan `user`.

**Mengapa hybrid.** Satu mahasiswa bisa login di beberapa tab dengan OKI berbeda (konsep multi-OKI) — tab aktif harus independen, tapi membuka tab baru tidak boleh memaksa login ulang.

---

## 5. `js/services/client.js` — Jembatan ke Backend

**Ini bagian apa.** Klien HTTP tunggal. **Semua** panggilan ke backend lewat sini.

**Fungsinya.** `apiFetch()` = wrapper `fetch` yang otomatis menangani: base URL, header JSON, token JWT, parsing respons, format error terstruktur, indikator loading global, dan auto-expire sesi.

**Cara kerjanya (langkah `apiFetch`).**
1. `notifyLoadingState(+1)` → memancarkan `pd:loading-state` (menyalakan spinner/progress bar di navbar).
2. Susun URL: jika endpoint sudah `http(s)://` pakai langsung, selain itu `baseUrl + endpoint`.
3. **Sisipkan token** dari `getToken()` sebagai `Authorization: Bearer ...` (kecuali sudah diatur manual).
4. Body: objek → `JSON.stringify` + `Content-Type: application/json`; `FormData`/`Blob` → biarkan browser mengatur header (boundary).
5. `fetch` → status `204` → `null`. Lainnya: parse JSON/teks.
6. Jika `!response.ok`: susun `Error` dengan `statusCode`, `code`, `errors`, `data`; bila 401 (atau 403 `AKUN_NONAKTIF` di `/api/me`) **dan** token kita yang terkirim → `expireSession(sentAuthToken)`.
7. `finally` → `notifyLoadingState(-1)` (mematikan spinner).

**Cara pakai.**
```js
import { apiFetch } from '../services/client.js';
const data = await apiFetch('/api/inventaris', { method: 'GET' });
await apiFetch('/api/login', { method: 'POST', body: { nim, password } });
```

**Alurnya.** Halaman memanggil *service per-domain* (mis. `services/inventaris.js`) → yang di dalamnya memanggil `apiFetch()` → yang memakai config (URL), session (token), dan memancarkan event loading.

**Kaitannya.** `services/auth.js`, `inventaris.js`, `peminjaman.js`, dst. semuanya di atas `client.js`. `main.js` mendengarkan `pd:loading-state` untuk memunculkan indikator.

**Mengapa satu gerbang.** Menghindari duplikasi logika token/header/error di puluhan tempat. Jika protokol backend berubah (mis. format error), cukup satu file diperbaiki.

---

## 6. Router & Route Guard — Peta Jalan dan Satpam

### 6.1 `js/router.js` — Hash Router

**Ini bagian apa.** Pengatur navigasi berbasis **hash** (`#/inventaris`, `#/kelola/peminjaman`). Di SPA vanilla, `hash` adalah "alamat" halaman tanpa memuat ulang server.

**Fungsinya.** Memetakan `hash` → modul halaman, memanggil siklus hidup `render`/`mount`/`unmount`, dan menyediakan `navigate()`.

**Cara kerjanya.**
- `MODULES` = kamus `nama rute → modul halaman` (mis. `inventaris: InventarisPage`).
- `handleRouteChange(appRoot, ctx)`:
  1. Ambil hash & user.
  2. `resolveRoute({ hash, user })` (dari route-guard) → hasilnya `redirect` atau `render`.
  3. Jika `redirect` → `navigate(to, true)`.
  4. Jika `render` → `unmountCurrentPage()` lalu `render(appRoot)` (isi HTML) → `await mount(appRoot, pageCtx)` (pasang event/efek), simpan fungsi unmount.
  5. Bangun `pageCtx` = `{ route, path, params, query, user }` yang diteruskan ke halaman.
- `parseQueryParams()` membaca `?x=y` di hash (mis. filter katalog).
- `navigate(path, replace)` mengubah `window.location.hash` (atau `replace`).

**Cara pakai (dari mana pun).**
```js
import { navigate } from './router.js';
navigate('#/inventaris/12');               // pindah halaman
navigate('#/inventaris?kategori=3', true); // ganti filter tanpa menambah riwayat
```

**Kaitannya.** Dipanggil `main.js` (saat `hashchange`), tombol aksi (mis. logout → `navigate('#/login')`), dan tautan `href="#/..."` di sidebar/navbar.

**Mengapa hash, bukan History API.** Hash tidak butuh konfigurasi server (server statis apa pun bisa menghidangkan SPA), sekaligus memberi tombol back/forward gratis.

### 6.2 `js/lib/route-guard.js` — Aturan Akses (murni)

**Ini bagian apa.** Fungsi **murni** tanpa DOM: `(hash, user) → keputusan rute`. Ini otak aturan "boleh atau tidak".

**Fungsinya.** Memutuskan: boleh render rute apa, atau harus dialihkan ke mana — berdasarkan status login dan peran (Peminjam vs PJ).

**Cara kerjanya (`resolveRoute`).** Berurutan:
1. `#/reset-password` selalu boleh (tautan token tanpa perlu login).
2. **Belum login** → hanya `#/login` yang boleh; selain itu redirect ke `#/login`.
3. **Sudah login** membuka `#/login`/root → redirect ke default sesuai peran (`isPenanggungJawab()` → `#/dashboard-pj`, Peminjam → `#/inventaris`).
4. **Peminjam** membuka `#/kelola*` → redirect ke `#/inventaris` (Peminjam dilarang area pengelolaan).
5. Pencocokan rute sah (termasuk pola regex seperti `#/inventaris/:id/ajukan`, `#/kelola/inventaris/:id/ubah` → mengisi `params`).
6. Tidak dikenal → `{ route: 'notfound' }`.

**Cara pakai.** Tidak dipanggil langsung oleh halaman; dipakai `router.js` (`handleRouteChange`). Fungsi pembantu `isPenanggungJawab(user)`, `getDefaultRouteForUser(user)` juga dipakai tempat lain.

**Kaitannya.** `router.js` → `route-guard.js` → `lib/constants.js` (`ROLES`). `lib/navigation.js` (`canAccess`) mengulang aturan serupa untuk keperluan menu.

**Mengapa murni & terpisah.** Karena tidak menyentuh DOM, aturan redirect bisa **diuji unit** tanpa browser. Pemisahan "aturan" (guard) dari "eksekusi" (router) membuat logika izin mudah dilacak saat presentasi.

---

## 7. `js/main.js` — Orkestrator Shell (Entry Point)

**Ini bagian apa.** File yang dijalankan pertama (`<script type="module">`). Ia "menyalakan" seluruh aplikasi: menyiapkan shell, mendengar event, dan menjalankan routing.

**Fungsinya.** Mengikat semua pondasi: state → routing → render shell → event global.

**Cara kerjanya (yang penting untuk dipahami).**

- **`initApp()`** dipanggil setelah `DOMContentLoaded`. Isinya:
  - `setupModalScrollLock()` → mengunci scroll saat modal terbuka (MutationObserver pada `dialog[open]`, `[data-modal-backdrop]`, …).
  - `setupLottieLoading()` → memasang/menghancurkan animasi Lottie pada elemen `[data-pd-lottie]` secara dinamis.
  - Mengambil 7 mount point, membaca status sidebar dari localStorage.
  - **`renderShell()`** → menyusun ulang kerangka: menentukan mode login vs aplikasi, lalu mengisi `sidebar`, `navbar`, `drawer`, `footer`, dan `document.title`.
  - **`route()`** (fungsi utama navigasi):
    ```js
    async function route() {
      persistSidebarGroupState();
      if (drawerOpen) drawerOpen = false;
      renderShell();                       // 1. gambar kerangka
      const user = getUser();
      if (user) refreshBadges().catch(() => {});
      await handleRouteChange(mainEl, { user }); // 2. isi #app via router
      renderShell();                       // 3. segarkan (mis. badge terbaru)
      playPageEnter(mainEl);               // 4. animasi masuk halaman
    }
    ```
  - **Event global** (didengarkan sekali di `document`/`window`):
    - `click` pada `[data-action]` → **event delegation** untuk `toggle-sidebar`, `select-oki`, `open-drawer`, `logout`, dst.
    - `keydown` `Escape` → menutup modal/drawer/oki-menu.
    - `hashchange` → `route()`.
    - `pd:session-change` → reset state & `route()` (login/logout/switch OKI).
    - `pd:peminjaman-changed`, `pd:keranjang-changed`, `pd:notifications-changed` → segarkan badge/shell.
    - `pd:loading-state` → menyalakan/mematikan indikator loading di navbar.
  - `checkSession()` di akhir → menyinkronkan sesi ke backend; bila gagal, sesi lokal di-expire.

**Cara pakainya.** Tidak ada yang meng-import `main.js`; ia berjalan sendiri saat halaman dibuka. Developer biasanya **menambah `data-action`** pada tombol untuk memakai event delegation, atau **memancarkan event** (`window.dispatchEvent(new CustomEvent('pd:...'))`) untuk memicu pembaruan shell.

**Alurnya (end-to-end, dari membuka situs sampai halaman tampil).**
```
buka index.html
   → muat env.js (isi window.__ENV__)
   → muat js/main.js (module)
      → DOMContentLoaded → initApp()
         → pasang modal-scroll-lock, lottie, event global
         → checkSession()  (sinkron sesi ke backend)
         → route()
            → renderShell()   (sidebar/navbar/footer sesuai user)
            → handleRouteChange()
               → resolveRoute()  (route-guard: redirect atau render?)
               → render(appRoot) (halaman mengisi #app, pakai html`` + apiFetch)
               → mount(appRoot)  (pasang event halaman, ambil data via services)
            → renderShell() lagi (badge terbaru)
            → playPageEnter(mainEl) (animasi pd-page-in)
```

**Kaitannya.** `main.js` menarik hampir semua pondasi: `session` (user), `keranjang` (jumlah badge), `services/auth` (checkSession/switchOki), `ui/*` (sidebar/navbar/footer/modal/icons), `router` (handleRouteChange/navigate), `lib/navigation` (judul), `services/badge`.

**Mengapa satu orkestrator.** Karena tidak ada framework yang mengatur siklus hidup, `main.js` berperan sebagai "framework buatan sendiri": satu tempat yang mengikat state, routing, dan render shell — sehingga halaman hanya perlu fokus pada kontennya.

---

## 8. `js/lib/constants.js` + `js/lib/navigation.js` — Kamus Bersama

**Ini bagian apa.** Dua modul konfigurasi murni (tanpa DOM) yang dipakai lintas fitur.

**`constants.js`** — satu sumber kebenaran untuk istilah:
- `ROLES` (`peminjam`, `penanggung_jawab`), `STATUS_PEMINJAMAN` (nilai API snake_case: `menunggu_persetujuan`, `disetujui`, …), `STATUS_REQUEST_PJ`, `KONDISI_BARANG`, `STATUS_AKUN`.
- Pemetaan label tampilan (`LABEL_STATUS_PEMINJAMAN`, `getStatusLabel(status, konteks)`) dan warna badge (`STATUS_PEMINJAMAN_VARIANT`).
- `normalizeStatusPeminjaman()` — menormalkan input status mentah (DB/mock) ke nilai enum.
- `STATUS_MENAHAN_BARANG` — status yang "menahan" kuota barang.

Cara pakai: `import { STATUS_PEMINJAMAN, getStatusLabel } from '../lib/constants.js';`

**`navigation.js`** — definisi menu & judul:
- `NAV_PEMINJAM` / `NAV_PENANGGUNG_JAWAB` — struktur menu sidebar per peran (termasuk grup "Pengajuan Saya", "Pengelolaan").
- `getNavForRole(role)` — mengembalikan menu + **badge** sesuai data.
- `getPageTitle(hash)` — judul & ikon untuk navbar/document.title.
- `isActivePath()`, `canAccess()`, `getInitials()`.

**Kaitannya.** `route-guard.js` memakai `ROLES`; `main.js` memakai `getPageTitle` dan `renderSidebar` (yang mengonsumsi `getNavForRole`); halaman memakai `getStatusLabel`/variant untuk chip status.

**Mengapa dipusatkan.** Menghindari *string literal* tersebar (`'disetujui'`, `'Peminjam'`) yang rawan salah ketik. Bila kontrak API berubah, cukup ubah di satu file.

---

## 9. Tabel Kaitan Antar-Pondasi (ringkas untuk presentasi)

| Dari | Memanggil / Bergantung pada | Untuk apa |
| :--- | :--- | :--- |
| `index.html` | `env.js`, `js/main.js` | Menyediakan mount point & memuat entry |
| `js/main.js` | `state/session`, `services/auth`, `ui/*`, `router`, `lib/navigation`, `services/badge` | Mengorkestrasi shell & routing |
| `js/router.js` | `lib/route-guard`, `pages/*` | Memutuskan & merender halaman |
| `lib/route-guard.js` | `lib/constants` | Aturan redirect berbasis peran |
| `pages/*` | `ui/html`, `services/*`, `state/*` | Menyusun tampilan & mengambil data |
| `services/*` | `services/client`, `config` | Memanggil API dengan token |
| `services/client.js` | `config`, `state/session` | URL, header JWT, loading, expire |
| `state/session.js` | `state/store` | Simpan user & token (hybrid) |
| `ui/*` | `ui/html` | Membangun HTML aman |

---

## 10. Rangkuman Fase 1 (7 pertanyaan inti)

Untuk setiap blok, jawaban ringkasnya:

- **Ini bagian apa?** → `index.html` (shell), `config`/`env` (konfigurasi), `ui/html` (template+anti-XSS), `state/*` (memori & sesi), `services/client` (jembatan API), `router`+`route-guard` (navigasi & izin), `main.js` (orkestrator), `constants`/`navigation` (kamus).
- **Fungsinya buat apa?** → Menyediakan fondasi agar halaman bisa dirender, berkomunikasi dengan backend, mengingat sesi, dan dinavigasi tanpa memuat ulang halaman.
- **Cara kerjanya?** → `index.html` menyediakan container; `main.js` menyusun shell; `router` memilih halaman; halaman memakai `html\`\`` (aman) + `apiFetch` (data); `session` menyimpan identitas.
- **Cara pakainya?** → Halaman cukup mengekspor `render(ctx)`/`mount(ctx)`; tombol pakai `data-action`; navigasi pakai `navigate('#/...')`; data via `services/*`.
- **Alurnya?** → buka → `initApp` → `checkSession` → `route` → `renderShell` → `resolveRoute` → `render`/`mount` → `playPageEnter`.
- **Kaitannya?** → Semua bermuara di `main.js`; data mengalir lewat `services/client` → `config` + `session`.
- **Mengapa pakai itu?** → Vanilla + ES Modules tanpa framework → harus membangun pondasi sendiri: template aman (anti-XSS), router hash (tanpa server khusus), satu gerbang API (hindari duplikasi), state terpusat (konsisten).

---

## 11. Titik Lanjut

Setelah Fase 1 dikuasai, fase berikutnya membahas **Pondasi Backend/DB** (bootstrap PHP, koneksi PDO, routing REST, pemanggilan `v_*`/`sp_*`), lalu **Alur Utama** (login → katalog → keranjang → pengajuan → persetujuan → pengambilan → pengembalian).
