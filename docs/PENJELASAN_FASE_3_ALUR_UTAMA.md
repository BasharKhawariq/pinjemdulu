# Penjelasan Fase 3 — Alur Utama (Siklus Peminjaman End-to-End)

> **Fase 3 dari alur belajar PinjemDulu.** Fase 1 membahas pondasi FE, Fase 2 pondasi BE & DB. Fase 3 menelusuri **satu siklus bisnis lengkap** dari ujung ke ujung — memakai siklus inti PinjemDulu: **peminjaman barang**.
>
> Tujuannya: mampu menjawab "kalau Peminjam menekan tombol *Kirim*, apa saja yang terjadi?" mulai dari klik di browser, sampai baris berubah di PostgreSQL, sampai UI ter-refresh.
>
> Cara membaca tiap langkah di bawah selalu mengikuti 7 pertanyaan: **ini bagian apa → fungsinya → cara kerja → cara pakai → alurnya → kaitannya → mengapa dipakai**.

---

## 0. Peta Siklus & Mesin Status

Siklus peminjaman PinjemDulu punya 6 status tersimpan + 1 status virtual:

| Status (DB `status_peminjaman`) | Arti | Siapa yang memicu |
| :--- | :--- | :--- |
| `Diajukan` | Pengajuan baru masuk | Peminjam |
| `Disetujui` | Disetujui PJ, menunggu pengambilan | PJ |
| `Ditolak` | Ditolak PJ (kuota otomatis dilepas) | PJ |
| `Dipinjam` | Barang sudah diambil fisik | PJ |
| `Pengembalian` | Peminjam mengajukan pengembalian, menunggu konfirmasi | Peminjam |
| `Selesai` | Pengembalian dikonfirmasi PJ, kuota dilepas | PJ |
| `Terlambat` | **Virtual** — TIDAK disimpan; dihitung di view bila `tgl_selesai < hari ini` sementara masih `Dipinjam` | (view `v_pengembalian_detail`) |

Transisi yang **sah** dijaga database (`trg_peminjaman_transisi`):

```
Diajukan ─► Disetujui ─► Dipinjam ─► Pengembalian ─► Selesai
   │
   └──────► Ditolak
```

Yang tidak ada di daftar itu akan **ditolak** DB dengan `RAISE EXCEPTION`. Status `Menunggu`/`Dikembalikan` milik tabel `pengembalian` (lihat bagian 5–6).

Adaptasi label FE: nilai API `menunggu_persetujuan`/`sedang_dipinjam`/dst. dipetakan ke label UI di [`constants.js`](../FE/js/lib/constants.js) (`getStatusLabel`).

---

## Langkah 1 — Peminjam Mengajukan Peminjaman

**Ini bagian apa.** Titik masuk siklus. Bisa lewat satu barang ([`ajukan.js`](../FE/js/pages/ajukan.js)) atau banyak barang sekaligus lewat keranjang ([`keranjang.js`](../FE/js/pages/keranjang.js)).

**Fungsinya buat apa.** Membuat baris `peminjaman` baru berstatus `Diajukan`, sekaligus **memvalidasi semua aturan** (H+2, kondisi, OKI sendiri, kuota) sebelum data masuk.

**Cara kerjanya (FE).** Di [`keranjang.js`](../FE/js/pages/keranjang.js#L606-L631) `executeSubmit()` memanggil service:

```js
await createPeminjamanBatch({
  startDate, endDate, keperluan,
  items: items.map((it) => ({ idInventaris: it.idInventaris, jumlahPinjam: it.jumlah })),
});
// sukses → clearKeranjang() → dialog sukses
// gagal  → err.errors.items → tandai barang mana yang ditolak
```

Service [`peminjaman.js::createPeminjamanBatch`](../FE/js/services/peminjaman.js#L576-L603) mengirim satu request `POST /api/peminjaman/batch` (bukan satu per barang):

```js
const res = await apiFetch('/api/peminjaman/batch', {
  method: 'POST',
  body: { tglMulai: startDate, tglSelesai: endDate, keperluan, items: [...] },
});
```

**Cara kerjanya (BE).** Rute `POST /api/peminjaman/batch` (akses `user`) → [`katalog.php::h_ajukan_peminjaman_batch`](../BE/src/handlers/katalog.php#L183-L253):
1. Validasi bentuk (`f_date`, `f_str`) + gabung item duplikat (kuantitas diakumulasi).
2. Bungkus semuanya dalam **satu transaksi** `db_tx(...)`.
3. Untuk tiap barang, panggil SP:

```php
db_val('SELECT sp_ajukan_peminjaman(CAST(:nim AS varchar), CAST(:inv AS integer), CAST(:jml AS integer),
                                    CAST(:m AS date), CAST(:s AS date), CAST(:kep AS varchar), CAST(:org AS integer))', [...]);
```

4. Bila salah satu `RAISE EXCEPTION` (SQLSTATE `P0001`), seluruh batch di-`rollback` dan BE mengembalikan **422** dengan `errors.items` = `[{idInventaris, alasan}]`.

**Cara kerjanya (DB).** [`sp_ajukan_peminjaman`](../BE/database/01_skema_final.sql#L968-L981) hanya `INSERT` — **semua aturan ada di trigger** [`trg_validasi_peminjaman`](../BE/database/01_skema_final.sql#L466-L500) yang jalan `BEFORE INSERT`:

```sql
NEW.status := 'Diajukan'; NEW.tanggal_pengajuan := fn_hari_ini(); ...
SELECT * INTO v_inv FROM inventaris WHERE id_inventaris = NEW.id_inventaris AND deleted_at IS NULL FOR UPDATE; -- kunci baris
IF v_inv.kondisi = 'Rusak' THEN RAISE EXCEPTION 'Barang berkondisi Rusak tidak dapat dipinjam'; END IF;
IF v_inv.id_organisasi = NEW.id_organisasi_peminjam THEN RAISE EXCEPTION 'Barang milik OKI Anda tidak dapat dipinjam'; END IF;
IF NEW.tgl_mulai < fn_hari_ini() + 2 THEN RAISE EXCEPTION 'Tanggal mulai paling cepat H+2 dari tanggal pengajuan'; END IF;
IF EXISTS (SELECT 1 FROM fn_kalender_ketersediaan(...) k WHERE k.sisa_unit < NEW.jumlah_pinjam) THEN
  RAISE EXCEPTION 'Kuota unit tidak mencukupi pada tanggal yang dipilih'; END IF;
```

**Cara pakainya.** Peminjam memilih barang di katalog → menambah ke keranjang → mengisi rentang tanggal + keperluan → menekan *Kirim*.

**Alurnya.**
```
keranjang.js executeSubmit()
  → peminjaman.js createPeminjamanBatch()  → apiFetch POST /api/peminjaman/batch
    → katalog.php h_ajukan_peminjaman_batch()  → db_tx(sp_ajukan_peminjaman × n)
      → trg_validasi_peminjaman (BEFORE INSERT) → lolos → INSERT, atau RAISE EXCEPTION (P0001)
    → 201 {created:[…]}  atau  422 {code:'BATCH_GAGAL', errors:{items:[…]}}
  → FE: sukses → clearKeranjang(); gagal → tandai barang penghalang
```

**Kaitannya.** FE bergantung pada `client.js` (`apiFetch`) dan service peminjaman; BE pada `katalog.php` + `helpers.php` (`db_tx`, `map_pg_error`); DB pada SP + trigger + `fn_kalender_ketersediaan`. Status hasil: **`Diajukan`**.

**Mengapa pakai itu.**
- **Batch dalam satu transaksi** → mencegah "sebagian masuk sebagian gagal"; konsisten dengan mental model keranjang ("semua atau tidak sama sekali").
- **Aturan di trigger, bukan di PHP** → satu sumber kebenaran; `FOR UPDATE` mengunci baris barang untuk mencegah *over-booking* saat pengajuan bersamaan.
- **`RAISE EXCEPTION` → 422** lewat `map_pg_error` → FE menerima pesan aturan bisnis berbahasa Indonesia tanpa BE menyalin logikanya.

---

## Langkah 2 — PJ Menyetujui / Menolak

**Ini bagian apa.** Langkah keputusan PJ untuk barang milik OKI-nya ([`kelola-peminjaman.js`](../FE/js/pages/kelola-peminjaman.js) / [`dashboard-pj.js`](../FE/js/pages/dashboard-pj.js)).

**Fungsinya buat apa.** Mengubah status `Diajukan → Disetujui` atau `Diajukan → Ditolak` (+ alasan). Saat ditolak, **kuota otomatis dilepas**.

**Cara kerjanya (FE).** [`kelola-peminjaman.js`](../FE/js/pages/kelola-peminjaman.js#L888) memanggil `updateMockPeminjamanStatus(targetId, nextStatus, …)`; di [service `peminjaman.js`](../FE/js/services/peminjaman.js#L678-L692) fungsi ini menerjemahkan ke endpoint:

```js
if (isApprove) return apiFetch(`/api/kelola-peminjaman/${cleanId}/setujui`, { method:'POST' });
else           return apiFetch(`/api/kelola-peminjaman/${cleanId}/tolak`, { method:'POST', body:{ alasan } });
```

**Cara kerjanya (BE).** Rute `POST /api/kelola-peminjaman/{id}/setujui|tolak` (akses `pj`) → [`kelola_peminjaman.php::h_kp_setujui`](../BE/src/handlers/kelola_peminjaman.php#L40-L64):
1. `pinjam_milik_oki($id)` — pastikan peminjaman ini milik OKI si PJ (`v_peminjaman_detail`), jika tidak → **404**.
2. Panggil SP:

```php
db_one("SELECT sp_proses_peminjaman(CAST(:id AS integer), CAST(:nim AS varchar), 'Setujui', NULL)", [...]);
```

**Cara kerjanya (DB).** [`sp_proses_peminjaman`](../BE/database/01_skema_final.sql#L984-L1019):
```sql
SELECT … FROM peminjaman p JOIN inventaris i … WHERE p.id_peminjaman = … FOR UPDATE OF p;  -- kunci
PERFORM fn_pastikan_pj(p_pj_nim, v_org);              -- harus PJ OKI pemilik barang
IF v_status <> 'Diajukan' THEN RAISE EXCEPTION 'Pengajuan sudah diproses'; END IF;
-- Setujui: cek ulang kuota saat ini
IF EXISTS (SELECT 1 FROM fn_kalender_ketersediaan(v_inv, v_tgl_mulai-1, v_tgl_selesai+1, p_id_peminjaman) k
           WHERE k.sisa_unit < v_jumlah) THEN
  RAISE EXCEPTION 'Kuota unit tidak mencukupi untuk menyetujui peminjaman ini …'; END IF;
UPDATE peminjaman SET status='Disetujui', diproses_oleh=p_pj_nim WHERE …;
-- Tolak: butuh alasan; kuota otomatis kembali (Ditolak tidak menahan kuota)
```

**Cara pakainya.** PJ membuka *Kelola Peminjaman* → memilih baris `Diajukan` → *Setujui* atau *Tolak* (wajib isi alasan).

**Alurnya.**
```
kelola-peminjaman.js → updateMockPeminjamanStatus(id,'Disetujui')
  → POST /api/kelola-peminjaman/{id}/setujui (guard 'pj')
    → h_kp_setujui(): pinjam_milik_oki() → sp_proses_peminjaman()
      → fn_pastikan_pj + cek kuota → UPDATE status='Disetujui'
    → 200 {message}
  → FE reload tabel
```

**Kaitannya.** Menggunakan `auth.php` (guard `pj` → `me()['id_organisasi']` sebagai filter kepemilikan), `helpers.php`, dan `v_peminjaman_detail`. Status hasil: **`Disetujui`** atau **`Ditolak`**.

**Mengapa pakai itu.** **Cek kepemilikan di BE (`pinjam_milik_oki`) + cek otoritas di DB (`fn_pastikan_pj`)** = pertahanan berlapis: PJ tak bisa memproses peminjaman OKI lain walau menebak ID. Validasi kuota diulang saat menyetujui ("Pendekatan B") karena kuota bisa berubah sejak pengajuan.

---

## Langkah 3 — Pengambilan Barang (PJ)

**Ini bagian apa.** Pencatatan serah-terima fisik barang: PJ mencatat tanggal + foto pengambilan ([`kelola-peminjaman.js`](../FE/js/pages/kelola-peminjaman.js#L759)).

**Fungsinya buat apa.** Mengubah `Disetujui → Dipinjam`, menyimpan tanggal & foto pengambilan, dan **mencatat kondisi barang saat keluar** (`kondisi_sebelum`).

**Cara kerjanya (FE).** `updateMockPeminjamanPickup(id, {tanggalPengambilan, fotoPengambilan})` di [service](../FE/js/services/peminjaman.js#L717-L736) membangun `FormData` (multipart) dan mengirim:

```js
formData.set('tanggal', tgl); formData.set('foto', fotoFile || blob);
return apiFetch(`/api/kelola-peminjaman/${cleanId}/pengambilan`, { method:'POST', body: formData });
```

**Cara kerjanya (BE).** [`h_kp_pengambilan`](../BE/src/handlers/kelola_peminjaman.php#L67-L82):
1. Validasi `tanggal` (`f_date`) + `foto` (`upload_validasi` → wajib, JPG/PNG ≤2 MB).
2. `pinjam_milik_oki($id)`.
3. Simpan file → `storage_put('pengambilan', $foto)` (bucket **privat**, URL bertanda tangan).
4. Panggil SP, dan bila gagal → hapus file (via `bersihkan_jika_gagal`):

```php
$path = storage_put('pengambilan', $foto);
bersihkan_jika_gagal([$path], fn() => db_one(
  'SELECT sp_pengambilan_barang(CAST(:id AS integer), CAST(:nim AS varchar), CAST(:tgl AS date), CAST(:path AS text))', [...]));
```

**Cara kerjanya (DB).** [`sp_pengambilan_barang`](../BE/database/01_skema_final.sql#L1021-L1034) → `UPDATE peminjaman SET status='Dipinjam', tanggal_pengambilan=…, foto_pengambilan_path=…`. Lalu trigger [`trg_peminjaman_transisi`](../BE/database/01_skema_final.sql#L503-L521) menyimpan kondisi keluar:

```sql
IF NEW.status = 'Dipinjam' THEN
  SELECT kondisi INTO NEW.kondisi_sebelum FROM inventaris WHERE id_inventaris = NEW.id_inventaris;
  NEW.tanggal_pengambilan := COALESCE(NEW.tanggal_pengambilan, fn_hari_ini());
END IF;
```

**Cara pakainya.** PJ membuka baris `Disetujui` → *Konfirmasi Pengambilan* → unggah foto + tanggal.

**Alurnya.**
```
kelola-peminjaman.js → updateMockPeminjamanPickup(id,{…})  → FormData (multipart)
  → POST /api/kelola-peminjaman/{id}/pengambilan
    → h_kp_pengambilan(): upload_validasi → storage_put('pengambilan') → sp_pengambilan_barang()
      → trg_peminjaman_transisi: catat kondisi_sebelum → status='Dipinjam'
    → 200 {message}
```

**Kaitannya.** Menyentuh `storage.php` (unggah), `helpers.php` (`bersihkan_jika_gagal`, `upload_validasi`), `kelola_peminjaman.php`, SP + trigger transisi. Status hasil: **`Dipinjam`**.

**Mengapa pakai itu.** **Foto + tanggal disimpan** = bukti serah-terima. **`kondisi_sebelum` dicatat otomatis trigger** (bukan dari input FE) memungkinkan perbandingan kondisi sebelum/sesudah tanpa bisa dimanipulasi klien. **Rollback file** bila SP gagal mencegah file "yatim" di storage.

---

## Langkah 4 — Peminjam Mengajukan Pengembalian

**Ini bagian apa.** Peminjam menyatakan barang akan/harus dikembalikan ([`peminjaman.js`](../FE/js/pages/peminjaman.js#L403), [`pengembalian.js`](../FE/js/pages/pengembalian.js#L463)).

**Fungsinya buat apa.** Membuat baris `pengembalian` berstatus `Menunggu`, dan mengubah peminjaman `Dipinjam → Pengembalian`. Status `Terlambat` (virtual) juga bisa diajukan pengembalian dari sini.

**Cara kerjanya (FE).** `ajukanPengembalian(id)` di [service `pengembalian.js`](../FE/js/services/pengembalian.js#L193-L198):

```js
return apiFetch(`/api/pengajuan-saya/peminjaman/${id}/pengembalian`, { method:'POST' });
```

Bila sebelumnya sempat **Ditolak PJ**, tombol *Ajukan Kembali* memakai `ajukanUlangPengembalian(idPengembalian)` → `POST …/pengembalian/{id}/ajukan-ulang`.

**Cara kerjanya (BE).** [`h_saya_ajukan_pengembalian`](../BE/src/handlers/pengajuan_saya.php#L75-L90):
1. `ambil_atau_404` — pastikan peminjaman milik user ini (`nim` + `id_organisasi_peminjam`) → jika bukan → **404**.
2. Panggil `sp_ajukan_pengembalian(id, nim)`.

**Cara kerjanya (DB).** [`sp_ajukan_pengembalian`](../BE/database/01_skema_final.sql#L1038-L1056):
```sql
IF EXISTS (SELECT 1 FROM pengembalian WHERE id_peminjaman=… AND status='Ditolak') THEN
  UPDATE pengembalian SET status='Menunggu', tanggal_diajukan=fn_hari_ini(), alasan_penolakan=NULL …  -- ajukan ulang
ELSIF v_status = 'Dipinjam' THEN
  INSERT INTO pengembalian (id_peminjaman) VALUES (…) RETURNING id_pengembalian INTO v_id;
ELSE RAISE EXCEPTION 'Peminjaman tidak berstatus Dipinjam'; END IF;
```
Trigger [`trg_pengembalian_validasi`](../BE/database/01_skema_final.sql#L582-L592) memaksa `status='Menunggu'` saat INSERT, dan [`trg_pengembalian_sinkron`](../BE/database/01_skema_final.sql#L597-L612) menyinkronkan peminjaman:
```sql
IF NEW.status = 'Menunggu' THEN
  UPDATE peminjaman SET status='Pengembalian' WHERE id_peminjaman=NEW.id_peminjaman AND status='Dipinjam';
```

**Cara pakainya.** Peminjam membuka *Pengajuan Saya → Peminjaman*, memilih baris `Dipinjam`/`Terlambat`, menekan *Ajukan Pengembalian*.

**Alurnya.**
```
peminjaman.js / pengembalian.js → ajukanPengembalian(id) / ajukanUlangPengembalian(id)
  → POST /api/pengajuan-saya/peminjaman/{id}/pengembalian  (atau …/pengembalian/{id}/ajukan-ulang)
    → h_saya_ajukan_pengembalian(): cek kepemilikan → sp_ajukan_pengembalian()
      → trg_pengembalian_validasi (status Menunggu) + trg_pengembalian_sinkron (peminjaman → Pengembalian)
    → 201 {idPengembalian}
```

**Kaitannya.** `pengajuan_saya.php` + `sp_ajukan_pengembalian` + dua trigger pengembalian. Status hasil: pengembalian **`Menunggu`**, peminjaman **`Pengembalian`**.

**Mengapa pakai itu.** **Satu SP menangani dua jalur** (ajukan baru & ajukan ulang setelah ditolak) memakai kembali baris yang sudah ada → menghindari duplikasi & mempertahankan riwayat. **Sinkronisasi otomatis via trigger** menjaga peminjaman & pengembalian selalu konsisten tanpa BE harus ingat meng-update keduanya.

---

## Langkah 5 — PJ Mengonfirmasi / Menolak Pengembalian

**Ini bagian apa.** Langkah penutup: PJ memeriksa kondisi barang & mengonfirmasi ([`kelola-pengembalian.js`](../FE/js/pages/kelola-pengembalian.js#L1141)).

**Fungsinya buat apa.** Mengubah pengembalian `Menunggu → Dikembalikan` (atau `→ Ditolak`). Saat `Dikembalikan`: **kondisi inventaris diperbarui** dan peminjaman menjadi **`Selesai`** (kuota dilepas).

**Cara kerjanya (FE).** `updateMockPengembalianStatus(id, status, extra)` di [service](../FE/js/services/pengembalian.js#L230-L263) membangun `FormData`:

```js
formData.set('jumlah', …); formData.set('tanggal', …);
formData.set('kondisi', String(extra.kondisiPengembalian||'Baik').toLowerCase()==='rusak' ? 'Rusak':'Baik');
if (extra.sanksi) formData.set('sanksi', …);
formData.set('foto', fotoFile || blob);
return apiFetch(`/api/kelola-pengembalian/${cleanId}/setujui`, { method:'POST', body: formData });
// atau /tolak { alasan }
```

**Cara kerjanya (BE).** [`h_kg_setujui`](../BE/src/handlers/kelola_pengembalian.php#L43-L63):
1. Validasi `jumlah` (1..999), `tanggal`, `kondisi` ∈ {`Baik`,`Rusak`}, `foto` (wajib), `sanksi` (opsional).
2. `kembali_milik_oki($id)` — kepemilikan OKI, else 404.
3. `storage_put('kondisi', $foto)` (bucket **privat**).
4. Panggil SP `sp_setujui_pengembalian(…)` — bila gagal, foto dihapus kembali.

**Cara kerjanya (DB).** [`sp_setujui_pengembalian`](../BE/database/01_skema_final.sql#L1058-L1079):
```sql
PERFORM fn_pastikan_pj(p_pj_nim, v_org);
IF v_status <> 'Menunggu' THEN RAISE EXCEPTION 'Pengembalian sudah diproses'; END IF;
IF p_jumlah IS DISTINCT FROM v_jumlah THEN
  RAISE EXCEPTION 'Jumlah dikembalikan (%) tidak sesuai jumlah dipinjam (%) …', p_jumlah, v_jumlah; END IF;
UPDATE pengembalian SET status='Dikembalikan', jumlah_dikembalikan=…, kondisi_kembali=p_kondisi, foto_kondisi_path=… …;
```
Lalu [`trg_pengembalian_sinkron`](../BE/database/01_skema_final.sql#L603-L608):
```sql
ELSIF NEW.status = 'Dikembalikan' THEN
  UPDATE inventaris SET kondisi = NEW.kondisi_kembali WHERE id_inventaris = (SELECT … FROM peminjaman WHERE …);
  UPDATE peminjaman SET status='Selesai' WHERE id_peminjaman=NEW.id_peminjaman AND status='Pengembalian';
```

**Cara pakainya.** PJ membuka *Kelola Pengembalian* → memilih baris `Menunggu`/`Terlambat` → mengisi jumlah, tanggal, kondisi, foto (opsional sanksi) → *Setujui*.

**Alurnya.**
```
kelola-pengembalian.js → updateMockPengembalianStatus(id,'Dikembalikan',{…})  → FormData
  → POST /api/kelola-pengembalian/{id}/setujui
    → h_kg_setujui(): validasi → storage_put('kondisi') → sp_setujui_pengembalian()
      → cek jumlah = jumlah_pinjam → UPDATE pengembalian='Dikembalikan'
      → trg_pengembalian_sinkron: inventaris.kondisi=kondisi_kembali; peminjaman='Selesai'
    → 200 {message:'Pengembalian disetujui, peminjaman selesai'}
```

**Kaitannya.** `kelola_pengembalian.php` + `storage.php` + `sp_setujui_pengembalian`/`sp_tolak_pengembalian` + `trg_pengembalian_sinkron`. Status hasil: pengembalian **`Dikembalikan`**/**`Ditolak`**, peminjaman **`Selesai`** (kuota barang kembali tersedia di view katalog).

**Mengapa pakai itu.** **Cek "jumlah dikembalikan = jumlah dipinjam" di SP** → mencegah penutupan sebagian; bila kurang, PJ diarahkan memakai *Tolak* (pesan eksplisit). **Satu trigger menyelesaikan tiga hal sekaligus** (kondisi inventaris, status peminjaman, pelepasan kuota) → konsistensi tanpa kode BE tambahan.

---

## 6. Cara Data Dibaca Kembali (View `v_*`)

Ketiga area (katalog, riwayat peminjam, kelola PJ) tidak membaca tabel mentah, melainkan view:

| View | Dipakai untuk | Fitur kunci |
| :--- | :--- | :--- |
| `v_katalog_inventaris` | Katalog & keranjang | Hanya `kondisi='Baik'`; BE menambah filter `id_organisasi <> OKI saya` ([`katalog.php`](../BE/src/handlers/katalog.php#L41-L62)) |
| `v_peminjaman_detail` | Riwayat & kelola peminjaman | Menggabungkan peminjam, pemilik barang, pemroses ([skema L322](../BE/database/01_skema_final.sql#L322-L338)) |
| `v_pengembalian_detail` | Riwayat & kelola pengembalian | **`UNION ALL`** menambah baris virtual `'Terlambat'` untuk peminjaman `Dipinjam` yang lewat tenggat ([skema L341](../BE/database/01_skema_final.sql#L341-L365)) |

Hak akses ditegakkan lewat **filter di handler**, bukan di view:
- Peminjam → `WHERE nim_peminjam = :nim AND id_organisasi_peminjam = :org` ([`h_saya_peminjaman_list`](../BE/src/handlers/pengajuan_saya.php#L50-L63)).
- PJ → `WHERE id_organisasi_pemilik = :org` ([`h_kp_list`](../BE/src/handlers/kelola_peminjaman.php#L19-L30), [`h_kg_list`](../BE/src/handlers/kelola_pengembalian.php#L19-L30)).

Semua view memakai `security_invoker = true`, sehingga RLS tetap berlaku bagi pemanggil.

---

## 7. Status "Terlambat" — Mengapa Tidak Disimpan

`Terlambat` **tidak** ada di enum `status_peminjaman` dan tidak pernah di-`UPDATE` ke DB. Ia **dihitung** di view:
```sql
UNION ALL SELECT NULL, …, 'Terlambat', true, …
FROM v_peminjaman_detail d … WHERE d.status = 'Dipinjam' AND d.tgl_selesai < fn_hari_ini();
```
Alasannya: "terlambat" bergantung pada **tanggal sekarang**, bukan kejadian. Bila disimpan, sistem harus punya pekerjaan terjadwal (cron) untuk menandai tiap tengah malam. Dengan menghitungnya, status selalu benar tanpa intervensi. Kuota pun tetap "ditahan" oleh `fn_kalender_ketersediaan` sampai barang benar-benar dikembalikan (`p.tgl_blok_selesai` diperpanjang untuk `Dipinjam`/`Pengembalian` yang lewat tenggat).

---

## 8. Ringkasan Alur (Satu Tabel)

| # | Aksi | FE (page → service) | Endpoint | BE handler | SP / Trigger | Status hasil |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Peminjam mengajukan | `keranjang.js` → `createPeminjamanBatch` | `POST /api/peminjaman/batch` | `h_ajukan_peminjaman_batch` | `sp_ajukan_peminjaman` + `trg_validasi_peminjaman` | `Diajukan` |
| 2 | PJ memutus | `kelola-peminjaman.js` → `updateMockPeminjamanStatus` | `POST …/{id}/setujui`/`tolak` | `h_kp_setujui`/`h_kp_tolak` | `sp_proses_peminjaman` + `fn_pastikan_pj` | `Disetujui`/`Ditolak` |
| 3 | PJ catat pengambilan | `kelola-peminjaman.js` → `updateMockPeminjamanPickup` | `POST …/{id}/pengambilan` | `h_kp_pengambilan` | `sp_pengambilan_barang` + `trg_peminjaman_transisi` | `Dipinjam` |
| 4 | Peminjam ajukan kembali | `peminjaman.js`/`pengembalian.js` → `ajukanPengembalian` | `POST /api/pengajuan-saya/peminjaman/{id}/pengembalian` | `h_saya_ajukan_pengembalian` | `sp_ajukan_pengembalian` + 2 trigger | `Pengembalian` + `Menunggu` |
| 5 | PJ konfirmasi kembali | `kelola-pengembalian.js` → `updateMockPengembalianStatus` | `POST /api/kelola-pengembalian/{id}/setujui`/`tolak` | `h_kg_setujui`/`h_kg_tolak` | `sp_setujui_pengembalian` + `trg_pengembalian_sinkron` | `Selesai` + `Dikembalikan` |

---

## 9. Rangkuman 7 Pertanyaan (per langkah)

| Langkah | Bagian apa | Fungsi | Cara kerja inti | Mengapa |
| :--- | :--- | :--- | :--- | :--- |
| 1 Ajukan | Titik masuk siklus | Buat `peminjaman` `Diajukan` | Batch → satu transaksi → SP insert → trigger validasi | "Semua atau tidak sama sekali"; aturan di DB |
| 2 Proses PJ | Keputusan PJ | Setujui/Tolak | `fn_pastikan_pj` + cek kuota + UPDATE status | Pertahanan berlapis (BE cek kepemilikan, DB cek otoritas) |
| 3 Pengambilan | Serah-terima fisik | `Disetujui → Dipinjam` | Upload foto → SP → trigger catat `kondisi_sebelum` | Bukti; kondisi dicatat sistem, bukan input klien |
| 4 Ajukan kembali | Peminjam menyatakan | Peminjaman → `Pengembalian` | SP satu pintu (baru/ulang) → trigger sinkron | Hindari duplikasi & jaga konsistensi |
| 5 Konfirmasi PJ | Penutup siklus | `→ Selesai`, kondisi inventaris diperbarui | Cek jumlah cocok → trigger sinkron 3 hal | Mencegah penutupan sebagian; konsistensi otomatis |

---

## 10. Titik Lanjut

Setelah alur utama (siklus peminjaman) dikuasai, fase berikutnya adalah **Fase 4 — Alur Non-Mandatory / Pendukung**: fitur-fitur di luar siklus inti, mis. **pengajuan menjadi PJ** (`sp_ajukan_pj` + `sp_proses_request_pj` + `trg_request_pj_proses`), **lupa/reset password** (`sp_ajukan_lupa_password` → `sp_proses_request_password` → `sp_konfirmasi_request_password` → `sp_reset_password_dengan_token`), **kelola pengguna**, **kelola inventaris/kategori**, dan **upload/berkas** (driver local vs Supabase).
