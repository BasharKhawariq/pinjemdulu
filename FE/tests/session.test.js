import test from 'node:test';
import assert from 'node:assert/strict';

import {
  login,
  logout,
  getUser,
  getToken,
  setToken,
  updateUser,
  expireSession,
  _resetSession,
} from '../js/state/session.js';
import * as store from '../js/state/store.js';

function createMemoryWebStorage() {
  const data = new Map();
  return {
    get length() {
      return data.size;
    },
    key(index) {
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(k) {
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      data.set(k, String(v));
    },
    removeItem(k) {
      data.delete(k);
    },
    clear() {
      data.clear();
    },
  };
}

test.beforeEach(() => {
  _resetSession();
  store.reset();
});

test.afterEach(() => {
  delete globalThis.window;
  delete globalThis.CustomEvent;
  _resetSession();
  store.reset();
});

test('session: getUser mengembalikan null saat sesi kosong', () => {
  assert.equal(getUser(), null);
});

test('session: login menyimpan pengguna ke sesi dan getUser mengembalikannya', () => {
  const dummyUser = {
    id: 'user-1',
    nama: 'Maitri Sakti',
    email: 'maitri.sakti@mailinator.com',
    role: 'peminjam',
  };

  const loggedIn = login(dummyUser);
  assert.deepEqual(loggedIn, dummyUser);

  const current = getUser();
  assert.deepEqual(current, dummyUser);
});

test('session: logout menghapus data sesi', () => {
  const dummyUser = {
    id: 'user-2',
    nama: 'Siti Rahma',
    role: 'penanggung_jawab',
  };

  login(dummyUser);
  assert.ok(getUser() !== null);

  logout();
  assert.equal(getUser(), null);
});

test('session: login menolak data pengguna tidak valid', () => {
  assert.throws(() => login(null), /tidak valid/);
  assert.throws(() => login('bukan-objek'), /tidak valid/);
});

test('session hybrid: tab baru mewarisi localStorage ke sessionStorage & tab terbuka tetap independen saat switch OKI', () => {
  const sharedLocal = createMemoryWebStorage();
  const tab1Session = createMemoryWebStorage();
  const tab2Session = createMemoryWebStorage();
  const tab3Session = createMemoryWebStorage();
  const events = [];

  globalThis.CustomEvent = class {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail ?? null;
    }
  };
  globalThis.window = {
    localStorage: sharedLocal,
    sessionStorage: tab1Session,
    dispatchEvent(ev) {
      events.push(ev);
    },
  };

  // 1. Tab 1 login di OKI 1 -> mengisi tab1 sessionStorage & shared localStorage
  const userOki1 = { nim: '2441720001', idOrganisasi: 1, role: 'penanggung_jawab' };
  login(userOki1, 'tok-oki-1');
  assert.equal(getToken(), 'tok-oki-1');
  assert.equal(getUser().idOrganisasi, 1);

  // 2. Tab 2 dibuka (sessionStorage awalnya kosong) -> mewarisi OKI 1 dari localStorage & menyalin ke tab2 sessionStorage
  globalThis.window.sessionStorage = tab2Session;
  assert.equal(getToken(), 'tok-oki-1');
  assert.equal(getUser().idOrganisasi, 1);
  assert.ok(tab2Session.getItem('pd:v1:token') !== null, 'Token harus disalin ke sessionStorage tab baru');

  // 3. Tab 1 switch OKI ke OKI 2 -> memperbarui tab1 sessionStorage & shared localStorage
  globalThis.window.sessionStorage = tab1Session;
  const userOki2 = { nim: '2441720001', idOrganisasi: 2, role: 'peminjam' };
  login(userOki2, 'tok-oki-2');
  assert.equal(getToken(), 'tok-oki-2');
  assert.equal(getUser().idOrganisasi, 2);

  // 4. Tab 2 yang sudah terbuka tetap independen dengan OKI 1
  globalThis.window.sessionStorage = tab2Session;
  assert.equal(getToken(), 'tok-oki-1');
  assert.equal(getUser().idOrganisasi, 1);

  // 5. Tab 3 dibuka -> otomatis mewarisi OKI terakhir (OKI 2) dari localStorage
  globalThis.window.sessionStorage = tab3Session;
  assert.equal(getToken(), 'tok-oki-2');
  assert.equal(getUser().idOrganisasi, 2);

  // 6. expireSession dengan token usang Tab 2 tidak menghapus localStorage milik Tab 1/Tab 3
  globalThis.window.sessionStorage = tab2Session;
  expireSession('tok-oki-1');
  assert.equal(tab2Session.getItem('pd:v1:token'), null);
  assert.equal(JSON.parse(sharedLocal.getItem('pd:v1:token')), 'tok-oki-2');

  // 7. Logout eksplisit menghapus sessionStorage & localStorage
  globalThis.window.sessionStorage = tab1Session;
  logout();
  assert.equal(tab1Session.getItem('pd:v1:token'), null);
  assert.equal(sharedLocal.getItem('pd:v1:token'), null);
  assert.ok(events.length > 0);
});

test('session: updateUser memperbarui profil tanpa menimpa token', () => {
  setToken('tok-keep');
  login({ nim: '2441720001', namaPengguna: 'Lama' });
  updateUser({ nim: '2441720001', namaPengguna: 'Baru' });
  assert.equal(getToken(), 'tok-keep');
  assert.equal(getUser().namaPengguna, 'Baru');
});
