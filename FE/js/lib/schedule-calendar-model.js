/**
 * schedule-calendar-model.js — Logika murni kalender JADWAL PEMINJAMAN (mode lihat).
 *
 * "Serupa tapi tak sama" dengan calendar-model.js (mode pilih tanggal pengajuan):
 *  - Hari TIDAK pernah dinonaktifkan; setiap hari ditandai apakah sedang
 *    "dipinjam" (hari pakai), "persiapan/pengecekan" (hari buffer), atau
 *    "terlambat dikembalikan" (setelah endDate sampai hari ini).
 *  - Rentang tanggal yang dipilih user hanyalah FILTER daftar jadwal, bukan
 *    kuota pengajuan.
 *
 * Bebas DOM/window, aman diuji di lingkungan node:test.
 */

import { NAMA_BULAN } from './calendar-model.js';
import { STATUS_PEMINJAMAN, normalizeStatusPeminjaman } from './constants.js';
import { isBookingOverdue } from './date-rules.js';
import { dateToISO, isoToDate, formatTanggal } from './format.js';

export { NAMA_BULAN };

export const NAMA_HARI = Object.freeze(['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']);

function isKabisat(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function getDaysInMonth(year, month1Based) {
  const days = [31, isKabisat(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month1Based - 1];
}

/**
 * Tambah/kurangi hari pada string ISO. Mengembalikan null bila input tidak valid.
 * @param {string} iso
 * @param {number} n
 * @returns {string|null}
 */
export function addDaysIso(iso, n) {
  const d = isoToDate(iso);
  if (!d) return null;
  d.setDate(d.getDate() + n);
  return dateToISO(d);
}

/**
 * Rentang efektif sebuah booking untuk keperluan tampilan jadwal.
 *
 * - Hari pakai  = [startDate, endDate] — selalu tepat, TIDAK diperpanjang.
 * - Hari buffer = [bufferStartDate ?? start-1, bufferEndDate ?? end+1].
 * - Rentang terlambat (`ovFrom`/`ovTo`) = [endDate + 1, today], HANYA bila
 *   peminjaman memang belum dikembalikan (terlambat). Dipakai untuk menandai
 *   hari secara terpisah, bukan untuk memperpanjang warna "dipinjam".
 *
 * @param {object} booking
 * @param {string} [today='']
 * @returns {{ useFrom:string, useTo:string, bufFrom:string, bufTo:string,
 *   ovFrom:string|null, ovTo:string|null }|null}
 */
export function getBookingRanges(booking, today = '') {
  if (!booking) return null;
  const start = booking.startDate || booking.mulai || null;
  const end = booking.endDate || booking.selesai || null;
  if (!start || !end) return null;

  const bufFrom = booking.bufferStartDate || addDaysIso(start, -1) || start;
  const bufTo = booking.bufferEndDate || addDaysIso(end, 1) || end;

  let ovFrom = null;
  let ovTo = null;
  const normalized = normalizeStatusPeminjaman(booking.status) || booking.status;
  const overdue = today
    ? isBookingOverdue({ ...booking, status: normalized }, today)
    : normalized === STATUS_PEMINJAMAN.TERLAMBAT;
  if (overdue && today && today > end) {
    ovFrom = addDaysIso(end, 1);
    ovTo = today;
  }

  return { useFrom: start, useTo: end, bufFrom, bufTo, ovFrom, ovTo };
}

/**
 * Jumlah hari antara dua tanggal ISO (b - a). 0 bila salah satu tidak valid.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function daysBetweenIso(a, b) {
  const da = isoToDate(a);
  const db = isoToDate(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

/**
 * Daftar booking yang saat ini terlambat dikembalikan, beserta info keterlambatan.
 * @param {Array<object>} [bookings=[]]
 * @param {string} [today='']
 * @returns {Array<{ booking: object, hariTerlambat: number, jatuhTempo: string }>}
 */
export function getOverdueBookings(bookings = [], today = '') {
  const out = [];
  for (const b of bookings || []) {
    const r = getBookingRanges(b, today);
    if (r && r.ovFrom) {
      out.push({ booking: b, hariTerlambat: daysBetweenIso(r.useTo, r.ovTo), jatuhTempo: r.useTo });
    }
  }
  out.sort((x, y) => y.hariTerlambat - x.hariTerlambat);
  return out;
}

/**
 * Ringkasan okupansi unit pada hari ini: berapa unit yang sedang dipakai
 * (hari pakai atau rentang terlambat, tanpa buffer) dari total unit barang.
 *
 * @param {Array<object>} [bookings=[]]
 * @param {string} [today='']
 * @param {number} [totalBarang=0]
 * @returns {{ dipakai:number, total:number, tersedia:number, terlambat:number }}
 */
export function getUnitOccupancy(bookings = [], today = '', totalBarang = 0) {
  const total = Math.max(0, Number(totalBarang) || 0);
  if (!today) return { dipakai: 0, total, tersedia: total, terlambat: 0 };

  let dipakai = 0;
  let terlambat = 0;
  for (const b of bookings || []) {
    const r = getBookingRanges(b, today);
    if (!r) continue;
    const inUse = isoInRange(today, r.useFrom, r.useTo);
    const inOv = Boolean(r.ovFrom && isoInRange(today, r.ovFrom, r.ovTo));
    if (!inUse && !inOv) continue;
    const jumlah = Math.max(1, Number(b.jumlahPinjam) || 1);
    dipakai += jumlah;
    if (inOv) terlambat += jumlah;
  }

  const dipakaiFinal = total > 0 ? Math.min(dipakai, total) : dipakai;
  const terlambatFinal = total > 0 ? Math.min(terlambat, dipakaiFinal) : terlambat;
  return {
    dipakai: dipakaiFinal,
    total,
    tersedia: Math.max(0, total - dipakaiFinal),
    terlambat: terlambatFinal,
  };
}

/**
 * Apakah `iso` berada dalam rentang tertutup [from, to] (perbandingan string ISO).
 * @returns {boolean}
 */
export function isoInRange(iso, from, to) {
  if (!iso || !from || !to) return false;
  return iso >= from && iso <= to;
}

/**
 * Apakah sebuah rentang booking menyentuh tanggal `iso`
 * (hari pakai, buffer, atau rentang terlambat).
 * @returns {boolean}
 */
export function bookingCoversDay(iso, ranges) {
  if (!ranges) return false;
  if (isoInRange(iso, ranges.useFrom, ranges.useTo)) return true;
  if (isoInRange(iso, ranges.bufFrom, ranges.bufTo)) return true;
  if (ranges.ovFrom && isoInRange(iso, ranges.ovFrom, ranges.ovTo)) return true;
  return false;
}

/**
 * Daftar booking yang menyentuh hari `iso`.
 * @param {string} iso
 * @param {Array<object>} [bookings=[]]
 * @param {string} [today='']
 * @returns {Array<object>}
 */
export function getBookingsForDay(iso, bookings = [], today = '') {
  const out = [];
  for (const b of bookings) {
    const r = getBookingRanges(b, today);
    if (r && bookingCoversDay(iso, r)) out.push(b);
  }
  return out;
}

/**
 * Saring daftar booking berdasarkan rentang filter terpilih.
 * Bila hanya `pickStart` yang ada, filter ke hari tunggal tersebut.
 *
 * @param {Array<object>} [bookings=[]]
 * @param {string|null} [pickStart=null]
 * @param {string|null} [pickEnd=null]
 * @param {string} [today='']
 * @returns {Array<object>}
 */
export function filterBookings(bookings = [], pickStart = null, pickEnd = null, today = '') {
  if (!pickStart) return bookings;
  const start = pickStart;
  const end = pickEnd && pickEnd >= pickStart ? pickEnd : pickStart;
  return bookings.filter((b) => {
    const r = getBookingRanges(b, today);
    if (!r) return false;
    if (r.bufFrom <= end && r.bufTo >= start) return true;
    if (r.ovFrom && r.ovFrom <= end && r.ovTo >= start) return true;
    return false;
  });
}

/**
 * Ambil { year, month } dari string ISO (month 1-based).
 * @param {string} iso
 * @returns {{year:number, month:number}|null}
 */
export function getMonthFromIso(iso) {
  const d = isoToDate(iso);
  if (!d) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

/**
 * Bangun model grid kalender untuk 1 bulan (minggu dimulai Minggu).
 *
 * @param {object} params
 * @param {number} params.year
 * @param {number} params.month Bulan 1-12
 * @param {string} [params.today='']
 * @param {Array<object>} [params.bookings=[]]
 * @param {string|null} [params.pickStart=null]
 * @param {string|null} [params.pickEnd=null]
 * @param {string|number|null} [params.focusBookingId=null]
 * @param {string|null} [params.activeTanggal=null]
 * @returns {{ label:string, weeks:Array<Array<object>> }}
 */
export function buildScheduleMonthModel({
  year,
  month,
  today = '',
  bookings = [],
  pickStart = null,
  pickEnd = null,
  focusBookingId = null,
  activeTanggal = null,
} = {}) {
  const m = month === 0 ? 1 : Number(month) || 1;
  const y = Number(year) || 2026;
  const activeBookings = Array.isArray(bookings) ? bookings : [];
  const label = `${NAMA_BULAN[m - 1]} ${y}`;

  const rangesById = new Map();
  for (const b of activeBookings) rangesById.set(String(b.id), getBookingRanges(b, today));
  const focusRanges = focusBookingId != null ? rangesById.get(String(focusBookingId)) || null : null;

  const firstDayOfMonth = new Date(y, m - 1, 1);
  const sundayOffset = firstDayOfMonth.getDay();
  const gridStart = new Date(y, m - 1, 1 - sundayOffset);

  const daysInMonth = getDaysInMonth(y, m);
  const lastDayOfMonth = new Date(y, m - 1, daysInMonth);
  const lastDayWeekIdx = lastDayOfMonth.getDay();
  const paddingEnd = (6 - lastDayWeekIdx) % 7;
  const totalGridDays = sundayOffset + daysInMonth + paddingEnd;

  const weeks = [];
  let currentWeek = [];
  const walk = new Date(gridStart.getTime());

  for (let i = 0; i < totalGridDays; i++) {
    const iso = dateToISO(walk);
    const inMonth = walk.getFullYear() === y && walk.getMonth() === m - 1;
    const day = walk.getDate();

    let kind = 'free';
    let hasOverdue = false;
    let hasBuffer = false;
    let hasBooking = false;
    const bookingIds = [];
    let isBookingStart = false;
    let isBookingEnd = false;

    for (const b of activeBookings) {
      const r = rangesById.get(String(b.id));
      if (!r) continue;
      const inUse = isoInRange(iso, r.useFrom, r.useTo);
      const inBuf = isoInRange(iso, r.bufFrom, r.bufTo);
      const inOv = Boolean(r.ovFrom && isoInRange(iso, r.ovFrom, r.ovTo));
      if (!inUse && !inBuf && !inOv) continue;
      bookingIds.push(String(b.id));
      if (iso === r.useFrom) isBookingStart = true;
      if (iso === r.useTo) isBookingEnd = true;
      if (inOv) hasOverdue = true;
      if (inBuf) hasBuffer = true;
      if (inUse) hasBooking = true;
    }

    // Peminjaman dan buffer persiapan/pengecekan lebih spesifik daripada
    // keterlambatan; tandai terlambat hanya jika tidak ada keduanya.
    if (hasBooking) kind = 'booked';
    else if (hasBuffer) kind = 'buffer';
    else if (hasOverdue) kind = 'overdue';

    currentWeek.push({
      iso,
      inMonth,
      day,
      kind,
      bookingIds,
      isBookingStart,
      isBookingEnd,
      isToday: iso === today,
      isPickStart: Boolean(pickStart && iso === pickStart),
      isPickEnd: Boolean(pickEnd && iso === pickEnd),
      inPickRange: Boolean(pickStart && pickEnd && iso >= pickStart && iso <= pickEnd),
      inFocusRange: Boolean(focusRanges && bookingCoversDay(iso, focusRanges)),
      isActive: Boolean(activeTanggal && iso === activeTanggal),
    });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    walk.setDate(walk.getDate() + 1);
  }

  if (currentWeek.length > 0) weeks.push(currentWeek);

  return { label, weeks };
}

/**
 * Teks label status satu hari untuk aria-label/tooltip.
 * @param {object} day
 * @returns {string}
 */
export function getScheduleDayLabel(day) {
  if (!day) return '';
  if (day.kind === 'overdue') return 'Peminjaman terlambat dikembalikan';
  if (day.kind === 'booked') return 'Ada peminjaman aktif';
  if (day.kind === 'buffer') return 'Masa persiapan atau pengecekan';
  return 'Tidak ada peminjaman';
}

/**
 * Ringkasan teks rentang filter untuk panel status.
 * @param {string|null} pickStart
 * @param {string|null} pickEnd
 * @returns {string}
 */
export function getFilterRangeText(pickStart, pickEnd) {
  if (!pickStart) return '';
  if (pickEnd && pickEnd !== pickStart) {
    return `${formatTanggal(pickStart)} - ${formatTanggal(pickEnd)}`;
  }
  return formatTanggal(pickStart);
}
