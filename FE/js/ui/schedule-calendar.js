/**
 * schedule-calendar.js — Kalender jadwal peminjaman (mode lihat).
 *
 * Berbeda dari RangeCalendar (form pengajuan):
 *  - Dipakai di halaman detail barang untuk MELIHAT jadwal peminjaman berjalan.
 *  - Dapat tampil sebagai kalender inline di halaman detail atau popup.
 *  - Hari tidak bisa dinonaktifkan; kalender menandai hari "dipinjam" /
 *    "persiapan dan pengecekan" / "terlambat dikembalikan".
 *  - Tata letak dua panel (responsif): kiri kalender, kanan daftar/detail jadwal.
 *  - Rentang tanggal berfungsi sebagai FILTER daftar; klik jadwal membuka detail.
 *  - Hover hari menampilkan tooltip ringkas (tanpa mengubah panel kanan).
 */

import { html, raw } from './html.js';
import { renderIcon } from './icons.js';
import { buttonClass, badgeClass, iconButtonClass, cn } from './classes.js';
import { formatTanggal, formatTanggalPendek, isoToDate } from '../lib/format.js';
import { STATUS_PEMINJAMAN, STATUS_PEMINJAMAN_VARIANT, getStatusLabel } from '../lib/constants.js';
import {
  NAMA_HARI,
  buildScheduleMonthModel,
  filterBookings,
  getBookingsForDay,
  getMonthFromIso,
  getOverdueBookings,
  getScheduleDayLabel,
  getFilterRangeText,
  getUnitOccupancy,
} from '../lib/schedule-calendar-model.js';

/* -------------------------------------------------------------------------- */
/*                                  STATE                                     */
/* -------------------------------------------------------------------------- */

/**
 * Inisialisasi state komponen kalender jadwal.
 * Bulan awal: bulan hari ini bila ada peminjaman terlambat, selain itu bulan
 * peminjaman terdekat yang belum selesai.
 *
 * @param {{ bookings?: Array<object>, today?: string }} [params]
 * @returns {{ bulanTampil: {year:number, month:number}, pickStart: string|null,
 *   pickEnd: string|null, focusBookingId: string|null, statusFilter: string }}
 */
export function initScheduleState({ bookings = [], today = '' } = {}) {
  const list = Array.isArray(bookings) ? bookings : [];
  let base = today;

  const overdue = today ? getOverdueBookings(list, today) : [];
  if (overdue.length === 0) {
    const upcoming = list.find((b) => String(b.endDate || '') >= today) || list[list.length - 1];
    base = (upcoming && upcoming.startDate) || today;
  }

  const d = isoToDate(base) || new Date();
  return {
    bulanTampil: { year: d.getFullYear(), month: d.getMonth() + 1 },
    pickStart: null,
    pickEnd: null,
    focusBookingId: null,
    statusFilter: 'semua',
  };
}

/** Kelompok status untuk chip filter cepat. */
const STATUS_FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'dipinjam', label: 'Dipinjam' },
  { key: 'terlambat', label: 'Terlambat' },
];

function matchesStatusFilter(booking, filter) {
  if (filter === 'terlambat') return booking.status === STATUS_PEMINJAMAN.TERLAMBAT;
  if (filter === 'dipinjam') {
    return (
      booking.status === STATUS_PEMINJAMAN.DIPINJAM ||
      booking.status === STATUS_PEMINJAMAN.MENUNGGU_KONFIRMASI_PENGEMBALIAN
    );
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/*                                RENDER: UI                                  */
/* -------------------------------------------------------------------------- */

/**
 * Tombol pemicu popup (ikon kalender + teks), dengan badge jumlah terlambat.
 * @param {{ id?: string, overdueCount?: number }} [props]
 * @returns {import('./html.js').SafeHtml}
 */
export function renderScheduleCalendarButton({ id = 'btn-lihat-jadwal', overdueCount = 0 } = {}) {
  const jumlahTerlambat = Number(overdueCount) || 0;

  return html`
    <button
      type="button"
      id="${id}"
      data-action="open-schedule"
      aria-haspopup="dialog"
      aria-expanded="false"
      class="${buttonClass({ variant: 'outline', size: 'sm' })} relative gap-1.5 rounded-xl"
    >
      ${renderIcon('CalendarDays', 'h-4 w-4')}
      <span>Lihat Jadwal</span>
      ${jumlahTerlambat > 0
        ? html`
            <span
              class="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white"
              aria-label="${jumlahTerlambat} peminjaman terlambat"
            >
              ${jumlahTerlambat}
            </span>
          `
        : ''}
    </button>
  `;
}

function renderLegend() {
  return html`
    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-zinc-600">
      <span class="flex items-center gap-1.5">
        <span class="inline-block h-2.5 w-2.5 rounded-full border border-zinc-300 bg-white" aria-hidden="true"></span>
        <span>Kosong</span>
      </span>
      <span class="flex items-center gap-1.5">
        <span class="inline-block h-2.5 w-2.5 rounded-full bg-day-booked" aria-hidden="true"></span>
        <span>Dipinjam</span>
      </span>
      <span class="flex items-center gap-1.5">
        <span class="sc-day-overdue inline-block h-2.5 w-2.5 rounded-full bg-day-overdue" aria-hidden="true"></span>
        <span>Terlambat</span>
      </span>
      <span class="flex items-center gap-1.5">
        <span class="inline-block h-2.5 w-2.5 rounded-full bg-day-buffer" aria-hidden="true"></span>
        <span>Persiapan &amp; Pengecekan</span>
      </span>
    </div>
  `;
}

/**
 * Bar ringkas okupansi unit hari ini.
 * @param {{ dipakai:number, total:number, tersedia:number, terlambat:number }} o
 * @returns {import('./html.js').SafeHtml|string}
 */
function renderOccupancyBar(o) {
  if (!o || o.total <= 0) return '';
  const pct = Math.min(100, Math.round((o.dipakai / o.total) * 100));

  return html`
    <div>
      <div class="flex items-center text-[11px]">
        <span class="text-zinc-600">
          <span class="font-semibold text-zinc-900">${o.dipakai}</span> dari ${o.total} unit sedang dipinjam
        </span>
      </div>
      <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
        <div class="h-full rounded-full bg-primary" style="width:${pct}%"></div>
      </div>
    </div>
  `;
}

/**
 * Peringatan peminjaman terlambat; tiap item dapat diklik menuju detail jadwal.
 * @param {Array<{ booking: object, hariTerlambat: number, jatuhTempo: string }>} overdueList
 * @returns {import('./html.js').SafeHtml|string}
 */
function renderOverdueAlert(overdueList) {
  if (!overdueList || overdueList.length === 0) return '';
  const totalUnit = overdueList.reduce((sum, o) => sum + (Number(o.booking.jumlahPinjam) || 1), 0);

  return html`
    <div class="rounded-xl border border-red-200 bg-red-50 p-2.5">
      <div class="flex items-center gap-2">
        <span class="shrink-0 text-red-600">${renderIcon('AlertTriangle', 'h-4 w-4')}</span>
        <p class="text-[11px] font-semibold text-red-800">
          ${overdueList.length} peminjaman (${totalUnit} unit) terlambat dikembalikan
        </p>
      </div>
      <ul class="mt-1.5 flex flex-col gap-1" role="list">
        ${overdueList.map(
          (o) => html`
            <li>
              <button
                type="button"
                data-action="sc-item"
                data-booking-id="${o.booking.id}"
                class="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-red-100"
              >
                <span class="min-w-0 flex-1 truncate text-[11px] text-red-700">
                  ${o.booking.keperluan} • ${o.booking.namaOrganisasi}
                </span>
                <span class="shrink-0 text-[11px] font-semibold text-red-700">${o.hariTerlambat} hari</span>
              </button>
            </li>
          `
        )}
      </ul>
    </div>
  `;
}

function renderDay(day, compact = false) {
  if (!day.inMonth) {
    if (compact) {
      return html`
        <div role="gridcell" aria-label="${formatTanggal(day.iso)}" class="h-9 w-full">
          <span class="flex h-full w-full items-center justify-center text-[10px] text-zinc-400">
            ${day.day}
          </span>
        </div>
      `;
    }
    return html`<div role="gridcell" aria-hidden="true" class="aspect-square w-full"></div>`;
  }

  const isEdge = day.isPickStart || day.isPickEnd;
  let bgClass = 'text-zinc-700 hover:bg-zinc-100';
  let overduePattern = '';
  if (day.kind === 'overdue') {
    bgClass = 'bg-day-overdue text-day-overdue-foreground';
    overduePattern = compact ? '' : 'sc-day-overdue';
  } else if (day.kind === 'booked') {
    bgClass = 'bg-day-booked text-day-booked-foreground';
  } else if (day.kind === 'buffer') {
    bgClass = 'bg-day-buffer-soft text-day-buffer-foreground';
  }
  const todayIsFree = day.isToday && day.kind === 'free';
  if (todayIsFree) {
    bgClass = 'bg-primary text-primary-foreground font-bold';
  }

  // Band hanya untuk rentang filter pada hari kosong; fokus jadwal memakai ring
  // agar tidak menimpa warna hari (booked/buffer/terlambat).
  const inBand = day.inPickRange && !isEdge;
  const focusRing = day.inFocusRange && !isEdge;
  const ring = isEdge || focusRing || (day.isToday && !todayIsFree);
  const ariaLabel = `${formatTanggal(day.iso)}: ${getScheduleDayLabel(day)}`;

  return html`
    <div
      role="gridcell"
      aria-selected="${isEdge ? 'true' : 'false'}"
      class="${compact ? 'relative flex h-9 w-full items-center justify-center' : 'relative aspect-square w-full'}"
    >
      ${inBand
        ? html`<div aria-hidden="true" class="pd-cal-range-band pointer-events-none absolute inset-0"></div>`
        : ''}
      <button
        type="button"
        data-action="sc-day"
        data-date="${day.iso}"
        aria-label="${ariaLabel}"
        class="${cn(
          `relative flex items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${compact ? 'h-5 w-5 text-[11px]' : 'h-full w-full text-[13px]'}`,
          bgClass,
          overduePattern,
          ring ? 'ring-2 ring-primary ring-offset-1' : ''
        )}"
      >
        ${day.day}
      </button>
    </div>
  `;
}

function renderStatusChips(active) {
  return html`
    <div class="flex shrink-0 items-center gap-1" role="group" aria-label="Saring berdasarkan status">
      ${STATUS_FILTERS.map(
        (it) => html`
          <button
            type="button"
            data-action="sc-status"
            data-status="${it.key}"
            aria-pressed="${active === it.key ? 'true' : 'false'}"
            class="${cn(
              'inline-flex h-6 items-center rounded-full px-2 text-[10px] font-medium transition-colors',
              active === it.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
            )}"
          >
            ${it.label}
          </button>
        `
      )}
    </div>
  `;
}

function renderScheduleListItem(booking) {
  const variant = STATUS_PEMINJAMAN_VARIANT[booking.status] || 'default';
  const statusLabel = getStatusLabel(booking.status, 'peminjaman');
  const start = formatTanggalPendek(booking.startDate);

  return html`
    <li>
      <button
        type="button"
        data-action="sc-item"
        data-booking-id="${booking.id}"
        class="flex w-full items-center gap-2.5 rounded-xl border border-zinc-200 bg-white p-3 text-left transition-colors hover:border-zinc-300 hover:bg-zinc-50/60"
      >
        <span class="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-center">
          <span class="text-xs font-bold leading-none text-blue-700">${start.hari}</span>
          <span class="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-blue-600">${start.bulan}</span>
        </span>

        <span class="min-w-0 flex-1">
          <span class="block truncate text-xs font-semibold text-zinc-900">${booking.keperluan}</span>
          <span class="mt-0.5 block truncate text-[10px] text-zinc-500">${booking.rentangText}</span>
          <span class="mt-0.5 block truncate text-[10px] text-zinc-500">
            ${booking.jumlahPinjam} unit • ${booking.namaOrganisasi}
          </span>
        </span>

        <span class="${badgeClass(variant)} shrink-0">${statusLabel}</span>
      </button>
    </li>
  `;
}

/**
 * Detail satu peminjaman (state panel kanan saat sebuah jadwal dipilih).
 * @param {object} booking
 * @param {string} today
 * @returns {import('./html.js').SafeHtml}
 */
function renderBookingDetail(booking, today) {
  const variant = STATUS_PEMINJAMAN_VARIANT[booking.status] || 'default';
  const overdueInfo = getOverdueBookings([booking], today)[0] || null;

  return html`
    <div class="rounded-xl border border-zinc-200 p-4">
      <div class="flex items-start justify-between gap-2">
        <h3 class="min-w-0 flex-1 text-sm font-semibold text-zinc-900">${booking.keperluan}</h3>
        <span class="${badgeClass(variant)} shrink-0">${getStatusLabel(booking.status, 'peminjaman')}</span>
      </div>

      <dl class="mt-3 flex flex-col gap-2 text-xs">
        <div class="flex items-center justify-between gap-3">
          <dt class="shrink-0 text-zinc-500">Peminjam</dt>
          <dd class="min-w-0 truncate text-right font-medium text-zinc-800">${booking.namaOrganisasi}</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="shrink-0 text-zinc-500">Jumlah</dt>
          <dd class="text-right font-medium text-zinc-800">${booking.jumlahPinjam} unit</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="shrink-0 text-zinc-500">Tanggal pakai</dt>
          <dd class="text-right font-medium text-zinc-800">${booking.rentangText}</dd>
        </div>
      </dl>

      ${overdueInfo
        ? html`
            <div class="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-700">
              <span class="mt-0.5 shrink-0">${renderIcon('AlertTriangle', 'h-3.5 w-3.5')}</span>
              <span>
                Terlambat <span class="font-semibold">${overdueInfo.hariTerlambat} hari</span>. Jatuh tempo
                ${formatTanggal(overdueInfo.jatuhTempo)}.
              </span>
            </div>
          `
        : ''}
    </div>
  `;
}

function renderListPane({ listItems, hasRange, rangeText, statusFilter }) {
  const title = hasRange ? `Jadwal ${rangeText}` : 'Semua Jadwal';

  return html`
    <div class="flex flex-col">
      <div class="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3">
        <h3 class="min-w-0 truncate text-xs font-semibold text-zinc-900">
          ${title} <span class="font-normal text-zinc-400">(${listItems.length})</span>
        </h3>
        ${renderStatusChips(statusFilter)}
      </div>
      <div class="px-4 py-3">
        ${listItems.length === 0
          ? html`
              <p class="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 p-4 text-center text-xs text-zinc-500">
                Tidak ada jadwal yang cocok dengan filter ini.
              </p>
            `
          : html`<ul class="flex flex-col gap-2" role="list">${listItems.map((b) => renderScheduleListItem(b))}</ul>`}
      </div>
    </div>
  `;
}

function renderDetailPane({ focusBooking, today }) {
  return html`
    <div class="px-4 py-3">
      <button
        type="button"
        data-action="sc-back"
        class="mb-3 inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
      >
        ${renderIcon('ArrowLeft', 'h-3.5 w-3.5')}
        <span>Kembali ke daftar</span>
      </button>
      ${renderBookingDetail(focusBooking, today)}
    </div>
  `;
}

/**
 * Render isi popup: header + status strip + panel kiri (kalender) & kanan (jadwal).
 *
 * @param {object} state
 * @param {{ namaBarang?: string, totalBarang?: number, bookings?: Array<object>, today?: string }} ctx
 * @returns {import('./html.js').SafeHtml}
 */
export function renderScheduleCalendarBody(state, ctx = {}) {
  const bookings = Array.isArray(ctx.bookings) ? ctx.bookings : [];
  const today = ctx.today || '';
  const namaBarang = ctx.namaBarang || 'Barang ini';
  const totalBarang = Number(ctx.totalBarang) || 0;

  const { year, month } = state.bulanTampil;
  const model = buildScheduleMonthModel({
    year,
    month,
    today,
    bookings,
    pickStart: state.pickStart,
    pickEnd: state.pickEnd,
    focusBookingId: state.focusBookingId,
  });

  const occupancy = getUnitOccupancy(bookings, today, totalBarang);
  const overdueList = getOverdueBookings(bookings, today);

  const hasRange = Boolean(state.pickStart);
  const rangeText = getFilterRangeText(state.pickStart, state.pickEnd);
  const focusBooking =
    state.focusBookingId != null
      ? bookings.find((b) => String(b.id) === String(state.focusBookingId)) || null
      : null;

  const listItems = filterBookings(bookings, state.pickStart, state.pickEnd, today).filter((b) =>
    matchesStatusFilter(b, state.statusFilter)
  );

  const canReset = hasRange || focusBooking != null;

  return html`
    <!-- Header -->
    <div class="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-zinc-100 bg-white p-4">
      <div class="min-w-0">
        <h2 id="schedule-calendar-title" class="text-sm font-semibold text-zinc-900">Jadwal Peminjaman</h2>
        <p class="mt-0.5 truncate text-xs text-zinc-500">${namaBarang} • ${totalBarang} unit</p>
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <button
          type="button"
          data-action="sc-today"
          class="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 sm:px-2.5"
        >
          ${renderIcon('CalendarDays', 'h-3.5 w-3.5')}
          <span class="hidden sm:inline">Hari ini</span>
        </button>
        <button type="button" data-action="sc-close" class="${iconButtonClass()}" aria-label="Tutup">
          ${renderIcon('X', 'h-4 w-4')}
        </button>
      </div>
    </div>

    <!-- Status strip: okupansi + peringatan terlambat -->
    ${occupancy.total > 0 || overdueList.length > 0
      ? html`
          <div class="flex flex-col gap-2 border-b border-zinc-100 bg-zinc-50/40 px-4 py-3">
            ${renderOccupancyBar(occupancy)}
            ${renderOverdueAlert(overdueList)}
          </div>
        `
      : ''}

    <!-- Body: panel kiri (kalender) + kanan (jadwal) -->
    <div class="grid grid-cols-1 sm:grid-cols-[300px_minmax(0,1fr)]">
      <!-- Kalender -->
      <section class="border-b border-zinc-100 p-4 sm:border-b-0 sm:border-r">
        <div class="mb-3 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1">
            <button type="button" data-action="sc-prev" class="${iconButtonClass()}" aria-label="Bulan sebelumnya">
              ${renderIcon('ChevronLeft', 'h-4 w-4')}
            </button>
            <span class="min-w-[104px] text-center text-sm font-semibold text-zinc-900">${model.label}</span>
            <button type="button" data-action="sc-next" class="${iconButtonClass()}" aria-label="Bulan berikutnya">
              ${renderIcon('ChevronRight', 'h-4 w-4')}
            </button>
          </div>
          <button
            type="button"
            data-action="sc-reset"
            ${!canReset ? raw('disabled') : ''}
            aria-label="Atur ulang filter"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40"
          >
            ${renderIcon('RefreshCw', 'h-4 w-4')}
          </button>
        </div>

        <div
          class="mx-auto flex w-full max-w-[320px] flex-col gap-y-1"
          role="grid"
          aria-labelledby="schedule-calendar-title"
        >
          <div class="grid grid-cols-7 text-center" role="row">
            ${NAMA_HARI.map(
              (h) => html`
                <span role="columnheader" class="py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  ${h}
                </span>
              `
            )}
          </div>
          ${model.weeks.map(
            (week) => html`
              <div class="grid grid-cols-7 text-center" role="row">
                ${week.map((day) => renderDay(day))}
              </div>
            `
          )}
        </div>

        ${renderLegend()}
      </section>

      <!-- Panel jadwal -->
      <section class="min-w-0">
        ${focusBooking
          ? renderDetailPane({ focusBooking, today })
          : renderListPane({ listItems, hasRange, rangeText, statusFilter: state.statusFilter })}
      </section>
    </div>
  `;
}

/**
 * Render kalender dan daftar jadwal versi ringkas untuk halaman detail barang.
 * @param {object} state
 * @param {{ bookings?: Array<object>, today?: string }} ctx
 * @returns {import('./html.js').SafeHtml}
 */
export function renderInlineScheduleCalendar(state, ctx = {}) {
  const bookings = Array.isArray(ctx.bookings) ? ctx.bookings : [];
  const today = ctx.today || '';
  const { year, month } = state.bulanTampil;
  const model = buildScheduleMonthModel({
    year,
    month,
    today,
    bookings,
    pickStart: state.pickStart,
    pickEnd: state.pickEnd,
    focusBookingId: state.focusBookingId,
  });
  const overdueList = getOverdueBookings(bookings, today);
  const overdueUnits = overdueList.reduce(
    (sum, overdue) => sum + (Number(overdue.booking.jumlahPinjam) || 1),
    0
  );
  const hasRange = Boolean(state.pickStart);
  const rangeText = getFilterRangeText(state.pickStart, state.pickEnd);
  const focusBooking =
    state.focusBookingId != null
      ? bookings.find((booking) => String(booking.id) === String(state.focusBookingId)) || null
      : null;
  const listItems = filterBookings(bookings, state.pickStart, state.pickEnd, today).filter((booking) =>
    matchesStatusFilter(booking, state.statusFilter)
  );

  return html`
    ${overdueList.length > 0
      ? html`
          <div role="alert" class="mb-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800">
            <div class="flex items-center gap-2">
              <span class="shrink-0 text-red-600">${renderIcon('AlertTriangle', 'h-4 w-4')}</span>
              <p class="text-xs font-semibold">${overdueList.length} Peminjaman Terlambat</p>
            </div>
            <p class="ml-6 mt-1 text-[10px] leading-3 text-red-700">
              ${overdueUnits} Unit Barang terlambat dikembalikan
            </p>
          </div>
        `
      : ''}

    <section class="rounded-xl border border-zinc-100 bg-white p-2.5">
      <div class="mb-1 flex items-center justify-between gap-2">
        <div class="flex items-center gap-1">
          <span class="text-xs font-semibold text-zinc-900">${model.label}</span>
          ${renderIcon('ChevronDown', 'h-3 w-3 text-zinc-400')}
        </div>
        <div class="flex items-center">
          <button type="button" data-action="sc-prev" class="${iconButtonClass('h-6 w-6')}" aria-label="Bulan sebelumnya">
            ${renderIcon('ChevronLeft', 'h-3 w-3')}
          </button>
          <button type="button" data-action="sc-next" class="${iconButtonClass('h-6 w-6')}" aria-label="Bulan berikutnya">
            ${renderIcon('ChevronRight', 'h-3 w-3')}
          </button>
        </div>
      </div>
      <div class="flex flex-col gap-y-1" role="grid" aria-label="Kalender jadwal peminjaman">
        <div class="grid grid-cols-7 text-center" role="row">
          ${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(
            (day) => html`<span role="columnheader" class="py-0.5 text-[10px] font-medium text-zinc-500">${day}</span>`
          )}
        </div>
        ${model.weeks.map(
          (week) => html`
            <div class="grid grid-cols-7 text-center" role="row">
              ${week.map((day) => renderDay(day, true))}
            </div>
          `
        )}
      </div>
      <div class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-zinc-600">
        <span class="flex items-center gap-1">
          <span class="h-2.5 w-2.5 rounded-full bg-day-buffer" aria-hidden="true"></span>
          Persiapan &amp; Pengecekan
        </span>
        <span class="flex items-center gap-1">
          <span class="h-2.5 w-2.5 rounded-full bg-day-booked" aria-hidden="true"></span>
          Dipinjam
        </span>
        <span class="flex items-center gap-1">
          <span class="h-2.5 w-2.5 rounded-full bg-day-overdue" aria-hidden="true"></span>
          Terlambat
        </span>
      </div>
    </section>

    <section class="mt-3 overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div class="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
        <h3 class="text-xs font-semibold text-zinc-900">
          ${hasRange ? `Jadwal ${rangeText}` : 'Semua Jadwal'}
        </h3>
        ${renderStatusChips(state.statusFilter)}
      </div>
      ${focusBooking
        ? renderDetailPane({ focusBooking, today })
        : listItems.length === 0
          ? html`
              <p class="border-t border-zinc-100 px-2.5 py-4 text-center text-[11px] text-zinc-500">
                Tidak ada jadwal yang cocok dengan filter ini.
              </p>
            `
          : html`
              <ul class="flex flex-col gap-2 border-t border-zinc-100 p-2.5" role="list">
                ${listItems.map((booking) => renderScheduleListItem(booking))}
              </ul>
            `}
    </section>
  `;
}

/**
 * Render elemen <dialog> popup beserta isinya (dirender inline, tersembunyi
 * sampai showModal() dipanggil).
 *
 * @param {{ id?: string, namaBarang?: string, totalBarang?: number,
 *   bookings?: Array<object>, today?: string }} [props]
 * @returns {import('./html.js').SafeHtml}
 */
export function renderScheduleCalendarDialog({
  id = 'schedule-calendar-dialog',
  namaBarang = '',
  totalBarang = 0,
  bookings = [],
  today = '',
} = {}) {
  const initialState = initScheduleState({ bookings, today });
  const body = renderScheduleCalendarBody(initialState, { namaBarang, totalBarang, bookings, today });

  return html`
    <dialog
      id="${id}"
      data-schedule-dialog
      aria-labelledby="schedule-calendar-title"
      class="fixed top-1/2 left-1/2 z-50 m-0 max-h-[92dvh] w-[94vw] max-w-[420px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm sm:max-w-[760px]"
    >
      <div data-schedule-content class="flex flex-col">${body}</div>
      <div
        data-schedule-tooltip
        role="tooltip"
        hidden
        class="pointer-events-none fixed z-20 w-max max-w-[240px] rounded-xl border border-zinc-200 bg-white p-3 shadow-lg"
      ></div>
    </dialog>
  `;
}

/* -------------------------------------------------------------------------- */
/*                              KOMPONEN UI                                   */
/* -------------------------------------------------------------------------- */

export class ScheduleCalendar {
  /**
   * @param {HTMLElement} root Elemen induk yang berisi dialog atau kalender inline.
   * @param {{ namaBarang?: string, totalBarang?: number, bookings?: Array<object>, today?: string }} [options]
   */
  constructor(root, options = {}) {
    this.root = root;
    this.ctx = {
      namaBarang: options.namaBarang || '',
      totalBarang: Number(options.totalBarang) || 0,
      bookings: Array.isArray(options.bookings) ? options.bookings : [],
      today: options.today || '',
    };

    this.dialog = null;
    this.inline = null;
    this.content = null;
    this.trigger = null;
    this.tooltip = null;
    this.ownsTooltip = false;
    this.state = initScheduleState({ bookings: this.ctx.bookings, today: this.ctx.today });

    this.boundHandleClick = this.handleClick.bind(this);
    this.boundHandleKeyDown = this.handleKeyDown.bind(this);
    this.boundHandlePointerOver = this.handlePointerOver.bind(this);
    this.boundHandlePointerLeave = this.handlePointerLeave.bind(this);
    this.boundHideTooltip = this.hideTooltip.bind(this);
  }

  mount() {
    this.dialog = this.root.querySelector('[data-schedule-dialog]');
    this.inline = this.root.querySelector('[data-schedule-inline]');
    this.content = this.dialog
      ? this.dialog.querySelector('[data-schedule-content]')
      : this.inline;
    this.tooltip = this.dialog?.querySelector('[data-schedule-tooltip]') || null;
    if (!this.tooltip && this.inline) {
      this.tooltip = document.createElement('div');
      this.tooltip.dataset.scheduleTooltip = '';
      this.tooltip.setAttribute('role', 'tooltip');
      this.tooltip.hidden = true;
      this.tooltip.className =
        'pointer-events-none fixed z-[100] w-max max-w-[240px] rounded-xl border border-zinc-200 bg-white p-3 shadow-lg';
      document.body.append(this.tooltip);
      this.ownsTooltip = true;
    }
    this.trigger = this.root.querySelector('[data-action="open-schedule"]');
    if ((!this.dialog && !this.inline) || !this.content) return;

    this.root.addEventListener('click', this.boundHandleClick);
    this.dialog?.addEventListener('keydown', this.boundHandleKeyDown);
    this.content.addEventListener('mouseover', this.boundHandlePointerOver);
    this.content.addEventListener('mouseleave', this.boundHandlePointerLeave);
    this.dialog?.addEventListener('scroll', this.boundHideTooltip, { passive: true });
    if (this.inline) {
      window.addEventListener('scroll', this.boundHideTooltip, { passive: true, capture: true });
      window.addEventListener('resize', this.boundHideTooltip, { passive: true });
    }

    this.render();
  }

  unmount() {
    this.root.removeEventListener('click', this.boundHandleClick);
    this.dialog?.removeEventListener('keydown', this.boundHandleKeyDown);
    this.content?.removeEventListener('mouseover', this.boundHandlePointerOver);
    this.content?.removeEventListener('mouseleave', this.boundHandlePointerLeave);
    this.dialog?.removeEventListener('scroll', this.boundHideTooltip);
    if (this.inline) {
      window.removeEventListener('scroll', this.boundHideTooltip, true);
      window.removeEventListener('resize', this.boundHideTooltip);
    }
    if (this.ownsTooltip) this.tooltip?.remove();
  }

  render() {
    if (!this.content) return;
    this.hideTooltip();
    this.content.innerHTML = (
      this.inline
        ? renderInlineScheduleCalendar(this.state, this.ctx)
        : renderScheduleCalendarBody(this.state, this.ctx)
    ).toString();
  }

  open() {
    if (!this.dialog) return;
    if (typeof this.dialog.showModal === 'function' && !this.dialog.open) {
      this.dialog.showModal();
    } else {
      this.dialog.setAttribute('open', '');
    }
    this.trigger?.setAttribute('aria-expanded', 'true');
    this.render();
  }

  close() {
    if (!this.dialog) return;
    this.hideTooltip();
    if (typeof this.dialog.close === 'function' && this.dialog.open) {
      this.dialog.close();
    } else {
      this.dialog.removeAttribute('open');
    }
    this.trigger?.setAttribute('aria-expanded', 'false');
    this.trigger?.focus?.();
  }

  bulanPindah(delta) {
    let { year, month } = this.state.bulanTampil;
    month += delta;
    if (month < 1) {
      month = 12;
      year -= 1;
    } else if (month > 12) {
      month = 1;
      year += 1;
    }
    this.state = { ...this.state, bulanTampil: { year, month } };
    this.render();
  }

  keHariIni() {
    const d = isoToDate(this.ctx.today) || new Date();
    this.state = { ...this.state, bulanTampil: { year: d.getFullYear(), month: d.getMonth() + 1 } };
    this.render();
  }

  /**
   * Klik tanggal: seleksi satu hari, lalu perluas ke rentang pada klik kedua.
   * Klik pada hari yang sama akan membatalkan seleksi.
   */
  pilihTanggal(iso) {
    if (!iso) return;
    const { pickStart, pickEnd } = this.state;
    const isSingle = Boolean(pickStart && pickEnd && pickStart === pickEnd);
    let next;

    if (!pickStart) {
      next = { pickStart: iso, pickEnd: iso };
    } else if (isSingle && iso === pickStart) {
      next = { pickStart: null, pickEnd: null };
    } else if (isSingle && iso > pickStart) {
      next = { pickStart, pickEnd: iso };
    } else {
      next = { pickStart: iso, pickEnd: iso };
    }

    this.state = { ...this.state, ...next, focusBookingId: null };
    this.render();
  }

  fokusJadwal(id) {
    if (id == null) return;
    const booking = this.ctx.bookings.find((b) => String(b.id) === String(id));
    if (!booking) return;

    const target = getMonthFromIso(booking.startDate) || this.state.bulanTampil;
    this.state = {
      ...this.state,
      focusBookingId: String(id),
      bulanTampil: target,
      pickStart: null,
      pickEnd: null,
    };
    this.render();
  }

  kembaliKeDaftar() {
    this.state = { ...this.state, focusBookingId: null };
    this.render();
  }

  setStatusFilter(status) {
    if (!STATUS_FILTERS.some((s) => s.key === status)) return;
    this.state = { ...this.state, statusFilter: status, focusBookingId: null };
    this.render();
  }

  reset() {
    this.state = { ...this.state, pickStart: null, pickEnd: null, focusBookingId: null };
    this.render();
  }

  handleClick(e) {
    const triggerBtn = e.target.closest('[data-action="open-schedule"]');
    if (triggerBtn) {
      this.open();
      return;
    }

    const surface = this.dialog || this.inline;
    if (!surface || !surface.contains(e.target)) return;

    if (e.target === this.dialog) {
      this.close();
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    if (action === 'sc-close') this.close();
    else if (action === 'sc-prev') this.bulanPindah(-1);
    else if (action === 'sc-next') this.bulanPindah(1);
    else if (action === 'sc-today') this.keHariIni();
    else if (action === 'sc-reset') this.reset();
    else if (action === 'sc-back') this.kembaliKeDaftar();
    else if (action === 'sc-status') this.setStatusFilter(btn.getAttribute('data-status'));
    else if (action === 'sc-day') this.pilihTanggal(btn.getAttribute('data-date'));
    else if (action === 'sc-item') this.fokusJadwal(btn.getAttribute('data-booking-id'));
  }

  handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    }
  }

  handlePointerOver(e) {
    const dayBtn = e.target.closest('[data-action="sc-day"]');
    if (!dayBtn || !this.content.contains(dayBtn)) {
      this.hideTooltip();
      return;
    }

    const iso = dayBtn.getAttribute('data-date');
    if (!iso) return;
    this.showTooltip(dayBtn, iso);
  }

  handlePointerLeave() {
    this.hideTooltip();
  }

  /**
   * Tampilkan tooltip ringkas jadwal untuk sebuah hari.
   * @param {HTMLElement} anchor Tombol hari yang di-hover.
   * @param {string} iso
   */
  showTooltip(anchor, iso) {
    if (!this.tooltip) return;

    const dayBookings = getBookingsForDay(iso, this.ctx.bookings, this.ctx.today);
    this.tooltip.innerHTML = renderTooltipContent(iso, dayBookings).toString();
    this.tooltip.hidden = false;
    this.tooltip.style.left = '0px';
    this.tooltip.style.top = '0px';
    this.positionTooltip(anchor);
  }

  /**
   * Posisikan tooltip di dekat tombol hari, tetap di dalam batas dialog.
   * Dialog memakai transform sehingga menjadi containing block untuk elemen fixed;
   * posisi dihitung relatif terhadap kotak dialog agar tidak terpotong.
   * @param {HTMLElement} anchor
   */
  positionTooltip(anchor) {
    if (!this.tooltip || this.tooltip.hidden) return;

    const margin = 8;
    const anchorRect = anchor.getBoundingClientRect();
    const tooltipRect = this.tooltip.getBoundingClientRect();
    if (this.dialog) {
      const dialogRect = this.dialog.getBoundingClientRect();
      let left = anchorRect.left - dialogRect.left + anchorRect.width / 2 - tooltipRect.width / 2;
      left = Math.max(margin, Math.min(left, dialogRect.width - tooltipRect.width - margin));
      let top = anchorRect.top - dialogRect.top - tooltipRect.height - margin;
      if (top < margin) top = anchorRect.bottom - dialogRect.top + margin;
      top = Math.max(margin, Math.min(top, dialogRect.height - tooltipRect.height - margin));
      this.tooltip.style.left = `${Math.round(left)}px`;
      this.tooltip.style.top = `${Math.round(top)}px`;
      return;
    }

    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    let left = anchorRect.left + anchorRect.width / 2 - tooltipRect.width / 2;
    left = Math.max(margin, Math.min(left, viewportWidth - tooltipRect.width - margin));
    let top = anchorRect.top - tooltipRect.height - margin;
    if (top < margin) top = anchorRect.bottom + margin;
    top = Math.max(margin, Math.min(top, viewportHeight - tooltipRect.height - margin));
    this.tooltip.style.left = `${Math.round(left)}px`;
    this.tooltip.style.top = `${Math.round(top)}px`;
  }

  hideTooltip() {
    if (!this.tooltip || this.tooltip.hidden) return;
    this.tooltip.hidden = true;
    this.tooltip.innerHTML = '';
  }
}

/**
 * Isi tooltip ringkas saat sebuah hari di-hover.
 * @param {string} iso
 * @param {Array<object>} dayBookings
 * @returns {import('./html.js').SafeHtml}
 */
function renderTooltipContent(iso, dayBookings) {
  const heading = formatTanggal(iso);

  if (!dayBookings || dayBookings.length === 0) {
    return html`
      <p class="text-[11px] font-semibold text-zinc-700">${heading}</p>
      <p class="mt-0.5 text-[11px] text-zinc-500">Tidak ada peminjaman.</p>
    `;
  }

  return html`
    <p class="text-[11px] font-semibold text-zinc-700">${heading}</p>
    <ul class="mt-1 flex flex-col gap-1" role="list">
      ${dayBookings.map(
        (b) => html`
          <li class="text-[11px] leading-snug text-zinc-600">
            <span class="font-medium text-zinc-800">${b.keperluan}</span>
            <span> • ${b.jumlahPinjam} unit • ${b.namaOrganisasi}</span>
            <span class="text-zinc-500"> (${getStatusLabel(b.status, 'peminjaman')})</span>
          </li>
        `
      )}
    </ul>
  `;
}

/**
 * Pasang komponen ScheduleCalendar pada container yang sudah dirender.
 *
 * @param {HTMLElement} container
 * @param {{ namaBarang?: string, totalBarang?: number, bookings?: Array<object>, today?: string }} options
 * @returns {ScheduleCalendar|null}
 */
export function mountScheduleCalendar(container, options = {}) {
  if (!container) return null;
  const dialogEl = container.querySelector('[data-schedule-dialog]');
  const inlineEl = container.querySelector('[data-schedule-inline]');
  if (!dialogEl && !inlineEl) return null;
  const calendar = new ScheduleCalendar(container, options);
  calendar.mount();
  return calendar;
}
