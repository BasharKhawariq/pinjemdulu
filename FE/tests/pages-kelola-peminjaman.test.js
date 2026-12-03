import test from 'node:test';
import assert from 'node:assert/strict';

import * as KelolaPeminjamanPage from '../js/pages/kelola-peminjaman.js';
import { setMockEnabled } from '../js/services/client.js';
import { STATUS_PEMINJAMAN } from '../js/lib/constants.js';
import { mockPeminjaman } from '../js/data/peminjaman.js';

test('pages-kelola-peminjaman: render merender judul, search input, filter button, tabel, dan filter modal', () => {
  const html = KelolaPeminjamanPage.render();
  assert.ok(typeof html === 'string');
  assert.ok(html.includes('Kelola Peminjaman'));
  assert.ok(html.includes('search-peminjam'));
  assert.ok(html.includes('btn-filter-peminjaman'));
  assert.ok(html.includes('dialog-filter-peminjaman'));
  assert.ok(html.includes('Filter Kelola Peminjaman'));
  assert.ok(html.includes('OKI Peminjam'));
  assert.ok(html.includes('Tanggal Peminjaman'));
  assert.ok(html.includes('Status'));
  assert.ok(html.includes('Pilih OKI'));
  assert.ok(html.includes('Pilih Tanggal'));
  assert.ok(html.includes('Pilih status'));
  assert.ok(html.includes('Diajukan'));
  assert.ok(html.includes('Disetujui'));
  assert.ok(html.includes('Dipinjam'));
  assert.ok(html.includes('Ditolak'));
  assert.ok(html.includes('Reset'));
  assert.ok(html.includes('Terapkan'));
});

test('pages-kelola-peminjaman: modal pengambilan menonaktifkan datepicker dan attach foto sebelum tanggal mulai', async () => {
  setMockEnabled(true);
  const futureDate = '2099-12-22';
  const futureEnd = '2099-12-25';
  const tempRow = {
    id: 'pinjam-future-test',
    idPeminjaman: 'pinjam-future-test',
    status: STATUS_PEMINJAMAN.DISETUJUI,
    startDate: futureDate,
    endDate: futureEnd,
    mulai: futureDate,
    selesai: futureEnd,
    jumlahPinjam: 1,
    pengguna: { nama: 'Peminjam Uji', displayOrganization: 'HMTI' },
    inventaris: { namaBarang: 'Proyektor Uji', namaOrganisasi: 'BEM' },
  };
  mockPeminjaman.unshift(tempRow);

  const listeners = {};
  let pickerOpened = false;
  let fileDialogOpened = false;
  const root = {
    innerHTML: '',
    addEventListener(evt, fn) { listeners[evt] = fn; },
    removeEventListener(evt) { delete listeners[evt]; },
    querySelector(sel) {
      if (sel === '#tanggal-pengambilan') {
        return {
          showPicker() { pickerOpened = true; },
          focus() {},
          click() { pickerOpened = true; },
        };
      }
      if (sel === '#pickup-photo') {
        return {
          click() { fileDialogOpened = true; },
        };
      }
      return null;
    },
  };

  try {
    await KelolaPeminjamanPage.mount(root);
    await listeners.click({
      target: { closest: (s) => (s === '[data-action]' ? { dataset: { action: 'pickup', id: 'pinjam-future-test' } } : null) },
    });

    assert.ok(root.innerHTML.includes('Pengambilan barang belum dapat diproses sebelum tanggal mulai'));
    assert.match(root.innerHTML, /data-action="open-pickup-date"[^>]*aria-disabled="true"/);
    assert.match(root.innerHTML, /id="tanggal-pengambilan"[^>]*disabled/);
    assert.match(root.innerHTML, /data-action="choose-pickup-photo"[^>]*disabled/);
    assert.match(root.innerHTML, /id="pickup-photo"[^>]*disabled/);
    assert.match(root.innerHTML, /data-action="submit-pickup"\s+disabled/);

    await listeners.click({
      target: { closest: (s) => (s === '[data-action]' ? { dataset: { action: 'open-pickup-date' } } : null) },
    });
    await listeners.click({
      target: { closest: (s) => (s === '[data-action]' ? { dataset: { action: 'choose-pickup-photo' } } : null) },
    });

    assert.equal(pickerOpened, false, 'Datepicker tidak boleh terbuka sebelum tanggal mulai');
    assert.equal(fileDialogOpened, false, 'Attach foto tidak boleh terbuka sebelum tanggal mulai');
  } finally {
    KelolaPeminjamanPage.unmount();
    mockPeminjaman.shift();
    setMockEnabled(null);
  }
});
