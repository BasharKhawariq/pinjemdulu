/**
 * Service KATEGORI dengan persistensi store.js (V4a).
 * Mendukung getKategori, getKategoriDenganJumlah, createKategori, updateKategori, deleteKategori.
 */

import { mockKategori, resetMockKategori } from '../data/kategori.js';
import { mockInventaris } from '../data/inventaris.js';
import {
  validateNamaKategori,
  normalizeNamaKategori,
} from '../lib/kategori-validation.js';
import { hitungPenggunaan, sortKategori } from '../lib/kelola-kategori.js';
import { ROLES } from '../lib/constants.js';
import * as store from '../state/store.js';
import { delay, isMockEnabled, apiFetch } from './client.js';

const KATEGORI_STORE_KEY = 'data:kategori';
const INVENTARIS_STORE_KEY = 'data:inventaris';

function throwError({ status = 400, code = 'ERROR', message = 'Terjadi galat.', errors = {} }) {
  const err = new Error(message);
  err.status = status;
  err.statusCode = status;
  err.code = code;
  err.errors = errors;
  err.response = { status, data: { code, message, errors } };
  throw err;
}

function checkPJRole(user) {
  if (!user) {
    throwError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Akses ditolak. Pengguna tidak terautentikasi.',
    });
  }
  const role = user.role;
  const isPJ = role === ROLES.PENANGGUNG_JAWAB || role === 'admin';
  if (!isPJ) {
    throwError({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Akses ditolak. Hanya Penanggung Jawab yang dapat mengelola kategori.',
    });
  }
}

function getInventarisItems() {
  return store.load(INVENTARIS_STORE_KEY, () => mockInventaris);
}

function isAktifKategori(k) {
  return Boolean(k && !k.deletedAt);
}

/**
 * Reset state kategori ke data awal mock.
 */
export function _resetKategoriMock() {
  resetMockKategori();
  store.save(
    KATEGORI_STORE_KEY,
    mockKategori.map((k) => ({ ...k }))
  );
}

/**
 * Ambil daftar kategori sederhana.
 * @returns {Promise<Array<{idKategori:string, namaKategori:string}>>}
 */
export async function getKategori() {
  if (!isMockEnabled()) {
    const res = await apiFetch('/api/kategori');
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map((k) => ({
      idKategori: k.idKategori,
      namaKategori: k.namaKategori,
    }));
  }

  await delay(60);
  const list = store.load(KATEGORI_STORE_KEY, () => mockKategori.map((k) => ({ ...k })));
  return list.filter(isAktifKategori).map((k) => ({
    idKategori: k.idKategori,
    namaKategori: k.namaKategori,
  }));
}

/**
 * Ambil daftar kategori lengkap beserta jumlah barang yang memakainya dari SELURUH OKI.
 * Diurutkan secara alfabetis (A-Z).
 *
 * @returns {Promise<Array<{ idKategori: string, namaKategori: string, totalBarang: number }>>}
 */
export async function getKategoriDenganJumlah() {
  if (!isMockEnabled()) {
    const res = await apiFetch('/api/kelola-kategori');
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map((k) => ({
      idKategori: k.idKategori,
      namaKategori: k.namaKategori,
      totalBarang: k.jumlahBarang ?? 0,
      jumlahBarang: k.jumlahBarang ?? 0,
      bisaDihapus: k.bisaDihapus ?? (k.jumlahBarang === 0),
    }));
  }

  await delay(60);
  const kategories = store
    .load(KATEGORI_STORE_KEY, () => mockKategori.map((k) => ({ ...k })))
    .filter(isAktifKategori);
  const inventarisList = getInventarisItems();

  const withCount = kategories.map((k) => {
    const totalBarang = hitungPenggunaan(k.idKategori, inventarisList);
    return {
      idKategori: k.idKategori,
      namaKategori: k.namaKategori,
      totalBarang,
      jumlahBarang: totalBarang,
      bisaDihapus: totalBarang === 0,
    };
  });

  return sortKategori(withCount, { arah: 'asc', kriteria: 'nama' });
}

/**
 * Buat kategori inventaris baru (PJ).
 * Mendukung signature:
 * - createKategori(user, nama)
 * - createKategori(nama) [kompatibilitas mundur form combobox]
 *
 * @param {object|string} userOrNama
 * @param {string} [namaOptional]
 * @returns {Promise<{idKategori: string, namaKategori: string}>}
 */
export async function createKategori(userOrNama, namaOptional) {
  let user = null;
  let rawNama = '';

  if (typeof userOrNama === 'string') {
    rawNama = userOrNama;
  } else {
    user = userOrNama;
    rawNama = namaOptional || '';
  }

  if (!isMockEnabled()) {
    const cleanNama = normalizeNamaKategori(rawNama);
    const res = await apiFetch('/api/kelola-kategori', {
      method: 'POST',
      body: { namaKategori: cleanNama },
    });
    return {
      idKategori: res.idKategori,
      namaKategori: res.namaKategori || cleanNama,
    };
  }

  await delay(80);

  if (typeof userOrNama !== 'string') {
    checkPJRole(user);
  }

  const list = store.load(KATEGORI_STORE_KEY, () => mockKategori.map((k) => ({ ...k })));

  const val = validateNamaKategori(rawNama, { daftar: list.filter(isAktifKategori) });
  if (!val.isValid) {
    if (val.error.includes('sudah ada')) {
      throwError({
        status: 409,
        code: 'KATEGORI_SUDAH_ADA',
        message: val.error,
        errors: {
          nama: val.error,
          namaKategori: val.error,
        },
      });
    }

    throwError({
      status: 422,
      code: 'VALIDASI_GAGAL',
      message: val.error,
      errors: {
        nama: val.error,
        namaKategori: val.error,
      },
    });
  }

  const idKategori = `kat-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const itemBaru = { idKategori, namaKategori: val.nama };
  list.push(itemBaru);

  try {
    store.save(KATEGORI_STORE_KEY, list);
  } catch (err) {
    list.pop();
    if (err.name === 'QuotaExceededError' || err.code === 'QUOTA_EXCEEDED') {
      throwError({
        status: 507,
        code: 'PENYIMPANAN_PENUH',
        message: 'Penyimpanan lokal penuh, tidak dapat menambahkan kategori.',
      });
    }
    throw err;
  }

  return { ...itemBaru };
}

/**
 * Perbarui nama kategori inventaris (PJ).
 *
 * @param {object} user
 * @param {string} idKategori
 * @param {string} namaBaru
 * @returns {Promise<{idKategori: string, namaKategori: string}>}
 */
export async function updateKategori(user, idKategori, namaBaru) {
  if (!isMockEnabled()) {
    const cleanId = String(idKategori).replace(/\D/g, '') || idKategori;
    const cleanNama = normalizeNamaKategori(namaBaru);
    const res = await apiFetch(`/api/kelola-kategori/${cleanId}`, {
      method: 'PUT',
      body: { namaKategori: cleanNama },
    });
    return {
      idKategori: Number(cleanId),
      namaKategori: cleanNama,
      ...res,
    };
  }

  await delay(80);
  checkPJRole(user);

  const list = store.load(KATEGORI_STORE_KEY, () => mockKategori.map((k) => ({ ...k })));
  const item = list.find((k) => String(k.idKategori) === String(idKategori) && isAktifKategori(k));

  if (!item) {
    throwError({
      status: 404,
      code: 'KATEGORI_TIDAK_DITEMUKAN',
      message: 'Kategori tidak ditemukan.',
    });
  }

  const val = validateNamaKategori(namaBaru, {
    daftar: list.filter(isAktifKategori),
    idDiabaikan: idKategori,
  });
  if (!val.isValid) {
    if (val.error.includes('sudah ada')) {
      throwError({
        status: 409,
        code: 'KATEGORI_SUDAH_ADA',
        message: val.error,
        errors: {
          nama: val.error,
          namaKategori: val.error,
        },
      });
    }

    throwError({
      status: 422,
      code: 'VALIDASI_GAGAL',
      message: val.error,
      errors: {
        nama: val.error,
        namaKategori: val.error,
      },
    });
  }

  item.namaKategori = val.nama;

  try {
    store.save(KATEGORI_STORE_KEY, list);
  } catch (err) {
    if (err.name === 'QuotaExceededError' || err.code === 'QUOTA_EXCEEDED') {
      throwError({
        status: 507,
        code: 'PENYIMPANAN_PENUH',
        message: 'Penyimpanan lokal penuh, tidak dapat menyimpan perubahan kategori.',
      });
    }
    throw err;
  }

  // Refleksikan perubahan nama kategori ke seluruh barang inventaris terkait
  const invList = getInventarisItems();
  let syncDiperlukan = false;
  for (const inv of invList) {
    if (String(inv.idKategori) === String(idKategori)) {
      inv.namaKategori = val.nama;
      syncDiperlukan = true;
    }
  }
  if (syncDiperlukan) {
    store.save(INVENTARIS_STORE_KEY, invList);
    for (const it of mockInventaris) {
      if (String(it.idKategori) === String(idKategori)) {
        it.namaKategori = val.nama;
      }
    }
  }

  return { idKategori: item.idKategori, namaKategori: item.namaKategori };
}

/**
 * Hapus kategori inventaris (PJ).
 * Kategori yang masih dipakai oleh barang mana pun tidak dapat dihapus.
 *
 * @param {object} user
 * @param {string} idKategori
 * @returns {Promise<{ success: boolean, idKategori: string }>}
 */
export async function deleteKategori(user, idKategori) {
  if (!isMockEnabled()) {
    const cleanId = String(idKategori).replace(/\D/g, '') || idKategori;
    const res = await apiFetch(`/api/kelola-kategori/${cleanId}`, {
      method: 'DELETE',
    });
    return { success: true, idKategori: cleanId, ...res };
  }

  await delay(80);
  checkPJRole(user);

  const list = store.load(KATEGORI_STORE_KEY, () => mockKategori.map((k) => ({ ...k })));
  const target = list.find((k) => String(k.idKategori) === String(idKategori) && isAktifKategori(k));

  if (!target) {
    throwError({
      status: 404,
      code: 'KATEGORI_TIDAK_DITEMUKAN',
      message: 'Kategori tidak ditemukan.',
    });
  }

  // Periksa apakah kategori masih digunakan oleh barang inventaris aktif
  const inventarisList = getInventarisItems();
  const jumlahPenggunaan = hitungPenggunaan(idKategori, inventarisList);

  if (jumlahPenggunaan > 0) {
    throwError({
      status: 409,
      code: 'KATEGORI_DIPAKAI',
      message: `Kategori ini masih digunakan oleh ${jumlahPenggunaan} barang. Ganti kategorinya terlebih dahulu agar bisa dihapus.`,
      errors: {
        umum: `Kategori ini masih digunakan oleh ${jumlahPenggunaan} barang. Ganti kategorinya terlebih dahulu agar bisa dihapus.`,
      },
    });
  }

  // Soft delete agar riwayat barang terhapus yang pernah memakai kategori tetap utuh
  target.deletedAt = new Date().toISOString();
  store.save(KATEGORI_STORE_KEY, list);

  return { success: true, idKategori: target.idKategori };
}
