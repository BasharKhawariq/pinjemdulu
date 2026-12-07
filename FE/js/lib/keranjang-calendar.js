/**
 * keranjang-calendar.js — Logika murni kalender irisan ketersediaan keranjang.
 *
 * Satu tanggal dipakai untuk SELURUH keranjang. Sebuah tanggal hanya dapat
 * dipilih jika SEMUA barang di keranjang lolos aturan yang SAMA dengan form satu
 * barang (H+2, kuota unit pada hari pakai, 1 hari persiapan, 1 hari pengecekan).
 *
 * Aturan tidak diduplikasi: perhitungan per barang memakai modul `date-rules.js`
 * yang sama dengan form satu barang (yang juga menopang kalender form tunggal).
 * Barang dari OKI berbeda dihitung independen, sehingga tidak saling mengurangi
 * kuota.
 *
 * Murni tanpa DOM sehingga aman diuji di Node.js.
 */

import {
  getDayStatus,
  getMaxEndDate,
  getMaxUnitsForRange,
  isStartDateDisabled,
  isEndDateDisabled,
} from './date-rules.js';
import { buildMonthModel } from './calendar-model.js';
import { formatTanggal } from './format.js';

const HORIZON_HARI = 120;

/**
 * @typedef {object} KeranjangItem
 * @property {string} idInventaris
 * @property {string} namaBarang
 * @property {number} jumlah Jumlah unit yang diajukan
 * @property {number} totalBarang Total unit fisik barang
 * @property {Array<object>} bookings Daftar peminjaman aktif barang
 */

function normItem(raw) {
  return {
    idInventaris: String(raw?.idInventaris ?? ''),
    namaBarang: raw?.namaBarang || '',
    jumlah: Math.max(1, Math.floor(Number(raw?.jumlah) || 1)),
    totalBarang: Math.max(0, Math.floor(Number(raw?.totalBarang) || 0)),
    bookings: Array.isArray(raw?.bookings) ? raw.bookings : [],
  };
}

function normList(items) {
  return (Array.isArray(items) ? items : []).map(normItem);
}

/**
 * Apakah tanggal bisa dijadikan tanggal MULAI untuk SEMUA barang.
 * @returns {boolean}
 */
export function isKeranjangStartValid(items, iso, today) {
  return normList(items).every(
    (it) => !isStartDateDisabled(iso, it.bookings, { totalBarang: it.totalBarang, jumlah: it.jumlah, today })
  );
}

/**
 * Apakah tanggal bisa dijadikan tanggal SELESAI untuk SEMUA barang.
 * @returns {boolean}
 */
export function isKeranjangEndValid(items, startISO, endISO, today) {
  return normList(items).every(
    (it) =>
      !isEndDateDisabled(endISO, startISO, it.bookings, {
        totalBarang: it.totalBarang,
        jumlah: it.jumlah,
        today,
      })
  );
}

/**
 * Tanggal selesai maksimum gabungan = batas TERKETAT (minimum) antar barang.
 * @returns {string|number|null} ISO | Infinity | null (bila mulai tidak valid)
 */
export function getKeranjangMaxEndDate(items, startISO, today) {
  let max = Infinity;
  for (const it of normList(items)) {
    const itemMax = getMaxEndDate(startISO, it.bookings, {
      totalBarang: it.totalBarang,
      jumlah: it.jumlah,
      today,
    });
    if (itemMax === null) return null;
    if (itemMax === Infinity) continue;
    if (itemMax < max) max = itemMax;
  }
  return max;
}

/**
 * Status gabungan satu hari untuk irisan keranjang.
 * @returns {{ disabled: boolean, sisa: number, reason: string,
 *             blockers: Array<{ idInventaris: string, namaBarang: string, reason: string }> }}
 */
export function getKeranjangDayStatus(iso, items, today) {
  let disabled = false;
  let sisa = Infinity;
  let reason = '';
  const blockers = [];
  for (const it of normList(items)) {
    const st = getDayStatus(iso, {
      bookings: it.bookings,
      totalBarang: it.totalBarang,
      jumlahPinjam: it.jumlah,
      today,
    });
    if (st.sisa < sisa) sisa = st.sisa;
    if (st.disabled) {
      disabled = true;
      blockers.push({ idInventaris: it.idInventaris, namaBarang: it.namaBarang, reason: st.reason });
      if (!reason) reason = `${it.namaBarang || 'Barang'}: ${st.reason}`;
    }
  }
  return { disabled, sisa: Number.isFinite(sisa) ? sisa : 0, reason, blockers };
}

/**
 * Bangun model kalender (grid bulanan) dengan irisan ketersediaan keranjang.
 * @returns {{ label: string, weeks: Array<Array<object>> }}
 */
export function buildKeranjangMonthModel({ year, month, today, start = null, end = null, items = [] }) {
  const list = normList(items);
  const phase = !start ? 'start' : !end ? 'end' : 'done';
  const maxEndDateOverride =
    phase === 'end' && start ? getKeranjangMaxEndDate(list, start, today) : undefined;

  const statusFor = (iso) => {
    const combined = getKeranjangDayStatus(iso, list, today);
    if (phase === 'end' && start && iso >= start) {
      const max = maxEndDateOverride;
      if (max === null || (max !== Infinity && iso > max)) {
        return {
          status: 'out_of_range',
          reason: 'Melewati batas: bentrok dengan peminjaman berikutnya',
          sisa: combined.sisa,
          disabled: true,
        };
      }
    }
    return {
      status: combined.disabled ? 'full' : 'free',
      reason: combined.reason || `Sisa ${combined.sisa} unit`,
      sisa: combined.sisa,
      disabled: combined.disabled,
    };
  };

  return buildMonthModel({ year, month, today, phase, start, end, statusFor, maxEndDateOverride });
}

/**
 * Konteks seleksi rentang untuk `reduceRangeSelection` dengan validator gabungan.
 * @returns {object}
 */
export function createKeranjangSelectionContext(items, today) {
  const list = normList(items);
  return {
    items: list,
    today,
    bookings: [],
    totalBarang: Infinity,
    jumlahPinjam: 1,
    options: {},
    canStartOn: (iso) => isKeranjangStartValid(list, iso, today),
    getMaxEndDate: (start) => getKeranjangMaxEndDate(list, start, today),
    isEndDateDisabled: (iso, start) => !isKeranjangEndValid(list, start, iso, today),
  };
}

/**
 * Informasi kelayakan rentang untuk seluruh keranjang + barang penghalang.
 * @returns {{ ok: boolean,
 *             blockers: Array<{ idInventaris: string, namaBarang: string, alasan: string }>,
 *             perItem: Array<{ idInventaris: string, ok: boolean, maxUnits: number, kurang: boolean }> }}
 */
export function getKeranjangRangeInfo(items, start, end, today) {
  const list = normList(items);
  const blockers = [];
  const perItem = [];

  for (const it of list) {
    const opt = { totalBarang: it.totalBarang, jumlah: it.jumlah, today };
    const startOk = !isStartDateDisabled(start, it.bookings, opt);
    const endOk = !isEndDateDisabled(end, start, it.bookings, opt);
    const maxUnits = getMaxUnitsForRange(start, end, {
      bookings: it.bookings,
      totalBarang: it.totalBarang,
      today,
    });
    const kurang = it.jumlah > maxUnits;
    const ok = startOk && endOk && !kurang;

    let alasan = '';
    if (!startOk) alasan = 'Tanggal mulai tidak tersedia untuk barang ini';
    else if (!endOk) alasan = 'Tanggal selesai tidak tersedia untuk barang ini';
    else if (kurang) alasan = `Sisa ${maxUnits} unit, kurang dari ${it.jumlah} unit yang diajukan`;

    if (!ok) {
      blockers.push({ idInventaris: it.idInventaris, namaBarang: it.namaBarang, alasan });
    }
    perItem.push({ idInventaris: it.idInventaris, ok, maxUnits, kurang });
  }

  return { ok: blockers.length === 0, blockers, perItem };
}

/**
 * Apakah masih ada tanggal mulai yang muat untuk seluruh keranjang dalam horizon.
 * Dipakai untuk pesan "tidak ada tanggal yang muat".
 * @returns {boolean}
 */
export function hasAnyAvailableStart(items, today, horizon = HORIZON_HARI) {
  const list = normList(items);
  if (list.length === 0) return false;
  const base = isoToDateSafe(today);
  if (!base) return false;
  for (let i = 0; i <= horizon; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const iso = toISO(d);
    if (isKeranjangStartValid(list, iso, today)) return true;
  }
  return false;
}

/**
 * Teks status singkat untuk aria-live pada halaman checkout.
 * @returns {string}
 */
export function getKeranjangStatusText(start, end) {
  if (!start) return 'Pilih tanggal mulai peminjaman.';
  if (!end) return `Mulai ${formatTanggal(start)}. Pilih tanggal selesai.`;
  return `Pinjam ${formatTanggal(start)} – ${formatTanggal(end)}.`;
}

function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoToDateSafe(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}
