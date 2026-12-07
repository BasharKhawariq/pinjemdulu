/**
 * Service PEMINJAMAN dengan penegakan aturan bisnis & kuota sesuai kontrak API.
 */

import {
  mockPeminjaman,
  addMockPeminjaman,
  resetMockPeminjaman,
  getNextPeminjamanId,
} from '../data/peminjaman.js';
import {
  mockInventaris,
  addMockBooking,
  getMockPeminjamanAktifById,
  resetMockInventarisAndBookings,
  getMockToday,
  _snapshotBookings,
  _restoreBookings,
} from '../data/inventaris.js';
import { mockUsers } from '../data/users.js';
import { STATUS_PEMINJAMAN, ROLES } from '../lib/constants.js';
import {
  getEarliestStartDate,
  isRangeAvailable,
  getMaxEndDate,
  getCommittedQuota,
  simulateQuotaWith,
} from '../lib/date-rules.js';
import { dateToISO, isoToDate, formatTanggal } from '../lib/format.js';
import { normalizeKondisi } from '../lib/kondisi.js';
import * as store from '../state/store.js';
import { getCurrentUser } from '../state/session.js';
import { isMockEnabled, apiFetch, delay } from './client.js';

const PEMINJAMAN_STORE_KEY = 'data:peminjaman';

function notifyPeminjamanChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pd:peminjaman-changed'));
  }
}

function dataUrlToBlob(dataUrl) {
  if (typeof atob === 'undefined') {
    return Buffer.from(dataUrl.split(',')[1] || '', 'base64');
  }
  const parts = dataUrl.split(',');
  const mime = parts[0]?.match(/:(.*?);/)?.[1] || 'image/jpeg';
  const binary = atob(parts[1] || '');
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    array[i] = binary.charCodeAt(i);
  }
  return new Blob([array], { type: mime });
}

function shiftDateStr(isoString, offsetDays) {
  const d = isoToDate(isoString);
  if (!d) return isoString;
  d.setDate(d.getDate() + offsetDays);
  return dateToISO(d);
}

let _mockCurrentUserOverride = null;

export function _setMockCurrentUserOverride(user) {
  _mockCurrentUserOverride = user;
}

function getActiveUser() {
  if (_mockCurrentUserOverride === false || _mockCurrentUserOverride === 'UNAUTHENTICATED') {
    return null;
  }
  if (_mockCurrentUserOverride) {
    return _mockCurrentUserOverride;
  }
  const cur = getCurrentUser();
  if (cur) return cur;
  if (typeof window === 'undefined') {
    return mockUsers[0];
  }
  return null;
}

/**
 * Reset seluruh state mock peminjaman dan inventaris (untuk test).
 */
export function _resetPeminjamanMockState(todayOverride = null) {
  resetMockPeminjaman();
  resetMockInventarisAndBookings(todayOverride);
  _mockCurrentUserOverride = null;
  store.save(PEMINJAMAN_STORE_KEY, [...mockPeminjaman]);
  notifyPeminjamanChanged();
  store.save('data:inventaris', [...mockInventaris]);
}

/**
 * Dapatkan string tanggal acuan "hari ini" (ISO YYYY-MM-DD).
 */
export function getSystemToday() {
  return getMockToday();
}

/**
 * Daftar peminjaman.
 */
export async function getPeminjaman(params = {}) {
  if (isMockEnabled()) {
    await delay(80);
    return [...mockPeminjaman];
  }

  const queryParams = new URLSearchParams();
  if (params.status) queryParams.set('status', params.status);
  if (params.q) queryParams.set('q', params.q);
  if (params.mulai) queryParams.set('mulai', params.mulai);
  if (params.selesai) queryParams.set('selesai', params.selesai);
  if (params.page) queryParams.set('page', params.page);
  if (params.limit) queryParams.set('limit', params.limit);
  const qs = queryParams.toString() ? `?${queryParams.toString()}` : '';

  const res = await apiFetch(`/api/pengajuan-saya/peminjaman${qs}`);
  const list = Array.isArray(res) ? res : res?.data || [];
  return list.map((item) => ({
    ...item,
    id: item.idPeminjaman || item.id,
    idPeminjaman: item.idPeminjaman || item.id,
    startDate: item.tglMulai,
    endDate: item.tglSelesai,
    mulai: item.tglMulai,
    selesai: item.tglSelesai,
    tanggalMulai: item.tglMulai,
    tanggalSelesai: item.tglSelesai,
    namaOrganisasi: item.okiPemilik || 'Organisasi',
    logoUrl: item.logoPemilikUrl,
    tanggalPengajuan: item.tanggalPengajuan || item.createdAt,
    inventaris: {
      idInventaris: item.idInventaris,
      namaBarang: item.namaBarang,
      namaOrganisasi: item.okiPemilik,
      logoUrl: item.logoPemilikUrl,
    },
    barang: {
      id: item.idInventaris,
      idInventaris: item.idInventaris,
      nama: item.namaBarang,
      namaBarang: item.namaBarang,
      organisasi: item.okiPemilik,
      namaOrganisasi: item.okiPemilik,
      logoUrl: item.logoPemilikUrl,
    },
  }));
}

/**
 * Detail peminjaman berdasarkan ID.
 */
export async function getPeminjamanDetail(id) {
  if (!isMockEnabled()) {
    return await apiFetch(`/api/pengajuan-saya/peminjaman/${id}`);
  }
  return mockPeminjaman.find((item) => String(item.id) === String(id) || String(item.idPeminjaman) === String(id)) || null;
}

/**
 * Statistik ringkasan untuk dashboard PJ.
 * @returns {Promise<object>}
 */
export async function getDashboardPjStats() {
  if (isMockEnabled()) {
    return null;
  }
  return await apiFetch('/api/dashboard-pj');
}

/**
 * Daftar peminjaman yang dikelola PJ untuk barang milik OKI-nya.
 * @param {object} params
 * @returns {Promise<Array<object>>}
 */
export async function getKelolaPeminjaman(params = {}) {
  if (isMockEnabled()) {
    await delay(80);
    return [...mockPeminjaman];
  }

  const queryParams = new URLSearchParams();
  if (params.status && params.status !== 'all') queryParams.set('status', params.status);
  if (params.q || params.cari) queryParams.set('q', params.q || params.cari);
  if (params.mulai || params.dari) queryParams.set('dari', params.mulai || params.dari);
  if (params.selesai || params.sampai) queryParams.set('sampai', params.selesai || params.sampai);
  if (params.page) queryParams.set('page', params.page);
  if (params.limit || params.perPage) queryParams.set('limit', params.limit || params.perPage);
  const qs = queryParams.toString() ? `?${queryParams.toString()}` : '';

  const res = await apiFetch(`/api/kelola-peminjaman${qs}`);
  const list = Array.isArray(res) ? res : res?.data || [];
  return list.map((item) => ({
    ...item,
    id: item.idPeminjaman || item.id,
    idPeminjaman: item.idPeminjaman || item.id,
    nama: item.namaPeminjam || item.nama || 'Peminjam',
    namaPeminjam: item.namaPeminjam || item.nama || 'Peminjam',
    nim: item.nimPeminjam || item.nim || '',
    nimPeminjam: item.nimPeminjam || item.nim || '',
    barang: item.namaBarang || item.barang || 'Barang',
    namaBarang: item.namaBarang || item.barang || 'Barang',
    idInventaris: item.idInventaris,
    organisasi: item.okiPeminjam || item.organisasi || 'Organisasi',
    okiPeminjam: item.okiPeminjam || item.organisasi || 'Organisasi',
    jumlahUnit: item.jumlahPinjam ?? item.jumlahUnit ?? 1,
    jumlahPinjam: item.jumlahPinjam ?? item.jumlahUnit ?? 1,
    startDate: item.tglMulai,
    endDate: item.tglSelesai,
    mulai: item.tglMulai,
    selesai: item.tglSelesai,
    tanggalMulai: item.tglMulai,
    tanggalSelesai: item.tglSelesai,
    tanggalPengambilan: item.tanggalPengambilan,
    tanggalPengajuan: item.tanggalPengajuan || item.createdAt,
    keperluan: item.keperluan || '—',
    status: item.status,
    alasanPenolakan: item.alasanPenolakan,
    namaPemroses: item.namaPemroses,
    logoUrl: item.logoPeminjamUrl || null,
    logoPemilikUrl: item.logoPemilikUrl || null,
    logoPeminjamUrl: item.logoPeminjamUrl || null,
    suratUrl: item.suratUrl || null,
    peminjam: {
      nama: item.namaPeminjam,
      nim: item.nimPeminjam,
      organisasi: item.okiPeminjam,
      logoUrl: item.logoPeminjamUrl || null,
    },
    inventaris: {
      idInventaris: item.idInventaris,
      namaBarang: item.namaBarang,
      namaOrganisasi: item.okiPemilik,
      logoUrl: item.logoPemilikUrl || null,
    },
  }));
}

/**
 * Detail peminjaman khusus kelola PJ.
 * @param {string|number} id
 * @returns {Promise<object>}
 */
export async function getKelolaPeminjamanDetail(id) {
  if (isMockEnabled()) {
    await delay(50);
    return mockPeminjaman.find((item) => String(item.id) === String(id) || String(item.idPeminjaman) === String(id)) || null;
  }
  const cleanId = String(id).replace(/\D/g, '') || id;
  return await apiFetch(`/api/kelola-peminjaman/${cleanId}`);
}

/**
 * Daftar peminjaman yang berkaitan dengan satu barang.
 */
export async function getPeminjamanByBarang(barangId) {
  await delay(80);
  return mockPeminjaman.filter(
    (p) =>
      p?.barang?.id === barangId ||
      p?.barang?.idInventaris === barangId ||
      p?.inventaris?.idInventaris === barangId
  );
}

/**
 * Ajukan peminjaman baru.
 */
export async function createPeminjaman({
  idInventaris,
  startDate,
  endDate,
  jumlahPinjam,
  keperluan,
}) {
  if (!isMockEnabled()) {
    const payload = {
      idInventaris: Number(idInventaris),
      jumlahPinjam: Number(jumlahPinjam),
      tglMulai: startDate,
      tglSelesai: endDate,
      keperluan: (keperluan || '').trim(),
    };
    const res = await apiFetch('/api/peminjaman', {
      method: 'POST',
      body: payload,
    });
    return {
      ...res,
      id: res?.idPeminjaman,
      idPeminjaman: res?.idPeminjaman,
      startDate,
      endDate,
      jumlahPinjam: payload.jumlahPinjam,
      keperluan: payload.keperluan,
      status: STATUS_PEMINJAMAN.DIAJUKAN,
    };
  }

  // 0. Autentikasi: wajib login
  const user = getActiveUser();
  if (!user) {
    const err = new Error('Anda harus masuk (login) terlebih dahulu.');
    err.status = 401;
    err.statusCode = 401;
    err.code = 'UNAUTHORIZED';
    err.response = {
      status: 401,
      data: { message: err.message, code: 'UNAUTHORIZED' },
    };
    throw err;
  }

  // 1. Cek inventaris
  const inv = mockInventaris.find((it) => String(it.idInventaris) === String(idInventaris));
  if (!inv) {
    const err = new Error('Inventaris tidak ditemukan.');
    err.status = 404;
    err.statusCode = 404;
    err.response = { status: 404, data: { message: 'Inventaris tidak ditemukan.' } };
    throw err;
  }

  if (normalizeKondisi(inv.kondisi) === 'rusak') {
    const err = new Error('Barang dalam kondisi rusak tidak dapat dipinjam.');
    err.status = 422;
    err.statusCode = 422;
    err.code = 'INVENTARIS_RUSAK';
    err.response = {
      status: 422,
      data: {
        code: 'INVENTARIS_RUSAK',
        message: err.message,
        errors: { umum: err.message },
      },
    };
    throw err;
  }

  // 2. Hak akses: PJ tidak boleh meminjam barang milik OKI SENDIRI
  if (user && user.role === ROLES.PENANGGUNG_JAWAB) {
    const idOkiUser = user?.organisasi?.idOrganisasi || user?.idOrganisasi || null;
    const idOkiBarang = inv?.idOrganisasi || null;
    if (idOkiUser && idOkiBarang && String(idOkiUser) === String(idOkiBarang)) {
      const errs = {
        umum: 'Barang milik OKI Anda tidak dapat dipinjam. Kelola lewat menu Pengelolaan.',
      };
      const err = new Error('OKI_SENDIRI: PJ tidak boleh meminjam barang milik OKI sendiri.');
      err.status = 422;
      err.statusCode = 422;
      err.code = 'OKI_SENDIRI';
      err.errors = errs;
      err.response = {
        status: 422,
        data: {
          message: 'OKI_SENDIRI',
          errors: errs,
          code: 'OKI_SENDIRI',
        },
      };
      throw err;
    }
  }

  // 3. Validasi field
  const errors = {};
  const today = getSystemToday();

  // Keperluan
  if (!keperluan || typeof keperluan !== 'string' || !keperluan.trim()) {
    errors.keperluan = 'Keperluan peminjaman wajib diisi.';
  }

  // Jumlah pinjam
  const qty = Number(jumlahPinjam);
  if (!Number.isInteger(qty) || qty <= 0) {
    errors.jumlahPinjam = 'Jumlah pinjam harus berupa bilangan bulat positif.';
  } else if (qty > inv.totalBarang) {
    errors.jumlahPinjam = `Jumlah pinjam (${qty}) melebihi total barang (${inv.totalBarang}).`;
  }

  // Tanggal mulai (H+2)
  const earliest = getEarliestStartDate(today);
  if (!startDate) {
    errors.startDate = 'Tanggal mulai wajib diisi.';
  } else if (isoToDate(startDate) === null) {
    errors.startDate = 'Format tanggal mulai tidak valid.';
  } else if (startDate < earliest) {
    errors.startDate = `Tanggal mulai paling awal ${earliest}`;
  }

  // Tanggal selesai
  if (!endDate) {
    errors.endDate = 'Tanggal selesai wajib diisi.';
  } else if (isoToDate(endDate) === null) {
    errors.endDate = 'Format tanggal selesai tidak valid.';
  } else if (startDate && isoToDate(startDate) !== null && endDate < startDate) {
    errors.endDate = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
  }

  // 4. Validasi aturan tanggal & kuota
  if (!errors.startDate && !errors.endDate && !errors.jumlahPinjam) {
    const bookings = getMockPeminjamanAktifById(inv.idInventaris);

    const maxEnd = getMaxEndDate(startDate, bookings, {
      totalBarang: inv.totalBarang,
      jumlah: qty,
      today,
    });

    if (maxEnd !== null && maxEnd !== Infinity && endDate > maxEnd) {
      errors.endDate = `Tanggal selesai melewati batas maksimal yang tersedia (${maxEnd})`;
    }

    const rangeCheck = isRangeAvailable(startDate, endDate, bookings, {
      totalBarang: inv.totalBarang,
      jumlah: qty,
      today,
    });

    if (!rangeCheck.ok) {
      const sDate = isoToDate(startDate);
      const eDate = isoToDate(endDate);
      const tDate = isoToDate(today);
      const lo = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() - 1);
      const hi = new Date(eDate.getFullYear(), eDate.getMonth(), eDate.getDate() + 1);

      let conflictDay = null;
      let sisaPadaHari = 0;

      for (let x = new Date(lo.getTime()); x <= hi; x.setDate(x.getDate() + 1)) {
        const committed = getCommittedQuota(x, bookings, tDate);
        const after = simulateQuotaWith(x, bookings, tDate, {
          start: sDate,
          end: eDate,
          qty,
        });
        if (after > inv.totalBarang) {
          sisaPadaHari = Math.max(0, inv.totalBarang - committed);
          conflictDay = dateToISO(x);
          break;
        }
      }

      const dayDisplay = conflictDay ? formatTanggal(conflictDay) : startDate;
      const pesanGalat = `Kuota barang tidak mencukupi pada tanggal ${dayDisplay} (sisa ${sisaPadaHari} unit dari pengajuan ${qty} unit).`;

      const err = new Error(pesanGalat);
      err.status = 409;
      err.statusCode = 409;
      err.code = 'KUOTA_HABIS';
      err.conflictDate = conflictDay || startDate;
      err.errors = {
        tanggal: pesanGalat,
        startDate: pesanGalat,
        endDate: pesanGalat,
        jumlahPinjam: pesanGalat,
        umum: pesanGalat,
      };
      err.response = {
        status: 409,
        data: {
          message: pesanGalat,
          code: 'KUOTA_HABIS',
          conflictDate: conflictDay || startDate,
          errors: err.errors,
        },
      };
      throw err;
    }
  }

  if (Object.keys(errors).length > 0) {
    const err = new Error('Validasi gagal.');
    err.status = 422;
    err.statusCode = 422;
    err.errors = errors;
    err.response = { status: 422, data: { message: 'Validasi gagal.', errors } };
    throw err;
  }

  // 5. Bangun objek peminjaman
  const bufferStartDate = shiftDateStr(startDate, -1);
  const bufferEndDate = shiftDateStr(endDate, 1);
  const idPeminjaman = getNextPeminjamanId();

  const peminjamanBaru = {
    idPeminjaman,
    id: `pinjam-${idPeminjaman}`,
    pengguna: {
      nim: user.nim || '254107020789',
      nama: user.nama || 'Maitri Sakti',
    },
    peminjam: user,
    inventaris: {
      idInventaris: inv.idInventaris,
      namaBarang: inv.namaBarang,
      namaOrganisasi: inv.namaOrganisasi || 'BEM',
      thumbnail: inv.thumbnail,
      idOrganisasi: inv.idOrganisasi,
      kategori: inv.kategori || inv.namaKategori,
    },
    barang: {
      id: inv.idInventaris,
      idInventaris: inv.idInventaris,
      nama: inv.namaBarang,
      namaBarang: inv.namaBarang,
      organisasi: inv.namaOrganisasi || 'BEM',
      gambar: inv.thumbnail,
      kategori: inv.kategori || inv.namaKategori,
    },
    tanggalPengajuan: new Date().toISOString(),
    startDate,
    endDate,
    bufferStartDate,
    bufferEndDate,
    tanggalPengembalian: null,
    status: STATUS_PEMINJAMAN.DIAJUKAN,
    alasanPenolakan: null,
    keperluan: keperluan.trim(),
    jumlahPinjam: qty,
    kondisiSebelum: null,
    deskripsiSebelum: null,
    kondisiSesudah: null,
    deskripsiSesudah: null,
    sanksi: null,
  };

  addMockPeminjaman(peminjamanBaru);
  // Simpan booking ke inventaris
  const bookingEntry = {
    startDate,
    endDate,
    bufferStartDate,
    bufferEndDate,
    jumlahPinjam: qty,
    status: STATUS_PEMINJAMAN.DIAJUKAN,
    keperluan: keperluan.trim(),
    namaOrganisasi: user?.organisasi?.namaOrganisasi || user?.namaOrganisasi || 'BEM',
  };

  addMockBooking(inv.idInventaris, bookingEntry);

  try {
    store.save(PEMINJAMAN_STORE_KEY, mockPeminjaman);
    notifyPeminjamanChanged();
    store.save('data:inventaris', mockInventaris);
  } catch (err) {
    if (store.isQuotaExceededError(err)) {
      const quotaErr = new Error('Penyimpanan browser penuh. Tidak dapat menyimpan pengajuan peminjaman.');
      quotaErr.status = 507;
      quotaErr.statusCode = 507;
      quotaErr.code = 'STORAGE_FULL';
      throw quotaErr;
    }
    throw err;
  }

  return peminjamanBaru;
}


/**
 * Ajukan beberapa peminjaman sekaligus (keranjang) dalam satu permintaan.
 * Backend menjalankannya dalam satu transaksi: bila satu barang ditolak,
 * seluruh pengajuan dibatalkan (rollback).
 *
 * @param {{ startDate: string, endDate: string, keperluan: string,
 *           items: Array<{ idInventaris: any, jumlahPinjam: number }> }} payload
 */
export async function createPeminjamanBatch({ startDate, endDate, keperluan, items } = {}) {
  const list = Array.isArray(items) ? items : [];

  if (!isMockEnabled()) {
    const payload = {
      tglMulai: startDate,
      tglSelesai: endDate,
      keperluan: (keperluan || '').trim(),
      items: list.map((it) => ({
        idInventaris: Number(it.idInventaris),
        jumlahPinjam: Number(it.jumlahPinjam),
      })),
    };
    const res = await apiFetch('/api/peminjaman/batch', {
      method: 'POST',
      body: payload,
    });
    const created = Array.isArray(res?.created) ? res.created : [];
    return {
      ...res,
      idPeminjaman: created.map((c) => c.idPeminjaman),
      created,
      startDate,
      endDate,
      keperluan: payload.keperluan,
      status: STATUS_PEMINJAMAN.DIAJUKAN,
    };
  }

  // Gabungkan item duplikat (jumlah diakumulasi) sebelum diproses.
  const merged = [];
  const idxMap = new Map();
  for (const it of list) {
    const key = String(it.idInventaris);
    const qty = Number(it.jumlahPinjam) || 0;
    if (idxMap.has(key)) {
      merged[idxMap.get(key)].jumlahPinjam += qty;
    } else {
      idxMap.set(key, merged.length);
      merged.push({ idInventaris: it.idInventaris, jumlahPinjam: qty });
    }
  }

  // Snapshot state mock agar bisa dikembalikan bila satu item gagal.
  const peminjamanSnap = mockPeminjaman.map((x) => x);
  const bookingSnap = _snapshotBookings();

  const created = [];
  let currentId = null;
  try {
    for (const it of merged) {
      currentId = it.idInventaris;
      const row = await createPeminjaman({
        idInventaris: it.idInventaris,
        startDate,
        endDate,
        jumlahPinjam: it.jumlahPinjam,
        keperluan,
      });
      created.push({ idInventaris: it.idInventaris, idPeminjaman: row.idPeminjaman });
    }
  } catch (e) {
    // Rollback mock: kembalikan daftar peminjaman & booking.
    mockPeminjaman.length = 0;
    for (const x of peminjamanSnap) mockPeminjaman.push(x);
    _restoreBookings(bookingSnap);
    try {
      store.save(PEMINJAMAN_STORE_KEY, mockPeminjaman);
      store.save('data:inventaris', mockInventaris);
    } catch (saveErr) {
      if (!store.isQuotaExceededError(saveErr)) throw saveErr;
    }

    const status = e.status || 422;
    const err = new Error('Salah satu pengajuan ditolak');
    err.status = status;
    err.statusCode = status;
    err.code = 'BATCH_GAGAL';
    err.errors = { items: [{ idInventaris: currentId, alasan: e.message }] };
    err.response = {
      status,
      data: { message: e.message, code: 'BATCH_GAGAL', errors: err.errors },
    };
    throw err;
  }

  return {
    idPeminjaman: created.map((c) => c.idPeminjaman),
    created,
    startDate,
    endDate,
    keperluan: (keperluan || '').trim(),
    status: STATUS_PEMINJAMAN.DIAJUKAN,
  };
}


/**
 * Perbarui status peminjaman pada store mock (khusus simulasi frontend).
 * @param {string|number} id
 * @param {string} status
 */
export async function updateMockPeminjamanStatus(id, status, extra = {}) {
  if (!isMockEnabled()) {
    const cleanId = String(id).replace(/\D/g, '') || id;
    const isApprove = status === STATUS_PEMINJAMAN.DISETUJUI || String(status).toLowerCase() === 'disetujui';
    if (isApprove) {
      return await apiFetch(`/api/kelola-peminjaman/${cleanId}/setujui`, {
        method: 'POST',
      });
    } else {
      return await apiFetch(`/api/kelola-peminjaman/${cleanId}/tolak`, {
        method: 'POST',
        body: { alasan: extra.alasanPenolakan || extra.alasan || 'Ditolak oleh PJ' },
      });
    }
  }

  await delay(80);
  const allowed = [STATUS_PEMINJAMAN.DISETUJUI, STATUS_PEMINJAMAN.DITOLAK];
  if (!allowed.includes(status)) throw new Error('Status tujuan tidak didukung.');
  const row = mockPeminjaman.find((item) => String(item.id) === String(id) || String(item.idPeminjaman) === String(id));
  if (!row) throw new Error('Data peminjaman tidak ditemukan.');
  if (!(row.status === STATUS_PEMINJAMAN.DIAJUKAN || String(row.status).toLowerCase() === 'diajukan')) {
    throw new Error('Hanya pengajuan berstatus Diajukan yang dapat diproses.');
  }

  row.status = status;
  if (status === STATUS_PEMINJAMAN.DITOLAK && extra.alasanPenolakan) {
    row.alasanPenolakan = extra.alasanPenolakan;
  }
  try {
    store.save(PEMINJAMAN_STORE_KEY, mockPeminjaman);
    notifyPeminjamanChanged();
  } catch (error) {
    // Penyimpanan lokal bersifat tambahan untuk demo; perubahan store memory tetap berlaku.
    if (!store.isQuotaExceededError(error)) throw error;
  }
  return row;
}

export async function updateMockPeminjamanPickup(id, { tanggalPengambilan, fotoPengambilan, fotoFile } = {}) {
  if (!isMockEnabled()) {
    const cleanId = String(id).replace(/\D/g, '') || id;
    const tgl = String(tanggalPengambilan).slice(0, 10);
    const formData = new FormData();
    formData.set('tanggal', tgl);

    const hasFile = (typeof File !== 'undefined' && fotoFile instanceof File) || (typeof File !== 'undefined' && fotoPengambilan instanceof File);
    const hasDataUrl = typeof fotoPengambilan === 'string' && fotoPengambilan.startsWith('data:');

    if (hasFile) {
      formData.set('foto', fotoFile || fotoPengambilan);
    } else if (hasDataUrl) {
      formData.set('foto', dataUrlToBlob(fotoPengambilan), 'pengambilan.jpg');
    }

    return await apiFetch(`/api/kelola-peminjaman/${cleanId}/pengambilan`, {
      method: 'POST',
      body: formData,
    });
  }

  await delay(80);
  if (!tanggalPengambilan) throw new Error('Tanggal pengambilan wajib diisi.');
  const row = mockPeminjaman.find((item) => String(item.id) === String(id) || String(item.idPeminjaman) === String(id));
  if (!row) throw new Error('Data peminjaman tidak ditemukan.');
  if (row.status !== STATUS_PEMINJAMAN.DISETUJUI && String(row.status).toLowerCase() !== 'disetujui') {
    throw new Error('Hanya peminjaman berstatus Disetujui yang dapat dikonfirmasi pengambilannya.');
  }
  row.tanggalPengambilan = String(tanggalPengambilan).slice(0, 10);
  row.fotoPengambilan = fotoPengambilan || null;
  row.status = STATUS_PEMINJAMAN.DIPINJAM;
  try {
    store.save(PEMINJAMAN_STORE_KEY, mockPeminjaman);
    notifyPeminjamanChanged();
  } catch (error) {
    if (!store.isQuotaExceededError(error)) throw error;
  }
  return row;
}
