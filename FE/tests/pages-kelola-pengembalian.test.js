import test from 'node:test';
import assert from 'node:assert/strict';

import * as KelolaPengembalianPage from '../js/pages/kelola-pengembalian.js';
import { setMockEnabled } from '../js/services/client.js';

test('pages-kelola-pengembalian: render merender judul, search input, filter button, tabel, dan filter modal', () => {
  const html = KelolaPengembalianPage.render();
  assert.ok(typeof html === 'string');
  assert.ok(html.includes('Kelola Pengembalian'));
  assert.ok(html.includes('search-pengembalian'));
  assert.ok(html.includes('btn-filter-pengembalian'));
  assert.ok(html.includes('dialog-filter-pengembalian'));
  assert.ok(html.includes('Filter Kelola Pengembalian'));
  assert.ok(html.includes('OKI Peminjam'));
  assert.ok(html.includes('Tanggal Peminjaman'));
  assert.ok(html.includes('Status'));
  assert.ok(html.includes('Pilih OKI'));
  assert.ok(html.includes('Pilih Tanggal'));
  assert.ok(html.includes('Pilih status'));
  assert.ok(html.includes('Menunggu Konfirmasi'));
  assert.ok(html.includes('Terlambat'));
  assert.ok(html.includes('Dikembalikan'));
  assert.ok(html.includes('Ditolak'));
  assert.ok(html.includes('Reset'));
  assert.ok(html.includes('Terapkan'));
});

test('pages-kelola-pengembalian: alur modal detail, form persetujuan, dan form penolakan', async () => {
  class MockElement {
    constructor() {
      this.innerHTML = '';
      this.listeners = {};
    }
    addEventListener(evt, fn) {
      this.listeners[evt] = fn;
    }
    removeEventListener(evt, fn) {
      delete this.listeners[evt];
    }
    querySelector(sel) {
      if (sel === 'tbody') return { innerHTML: '' };
      if (sel === '#form-tanggal-pengembalian') return { value: '2026-10-25' };
      if (sel === '#form-sanksi') return { value: 'Terlambat 1 hari' };
      if (sel === '#form-alasan-penolakan') return { value: 'Barang tidak sesuai' };
      return null;
    }
    async triggerClick(dataset = {}) {
      const event = {
        target: {
          closest: (s) => (s === '[data-action]' ? { dataset } : null),
          matches: () => false,
        },
      };
      if (this.listeners.click) {
        await this.listeners.click(event);
      }
    }
  }

  const root = new MockElement();
  await KelolaPengembalianPage.mount(root);
  assert.ok(root.innerHTML.includes('Kelola Pengembalian'));

  // Test 1: Buka Detail Modal
  await root.triggerClick({ action: 'detail', id: 'pinjam-11' });
  assert.ok(root.innerHTML.includes('Detail Pengembalian'));
  assert.ok(root.innerHTML.includes('Nama Peminjam'));
  assert.ok(root.innerHTML.includes('NIM'));
  assert.ok(root.innerHTML.includes('Barang Dipinjam'));
  assert.ok(root.innerHTML.includes('Jumlah Unit'));
  assert.ok(root.innerHTML.includes('Tanggal Mulai'));
  assert.ok(root.innerHTML.includes('Tanggal Selesai'));
  assert.ok(root.innerHTML.includes('Tanggal Pengembalian'));
  assert.ok(root.innerHTML.includes('Keperluan Peminjaman Barang'));
  assert.ok(root.innerHTML.includes('Tutup'));

  // Tutup Modal Detail
  await root.triggerClick({ action: 'close-modal' });
  assert.equal(root.innerHTML.includes('Detail Pengembalian'), false);

  // Test 2: Alur Persetujuan (Approval)
  await root.triggerClick({ action: 'confirm', id: 'pinjam-11' });
  assert.ok(root.innerHTML.includes('Setujui pengajuan pengembalian?'));
  assert.ok(root.innerHTML.includes('Jika setuju, anda akan diarahkan ke form konfirmasi pengembalian'));

  // Lanjut ke Form Pengembalian
  await root.triggerClick({ action: 'open-form-approve' });
  assert.ok(root.innerHTML.includes('Form Pengembalian'));
  assert.ok(root.innerHTML.includes('Nama Peminjam'));
  assert.ok(root.innerHTML.includes('OKI Peminjam'));
  assert.ok(root.innerHTML.includes('Tanggal Pengembalian'));
  assert.ok(root.innerHTML.includes('Sanksi'));

  // Batal form -> Batal Kirim Form ?
  await root.triggerClick({ action: 'prompt-cancel-form' });
  assert.ok(root.innerHTML.includes('Batal Kirim Form ?'));
  assert.ok(root.innerHTML.includes('Apakah anda yakin ingin batal menyetujui pengembalian ?'));

  // Kembali ke form
  await root.triggerClick({ action: 'back-to-form-approve' });
  assert.ok(root.innerHTML.includes('Form Pengembalian'));

  // Kirim -> Kirim Form Pengembalian ?
  await root.triggerClick({ action: 'prompt-submit-form' });
  assert.ok(root.innerHTML.includes('Kirim Form Pengembalian ?'));
  assert.ok(root.innerHTML.includes('Periksa kembali data pengajuan yang akan anda kirim'));

  // Eksekusi submit -> Sukses
  await root.triggerClick({ action: 'execute-approve' });
  assert.ok(root.innerHTML.includes('Pengembalian Berhasil!'));

  // Tutup sukses dialog
  await root.triggerClick({ action: 'close-modal' });

  // Test 3: Alur Penolakan (Rejection): form alasan penolakan -> konfirmasi penolakan -> eksekusi
  await root.triggerClick({ action: 'late', id: 'pinjam-12' });
  assert.equal(root.innerHTML.includes('Tolak pengajuan pengembalian?'), false);
  assert.ok(root.innerHTML.includes('Pengembalian Ditolak'));
  assert.ok(root.innerHTML.includes('Alasan Penolakan'));
  assert.ok(root.innerHTML.includes('Masukkan alasan penolakan'));
  assert.ok(root.innerHTML.includes('data-action="prompt-confirm-reject"'));

  // Validasi alasan kosong tetap di form-reject dengan pesan inline & tanpa alert/toast di atas tabel
  const origQuerySelector = root.querySelector.bind(root);
  let rejectInputVal = '';
  root.querySelector = (sel) => {
    if (sel === '#form-alasan-penolakan') return { value: rejectInputVal };
    return origQuerySelector(sel);
  };
  await root.triggerClick({ action: 'prompt-confirm-reject' });
  assert.ok(root.innerHTML.includes('id="return-rejection-error"'));
  assert.equal(root.innerHTML.includes('id="toast-pengembalian"'), false);

  // Isi alasan & klik Kirim -> muncul modal konfirmasi Tolak pengajuan pengembalian?
  rejectInputVal = 'Barang tidak sesuai';
  await root.triggerClick({ action: 'prompt-confirm-reject' });
  assert.ok(root.innerHTML.includes('Tolak pengajuan pengembalian?'));
  assert.ok(root.innerHTML.includes('Periksa kembali data pengajuan yang akan anda tolak'));
  assert.ok(root.innerHTML.includes('data-action="back-to-form-reject"'));
  assert.ok(root.innerHTML.includes('data-action="execute-reject"'));

  // Kembali ke form menjaga alasan tetap terisi
  await root.triggerClick({ action: 'back-to-form-reject' });
  assert.ok(root.innerHTML.includes('Pengembalian Ditolak'));
  assert.ok(root.innerHTML.includes('Barang tidak sesuai'));

  // Lanjut konfirmasi lalu eksekusi tolak -> Sukses tolak
  await root.triggerClick({ action: 'prompt-confirm-reject' });
  await root.triggerClick({ action: 'execute-reject' });
  assert.ok(root.innerHTML.includes('Pengembalian Berhasil Ditolak!'));
  assert.ok(root.innerHTML.includes('Persetujuan pengembalian dan data berhasil ditolak.'));
  assert.equal(root.innerHTML.includes('id="toast-pengembalian"'), false);

  // Tutup dialog
  await root.triggerClick({ action: 'close-modal' });

  KelolaPengembalianPage.unmount();
});

test('pages-kelola-pengembalian: alert error di atas tabel otomatis hilang setelah timer debounce selesai', async () => {
  const scheduled = [];
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  globalThis.setTimeout = (fn, ms, ...args) => {
    if (ms === 3000) {
      const token = { fn, ms, cleared: false };
      scheduled.push(token);
      return token;
    }
    return origSetTimeout(fn, ms, ...args);
  };
  globalThis.clearTimeout = (token) => {
    if (token && typeof token === 'object' && 'cleared' in token) {
      token.cleared = true;
      return;
    }
    return origClearTimeout(token);
  };

  let removed = false;
  const listeners = {};
  const toastEl = {
    remove() {
      removed = true;
    },
  };
  const root = {
    innerHTML: '',
    addEventListener(evt, fn) {
      listeners[evt] = fn;
    },
    removeEventListener(evt) {
      delete listeners[evt];
    },
    querySelector(sel) {
      if (sel === 'tbody') return { innerHTML: '' };
      if (sel === '#toast-pengembalian') return toastEl;
      if (sel === '#form-alasan-penolakan') return { value: 'Barang rusak berat' };
      return null;
    },
  };

  try {
    await KelolaPengembalianPage.mount(root);
    // Kirim reject tanpa memilih baris modalRow -> memicu catch error & toast di atas tabel
    await listeners.click({
      target: {
        closest: (s) => (s === '[data-action]' ? { dataset: { action: 'execute-reject' } } : null),
        matches: () => false,
      },
    });
    assert.ok(root.innerHTML.includes('id="toast-pengembalian"'));
    assert.equal(scheduled.length, 1);
    assert.equal(scheduled[0].ms, 3000);

    // Jalankan timer debounce/auto-dismiss
    scheduled[0].fn();
    assert.equal(removed, true, 'alert di atas tabel harus otomatis dihapus saat timer berakhir');
  } finally {
    KelolaPengembalianPage.unmount();
    globalThis.setTimeout = origSetTimeout;
    globalThis.clearTimeout = origClearTimeout;
  }
});

test('pages-kelola-pengembalian: execute-approve mengirim jumlah sesuai jumlahPinjam baris (misal 2), bukan fallback 1', async () => {
  const origFetch = globalThis.fetch;
  let capturedSetujuiFormData = null;

  globalThis.fetch = async (url, options = {}) => {
    if (String(url).includes('/api/kelola-pengembalian/42/setujui')) {
      capturedSetujuiFormData = options.body;
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        async json() {
          return { message: 'Pengembalian disetujui' };
        },
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          data: [
            {
              idPengembalian: 42,
              idPeminjaman: 99,
              namaPeminjam: 'Muhammad Rifqi',
              nimPeminjam: '2441720001',
              okiPeminjam: 'PP',
              namaBarang: 'Tenda Dome Kapasitas 4 Orang',
              jumlahPinjam: 2,
              tglMulai: '2026-11-22',
              tglSelesai: '2026-11-23',
              tanggalDikembalikan: '2026-11-27',
              status: 'Menunggu',
            },
          ],
        };
      },
    };
  };

  setMockEnabled(false);

  const listeners = {};
  const root = {
    innerHTML: '',
    addEventListener(evt, fn) {
      listeners[evt] = fn;
    },
    removeEventListener(evt) {
      delete listeners[evt];
    },
    querySelector(sel) {
      if (sel === 'tbody') return { innerHTML: '' };
      if (sel === '#form-tanggal-pengembalian') return { value: '2026-11-27' };
      if (sel === '#form-sanksi') return { value: '-' };
      return null;
    },
  };

  const click = async (dataset) => {
    await listeners.click({
      target: {
        closest: (s) => (s === '[data-action]' ? { dataset } : null),
        matches: () => false,
      },
    });
  };

  try {
    await KelolaPengembalianPage.mount(root);
    await click({ action: 'confirm', id: '42' });
    await click({ action: 'open-form-approve' });
    assert.ok(root.innerHTML.includes('value="2"'), 'form harus menampilkan Jumlah Unit = 2');

    await click({ action: 'prompt-submit-form' });
    await click({ action: 'execute-approve' });

    assert.ok(capturedSetujuiFormData instanceof FormData, 'payload setujui harus FormData');
    assert.equal(capturedSetujuiFormData.get('jumlah'), '2', 'jumlah pada FormData wajib mengikuti jumlahPinjam (2), bukan 1');
    assert.equal(capturedSetujuiFormData.get('tanggal'), '2026-11-27');
    assert.ok(root.innerHTML.includes('Pengembalian Berhasil!'));
  } finally {
    KelolaPengembalianPage.unmount();
    setMockEnabled(null);
    globalThis.fetch = origFetch;
  }
});

test('pages-kelola-pengembalian: pengingat terlambat bisa disalin dan membuka WhatsApp dengan pesan terisi', async () => {
  const origFetch = globalThis.fetch;
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const listeners = new Map();
  const requestedUrls = [];
  let copiedMessage = '';
  let openedUrl = '';
  let openedTarget = '';
  const windowStub = {
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    open(url, target) {
      openedUrl = url;
      openedTarget = target;
      return {};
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
  globalThis.fetch = async (url) => {
    requestedUrls.push(String(url));
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() {
        return {
          data: [
            {
              idPengembalian: null,
              idPeminjaman: 120,
              namaPeminjam: 'Muhammad Rifqi',
              nimPeminjam: '2441720001',
              okiPeminjam: 'PP',
              namaBarang: 'Kabel HDMI',
              jumlahPinjam: 1,
              tglMulai: '2026-01-01',
              tglSelesai: '2026-01-02',
              status: 'Terlambat',
              noWhatsapp: '+62 812-3456-7890',
            },
          ],
        };
      },
    };
  };
  const dispatchClick = async (dataset) => {
    const target = {
      closest(selector) {
        return selector === '[data-action]' ? { dataset } : null;
      },
    };
    for (const fn of [...(listeners.get('click') || [])]) {
      await fn({ target });
    }
  };

  setMockEnabled(false);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: windowStub });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (message) => { copiedMessage = message; } } },
  });

  try {
    await KelolaPengembalianPage.mount(root);
    assert.ok(root.innerHTML.includes('data-action="send-whatsapp-reminder" data-id="120"'));
    assert.ok(requestedUrls.some((url) => url.includes('/api/kelola-pengembalian')));
    assert.equal(requestedUrls.some((url) => url.includes('/api/kelola-pengguna')), false);

    await dispatchClick({ action: 'send-whatsapp-reminder', id: '120' });
    assert.ok(root.innerHTML.includes('Detail Pengembalian'));
    assert.ok(root.innerHTML.includes('Nomor Whatsapp'));
    assert.ok(root.innerHTML.includes('value="+62 812-3456-7890"'));
    assert.ok(root.innerHTML.includes('Salin Pesan'));
    assert.ok(root.innerHTML.includes('Kirim Pesan'));
    assert.equal(root.innerHTML.includes('data-action="open-whatsapp-reminder" disabled'), false);

    await dispatchClick({ action: 'copy-whatsapp-reminder' });
    assert.ok(copiedMessage.includes('Kabel HDMI'));
    assert.ok(copiedMessage.includes('Tanggal Pengembalian:'));
    assert.ok(root.innerHTML.includes('Pesan berhasil disalin.'));

    await dispatchClick({ action: 'open-whatsapp-reminder' });
    assert.equal(openedTarget, '_blank');
    const url = new URL(openedUrl);
    assert.equal(url.hostname, 'wa.me');
    assert.equal(url.pathname, '/6281234567890');
    assert.equal(url.searchParams.get('text'), copiedMessage);
  } finally {
    KelolaPengembalianPage.unmount();
    setMockEnabled(null);
    globalThis.fetch = origFetch;
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else delete globalThis.navigator;
  }
});
