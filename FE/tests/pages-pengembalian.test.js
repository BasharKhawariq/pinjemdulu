import test from 'node:test';
import assert from 'node:assert/strict';

import * as PengembalianPage from '../js/pages/pengembalian.js';
import { resetMockPeminjaman } from '../js/data/peminjaman.js';

test('pages-pengembalian: modal ajukan kembali & detail berada di luar wrapper .pd-page-in dan memakai native <dialog>', () => {
  const html = PengembalianPage.render();

  const sectionCloseIdx = html.lastIndexOf('</section>');
  const detailSlotIdx = html.indexOf('data-detail-modal');
  const actionSlotIdx = html.indexOf('data-action-dialog');
  const confirmDialogIdx = html.indexOf('id="dialog-pengembalian-konfirmasi"');
  const successDialogIdx = html.indexOf('id="dialog-pengembalian-sukses"');

  assert.ok(sectionCloseIdx !== -1);
  assert.ok(detailSlotIdx > sectionCloseIdx, 'data-detail-modal harus di luar section .pd-page-in');
  assert.ok(actionSlotIdx > sectionCloseIdx, 'data-action-dialog harus di luar section .pd-page-in');
  assert.ok(confirmDialogIdx > actionSlotIdx, 'dialog konfirmasi harus berada dalam data-action-dialog');
  assert.ok(successDialogIdx > actionSlotIdx, 'dialog sukses harus berada dalam data-action-dialog');

  assert.match(html, /<dialog[^>]*id="dialog-pengembalian-konfirmasi"/);
  assert.match(html, /<dialog[^>]*id="dialog-pengembalian-sukses"/);
  assert.ok(html.includes('Ajukan Kembali Pengembalian?'));
  assert.ok(html.includes('Pengembalian Berhasil Dikirim Kembali!'));
});

test('pages-pengembalian: buka, kirim, dan tutup modal ajukan kembali tidak me-render ulang halaman & membuka Top Layer dialog', async () => {
  resetMockPeminjaman();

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

  function makeClassList() {
    const set = new Set(['hidden']);
    return {
      add: (c) => set.add(c),
      remove: (c) => set.delete(c),
      contains: (c) => set.has(c),
    };
  }

  function makeButton(label = '') {
    return { disabled: false, textContent: label };
  }

  const events = [];
  function makeDialog(id, buttons = {}) {
    const errorEl = { textContent: '', classList: makeClassList() };
    return {
      id,
      open: false,
      showModalCount: 0,
      closeCount: 0,
      buttons,
      errorEl,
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
      querySelector(sel) {
        if (sel === '[data-return-error]') return errorEl;
        for (const [k, v] of Object.entries(buttons)) {
          if (sel.includes(k)) return v;
        }
        return null;
      },
    };
  }

  const confirmDlg = makeDialog('dialog-pengembalian-konfirmasi', {
    'close-return-dialog': makeButton('Kembali'),
    'submit-return-again': makeButton('Kirim'),
  });
  const successDlg = makeDialog('dialog-pengembalian-sukses', {
    'close-return-dialog': makeButton('Kembali'),
  });

  let rootHtmlWrites = 0;
  const tableBody = { innerHTML: '' };
  const cardList = { innerHTML: '' };
  const pagination = { innerHTML: '' };
  const tabs = { innerHTML: '' };
  const listTitle = { textContent: '' };
  const listeners = new Map();

  const root = {
    _html: PengembalianPage.render(),
    get innerHTML() {
      return this._html;
    },
    set innerHTML(val) {
      this._html = val;
      rootHtmlWrites += 1;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    querySelector(sel) {
      if (sel === '[data-table-body]') return tableBody;
      if (sel === '[data-card-list]') return cardList;
      if (sel === '[data-pagination]') return pagination;
      if (sel === '[data-tabs]') return tabs;
      if (sel === '[data-list-title]') return listTitle;
      if (sel === '#dialog-pengembalian-konfirmasi') return confirmDlg;
      if (sel === '#dialog-pengembalian-sukses') return successDlg;
      return null;
    },
  };

  const dispatchClick = async ({ returnAgainId = null, action = null, targetEl = null } = {}) => {
    const target = targetEl || {
      closest(sel) {
        if (sel === '[data-return-again]' && returnAgainId) {
          return { dataset: { returnAgain: returnAgainId } };
        }
        if (sel === '[data-action]' && action) {
          return { dataset: { action } };
        }
        return null;
      },
    };
    for (const fn of [...(listeners.get('click') || [])]) {
      await fn({ target });
    }
  };

  try {
    await PengembalianPage.mount(root, {});
    assert.equal(rootHtmlWrites, 0, 'mount tidak boleh menulis ulang seluruh root.innerHTML');

    // Klik Ajukan Kembali Pengembalian pada data ditolak (pinjam-10)
    await dispatchClick({ returnAgainId: 'pinjam-10' });
    assert.equal(rootHtmlWrites, 0, 'membuka modal tidak boleh me-render ulang root.innerHTML (.pd-page-in)');
    assert.equal(confirmDlg.open, true);
    assert.equal(confirmDlg.showModalCount, 1);

    // Klik Kirim di dalam modal konfirmasi
    await dispatchClick({ action: 'submit-return-again' });
    assert.equal(rootHtmlWrites, 0, 'submit tidak boleh me-render ulang root.innerHTML');
    assert.equal(confirmDlg.showModalCount, 1, 'dialog konfirmasi tidak boleh di-trigger ulang');
    assert.equal(successDlg.showModalCount, 1, 'dialog sukses dibuka tepat sekali');
    assert.equal(successDlg.open, true);
    assert.equal(confirmDlg.open, false);
    assert.deepEqual(events, [
      'dialog-pengembalian-konfirmasi:showModal',
      'dialog-pengembalian-sukses:showModal',
      'dialog-pengembalian-konfirmasi:close',
    ]);

    // Tutup modal sukses
    await dispatchClick({ action: 'close-return-dialog' });
    assert.equal(rootHtmlWrites, 0);
    assert.equal(successDlg.open, false);
  } finally {
    PengembalianPage.unmount(root);
    globalThis.window = prevWindow;
  }
});

test('pages-pengembalian: baris berstatus terlambat menampilkan tombol ajukan pengembalian dan dapat dikirim', async () => {
  resetMockPeminjaman();

  const prevWindow = globalThis.window;
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
  };

  function makeClassList() {
    const set = new Set(['hidden']);
    return {
      add: (c) => set.add(c),
      remove: (c) => set.delete(c),
      contains: (c) => set.has(c),
    };
  }

  function makeDialog(id, titleId) {
    const errorEl = { textContent: '', classList: makeClassList() };
    const titleEl = { textContent: '' };
    const descEl = { textContent: '' };
    const buttons = {
      'close-return-dialog': { disabled: false, textContent: 'Kembali' },
      'submit-return-again': { disabled: false, textContent: 'Kirim' },
    };
    return {
      id,
      open: false,
      titleEl,
      descEl,
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
      querySelector(sel) {
        if (sel === `#${titleId}`) return titleEl;
        if (sel === 'p.text-slate-500') return descEl;
        if (sel === '[data-return-error]') return errorEl;
        for (const [k, v] of Object.entries(buttons)) {
          if (sel.includes(k)) return v;
        }
        return null;
      },
    };
  }

  const confirmDlg = makeDialog('dialog-pengembalian-konfirmasi', 'dialog-pengembalian-konfirmasi-title');
  const successDlg = makeDialog('dialog-pengembalian-sukses', 'dialog-pengembalian-sukses-title');
  const tableBody = { innerHTML: '' };
  const cardList = { innerHTML: '' };
  const pagination = { innerHTML: '' };
  const tabs = { innerHTML: '' };
  const listTitle = { textContent: '' };
  const listeners = new Map();

  const root = {
    _html: PengembalianPage.render(),
    get innerHTML() {
      return this._html;
    },
    set innerHTML(val) {
      this._html = val;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    querySelector(sel) {
      if (sel === '[data-table-body]') return tableBody;
      if (sel === '[data-card-list]') return cardList;
      if (sel === '[data-pagination]') return pagination;
      if (sel === '[data-tabs]') return tabs;
      if (sel === '[data-list-title]') return listTitle;
      if (sel === '#dialog-pengembalian-konfirmasi') return confirmDlg;
      if (sel === '#dialog-pengembalian-sukses') return successDlg;
      return null;
    },
  };

  const dispatchClick = async ({ tab = null, returnAgainId = null, action = null } = {}) => {
    const target = {
      closest(sel) {
        if (sel === '[data-tab]' && tab) return { dataset: { tab } };
        if (sel === '[data-return-again]' && returnAgainId) return { dataset: { returnAgain: returnAgainId } };
        if (sel === '[data-action]' && action) return { dataset: { action } };
        return null;
      },
    };
    for (const fn of [...(listeners.get('click') || [])]) {
      await fn({ target });
    }
  };

  try {
    await PengembalianPage.mount(root, {});
    await dispatchClick({ tab: 'terlambat' });

    assert.ok(tableBody.innerHTML.includes('data-return-again="pinjam-12"'), 'tabel terlambat harus memiliki tombol ajukan pengembalian');
    assert.ok(cardList.innerHTML.includes('data-return-again="pinjam-12"'), 'kartu mobile terlambat harus memiliki tombol ajukan pengembalian');

    await dispatchClick({ returnAgainId: 'pinjam-12' });
    assert.equal(confirmDlg.open, true);
    assert.equal(confirmDlg.titleEl.textContent, 'Ajukan Pengembalian?');

    await dispatchClick({ action: 'submit-return-again' });
    assert.equal(confirmDlg.open, false);
    assert.equal(successDlg.open, true);
    assert.equal(successDlg.titleEl.textContent, 'Pengembalian Berhasil Dikirim!');
    assert.equal(tableBody.innerHTML.includes('data-return-again="pinjam-12"'), false, 'baris berpindah dari tab Terlambat setelah diajukan');
  } finally {
    PengembalianPage.unmount(root);
    globalThis.window = prevWindow;
  }
});
