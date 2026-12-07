import test from 'node:test';
import assert from 'node:assert/strict';

import * as AjukanPage from '../js/pages/ajukan.js';
import { mockInventaris, getMockPeminjamanAktifById, setMockToday } from '../js/data/inventaris.js';
import { mockUsers } from '../js/data/users.js';
import { ROLES, STATUS_PEMINJAMAN } from '../js/lib/constants.js';
import {
  mapServiceErrorsToForm,
  formatRentangTanggal,
  getAjukanGate,
  hitungRingkasan,
} from '../js/lib/ajukan-page.js';
import { INITIAL_AJUKAN_STATE, reduceAjukanAction } from '../js/lib/ajukan-state.js';
import { createPeminjaman, _resetPeminjamanMockState, _setMockCurrentUserOverride } from '../js/services/peminjaman.js';
import { getPeminjamanAktif } from '../js/services/inventaris.js';
import { buildMonthModel } from '../js/lib/calendar-model.js';
import { initCalendarState, reduceCalendarAction } from '../js/lib/range-calendar-state.js';

const FORBIDDEN_ESCAPED_TAGS = [
  '&lt;svg',
  '&lt;button',
  '&lt;div',
  '&lt;p',
  '&lt;span',
  '&lt;a ',
  '&lt;input',
  '&lt;label',
  '&lt;textarea',
  '&lt;td',
  '&lt;tr',
  '&amp;lt;',
];

function assertNoEscapedMarkup(output, componentName = 'AjukanPage') {
  for (const token of FORBIDDEN_ESCAPED_TAGS) {
    assert.equal(
      output.includes(token),
      false,
      `${componentName} tidak boleh memuat fragmen markup ter-escape '${token}'`
    );
  }
}

/* -------------------------------------------------------------------------- */
/*  1. RENDER SEMUA KEADAAN (FORM, GERBANG TERTUTUP, LOADING, ERROR, SUKSES)  */
/* -------------------------------------------------------------------------- */

test('pages-ajukan: render loading skeleton', () => {
  const html = AjukanPage.render({ loading: true }).toString();
  assert.ok(html.includes('animate-pulse'));
  assert.equal(html.includes('form-ajukan'), false);
  assertNoEscapedMarkup(html);
  assert.equal(html.includes('undefined'), false);
});

test('pages-ajukan: render error pemuatan dengan tombol coba lagi', () => {
  const html = AjukanPage.render({
    error: 'Gagal memuat inventaris dari server',
    catalogQuery: 'kategori=elektronik',
  }).toString();

  assert.ok(html.includes('Gagal Memuat Data'));
  assert.ok(html.includes('Gagal memuat inventaris dari server'));
  assert.ok(html.includes('data-action="coba-lagi"'));
  assert.ok(html.includes('kategori=elektronik'));
  assertNoEscapedMarkup(html);
  assert.equal(html.includes('undefined'), false);
});

test('pages-ajukan: render gerbang tertutup untuk barang rusak (tanpa form)', () => {
  const itemRusak = {
    idInventaris: 'inv-rusak',
    namaBarang: 'Kamera Rusak',
    kondisi: 'rusak',
    idOrganisasi: 'oki-1',
  };
  const gate = getAjukanGate(mockUsers[0], itemRusak);
  assert.equal(gate.canAjukan, false);

  const html = AjukanPage.render({
    item: itemRusak,
    user: mockUsers[0],
    gate,
  }).toString();

  assert.ok(html.includes('Pengajuan Tidak Tersedia'));
  assert.ok(html.includes('Barang dalam kondisi rusak tidak dapat dipinjam.'));
  assert.equal(html.includes('id="form-ajukan"'), false, 'form tidak boleh dirender');
  assert.equal(html.includes('id="input-jumlah"'), false);
  assert.ok(html.includes('data-action="kembali-detail"'));
  assertNoEscapedMarkup(html);
  assert.equal(html.includes('undefined'), false);
});

test('pages-ajukan: render gerbang tertutup untuk PJ meminjam barang OKI sendiri (tanpa form)', () => {
  const pjBem = mockUsers[1]; // PJ BEM (oki-1)
  const itemBem = {
    idInventaris: 'inv-1',
    namaBarang: 'Proyektor BEM',
    kondisi: 'baik',
    idOrganisasi: 'oki-1',
  };
  const gate = getAjukanGate(pjBem, itemBem);
  assert.equal(gate.canAjukan, false);

  const html = AjukanPage.render({
    item: itemBem,
    user: pjBem,
    gate,
  }).toString();

  assert.ok(html.includes('Pengajuan Tidak Tersedia'));
  assert.ok(html.includes('Barang milik OKI Anda tidak dapat dipinjam.'));
  assert.ok(html.includes('#/kelola/inventaris'), 'ada tautan ke kelola inventaris');
  assert.equal(html.includes('id="form-ajukan"'), false);
  assertNoEscapedMarkup(html);
  assert.equal(html.includes('undefined'), false);
});

test('pages-ajukan: render gerbang terbuka untuk peminjam normal dan PJ OKI lain', () => {
  const item = {
    idInventaris: 'inv-2',
    namaBarang: 'Mic Wireless',
    kondisi: 'baik',
    totalBarang: 4,
    namaOrganisasi: 'BEM',
  };
  const gate = getAjukanGate(mockUsers[0], item);
  assert.equal(gate.canAjukan, true);

  const html = AjukanPage.render({
    item,
    user: mockUsers[0],
    gate,
    today: '2026-10-09',
  }).toString();

  assert.ok(html.includes('Ajukan Peminjaman'));
  assert.ok(html.includes('Pengajuan Peminjaman'));
  assert.ok(html.includes('Nama Lengkap'));
  assert.ok(html.includes('NIM'));
  assert.ok(html.includes('OKI Peminjam'));
  assert.ok(html.includes('Barang Dipinjam'));
  assert.ok(html.includes('Mic Wireless'));
  assert.ok(html.includes('Total ketersediaan fisik:'));
  assert.ok(html.includes('id="form-ajukan"'));
  assert.ok(html.includes('id="input-jumlah"'));
  assert.ok(html.includes('Keperluan Peminjaman Barang'));
  assert.ok(html.includes('id="input-keperluan"'));
  assert.ok(html.includes('id="tanggal-peminjaman-trigger"'));
  assert.equal(html.includes('Paling cepat '), false, 'tanggal yang tidak tersedia ditunjukkan langsung pada date picker');
  assertNoEscapedMarkup(html);
  assert.equal(html.includes('undefined'), false);
});

/* -------------------------------------------------------------------------- */
/*  2. TEPAT SATU PEMICU TANGGAL (TIDAK ADA DUA INPUT TANGGAL TERPISAH)       */
/* -------------------------------------------------------------------------- */

test('pages-ajukan: TEPAT SATU pemicu tanggal rentang dan tidak ada dua input tanggal di form', () => {
  const item = {
    idInventaris: 'inv-1',
    namaBarang: 'Proyektor',
    kondisi: 'baik',
    totalBarang: 2,
  };
  const html = AjukanPage.render({
    item,
    user: mockUsers[0],
    gate: { canAjukan: true },
  }).toString();

  // Cari elemen pemicu tanggal
  const triggerMatches = [...html.matchAll(/id="tanggal-peminjaman-trigger"/g)];
  assert.equal(triggerMatches.length, 1, 'Harus ada TEPAT SATU elemen pemicu tanggal');

  // Pastikan TIDAK ADA input tanggal terpisah
  assert.equal(html.includes('type="date"'), false, 'Tidak boleh ada input type="date"');
  assert.equal(html.includes('name="startDate"'), false);
  assert.equal(html.includes('name="endDate"'), false);
  assert.equal(html.includes('id="startDate"'), false);
  assert.equal(html.includes('id="endDate"'), false);
  assert.equal(html.includes('id="input-start-date"'), false);
  assert.equal(html.includes('id="input-end-date"'), false);

  // Periksa atribut aksesibilitas pemicu
  assert.ok(html.includes('aria-haspopup="dialog"'));
  assert.ok(html.includes('data-action="open-calendar"'));
});

/* -------------------------------------------------------------------------- */
/*  3. TEKS RENTANG & TOMBOL HAPUS TANGGAL                                    */
/* -------------------------------------------------------------------------- */

test('pages-ajukan: teks rentang benar untuk kosong, satu hari, dan multi-hari', () => {
  const item = { idInventaris: 'inv-1', namaBarang: 'Item', kondisi: 'baik', totalBarang: 2 };
  const baseProps = { item, user: mockUsers[0], gate: { canAjukan: true } };

  // 1. Kosong
  const htmlKosong = AjukanPage.render({
    ...baseProps,
    formState: { ...INITIAL_AJUKAN_STATE, startDate: null, endDate: null },
  }).toString();
  assert.ok(htmlKosong.includes('Pilih Tanggal'));
  assert.equal(htmlKosong.includes('data-action="hapus-tanggal"'), false, 'tombol hapus tanggal tidak muncul saat kosong');

  // 2. Satu hari
  const htmlSatuHari = AjukanPage.render({
    ...baseProps,
    formState: { ...INITIAL_AJUKAN_STATE, startDate: '2026-10-20', endDate: '2026-10-20' },
  }).toString();
  assert.ok(htmlSatuHari.includes('20 Okt 2026'));
  assert.equal(htmlSatuHari.includes('20 Okt 2026 – 20 Okt 2026'), false, 'satu hari tidak perlu tanda pisah rentang');
  assert.ok(htmlSatuHari.includes('data-action="hapus-tanggal"'), 'tombol hapus tanggal muncul');

  // 3. Multi-hari
  const htmlMultiHari = AjukanPage.render({
    ...baseProps,
    formState: { ...INITIAL_AJUKAN_STATE, startDate: '2026-10-20', endDate: '2026-10-30' },
  }).toString();
  assert.ok(htmlMultiHari.includes('20 Okt 2026 – 30 Okt 2026'));
  assert.ok(htmlMultiHari.includes('data-action="hapus-tanggal"'));
});

/* -------------------------------------------------------------------------- */
/*  4. PEMETAAN GALAT TANGGAL TUNGGAL (mapServiceErrorsToForm)                 */
/* -------------------------------------------------------------------------- */

test('pages-ajukan: mapServiceErrorsToForm memetakan startDate, endDate, dan 409 kuota ke errors.tanggal', () => {
  // Dari startDate
  const errStart = mapServiceErrorsToForm({ startDate: 'Paling cepat H+2' });
  assert.deepEqual(errStart, { tanggal: 'Paling cepat H+2' });

  // Dari endDate
  const errEnd = mapServiceErrorsToForm({ endDate: 'Melewati batas maksimal' });
  assert.deepEqual(errEnd, { tanggal: 'Melewati batas maksimal' });

  // Dari kuota (balapan 409)
  const errKuota = mapServiceErrorsToForm({ tanggal: 'Kuota pada tanggal 15 Okt habis' });
  assert.deepEqual(errKuota, { tanggal: 'Kuota pada tanggal 15 Okt habis' });

  // Galat gabungan (jumlah + tanggal + keperluan)
  const errGabung = mapServiceErrorsToForm({
    jumlahPinjam: 'Jumlah tidak valid',
    startDate: 'Tanggal salah',
    keperluan: 'Keperluan wajib',
  });
  assert.equal(errGabung.jumlah, 'Jumlah tidak valid');
  assert.equal(errGabung.tanggal, 'Tanggal salah');
  assert.equal(errGabung.keperluan, 'Keperluan wajib');
});

test('pages-ajukan: render menampilkan SATU pesan galat tanggal di bawah field pemicu', () => {
  const item = { idInventaris: 'inv-1', namaBarang: 'Item', kondisi: 'baik', totalBarang: 2 };
  const html = AjukanPage.render({
    item,
    user: mockUsers[0],
    gate: { canAjukan: true },
    formState: {
      ...INITIAL_AJUKAN_STATE,
      errors: {
        tanggal: 'Rentang tanggal ini sudah penuh dipesan.',
      },
    },
  }).toString();

  assert.ok(html.includes('Rentang tanggal ini sudah penuh dipesan.'));
  assert.ok(html.includes('id="error-tanggal"'));
  assert.ok(html.includes('aria-invalid="true"'));
  // Pastikan hanya satu pesan error tanggal
  const matches = [...html.matchAll(/id="error-tanggal"/g)];
  assert.equal(matches.length, 1);
});

/* -------------------------------------------------------------------------- */
/*  5. KEAMANAN DATA & ESCAPE TEST                                            */
/* -------------------------------------------------------------------------- */

test('pages-ajukan: perlindungan XSS dan bebas escape ganda', () => {
  const itemBerbahaya = {
    idInventaris: 'inv-xss',
    namaBarang: '<script>alert("XSS")</script>',
    kondisi: 'baik',
    totalBarang: 2,
    namaOrganisasi: '<b>BEM</b>',
  };

  const html = AjukanPage.render({
    item: itemBerbahaya,
    user: mockUsers[0],
    gate: { canAjukan: true },
    formState: {
      ...INITIAL_AJUKAN_STATE,
      keperluan: '<img src=x onerror=alert(1)>',
    },
  }).toString();

  // Harus ter-escape di teks
  assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;'));
  assert.equal(html.includes('<img src=x'), false);
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));

  // Bebas escape ganda pada markup sistem
  assertNoEscapedMarkup(html);
  assert.equal(html.includes('undefined'), false);
});

/* -------------------------------------------------------------------------- */
/*  6. KONSISTENSI DATA-ACTION DI HALAMAN AJUKAN                              */
/* -------------------------------------------------------------------------- */

test('pages-ajukan: test konsistensi data-action (kembali, pemicu tanggal, hapus, batal, kirim, dialog)', () => {
  const item = { idInventaris: 'inv-1', namaBarang: 'Item', kondisi: 'baik', totalBarang: 2 };
  const html = AjukanPage.render({
    item,
    user: mockUsers[0],
    gate: { canAjukan: true },
    formState: {
      ...INITIAL_AJUKAN_STATE,
      startDate: '2026-10-20',
      endDate: '2026-10-22',
    },
  }).toString();

  const matches = [...html.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]);
  const actionSet = new Set(matches);

  const expectedActions = [
    'kembali-detail',
    'open-calendar',
    'hapus-tanggal',
    'batal',
    'kirim',
    'tutup-dialog-konfirmasi',
    'konfirmasi-kirim',
    'tutup-dialog-batal',
    'konfirmasi-batal',
    'ke-detail-sukses',
  ];

  for (const act of expectedActions) {
    assert.ok(actionSet.has(act), `Halaman ajukan harus merender elemen dengan data-action="${act}"`);
  }

  // Verifikasi teks dalam modal dialog konfirmasi & batal
  assert.ok(html.includes('Kirim Pengajuan?'));
  assert.ok(html.includes('Periksa kembali data pengajuan yang akan anda kirim'));
  assert.ok(html.includes('Batal Mengajukan'));
  assert.ok(html.includes('Apakah anda yakin ingin membatalkan pengajuan?'));
  assert.ok(html.includes('Pengajuan Berhasil Dikirim!'));
  assert.ok(html.includes('Anda telah berhasil mengirimkan pengajuan peminjaman'));
});

/* -------------------------------------------------------------------------- */
/*  7. INTEGRASI MURNI-LOGIKA: KALENDER -> VALIDASI -> LAYANAN -> TERKUNCI    */
/* -------------------------------------------------------------------------- */

test('pages-ajukan integrasi: pilih tanggal di model kalender -> validasi -> kirim layanan -> terkunci di kalender berikutnya', async () => {
  const today = '2026-10-09';
  _resetPeminjamanMockState(today);
  setMockToday(today);

  const peminjam = mockUsers[0];
  _setMockCurrentUserOverride(peminjam);

  const invTarget = mockInventaris.find((it) => it.idInventaris === 'inv-1');
  assert.ok(invTarget);
  assert.equal(invTarget.totalBarang, 2);

  // 1. Inisialisasi state kalender
  let calState = initCalendarState({ today, jumlah: 2 });
  const initialBookings = await getPeminjamanAktif('inv-1');

  // 2. Pilih tanggal di kalender: 2026-10-15 s/d 2026-10-17
  const res1 = reduceCalendarAction(calState, { type: 'pilih-tanggal', payload: '2026-10-15' }, {
    today,
    totalBarang: invTarget.totalBarang,
    bookings: initialBookings,
  });
  assert.equal(res1.accepted, true);

  const res2 = reduceCalendarAction(res1.state, { type: 'pilih-tanggal', payload: '2026-10-17' }, {
    today,
    totalBarang: invTarget.totalBarang,
    bookings: initialBookings,
  });
  assert.equal(res2.accepted, true);
  assert.equal(res2.state.mulai, '2026-10-15');
  assert.equal(res2.state.selesai, '2026-10-17');

  // 3. Terapkan tanggal ke form state
  let formState = reduceAjukanAction(INITIAL_AJUKAN_STATE, {
    type: 'terapkan-tanggal',
    payload: { startDate: res2.state.mulai, endDate: res2.state.selesai },
  });
  formState = reduceAjukanAction(formState, { type: 'ubah-jumlah', payload: 2 });
  formState = reduceAjukanAction(formState, { type: 'ubah-keperluan', payload: 'Uji integrasi alur' });

  assert.equal(formState.startDate, '2026-10-15');
  assert.equal(formState.endDate, '2026-10-17');
  assert.equal(formState.jumlah, 2);

  // 4. Kirim ke layanan
  const peminjamanBaru = await createPeminjaman({
    idInventaris: 'inv-1',
    startDate: formState.startDate,
    endDate: formState.endDate,
    jumlahPinjam: formState.jumlah,
    keperluan: formState.keperluan,
  });
  assert.ok(peminjamanBaru.idPeminjaman);

  // 5. Verifikasi booking baru masuk ke getPeminjamanAktif
  const updatedBookings = await getPeminjamanAktif('inv-1');
  const found = updatedBookings.find((b) => b.startDate === '2026-10-15' && b.endDate === '2026-10-17');
  assert.ok(found, 'booking baru harus muncul di getPeminjamanAktif');
  assert.equal(found.jumlahPinjam, 2);

  // 6. Sekarang buat model kalender baru untuk inv-1 pada q=1: tanggal 15-17 Okt kini TERKUNCI (disabled)
  const nextModel = buildMonthModel({
    year: 2026,
    month: 10,
    today,
    jumlahPinjam: 1,
    totalBarang: invTarget.totalBarang,
    bookings: updatedBookings,
  });

  const oktDays = new Map();
  for (const week of nextModel.weeks) {
    for (const d of week) {
      if (d.inMonth) oktDays.set(d.iso, d);
    }
  }

  // 15, 16, 17 Okt harus berstatus booked / full dan disabled
  for (const tgl of ['2026-10-15', '2026-10-16', '2026-10-17']) {
    const dayObj = oktDays.get(tgl);
    assert.ok(dayObj, `hari ${tgl} harus ada di kalender`);
    assert.equal(dayObj.disabled, true, `hari ${tgl} kini harus terkunci`);
  }
});

test('pages-ajukan: tombol dialog konfirmasi & form dinonaktifkan dengan status Mengirim... saat isSubmitting', () => {
  const item = { idInventaris: 'inv-1', namaBarang: 'Proyektor', kondisi: 'baik', totalBarang: 2 };
  const html = AjukanPage.render({
    item,
    user: mockUsers[0],
    gate: { canAjukan: true },
    formState: {
      ...INITIAL_AJUKAN_STATE,
      isSubmitting: true,
      showConfirmModal: true,
    },
  }).toString();

  const confirmDialogStart = html.indexOf('id="dialog-konfirmasi-kirim"');
  const confirmDialogEnd = html.indexOf('</dialog>', confirmDialogStart);
  const confirmDialogHtml = html.slice(confirmDialogStart, confirmDialogEnd);

  assert.ok(confirmDialogHtml.includes('Mengirim...'), 'Tombol konfirmasi harus menampilkan Mengirim...');
  assert.match(confirmDialogHtml, /data-action="konfirmasi-kirim"[^>]*disabled/);
  assert.match(confirmDialogHtml, /data-action="tutup-dialog-konfirmasi"[^>]*disabled/);
  assert.match(html, /data-action="batal"[^>]*disabled/);
  assert.match(html, /data-action="kirim"[^>]*disabled/);
});

test('pages-ajukan: modal galat Stok Unit Tidak Tersedia dirender terpisah ketika kirim gagal', () => {
  const item = { idInventaris: 'inv-1', namaBarang: 'Proyektor', kondisi: 'baik', totalBarang: 1 };
  const html = AjukanPage.render({
    item,
    user: mockUsers[0],
    gate: { canAjukan: true },
    formState: {
      ...INITIAL_AJUKAN_STATE,
      jumlah: 1,
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      keperluan: 'Seminar HMTI',
      showConfirmModal: false,
      showErrorModal: true,
      errorModalTitle: 'Stok Unit Tidak Tersedia',
      generalError: 'Kuota unit tidak mencukupi pada tanggal yang dipilih',
    },
  }).toString();

  const errorDialogStart = html.indexOf('id="dialog-galat-kirim"');
  assert.ok(errorDialogStart !== -1, 'Harus merender dialog-galat-kirim');
  const errorDialogEnd = html.indexOf('</dialog>', errorDialogStart);
  const errorDialogHtml = html.slice(errorDialogStart, errorDialogEnd);

  assert.ok(errorDialogHtml.includes('Stok Unit Tidak Tersedia'));
  assert.ok(errorDialogHtml.includes('Kuota unit tidak mencukupi pada tanggal yang dipilih'));
  assert.ok(errorDialogHtml.includes('data-action="tutup-dialog-galat"'));
  // Nilai form tetap terjaga saat modal galat tampil
  assert.ok(html.includes('Seminar HMTI'));
});

test('pages-ajukan: export unmount tersedia dan membersihkan listener saat mount dipanggil ulang', async () => {
  assert.equal(typeof AjukanPage.unmount, 'function');

  const listeners = new Map();
  const fakeWindowListeners = new Map();
  const prevWindow = globalThis.window;
  globalThis.window = {
    addEventListener(type, fn) {
      if (!fakeWindowListeners.has(type)) fakeWindowListeners.set(type, new Set());
      fakeWindowListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      fakeWindowListeners.get(type)?.delete(fn);
    },
  };

  const root = {
    innerHTML: '',
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    querySelector() {
      return null;
    },
  };

  try {
    await AjukanPage.mount(root, { params: { id: 'inv-1' }, user: mockUsers[0] });
    assert.equal(listeners.get('click')?.size, 1);

    await AjukanPage.mount(root, { params: { id: 'inv-1' }, user: mockUsers[0] });
    assert.equal(listeners.get('click')?.size, 1, 'Mount ulang tidak boleh menumpuk listener click');
    assert.equal(listeners.get('input')?.size, 1, 'Mount ulang tidak boleh menumpuk listener input');
    assert.equal(fakeWindowListeners.get('keydown')?.size, 1, 'Mount ulang tidak boleh menumpuk listener keydown');

    AjukanPage.unmount();
    assert.equal(listeners.get('click')?.size, 0, 'unmount() wajib melepas listener click');
    assert.equal(listeners.get('input')?.size, 0, 'unmount() wajib melepas listener input');
    assert.equal(fakeWindowListeners.get('keydown')?.size, 0, 'unmount() wajib melepas listener keydown');
  } finally {
    AjukanPage.unmount();
    globalThis.window = prevWindow;
  }
});

test('pages-ajukan: modal konfirmasi & sukses tidak re-render/re-trigger saat konfirmasi kirim hingga sukses', async () => {
  const today = '2026-10-09';
  _resetPeminjamanMockState(today);
  setMockToday(today);
  _setMockCurrentUserOverride(mockUsers[0]);

  const prevWindow = globalThis.window;
  const windowListeners = new Map();
  globalThis.window = {
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      windowListeners.get(type)?.delete(fn);
    },
    dispatchEvent() {},
  };

  function makeButton(initialText = '') {
    return {
      disabled: false,
      textContent: initialText,
      focus() {},
    };
  }

  function makeDialog(id, extraButtons = {}) {
    let outerWrites = 0;
    const dlg = {
      id,
      open: false,
      showModalCount: 0,
      closeCount: 0,
      listeners: new Map(),
      buttons: extraButtons,
      get outerHTML() {
        return `<dialog id="${id}"></dialog>`;
      },
      set outerHTML(_val) {
        outerWrites += 1;
      },
      get outerWriteCount() {
        return outerWrites;
      },
      showModal() {
        this.open = true;
        this.showModalCount += 1;
        events.push(`${id}:showModal`);
      },
      close() {
        this.open = false;
        this.closeCount += 1;
        events.push(`${id}:close`);
      },
      addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());
        this.listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        this.listeners.get(type)?.delete(fn);
      },
      querySelector(sel) {
        for (const [key, btn] of Object.entries(this.buttons)) {
          if (sel.includes(key)) return btn;
        }
        return null;
      },
      focus() {},
    };
    return dlg;
  }

  function makeCalNode() {
    const calListeners = new Map();
    const calDlg = makeDialog('cal-dialog');
    const content = {
      innerHTML: '',
      querySelector() {
        return null;
      },
    };
    return {
      innerHTML: '',
      addEventListener(type, fn) {
        if (!calListeners.has(type)) calListeners.set(type, new Set());
        calListeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        calListeners.get(type)?.delete(fn);
      },
      dispatchClick(target) {
        for (const fn of calListeners.get('click') || []) {
          fn({ target });
        }
      },
      querySelector(sel) {
        if (sel === 'dialog') return calDlg;
        if (sel === '#calendar-content') return content;
        return null;
      },
    };
  }

  const events = [];
  let htmlWrites = 0;
  let dialogs = {};
  let inputs = {};
  let calContainer = makeCalNode();

  const rootListeners = new Map();
  const resetNodesPerRender = () => {
    calContainer = makeCalNode();
    dialogs = {
      confirm: makeDialog('dialog-konfirmasi-kirim', {
        'tutup-dialog-konfirmasi': makeButton('Kembali'),
        'konfirmasi-kirim': makeButton('Kirim'),
      }),
      batal: makeDialog('dialog-batal', {
        'tutup-dialog-batal': makeButton('Kembali'),
        'konfirmasi-batal': makeButton('Batalkan'),
      }),
      error: makeDialog('dialog-galat-kirim', {
        'tutup-dialog-galat': makeButton('Mengerti'),
      }),
      sukses: makeDialog('dialog-sukses', {
        'ke-detail-sukses': makeButton('Kembali'),
      }),
    };
    inputs = {
      jumlah: { value: '1', focus() {} },
      keperluan: { value: 'Kegiatan Himpunan', focus() {} },
      kirimBtn: makeButton('Kirim Pengajuan'),
      batalBtn: makeButton('Batal'),
    };
  };
  resetNodesPerRender();

  const root = {
    _html: '',
    get innerHTML() {
      return this._html;
    },
    set innerHTML(val) {
      this._html = val;
      htmlWrites += 1;
      resetNodesPerRender();
    },
    addEventListener(type, fn) {
      if (!rootListeners.has(type)) rootListeners.set(type, new Set());
      rootListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      rootListeners.get(type)?.delete(fn);
    },
    querySelector(sel) {
      if (sel === '#calendar-container') return calContainer;
      if (sel === '#dialog-konfirmasi-kirim') return dialogs.confirm;
      if (sel === '#dialog-batal') return dialogs.batal;
      if (sel === '#dialog-galat-kirim') return dialogs.error;
      if (sel === '#dialog-sukses') return dialogs.sukses;
      if (sel === '#input-jumlah') return inputs.jumlah;
      if (sel === '#input-keperluan') return inputs.keperluan;
      if (sel === '[data-action="kirim"]') return inputs.kirimBtn;
      if (sel === '[data-action="batal"]') return inputs.batalBtn;
      return null;
    },
  };

  const clickAction = async (action) => {
    const target = {
      closest(sel) {
        if (sel === '[data-action]') {
          return {
            getAttribute(attr) {
              return attr === 'data-action' ? action : null;
            },
          };
        }
        return null;
      },
    };
    for (const fn of [...(rootListeners.get('click') || [])]) {
      await fn({ target });
    }
  };

  try {
    await AjukanPage.mount(root, { params: { id: 'inv-1' }, user: mockUsers[0] });
    // 1 skeleton + 1 loaded
    assert.equal(htmlWrites, 2);

    // Pilih tanggal lewat kalender & klik terapkan
    calContainer.dispatchClick({
      closest(sel) {
        if (sel === 'button[data-action]') {
          return {
            getAttribute(attr) {
              if (attr === 'data-action') return 'pilih-tanggal';
              if (attr === 'data-date') return '2026-10-15';
              return null;
            },
          };
        }
        return null;
      },
    });
    calContainer.dispatchClick({
      closest(sel) {
        if (sel === 'button[data-action]') {
          return {
            getAttribute(attr) {
              if (attr === 'data-action') return 'pilih-tanggal';
              if (attr === 'data-date') return '2026-10-17';
              return null;
            },
          };
        }
        return null;
      },
    });
    calContainer.dispatchClick({
      closest(sel) {
        if (sel === 'button[data-action]') {
          return {
            getAttribute(attr) {
              if (attr === 'data-action') return 'terapkan';
              return null;
            },
          };
        }
        return null;
      },
    });

    assert.equal(htmlWrites, 3, 'renderPage dipanggil sekali saat menerapkan tanggal');
    const htmlWritesBeforeSubmit = htmlWrites;
    const confirmRef = dialogs.confirm;
    const suksesRef = dialogs.sukses;

    // Isi keperluan & klik Kirim Pengajuan
    inputs.keperluan.value = 'Uji anti re-render modal';
    await clickAction('kirim');

    assert.equal(confirmRef.open, true);
    assert.equal(confirmRef.showModalCount, 1, 'dialog konfirmasi dibuka sekali');
    assert.equal(htmlWrites, htmlWritesBeforeSubmit, 'buka dialog konfirmasi tidak boleh re-render halaman');

    // Klik Ya, Kirim inside dialog konfirmasi
    await clickAction('konfirmasi-kirim');

    assert.equal(
      htmlWrites,
      htmlWritesBeforeSubmit,
      'kirim sukses tidak boleh me-render ulang seluruh halaman'
    );
    assert.equal(
      confirmRef.outerWriteCount,
      0,
      'dialog konfirmasi tidak boleh di-replace via outerHTML saat loading'
    );
    assert.equal(
      confirmRef.showModalCount,
      1,
      'dialog konfirmasi tidak boleh di-trigger ulang showModal()'
    );
    assert.equal(suksesRef.showModalCount, 1, 'dialog sukses dibuka tepat sekali');
    assert.equal(suksesRef.open, true);
    assert.equal(confirmRef.open, false);
    assert.deepEqual(
      events,
      [
        'cal-dialog:close',
        'dialog-konfirmasi-kirim:showModal',
        'dialog-sukses:showModal',
        'dialog-konfirmasi-kirim:close',
      ],
      'dialog sukses harus dibuka sebelum dialog konfirmasi ditutup agar transisi bersih'
    );
    assert.equal(confirmRef.buttons['konfirmasi-kirim'].textContent, 'Kirim');
    assert.equal(confirmRef.buttons['konfirmasi-kirim'].disabled, false);
  } finally {
    AjukanPage.unmount();
    globalThis.window = prevWindow;
  }
});
