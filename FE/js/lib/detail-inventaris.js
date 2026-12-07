/**
 * detail-inventaris.js — Logika murni view model detail inventaris dan jadwal peminjaman.
 * Bebas efek samping dan DOM, cocok untuk runner node:test.
 */

import {
  ROLES,
  STATUS_PEMINJAMAN,
  STATUS_MENAHAN_BARANG,
  LABEL_KONDISI,
  KONDISI_BARANG,
  normalizeStatusPeminjaman,
} from './constants.js';
import { getEarliestStartDate, getOverdueLockedQuota, isBookingOverdue, isStartDateDisabled } from './date-rules.js';
import { normalizeKondisi } from './kondisi.js';
import { formatTanggal, formatTanggalPendek } from './format.js';

export const ALASAN_TOMBOL_AJUKAN = Object.freeze({
  INVENTARIS_RUSAK: 'Barang dalam kondisi rusak tidak dapat dipinjam.',
  OKI_SENDIRI: 'Barang milik OKI Anda tidak dapat dipinjam. Kelola lewat menu Pengelolaan.',
  STOK_HABIS: 'Stok barang saat ini tidak tersedia.',
  STOK_TERLAMBAT: 'Seluruh unit barang ini sedang berstatus terlambat dan belum dikembalikan.',
});

/**
 * Filter dan urutkan jadwal peminjaman aktif yang menahan barang.
 *
 * @param {Array<object>} rawJadwal
 * @param {string} [today='']
 * @returns {Array<object>}
 */
export function filterAndSortJadwal(rawJadwal = [], today = '') {
  if (!Array.isArray(rawJadwal)) return [];

  // 1. Ambil hanya status yang menahan barang
  const menahanSet = new Set(STATUS_MENAHAN_BARANG);
  const filtered = rawJadwal.filter((item) => {
    if (!item || !item.status) return false;
    return menahanSet.has(normalizeStatusPeminjaman(item.status));
  });

  // 2. Urutkan berdasarkan startDate ascending (tanggal paling awal lebih dulu)
  filtered.sort((a, b) => {
    const dateA = String(a.startDate || '');
    const dateB = String(b.startDate || '');
    if (dateA < dateB) return -1;
    if (dateA > dateB) return 1;
    return 0;
  });

  // 3. Sanitasi format tampilan dan proteksi data pribadi
  return filtered.map((j) => {
    const startShort = formatTanggalPendek(j.startDate);
    const rentangText = `${formatTanggal(j.startDate)} - ${formatTanggal(j.endDate)}`;
    const normalizedStatus = normalizeStatusPeminjaman(j.status) || j.status;
    const effectiveStatus =
      today && isBookingOverdue({ ...j, status: normalizedStatus }, today)
        ? STATUS_PEMINJAMAN.TERLAMBAT
        : normalizedStatus;
    const namaOrganisasi =
      j.okiPeminjam ||
      j.namaOrganisasi ||
      j.namaOrganisasiPeminjam ||
      (typeof j.organisasi === 'object'
        ? j.organisasi?.singkatan || j.organisasi?.namaOrganisasi
        : j.organisasi) ||
      '-';

    return {
      id: j.id || j.idPeminjaman || '',
      startDate: j.startDate,
      endDate: j.endDate,
      bufferStartDate: j.bufferStartDate || null,
      bufferEndDate: j.bufferEndDate || null,
      jumlahPinjam: Number(j.jumlahPinjam) || 1,
      status: effectiveStatus,
      keperluan: j.keperluan || 'Kegiatan',
      namaOrganisasi,
      logoUrl: j.logoPeminjamUrl || j.logoUrl || null,
      startShort,
      rentangText,
    };
  });
}

/**
 * Tentukan status tombol "Ajukan Peminjaman" berdasarkan kondisi barang, kepemilikan OKI, dan stok.
 *
 * @param {object} inv
 * @param {object|null} user
 * @param {Array<object>|null} [jadwal=null]
 * @param {string} [today='']
 * @returns {{ enabled: boolean, alasan: string, code: 'INVENTARIS_RUSAK'|'OKI_SENDIRI'|'STOK_HABIS'|'STOK_TERLAMBAT'|null }}
 */
export function getAjukanButtonStatus(inv, user = null, jadwal = null, today = '') {
  if (!inv) {
    return { enabled: false, alasan: 'Barang tidak ditemukan.', code: null };
  }

  const kondisi = normalizeKondisi(inv.kondisi);
  const isRusak = kondisi === KONDISI_BARANG.RUSAK;

  // 1. Aturan Barang Rusak (INVENTARIS_RUSAK)
  if (isRusak) {
    return {
      enabled: false,
      alasan: ALASAN_TOMBOL_AJUKAN.INVENTARIS_RUSAK,
      code: 'INVENTARIS_RUSAK',
    };
  }

  // 2. Aturan PJ meminjam barang milik OKI sendiri (OKI_SENDIRI)
  const isPJ = user?.role === ROLES.PENANGGUNG_JAWAB;
  const idOkiUser = user?.organisasi?.idOrganisasi || user?.idOrganisasi || null;
  const idOkiBarang = inv?.idOrganisasi || (typeof inv?.organisasi === 'object' ? inv?.organisasi?.idOrganisasi : null) || null;

  if (isPJ && idOkiUser && idOkiBarang && String(idOkiUser) === String(idOkiBarang)) {
    return {
      enabled: false,
      alasan: ALASAN_TOMBOL_AJUKAN.OKI_SENDIRI,
      code: 'OKI_SENDIRI',
    };
  }

  // 3. Aturan Stok Habis (hanya berlaku jika stok master totalBarang nol)
  const total = Number(inv.totalBarang) || 0;
  if (total <= 0) {
    return {
      enabled: false,
      alasan: ALASAN_TOMBOL_AJUKAN.STOK_HABIS,
      code: 'STOK_HABIS',
    };
  }

  // 4. Seluruh unit berstatus terlambat dan belum dikembalikan
  if (Array.isArray(jadwal) && jadwal.length > 0) {
    const overdueUnits = getOverdueLockedQuota(jadwal, today || null);
    if (overdueUnits >= total) {
      return {
        enabled: false,
        alasan: ALASAN_TOMBOL_AJUKAN.STOK_TERLAMBAT,
        code: 'STOK_TERLAMBAT',
      };
    }
  }

  // Siap diajukan
  return {
    enabled: true,
    alasan: '',
    code: null,
  };
}

const HORIZON_HARI = 120;

function tambahHariIso(iso, n) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

/**
 * Unit yang masih bisa diajukan, dan tanggal mulai paling awal (H+2 atau
 * hari berikutnya yang kuotanya muat). Null bila dalam horizon tidak ada.
 *
 * @returns {{ jumlah: number, tanggal: string|null }}
 */
export function getKetersediaanBerikutnya(jadwal, total, today) {
  const jumlahTotal = Number(total) || 0;
  if (!today || jumlahTotal <= 0) return { jumlah: 0, tanggal: null };

  const awal = getEarliestStartDate(today);
  let tanggal = awal;
  for (let i = 0; i <= HORIZON_HARI; i += 1) {
    const opsi = { totalBarang: jumlahTotal, today };
    if (isStartDateDisabled(tanggal, jadwal, { ...opsi, jumlah: 1 })) {
      tanggal = tambahHariIso(tanggal, 1);
      continue;
    }
    let lo = 1;
    let hi = jumlahTotal;
    let terbaik = 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (!isStartDateDisabled(tanggal, jadwal, { ...opsi, jumlah: mid })) {
        terbaik = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return { jumlah: terbaik, tanggal };
  }
  return { jumlah: 0, tanggal: null };
}

/**
 * Membangun view model lengkap siap tampil untuk halaman detail inventaris.
 *
 * @param {object} inventaris
 * @param {Array<object>} [jadwal=[]]
 * @param {object|null} [user=null]
 * @param {string} [today='']
 * @returns {object|null}
 */
export function getDetailViewModel(inventaris, jadwal = [], user = null, today = '') {
  if (!inventaris) return null;

  const kondisi = normalizeKondisi(inventaris.kondisi) || 'baik';
  const isRusak = kondisi === KONDISI_BARANG.RUSAK;
  const total = Number(inventaris.totalBarang) || 0;
  const jadwalList = filterAndSortJadwal(jadwal, today);
  const berikutnya = isRusak ? { jumlah: 0, tanggal: null } : getKetersediaanBerikutnya(jadwalList, total, today);
  const sisa = isRusak ? 0 : today ? berikutnya.jumlah : Number(inventaris.sisaHariIni ?? total);
  const tersedia = !isRusak && sisa > 0;

  const ajukanStatus = getAjukanButtonStatus(inventaris, user, jadwalList, today);

  return {
    idInventaris: inventaris.idInventaris,
    namaBarang: inventaris.namaBarang || 'Barang Inventaris',
    namaKategori: inventaris.namaKategori || 'Kategori',
    namaOrganisasi: inventaris.namaOrganisasi || 'Organisasi Kampus',
    lokasi: inventaris.lokasi || 'Gedung Kemahasiswaan',
    totalBarang: total,
    sisaHariIni: sisa,
    sisaBerikutnya: sisa,
    tanggalPalingCepat: berikutnya.tanggal,
    kondisi,
    labelKondisi: LABEL_KONDISI[kondisi] || kondisi,
    isRusak,
    tersedia,
    thumbnail: inventaris.thumbnail || '',
    deskripsiBarang: inventaris.deskripsiBarang || '',
    ajukanStatus,
    jadwal: jadwalList,
  };
}
