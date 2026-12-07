/**
 * keranjang.js — State keranjang (bulk checkout) peminjaman.
 *
 * Disimpan di sessionStorage (per tab) melalui store.js. Keranjang hanyalah
 * "jalan masuk kedua" ke proses pengajuan peminjaman yang sama; tidak mengubah
 * alur transaksi satu-barang.
 *
 * Bentuk item: { idInventaris, jumlah, namaBarang, oki }
 */

import * as store from './store.js';
import { ROLES } from '../lib/constants.js';

const KERANJANG_KEY = 'keranjang';
const MAX_JUMLAH = 999;

/**
 * Beritahu seluruh aplikasi bahwa isi keranjang berubah.
 */
export function notifyKeranjangChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pd:keranjang-changed'));
  }
}

function normalizeItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.idInventaris;
  if (id === null || id === undefined || String(id).trim() === '') return null;
  const jumlah = Math.min(MAX_JUMLAH, Math.max(1, Math.floor(Number(raw.jumlah) || 1)));
  return {
    idInventaris: String(id),
    jumlah,
    namaBarang: String(raw.namaBarang || ''),
    oki: String(raw.oki || ''),
  };
}

function readRaw() {
  const data = store.loadFrom('session', KERANJANG_KEY, []);
  if (!Array.isArray(data)) return [];
  return data.map(normalizeItem).filter(Boolean);
}

function write(list) {
  store.saveTo('session', KERANJANG_KEY, list);
  notifyKeranjangChanged();
  return list;
}

/**
 * Daftar item keranjang (salinan).
 * @returns {Array<{idInventaris: string, jumlah: number, namaBarang: string, oki: string}>}
 */
export function getKeranjang() {
  return readRaw();
}

/**
 * Jumlah baris item pada keranjang (untuk badge).
 * @returns {number}
 */
export function getKeranjangCount() {
  return readRaw().length;
}

/**
 * Apakah barang berasal dari OKI pemilik pengguna sendiri (selaras
 * `getAjukanGate`: hanya ditegakkan untuk PJ).
 * @param {object} user
 * @param {{ idOrganisasi?: any }} item
 * @returns {boolean}
 */
export function isBarangOkiSendiri(user, item) {
  const isPj = user?.role === ROLES.PENANGGUNG_JAWAB;
  const userOkiId = user?.organisasi?.idOrganisasi || user?.idOrganisasi || null;
  const itemOkiId = item?.idOrganisasi ?? null;
  return Boolean(isPj && userOkiId && itemOkiId && String(userOkiId) === String(itemOkiId));
}

/**
 * Tambah item ke keranjang. Barang yang sama akan menggabungkan jumlah,
 * bukan membuat baris baru.
 * @param {{ idInventaris: any, jumlah?: number, namaBarang?: string, oki?: string }} item
 * @returns {Array<object>} isi keranjang terbaru
 */
export function addToKeranjang(item) {
  const normalized = normalizeItem(item);
  if (!normalized) return getKeranjang();

  const list = readRaw();
  const idx = list.findIndex((it) => it.idInventaris === normalized.idInventaris);
  if (idx >= 0) {
    const existing = list[idx];
    list[idx] = {
      ...existing,
      jumlah: Math.min(MAX_JUMLAH, existing.jumlah + normalized.jumlah),
      namaBarang: normalized.namaBarang || existing.namaBarang,
      oki: normalized.oki || existing.oki,
    };
  } else {
    list.push(normalized);
  }
  return write(list);
}

/**
 * Ubah jumlah satu item (dibatasi 1..999).
 * @param {string|number} idInventaris
 * @param {number} jumlah
 * @returns {Array<object>}
 */
export function updateJumlah(idInventaris, jumlah) {
  const list = readRaw();
  const idx = list.findIndex((it) => it.idInventaris === String(idInventaris));
  if (idx < 0) return list;
  list[idx] = {
    ...list[idx],
    jumlah: Math.min(MAX_JUMLAH, Math.max(1, Math.floor(Number(jumlah) || 1))),
  };
  return write(list);
}

/**
 * Hapus satu item.
 * @param {string|number} idInventaris
 * @returns {Array<object>}
 */
export function removeFromKeranjang(idInventaris) {
  const list = readRaw().filter((it) => it.idInventaris !== String(idInventaris));
  return write(list);
}

/**
 * Kosongkan keranjang.
 * @returns {Array<object>} array kosong
 */
export function clearKeranjang() {
  store.removeFrom('session', KERANJANG_KEY);
  notifyKeranjangChanged();
  return [];
}
