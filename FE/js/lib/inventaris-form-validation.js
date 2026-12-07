/**
 * Fungsi murni validasi form inventaris (Tambah/Edit) — Task #9b.
 * TANPA dependensi React / DOM.
 */

import { getDeskripsiLength, isDeskripsiKosong } from './deskripsi.js';
import { normalizeKondisi } from './kondisi.js';

export const MAKS_FOTO_BYTES = 2 * 1024 * 1024; // 2 MB
export const FOTO_MIME_TYPES = ['image/jpeg', 'image/png'];

/**
 * Normalisasi nama barang: hapus spasi tepi dan rapatkan spasi ganda di tengah
 * tanpa mengubah kapitalisasi yang diketik pengguna.
 *
 * @param {string} nama
 * @returns {string}
 */
export function normalizeNamaBarang(nama) {
  if (typeof nama !== 'string') return '';
  return nama.trim().replace(/\s+/g, ' ');
}

/**
 * Validasi nama barang inventaris.
 * Wajib diisi, maksimal 100 karakter, dan unik per OKI (case-insensitive) jika daftar diberikan.
 *
 * @param {string} nama
 * @param {{ daftar?: Array<{ idInventaris?: string|number, namaBarang?: string, deletedAt?: string|null }>, idDiabaikan?: string|number|null }} [options]
 * @returns {string|null} Pesan error atau null jika valid
 */
export function validateNamaBarang(nama, { daftar = [], idDiabaikan = null } = {}) {
  const trimmed = normalizeNamaBarang(nama);
  if (trimmed.length === 0) {
    return 'Nama barang wajib diisi.';
  }
  if (trimmed.length > 100) {
    return 'Nama barang maksimal 100 karakter.';
  }
  if (Array.isArray(daftar) && daftar.length > 0) {
    const cleanLower = trimmed.toLowerCase();
    const duplikat = daftar.some((it) => {
      if (!it || it.deletedAt) return false;
      if (idDiabaikan !== null && idDiabaikan !== undefined && idDiabaikan !== '') {
        if (String(it.idInventaris) === String(idDiabaikan)) return false;
      }
      return normalizeNamaBarang(it.namaBarang || '').toLowerCase() === cleanLower;
    });
    if (duplikat) {
      return 'Barang dengan nama tersebut sudah ada di inventaris OKI Anda.';
    }
  }
  return null;
}

/**
 * Validasi jumlah unit inventaris.
 * Bilangan bulat positif 1 - 999.
 * Pada mode edit: tidak boleh kurang dari minTotal (kuota booking aktif).
 *
 * @param {any} jumlah
 * @param {number} [minTotal=1]
 * @returns {string|null} Pesan error atau null jika valid
 */
export function validateJumlahUnit(jumlah, minTotal = 1) {
  if (jumlah === '' || jumlah === null || jumlah === undefined) {
    return 'Jumlah unit wajib diisi.';
  }

  const num = Number(jumlah);
  if (!Number.isInteger(num) || num < 1 || num > 999) {
    return 'Jumlah unit harus berupa bilangan bulat antara 1 sampai 999.';
  }

  const min = Math.max(1, Number(minTotal) || 1);
  if (num < min) {
    return `Jumlah tidak boleh kurang dari ${min} unit karena masih dipakai peminjaman aktif atau terjadwal.`;
  }

  return null;
}

/**
 * Validasi kategori inventaris.
 *
 * @param {string} idKategori
 * @returns {string|null}
 */
export function validateKategori(idKategori) {
  if (!idKategori || typeof idKategori !== 'string' || idKategori.trim().length === 0) {
    return 'Kategori wajib dipilih.';
  }
  return null;
}

/**
 * Validasi kondisi barang.
 *
 * @param {string} kondisi
 * @returns {string|null}
 */
export function validateKondisi(kondisi) {
  if (!kondisi || typeof kondisi !== 'string') {
    return 'Kondisi barang wajib dipilih.';
  }
  if (!normalizeKondisi(kondisi)) {
    return 'Kondisi barang tidak valid.';
  }
  return null;
}

/**
 * Validasi file foto barang.
 * Opsional (null/undefined dianggap valid).
 * Bila ada: wajib JPG atau PNG, maksimal 2 MB.
 *
 * @param {{ size?: number, type?: string }|null} file
 * @returns {string|null}
 */
export function validateFotoFile(file) {
  if (!file) return null;

  if (file.type && !FOTO_MIME_TYPES.includes(file.type)) {
    return 'File harus berformat JPG atau PNG.';
  }

  if (typeof file.size === 'number' && file.size > MAKS_FOTO_BYTES) {
    return 'Ukuran file maksimal 2 MB.';
  }

  return null;
}

/**
 * Validasi input form inventaris secara komprehensif.
 *
 * @param {object} values
 * @param {string} values.namaBarang
 * @param {any} values.totalBarang
 * @param {string} values.idKategori
 * @param {string} values.kondisi
 * @param {string} [values.deskripsi]
 * @param {object} [values.fotoFile]
 * @param {object} [options]
 * @param {number} [options.minTotal=1]
 * @returns {{ isValid: boolean, errors: Record<string, string> }}
 */
export function validateInventarisInput(values = {}, options = {}) {
  const errors = {};
  const { minTotal = 1, daftar = [], idDiabaikan = null } = options;

  const errNama = validateNamaBarang(values.namaBarang, { daftar, idDiabaikan });
  if (errNama) errors.namaBarang = errNama;

  const jumlahVal = values.totalBarang;
  const errJumlah = validateJumlahUnit(jumlahVal, minTotal);
  if (errJumlah) errors.totalBarang = errJumlah;

  const errKat = validateKategori(values.idKategori);
  if (errKat) errors.idKategori = errKat;

  const errKondisi = validateKondisi(values.kondisi);
  if (errKondisi) errors.kondisi = errKondisi;

  const deskVal = values.deskripsi !== undefined ? values.deskripsi : values.deskripsiBarang;
  if (deskVal) {
    const len = getDeskripsiLength(deskVal);
    if (len > 2000) {
      errors.deskripsi = `Deskripsi maksimal 2000 karakter (saat ini ${len} karakter).`;
    }
  }

  if (values.fotoFile) {
    const errFoto = validateFotoFile(values.fotoFile);
    if (errFoto) errors.fotoFile = errFoto;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Filter daftar inventaris aktif milik OKI pengguna saat ini (mode mock).
 *
 * @param {Array<object>} list
 * @param {string|number|null} myOki
 * @param {string|null} myOkiNama
 * @returns {Array<object>}
 */
export function filterInventarisMilikOki(list = [], myOki = null, myOkiNama = null) {
  if (!Array.isArray(list)) return [];
  return list.filter((it) => {
    if (!it || it.deletedAt) return false;
    if (myOki && String(it.idOrganisasi) === String(myOki)) return true;
    if (myOkiNama && it.namaOrganisasi && it.namaOrganisasi.toLowerCase() === myOkiNama.toLowerCase()) return true;
    if (myOki && it.namaOrganisasi && it.namaOrganisasi.toLowerCase() === String(myOki).toLowerCase()) return true;
    return false;
  });
}

/**
 * Petakan hasil validateInventarisInput menjadi payload error layanan (409/422).
 *
 * @param {{ errors?: Record<string, string> }} val
 * @param {{ minTotal?: number, jumlahInput?: number }} [options]
 * @returns {{ status: number, code: string, message: string, errors: Record<string, string> }}
 */
export function mapInventarisValidationError(val = {}, { minTotal = 1, jumlahInput = null } = {}) {
  const errors = val.errors || {};
  if (errors.totalBarang && jumlahInput !== null && jumlahInput < minTotal) {
    return {
      status: 409,
      code: 'JUMLAH_KURANG_DARI_TERPAKAI',
      message: errors.totalBarang,
      errors,
    };
  }
  if (errors.namaBarang && /sudah ada/i.test(errors.namaBarang)) {
    return {
      status: 409,
      code: 'INVENTARIS_SUDAH_ADA',
      message: errors.namaBarang,
      errors,
    };
  }
  return {
    status: 422,
    code: 'VALIDASI_GAGAL',
    message: errors.totalBarang || errors.namaBarang || 'Validasi form inventaris gagal.',
    errors,
  };
}

/**
 * Cek apakah form inventaris telah diubah oleh pengguna dibanding nilai awal.
 *
 * @param {object} current
 * @param {object} initial
 * @returns {boolean}
 */
export function isFormDirty(current = {}, initial = {}) {
  const cNama = typeof current.namaBarang === 'string' ? current.namaBarang.trim() : '';
  const iNama = typeof initial.namaBarang === 'string' ? initial.namaBarang.trim() : '';
  if (cNama !== iNama) return true;

  const cJml = Number(current.totalBarang) || 0;
  const iJml = Number(initial.totalBarang) || 0;
  if (cJml !== iJml) return true;

  const cKat = current.idKategori || '';
  const iKat = initial.idKategori || '';
  if (cKat !== iKat) return true;

  const cKondisi = current.kondisi || '';
  const iKondisi = initial.kondisi || '';
  if (cKondisi !== iKondisi) return true;

  if (current.fotoFile) return true;
  if (current.fotoRemoved) return true;

  const cDeskRaw = current.deskripsi !== undefined ? current.deskripsi : current.deskripsiBarang;
  const iDeskRaw = initial.deskripsi !== undefined ? initial.deskripsi : initial.deskripsiBarang;
  const cDesk = isDeskripsiKosong(cDeskRaw) ? '' : (cDeskRaw || '').trim();
  const iDesk = isDeskripsiKosong(iDeskRaw) ? '' : (iDeskRaw || '').trim();
  if (cDesk !== iDesk) return true;

  return false;
}
