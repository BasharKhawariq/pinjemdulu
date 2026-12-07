import test from 'node:test';
import assert from 'node:assert/strict';

import { setMockEnabled, apiFetch } from '../js/services/client.js';
import {
  normalizeUser,
  switchOki,
  ubahNama,
  ubahWhatsapp,
  checkSession,
} from '../js/services/auth.js';
import { addMockUser, updateMockUser } from '../js/services/users.js';
import {
  getToken,
  getUser,
  login as loginSession,
  _resetSession,
} from '../js/state/session.js';
import * as store from '../js/state/store.js';

const originalFetch = globalThis.fetch;

function mockJsonFetch(handler) {
  globalThis.fetch = async (url, init = {}) => {
    const res = await handler(String(url), init);
    const status = res.status ?? 200;
    const body = res.body ?? {};
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText: res.statusText || '',
      headers: {
        get(name) {
          return String(name).toLowerCase() === 'content-type' ? 'application/json' : null;
        },
      },
      async json() {
        return body;
      },
      async text() {
        return JSON.stringify(body);
      },
    };
  };
}

test.beforeEach(() => {
  _resetSession();
  store.reset();
  setMockEnabled(false);
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  setMockEnabled(null);
  _resetSession();
  store.reset();
});

test('normalizeUser memetakan organisasiList dan role aktif secara konsisten', () => {
  const user = normalizeUser({
    nim: '2441720001',
    namaPengguna: 'Rizky Pratama',
    noWhatsapp: '+6281200000001',
    role: 'Penanggung Jawab',
    isPj: true,
    idOrganisasi: 1,
    organisasi: { nama: 'HMTI', singkatan: 'HMTI', logoUrl: 'https://cdn/hmti.png' },
    organisasiList: [
      { idOrganisasi: 1, nama: 'HMTI', singkatan: 'HMTI', logoUrl: 'https://cdn/hmti.png', role: 'Penanggung Jawab', isPj: true },
      { idOrganisasi: 2, nama: 'BEM', singkatan: 'BEM', logoUrl: null, role: 'Peminjam', isPj: false },
    ],
  });

  assert.equal(user.idOrganisasi, 1);
  assert.equal(user.isPj, true);
  assert.equal(user.role, 'penanggung_jawab');
  assert.equal(user.organisasiList.length, 2);
  assert.equal(user.organisasiList[0].role, 'penanggung_jawab');
  assert.equal(user.organisasiList[1].role, 'peminjam');
  assert.equal(user.organisasiList[1].isPj, false);
});

test('switchOki real API memperbarui token dan sesi OKI baru', async () => {
  loginSession({
    nim: '2441720001',
    namaPengguna: 'Rizky',
    idOrganisasi: 1,
    role: 'penanggung_jawab',
    isPj: true,
  }, 'token-oki-1');

  let sentBody = null;
  let sentAuth = null;
  mockJsonFetch(async (url, init) => {
    assert.match(url, /\/api\/auth\/switch-oki$/);
    sentAuth = init.headers.get('Authorization');
    sentBody = JSON.parse(init.body);
    return {
      status: 200,
      body: {
        token: 'token-oki-2',
        expiresAt: '2026-12-31T00:00:00Z',
        user: {
          nim: '2441720001',
          namaPengguna: 'Rizky',
          noWhatsapp: '+6281200000001',
          role: 'Peminjam',
          isPj: false,
          idOrganisasi: 2,
          organisasi: { nama: 'BEM', singkatan: 'BEM', logoUrl: null },
          organisasiList: [
            { idOrganisasi: 1, nama: 'HMTI', singkatan: 'HMTI', logoUrl: null, role: 'Penanggung Jawab', isPj: true },
            { idOrganisasi: 2, nama: 'BEM', singkatan: 'BEM', logoUrl: null, role: 'Peminjam', isPj: false },
          ],
        },
      },
    };
  });

  const result = await switchOki(2);
  assert.equal(sentAuth, 'Bearer token-oki-1');
  assert.deepEqual(sentBody, { idOrganisasi: 2 });
  assert.equal(getToken(), 'token-oki-2');
  assert.equal(getUser().idOrganisasi, 2);
  assert.equal(getUser().role, 'peminjam');
  assert.equal(getUser().isPj, false);
  assert.equal(result.user.organisasi.singkatan, 'BEM');
});

test('switchOki gagal 403 AKUN_NONAKTIF tidak menghapus sesi OKI aktif saat ini', async () => {
  loginSession({ nim: '2441720001', idOrganisasi: 1, role: 'peminjam' }, 'token-aktif');

  mockJsonFetch(async () => ({
    status: 403,
    body: {
      code: 'AKUN_NONAKTIF',
      message: 'Keanggotaan Anda pada OKI tersebut nonaktif, hubungi penanggung jawab',
    },
  }));

  await assert.rejects(() => switchOki(2), (err) => err.statusCode === 403 && err.code === 'AKUN_NONAKTIF');
  assert.equal(getToken(), 'token-aktif');
  assert.equal(getUser().idOrganisasi, 1);
});

test('switchOki mode mock berpindah OKI dan menolak non-anggota', async () => {
  setMockEnabled(true);
  loginSession(normalizeUser({
    nim: '2441720001',
    nama: 'Multi User',
    role: 'Penanggung Jawab',
    isPj: true,
    idOrganisasi: 'oki-1',
    organisasi: { idOrganisasi: 'oki-1', nama: 'BEM', singkatan: 'BEM' },
    organisasiList: [
      { idOrganisasi: 'oki-1', nama: 'BEM', singkatan: 'BEM', role: 'Penanggung Jawab', isPj: true },
      { idOrganisasi: 'oki-2', nama: 'HMTI', singkatan: 'HMTI', role: 'Peminjam', isPj: false },
    ],
  }), 'mock-tok-1');

  const res = await switchOki('oki-2');
  assert.equal(res.user.idOrganisasi, 'oki-2');
  assert.equal(res.user.role, 'peminjam');
  assert.equal(getUser().isPj, false);

  await assert.rejects(
    () => switchOki('oki-99'),
    (err) => err.statusCode === 403 && err.code === 'BUKAN_ANGGOTA_OKI'
  );
});

test('ubahNama & ubahWhatsapp memvalidasi input dan menyimpan token JWT baru dari backend', async () => {
  loginSession({ nim: '2441720001', namaPengguna: 'Nama Awal', noWhatsapp: '+6281200000001', idOrganisasi: 1 }, 'tok-awal');

  await assert.rejects(() => ubahNama({ namaPengguna: '   ' }), (err) => err.statusCode === 422);

  mockJsonFetch(async (url, init) => {
    if (url.endsWith('/api/ubah-nama')) {
      assert.deepEqual(JSON.parse(init.body), { namaPengguna: 'Nama Baru' });
      return {
        body: {
          message: 'Nama pengguna berhasil diubah',
          namaPengguna: 'Nama Baru',
          token: 'tok-setelah-nama',
          user: {
            nim: '2441720001',
            namaPengguna: 'Nama Baru',
            noWhatsapp: '+6281200000001',
            role: 'Peminjam',
            isPj: false,
            idOrganisasi: 1,
            organisasi: { nama: 'HMTI', singkatan: 'HMTI' },
            organisasiList: [],
          },
        },
      };
    }
    if (url.endsWith('/api/ubah-whatsapp')) {
      assert.deepEqual(JSON.parse(init.body), { noWhatsapp: '+6281999999999' });
      return {
        body: {
          message: 'Nomor WhatsApp berhasil diubah',
          noWhatsapp: '+6281999999999',
          token: 'tok-setelah-wa',
          user: {
            nim: '2441720001',
            namaPengguna: 'Nama Baru',
            noWhatsapp: '+6281999999999',
            role: 'Peminjam',
            isPj: false,
            idOrganisasi: 1,
            organisasi: { nama: 'HMTI', singkatan: 'HMTI' },
            organisasiList: [],
          },
        },
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const resNama = await ubahNama({ namaPengguna: 'Nama Baru' });
  assert.equal(getToken(), 'tok-setelah-nama');
  assert.equal(getUser().namaPengguna, 'Nama Baru');
  assert.equal(resNama.user.nama, 'Nama Baru');

  const resWa = await ubahWhatsapp({ noWhatsapp: '+6281999999999' });
  assert.equal(getToken(), 'tok-setelah-wa');
  assert.equal(getUser().noWhatsapp, '+6281999999999');
  assert.equal(resWa.token, 'tok-setelah-wa');
});

test('checkSession menyinkronkan perubahan user dari /api/me dan membersihkan sesi saat 401', async () => {
  loginSession({ nim: '2441720001', idOrganisasi: 1, organisasiList: [] }, 'tok-valid');

  mockJsonFetch(async () => ({
    body: {
      nim: '2441720001',
      namaPengguna: 'Rizky',
      noWhatsapp: '+6281200000001',
      role: 'Penanggung Jawab',
      isPj: true,
      idOrganisasi: 1,
      organisasi: { nama: 'HMTI', singkatan: 'HMTI' },
      organisasiList: [
        { idOrganisasi: 1, nama: 'HMTI', singkatan: 'HMTI', role: 'Penanggung Jawab', isPj: true },
        { idOrganisasi: 2, nama: 'BEM', singkatan: 'BEM', role: 'Peminjam', isPj: false },
      ],
    },
  }));

  const refreshed = await checkSession();
  assert.equal(refreshed.organisasiList.length, 2);
  assert.equal(getUser().organisasiList.length, 2);

  mockJsonFetch(async () => ({
    status: 401,
    body: { code: 'TIDAK_TERAUTENTIKASI', message: 'Token usang' },
  }));

  const expired = await checkSession();
  assert.equal(expired, null);
  assert.equal(getToken(), null);
  assert.equal(getUser(), null);
});

test('apiFetch menghapus sesi pada 401 endpoint terautentikasi, namun tidak saat /api/login 401', async () => {
  mockJsonFetch(async () => ({
    status: 401,
    body: { code: 'KREDENSIAL_SALAH', message: 'NIM atau password salah' },
  }));

  await assert.rejects(() => apiFetch('/api/login', { method: 'POST', body: { nim: '1', password: 'x' } }), (err) => err.statusCode === 401);

  loginSession({ nim: '2441720001', idOrganisasi: 1 }, 'tok-ditolak');
  mockJsonFetch(async () => ({
    status: 401,
    body: { code: 'TIDAK_TERAUTENTIKASI', message: 'Token tidak valid' },
  }));

  await assert.rejects(() => apiFetch('/api/badge'), (err) => err.statusCode === 401);
  assert.equal(getToken(), null);
  assert.equal(getUser(), null);
});

test('users service real API: addMockUser opsional nama/WA untuk NIM existing & updateMockUser hanya mengirim role', async () => {
  let postPayload = null;
  let putPayload = null;

  mockJsonFetch(async (url, init) => {
    if (init.method === 'POST' && url.endsWith('/api/kelola-pengguna')) {
      postPayload = JSON.parse(init.body);
      return {
        status: 201,
        body: {
          message: 'Pengguna berhasil ditautkan ke OKI ini menggunakan akun yang sudah ada.',
          akunSudahAda: true,
          data: { nim: postPayload.nim, namaPengguna: 'Existing', role: postPayload.role },
        },
      };
    }
    if (init.method === 'PUT' && url.endsWith('/api/kelola-pengguna/2441720011')) {
      putPayload = JSON.parse(init.body);
      return {
        status: 200,
        body: { message: 'Data pengguna berhasil diperbarui' },
      };
    }
    throw new Error(`Unexpected call: ${init.method} ${url}`);
  });

  const added = await addMockUser({ nim: '2441720011', role: 'Peminjam' });
  assert.deepEqual(postPayload, { nim: '2441720011', role: 'Peminjam' });
  assert.equal(added.akunSudahAda, true);
  assert.equal(added.nim, '2441720011');

  await updateMockUser('2441720011', {
    nim: '2441720011',
    nama: 'Nama Lama',
    noWhatsapp: '+6281234567890',
    role: 'penanggung_jawab',
  });
  assert.deepEqual(putPayload, { role: 'Penanggung Jawab' });
});
