import test from 'node:test';
import assert from 'node:assert/strict';

import { renderSidebar, renderMobileDrawer } from '../js/ui/sidebar.js';
import * as profilPage from '../js/pages/profil.js';
import * as kelolaPenggunaPage from '../js/pages/kelola-pengguna.js';
import { ROLES } from '../js/lib/constants.js';
import * as session from '../js/state/session.js';
import * as store from '../js/state/store.js';
import { setMockEnabled } from '../js/services/client.js';
import { cekNimPengguna } from '../js/services/users.js';

const FORBIDDEN_ESCAPED_TAGS = ['&lt;svg', '&lt;button', '&lt;div', '&lt;span', '&lt;input', '&amp;lt;'];

function assertNoEscapedMarkup(html, label) {
  for (const token of FORBIDDEN_ESCAPED_TAGS) {
    assert.equal(html.includes(token), false, `${label} tidak boleh mengandung markup ter-escape '${token}'`);
  }
}

const MULTI_OKI_USER = {
  nim: '234172000101',
  nama: 'Raka Pratama',
  namaPengguna: 'Raka Pratama',
  noWhatsapp: '+6281234567890',
  idOrganisasi: 1,
  organisasi: 'HIMATIF',
  organisasiSingkatan: 'HIMATIF',
  organisasiNama: 'Himpunan Mahasiswa Teknik Informatika',
  role: ROLES.PENANGGUNG_JAWAB,
  organisasiList: [
    {
      idOrganisasi: 1,
      singkatan: 'HIMATIF',
      namaOrganisasi: 'Himpunan Mahasiswa Teknik Informatika',
      logoUrl: null,
      role: ROLES.PENANGGUNG_JAWAB,
      isActive: true,
    },
    {
      idOrganisasi: 2,
      singkatan: 'BEM',
      namaOrganisasi: 'Badan Eksekutif Mahasiswa',
      logoUrl: null,
      role: ROLES.PEMINJAM,
      isActive: false,
    },
  ],
};

test('sidebar: user minimal tanpa organisasi tetap dirender tanpa teks undefined atau switcher', () => {
  const html = renderSidebar({
    user: { nama: 'Maitri Sakti', role: ROLES.PEMINJAM },
    currentHash: '#/dashboard-peminjam',
  });
  assertNoEscapedMarkup(html, 'renderSidebar minimal');
  assert.ok(html.includes('Maitri Sakti'));
  assert.equal(html.includes('undefined'), false);
  assert.equal(html.includes('data-testid="oki-switcher-trigger"'), false);

  const objectOrgHtml = renderSidebar({
    user: { nama: 'Sari', role: ROLES.PEMINJAM, organisasi: { idOrganisasi: 3, singkatan: 'HMS', nama: 'HMS' } },
    currentHash: '#/dashboard-peminjam',
  });
  assert.ok(objectOrgHtml.includes('HMS'));
  assert.equal(objectOrgHtml.includes('[object Object]'), false);
});

test('sidebar: user 1 OKI menampilkan badge OKI aktif tanpa tombol switcher', () => {
  const html = renderSidebar({
    user: {
      ...MULTI_OKI_USER,
      organisasiList: [MULTI_OKI_USER.organisasiList[0]],
    },
    currentHash: '#/dashboard-pj',
  });
  assertNoEscapedMarkup(html, 'renderSidebar 1 OKI');
  assert.ok(html.includes('data-testid="oki-active-badge"'));
  assert.ok(html.includes('HIMATIF'));
  assert.ok(html.includes('OKI Aktif'));
  assert.equal(html.includes('data-testid="oki-switcher-trigger"'), false);
});

test('sidebar: user multi-OKI menampilkan switcher, opsi listbox saat terbuka, status switching & error, dan menyembunyikan listbox saat collapsed', () => {
  const closedHtml = renderSidebar({
    user: MULTI_OKI_USER,
    currentHash: '#/dashboard-pj',
    collapsed: false,
    okiMenuOpen: false,
  });
  assertNoEscapedMarkup(closedHtml, 'renderSidebar multi-OKI closed');
  assert.ok(closedHtml.includes('data-testid="oki-switcher-trigger"'));
  assert.ok(closedHtml.includes('aria-expanded="false"'));
  assert.equal(closedHtml.includes('role="listbox"'), false);

  const openHtml = renderSidebar({
    user: MULTI_OKI_USER,
    currentHash: '#/dashboard-pj',
    collapsed: false,
    okiMenuOpen: true,
  });
  assertNoEscapedMarkup(openHtml, 'renderSidebar multi-OKI open');
  assert.ok(openHtml.includes('aria-expanded="true"'));
  assert.ok(openHtml.includes('role="listbox"'));
  assert.ok(openHtml.includes('data-action="select-oki"'));
  assert.ok(openHtml.includes('data-org-id="1"'));
  assert.ok(openHtml.includes('data-org-id="2"'));
  assert.ok(openHtml.includes('HIMATIF'));
  assert.ok(openHtml.includes('BEM'));
  assert.ok(openHtml.includes('PJ Inventaris'));
  assert.equal(openHtml.includes('[object Object]'), false);

  const collapsedHtml = renderSidebar({
    user: MULTI_OKI_USER,
    currentHash: '#/dashboard-pj',
    collapsed: true,
    okiMenuOpen: true,
  });
  assert.equal(collapsedHtml.includes('role="listbox"'), false);

  const switchingErrorHtml = renderSidebar({
    user: MULTI_OKI_USER,
    currentHash: '#/dashboard-pj',
    okiMenuOpen: false,
    okiSwitching: true,
    okiSwitchError: 'Akun Anda nonaktif di OKI tujuan',
  });
  assert.ok(switchingErrorHtml.includes('Mengganti OKI...'));
  assert.ok(switchingErrorHtml.includes('Akun Anda nonaktif di OKI tujuan'));

  const drawerOpenHtml = renderMobileDrawer({
    user: MULTI_OKI_USER,
    currentHash: '#/dashboard-pj',
    open: true,
    okiMenuOpen: true,
  });
  assertNoEscapedMarkup(drawerOpenHtml, 'renderMobileDrawer multi-OKI');
  assert.ok(drawerOpenHtml.includes('data-testid="oki-switcher-trigger"'));
  assert.ok(drawerOpenHtml.includes('role="listbox"'));
});

test('profil render: menampilkan tombol edit nama, atribut sinkronisasi nama, dan daftar Keanggotaan OKI untuk multi-OKI', () => {
  const multiHtml = profilPage.render({ user: MULTI_OKI_USER });
  assertNoEscapedMarkup(multiHtml, 'profil render multi-OKI');
  assert.ok(multiHtml.includes('data-action="open-nama-modal"'));
  assert.ok(multiHtml.includes('data-nama-display'));
  assert.ok(multiHtml.includes('data-profil-name'));
  assert.ok(multiHtml.includes('data-profil-initials'));
  assert.ok(multiHtml.includes('Keanggotaan OKI'));
  assert.ok(multiHtml.includes('HIMATIF'));
  assert.ok(multiHtml.includes('BEM'));

  const singleHtml = profilPage.render({
    user: { ...MULTI_OKI_USER, organisasiList: [MULTI_OKI_USER.organisasiList[0]] },
  });
  assert.equal(singleHtml.includes('Keanggotaan OKI'), false);
});

function createFakePageDom() {
  const listeners = new Map();
  let html = '';

  const textNodes = new Map([
    ['[data-nama-display]', { textContent: '' }],
    ['[data-profil-name]', { textContent: '' }],
    ['[data-profil-initials]', { textContent: '' }],
    ['[data-wa-display]', { textContent: '' }],
    ['[data-modal-host]', { _html: '', set innerHTML(v) { this._html = String(v); }, get innerHTML() { return this._html; } }],
  ]);

  const fakeField = {
    value: '',
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; },
    },
    closest() { return { classList: { add() {}, remove() {}, toggle() {} } }; },
    focus() {},
  };

  const root = {
    get innerHTML() { return html; },
    set innerHTML(v) { html = String(v); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((item) => item !== fn));
    },
    querySelector(sel) {
      if (textNodes.has(sel)) return textNodes.get(sel);
      if (sel === '#user-form') {
        return {
          querySelector() { return fakeField; },
        };
      }
      if (sel === '#user-form-error' || sel === '#name-field-error' || sel === '#nim-field-error' || sel === '#wa-field-error') {
        return { textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return true; } } };
      }
      return null;
    },
    querySelectorAll() { return []; },
    async emitClick(action, extraDataset = {}) {
      const handlers = listeners.get('click') || [];
      const el = {
        dataset: { action, ...extraDataset },
        getAttribute(name) {
          if (name === 'data-action') return action;
          return undefined;
        },
      };
      const event = {
        target: {
          closest(selector) {
            return selector === '[data-action]' ? el : null;
          },
        },
        preventDefault() {},
      };
      for (const h of handlers) {
        await h(event);
      }
    },
    async emitSubmit(formId, fields) {
      const handlers = listeners.get('submit') || [];
      const event = {
        target: {
          id: formId,
          _fields: fields,
          querySelector() { return fakeField; },
        },
        preventDefault() {},
      };
      for (const h of handlers) {
        await h(event);
      }
    },
    async emitChange(target) {
      const handlers = listeners.get('change') || [];
      for (const h of handlers) {
        await h({ target });
      }
    },
    emitInput(target) {
      const handlers = listeners.get('input') || [];
      const tasks = handlers.map((h) => h({ target }));
      return Promise.all(tasks);
    },
  };

  return { root, textNodes };
}

test('profil interactive: alur modal Ubah Nama memvalidasi, memanggil /api/ubah-nama, dan memperbarui DOM nama', async () => {
  const prevFetch = globalThis.fetch;
  const prevFormData = globalThis.FormData;
  const prevWindow = globalThis.window;

  store.reset();
  setMockEnabled(false);
  const captured = [];

  globalThis.window = { dispatchEvent() {}, addEventListener() {} };
  globalThis.FormData = class FakeFormData {
    constructor(form) { this.fields = form?._fields || {}; }
    get(key) { return this.fields[key] ?? ''; }
    entries() { return Object.entries(this.fields); }
  };
  globalThis.fetch = async (url, opts) => {
    captured.push({ url: String(url), method: opts?.method || 'GET', body: opts?.body ? JSON.parse(opts.body) : null });
    return {
      ok: true,
      status: 200,
      headers: {
        get(name) {
          return String(name).toLowerCase() === 'content-type' ? 'application/json' : null;
        },
      },
      async json() {
        return {
          message: 'Nama pengguna berhasil diubah.',
          namaPengguna: 'Raka Baru',
          token: 'jwt-updated-name',
          user: { ...MULTI_OKI_USER, nama: 'Raka Baru', namaPengguna: 'Raka Baru' },
        };
      },
    };
  };

  const user = structuredClone(MULTI_OKI_USER);
  session.login(user, 'jwt-initial');

  const { root, textNodes } = createFakePageDom();
  profilPage.mount(root, { user });

  try {
    await root.emitClick('open-nama-modal');
    assert.ok(textNodes.get('[data-modal-host]').innerHTML.includes('id="nama-form"'));
    assert.ok(textNodes.get('[data-modal-host]').innerHTML.includes('id="edit-nama-pengguna"'));

    await root.emitSubmit('nama-form', { namaPengguna: 'Raka Pratama' });
    assert.ok(textNodes.get('[data-modal-host]').innerHTML.includes('tidak boleh sama'));

    await root.emitSubmit('nama-form', { namaPengguna: 'Raka Baru' });
    assert.ok(textNodes.get('[data-modal-host]').innerHTML.includes('id="modal-nama-confirm"'));

    await root.emitClick('confirm-nama');
    assert.equal(captured.length, 1);
    assert.ok(captured[0].url.endsWith('/api/ubah-nama'));
    assert.deepEqual(captured[0].body, { namaPengguna: 'Raka Baru' });
    assert.ok(textNodes.get('[data-modal-host]').innerHTML.includes('id="modal-nama-success"'));
    assert.equal(textNodes.get('[data-nama-display]').textContent, 'Raka Baru');
    assert.equal(textNodes.get('[data-profil-name]').textContent, 'Raka Baru');
    assert.equal(textNodes.get('[data-profil-initials]').textContent, 'RB');
    assert.equal(session.getToken(), 'jwt-updated-name');
  } finally {
    profilPage.unmount();
    setMockEnabled(true);
    globalThis.fetch = prevFetch;
    globalThis.FormData = prevFormData;
    globalThis.window = prevWindow;
    store.reset();
  }
});

test('kelola-pengguna interactive: Edit mengunci identitas; Add cek NIM otomatis, softloading, autofill nama/WA & OKI lain, serta tautkan akun', async () => {
  const prevFetch = globalThis.fetch;
  const prevFormData = globalThis.FormData;
  const prevWindow = globalThis.window;

  store.reset();
  setMockEnabled(false);
  const apiCalls = [];
  let releasePendingCek = null;
  let holdCekOnce = true;

  const sampleUsers = [
    {
      id: '234172000202',
      nim: '234172000202',
      nama: 'Sinta Dewi',
      namaPengguna: 'Sinta Dewi',
      noWhatsapp: '+6281111222333',
      organisasi: 'HIMATIF',
      role: ROLES.PEMINJAM,
      statusAkun: 'aktif',
    },
  ];

  globalThis.window = { dispatchEvent() {}, addEventListener() {} };
  globalThis.FormData = class FakeFormData {
    constructor(form) { this.fields = form?._fields || {}; }
    get(key) { return this.fields[key] ?? ''; }
    entries() { return Object.entries(this.fields); }
  };
  globalThis.fetch = async (url, opts) => {
    const method = opts?.method || 'GET';
    const body = opts?.body ? JSON.parse(opts.body) : null;
    apiCalls.push({ url: String(url), method, body });
    const headers = {
      get(name) {
        return String(name).toLowerCase() === 'content-type' ? 'application/json' : null;
      },
    };

    if (String(url).includes('/api/kelola-pengguna/234172000999/cek')) {
      if (holdCekOnce) {
        holdCekOnce = false;
        await new Promise((resolve) => { releasePendingCek = resolve; });
      }
      return {
        ok: true,
        status: 200,
        headers,
        async json() {
          return {
            nim: '234172000999',
            terdaftar: true,
            sudahDiOkiIni: false,
            statusDiOkiIni: null,
            namaPengguna: 'Mahasiswa OKI Lain',
            noWhatsapp: '+6285555666777',
            okiLain: [
              { idOrganisasi: 2, namaOrganisasi: 'BEM', singkatan: 'BEM', logoUrl: null, role: 'Penanggung Jawab', statusAktif: true },
              { idOrganisasi: 3, namaOrganisasi: 'THEATRISIC', singkatan: 'THEATRISIC', logoUrl: null, role: 'Peminjam', statusAktif: false },
            ],
          };
        },
      };
    }
    if (String(url).includes('/api/kelola-pengguna/234172000202/cek')) {
      return {
        ok: true,
        status: 200,
        headers,
        async json() {
          return {
            nim: '234172000202',
            terdaftar: true,
            sudahDiOkiIni: true,
            statusDiOkiIni: { role: 'Peminjam', statusAktif: true },
            namaPengguna: 'Sinta Dewi',
            noWhatsapp: '+6281111222333',
            okiLain: [],
          };
        },
      };
    }
    if (String(url).includes('/api/kelola-pengguna/999999999999/cek')) {
      return {
        ok: true,
        status: 200,
        headers,
        async json() {
          return {
            nim: '999999999999',
            terdaftar: false,
            sudahDiOkiIni: false,
            statusDiOkiIni: null,
            namaPengguna: null,
            noWhatsapp: null,
            okiLain: [],
          };
        },
      };
    }
    if (String(url).includes('/api/kelola-pengguna/234172000202') && method === 'PUT') {
      return {
        ok: true,
        status: 200,
        headers,
        async json() {
          return { success: true, data: { ...sampleUsers[0], role: body.role } };
        },
      };
    }
    if (String(url).includes('/api/kelola-pengguna') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        headers,
        async json() {
          return {
            success: true,
            message: 'Akun NIM 234172000999 dari OKI lain berhasil ditautkan ke HIMATIF.',
            akunSudahAda: true,
            data: {
              nim: body.nim,
              namaPengguna: 'Mahasiswa OKI Lain',
              noWhatsapp: '+6285555666777',
              role: body.role,
              statusAkun: 'aktif',
            },
          };
        },
      };
    }
    if (String(url).includes('/api/request-password')) {
      return {
        ok: true,
        status: 200,
        headers,
        async json() {
          return { success: true, data: { items: [], total: 0, page: 1, limit: 10, totalPages: 1 } };
        },
      };
    }
    return {
      ok: true,
      status: 200,
      headers,
      async json() {
        return { data: sampleUsers };
      },
    };
  };

  session.login(structuredClone(MULTI_OKI_USER), 'jwt-pj');
  const { root } = createFakePageDom();
  const makeInputTarget = (name, value) => ({
    name,
    value,
    classList: { add() {}, remove() {}, toggle() {} },
    closest() { return { classList: { add() {}, remove() {}, toggle() {} } }; },
  });

  try {
    await kelolaPenggunaPage.mount(root, { user: session.getUser() });

    // 1. Buka modal Edit -> field identitas disabled & hanya kirim role
    await root.emitClick('edit', { id: '234172000202' });
    assert.match(root.innerHTML, /<input name="nama"[^>]*disabled aria-readonly="true"/);
    assert.match(root.innerHTML, /<input name="nim"[^>]*disabled aria-readonly="true"/);
    assert.match(root.innerHTML, /<input name="noWhatsapp"[^>]*disabled aria-readonly="true"/);

    await root.emitSubmit('user-form', { role: ROLES.PENANGGUNG_JAWAB });
    await root.emitClick('confirm-edit-user');

    const putCall = apiCalls.find((c) => c.method === 'PUT' && c.url.includes('/api/kelola-pengguna/234172000202'));
    assert.ok(putCall);
    assert.deepEqual(putCall.body, { role: 'Penanggung Jawab' });

    await root.emitClick('close-modal');

    // 2. Buka modal Add -> urutan NIM pertama, tanpa checkbox manual, atribut ketat 12 digit
    await root.emitClick('add');
    assert.equal(root.innerHTML.includes('name="addExistingOki"'), false);
    assert.match(root.innerHTML, /<input name="nim"[^>]*minlength="12" maxlength="12"/);
    const nimPos = root.innerHTML.indexOf('name="nim"');
    const namaPos = root.innerHTML.indexOf('name="nama"');
    const waPos = root.innerHTML.indexOf('name="noWhatsapp"');
    assert.ok(nimPos > 0 && namaPos > nimPos && waPos > namaPos, 'Urutan form harus NIM lalu Nama lalu No. WhatsApp');

    // 3. Ketik NIM 12 digit -> tampil softloading sambil menunggu API cek NIM
    const pendingInput = root.emitInput(makeInputTarget('nim', '234172000999'));
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(root.innerHTML.includes('Memeriksa NIM di database'));
    assert.ok(root.innerHTML.includes('Mengambil data...'));
    assert.ok(root.innerHTML.includes('Mengecek NIM...'));
    assert.ok(root.innerHTML.includes('animate-pulse'));

    // Selesaikan cek NIM -> autofill nama/WA, kunci input, dan tampilkan OKI lain
    releasePendingCek();
    await pendingInput;
    assert.ok(root.innerHTML.includes('Akun Sudah Terdaftar di Database !'));
    assert.ok(root.innerHTML.includes('Terdaftar di OKI Lain'));
    assert.ok(root.innerHTML.includes('BEM'));
    assert.ok(root.innerHTML.includes('THEATRISIC'));
    assert.ok(root.innerHTML.includes('Nonaktif'));
    assert.match(root.innerHTML, /<input name="nama"[^>]*value="Mahasiswa OKI Lain"[^>]*disabled aria-readonly="true"/);
    assert.match(root.innerHTML, /<input name="noWhatsapp"[^>]*disabled aria-readonly="true"[^>]*value="855-5566-6777"/);

    // 4. Hapus 1 digit NIM -> autofill dibersihkan, field terbuka, & tampil pesan kurang digit
    await root.emitInput(makeInputTarget('nim', '23417200099'));
    assert.equal(root.innerHTML.includes('Mahasiswa OKI Lain'), false);
    assert.equal(root.innerHTML.includes('Terdaftar di OKI Lain'), false);
    assert.ok(root.innerHTML.includes('Kurang 1 digit lagi'));

    // Submit NIM kurang (< 12) atau lebih (> 12) harus ditolak dan tidak membuka modal konfirmasi
    await root.emitSubmit('user-form', {
      nim: '23417200099',
      nama: 'Budi',
      noWhatsapp: '81234567890',
      role: ROLES.PEMINJAM,
    });
    assert.equal(root.innerHTML.includes('id="modal-add-user-confirm"'), false);

    await root.emitSubmit('user-form', {
      nim: '2341720009991',
      nama: 'Budi',
      noWhatsapp: '81234567890',
      role: ROLES.PEMINJAM,
    });
    assert.equal(root.innerHTML.includes('id="modal-add-user-confirm"'), false);

    // 5. Ketik NIM yang sudah terdaftar di OKI aktif -> peringatan & submit disabled
    await root.emitInput(makeInputTarget('nim', '234172000202'));
    assert.ok(root.innerHTML.includes('NIM sudah terdaftar di OKI Anda'));
    assert.match(root.innerHTML, /id="user-form-submit-btn"[^>]*disabled/);

    // 6. Ketik NIM belum terdaftar -> pesan NIM baru & input tetap dapat diisi
    await root.emitInput(makeInputTarget('nim', '999999999999'));
    assert.ok(root.innerHTML.includes('NIM belum terdaftar di sistem'));

    // 7. Ketik NIM multi-OKI lagi dan submit -> konfirmasi & POST /api/kelola-pengguna tanpa menimpa identitas
    await root.emitInput(makeInputTarget('nim', '234172000999'));
    await root.emitSubmit('user-form', {
      nim: '234172000999',
      role: ROLES.PEMINJAM,
      displayOrganization: 'HIMATIF',
    });
    assert.ok(root.innerHTML.includes('id="modal-add-user-confirm"'));
    assert.ok(root.innerHTML.includes('Tautkan Pengguna ke OKI Ini?'));

    await root.emitClick('confirm-add-user');
    const postCall = apiCalls.find((c) => c.method === 'POST' && c.url.endsWith('/api/kelola-pengguna'));
    assert.ok(postCall);
    assert.equal(postCall.body.nim, '234172000999');
    assert.equal(postCall.body.role, 'Peminjam');
    assert.equal('namaPengguna' in postCall.body, false);
    assert.equal('noWhatsapp' in postCall.body, false);
    assert.ok(root.innerHTML.includes('id="modal-add-user-success"'));
    assert.ok(root.innerHTML.includes('berhasil ditautkan ke HIMATIF'));
  } finally {
    kelolaPenggunaPage.unmount();
    setMockEnabled(true);
    globalThis.fetch = prevFetch;
    globalThis.FormData = prevFormData;
    globalThis.window = prevWindow;
    store.reset();
  }
});

test('users service & kelola-pengguna: validasi NIM harus tepat 12 digit tidak bisa lebih atau kurang', async () => {
  assert.equal(kelolaPenggunaPage.validateNim12(''), 'NIM wajib diisi.');
  assert.match(kelolaPenggunaPage.validateNim12('2441720011'), /tepat 12 digit.*tidak boleh lebih atau kurang/i);
  assert.match(kelolaPenggunaPage.validateNim12('2341720009991'), /tepat 12 digit.*tidak boleh lebih atau kurang/i);
  assert.match(kelolaPenggunaPage.validateNim12('23417200099a'), /12 digit/i);
  assert.equal(kelolaPenggunaPage.validateNim12('234172000999'), '');

  await assert.rejects(() => cekNimPengguna('12345'), /12 digit/);
  await assert.rejects(() => cekNimPengguna('1234567890123'), /12 digit/);
  const notFound = await cekNimPengguna('999988887777');
  assert.equal(notFound.terdaftar, false);
  assert.deepEqual(notFound.okiLain, []);
});
