/**
 * range-calendar.js — Komponen UI Kalender Rentang PinjemDulu.
 * Mengelola tampilan dan interaksi kalender untuk pemilihan rentang tanggal.
 */

import { html, raw, escapeHtml } from './html.js';
import { renderIcon } from './icons.js';
import { buttonClass, inputClass, iconButtonClass, cn } from './classes.js';
import {
  buildMonthModel,
  getCalendarStatusText,
  NAMA_HARI,
  moveFocusDate,
} from '../lib/calendar-model.js';
import { initCalendarState, reduceCalendarAction } from '../lib/range-calendar-state.js';
import { formatTanggal, isoToDate, dateToISO } from '../lib/format.js';
import { getEarliestStartDate, getMaxEndDate } from '../lib/date-rules.js';

/**
 * Render pemicu kalender (tombol selebar input + ikon kalender di kiri, chevron di kanan, dan tombol hapus tanggal jika terisi).
 *
 * @param {object} props
 * @returns {import('./html.js').SafeHtml}
 */
export function renderRangeCalendarTrigger({
  value = '',
  placeholder = 'Pilih tanggal peminjaman dan pengembalian',
  id = 'calendar-trigger',
  ariaDescribedBy = '',
  hasError = false,
} = {}) {
  const isFilled = Boolean(value && String(value).trim());

  return html`
    <div class="relative w-full">
      <button
        type="button"
        id="${id}"
        data-action="open-calendar"
        aria-haspopup="dialog"
        aria-expanded="false"
        ${ariaDescribedBy ? raw(`aria-describedby="${escapeHtml(ariaDescribedBy)}"`) : ''}
        ${hasError ? raw('aria-invalid="true"') : ''}
        class="${cn(
          inputClass('w-full flex items-center justify-between text-left cursor-pointer pl-10 pr-20 bg-white font-normal hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100'),
          !isFilled ? 'text-zinc-400' : 'text-zinc-900',
          hasError ? 'border-destructive focus-visible:ring-destructive' : ''
        )}"
      >
        <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
          ${renderIcon('CalendarDays', 'h-5 w-5')}
        </span>
        <span class="min-w-0 truncate">${isFilled ? value : placeholder}</span>
        <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
          ${renderIcon('ChevronDown', 'h-4 w-4')}
        </span>
      </button>

      ${isFilled
        ? html`
            <button
              type="button"
              data-action="hapus-tanggal"
              aria-label="Hapus tanggal"
              class="absolute right-9 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-zinc-200"
            >
              ${renderIcon('X', 'h-4 w-4')}
            </button>
          `
        : ''}
    </div>
  `;
}

/**
 * Komponen Kalender Rentang.
 */
export class RangeCalendar {
  constructor(root, options = {}) {
    this.root = root;
    this.options = {
      initialState: {},
      ctx: {
        bookings: [],
        totalBarang: 1,
        today: dateToISO(new Date()),
      },
      getToday: null,
      onTerapkan: () => {},
      onCancel: () => {},
      ...options,
    };

    const today = this.getToday();
    this.state = initCalendarState({
      today,
      ...this.options.initialState,
    });

    this.dialog = null;
    this.triggerEl = null;
    this.boundHandleClick = this.handleClick.bind(this);
    this.boundHandleKeyDown = this.handleKeyDown.bind(this);
  }

  getToday() {
    if (typeof this.options.getToday === 'function') {
      return this.options.getToday();
    }
    return this.options.ctx?.today || dateToISO(new Date());
  }

  /**
   * Inisialisasi DOM dan event listeners.
   */
  mount() {
    this.renderInitialStructure();
    this.dialog = this.root.querySelector('dialog');
    this.root.addEventListener('click', this.boundHandleClick);
    this.dialog.addEventListener('keydown', this.boundHandleKeyDown);
    this.updateUI();
  }

  unmount() {
    this.root.removeEventListener('click', this.boundHandleClick);
    this.dialog?.removeEventListener('keydown', this.boundHandleKeyDown);
  }

  dispatch(action) {
    const today = this.getToday();
    const effectiveCtx = {
      ...this.options.ctx,
      today,
    };

    const res = reduceCalendarAction(this.state, action, effectiveCtx);
    this.state = res.state;

    if (action.type === 'buka') {
      this.dialog.showModal();
    } else if (action.type === 'tutup' || (action.type === 'terapkan' && res.accepted)) {
      this.dialog.close();
      if (this.triggerEl) {
        this.triggerEl.focus?.();
      }
      if (action.type === 'terapkan') {
        this.options.onTerapkan(this.state);
      } else {
        this.options.onCancel();
      }
    }

    this.updateUI();
    return res;
  }

  renderInitialStructure() {
    this.root.innerHTML = html`
      <dialog
        class="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 m-0 z-50 w-[92vw] max-w-[380px] max-h-[90dvh] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
        aria-labelledby="calendar-title"
      >
        <div id="calendar-content" class="flex flex-col">
          <!-- Konten dinamis di sini -->
        </div>
      </dialog>
    `.toString();
  }

  updateUI() {
    const content = this.root.querySelector('#calendar-content');
    if (!content) return;

    const today = this.getToday();
    const effectiveCtx = {
      ...this.options.ctx,
      today,
    };

    const { year, month } = this.state.bulanTampil;
    // Opsi `buildModel` memungkinkan pemanggil menyuntikkan model gabungan
    // (mis. irisan ketersediaan keranjang) tanpa mengubah perilaku form satu barang.
    const model =
      typeof this.options.buildModel === 'function'
        ? this.options.buildModel({
            year,
            month,
            today,
            start: this.state.mulai,
            end: this.state.selesai,
            jumlah: this.state.jumlah,
            ctx: effectiveCtx,
          })
        : buildMonthModel({
            year,
            month,
            today,
            start: this.state.mulai,
            end: this.state.selesai,
            jumlahPinjam: this.state.jumlah,
            totalBarang: effectiveCtx.totalBarang,
            bookings: effectiveCtx.bookings,
          });

    const earliest = getEarliestStartDate(today);
    const maxEnd = this.state.mulai
      ? typeof effectiveCtx.getMaxEndDate === 'function'
        ? effectiveCtx.getMaxEndDate(this.state.mulai)
        : getMaxEndDate(this.state.mulai, effectiveCtx.bookings, {
            totalBarang: effectiveCtx.totalBarang,
            jumlah: this.state.jumlah,
            today,
          })
      : null;

    const statusAria = getCalendarStatusText({
      start: this.state.mulai,
      end: this.state.selesai,
      maxEnd,
      earliest,
    });

    let statusContentHtml = html`${statusAria}`;
    if (this.state.mulai && this.state.selesai) {
      const startDate = isoToDate(this.state.mulai);
      const prepDate = startDate
        ? new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() - 1)
        : null;
      const prepDateText = prepDate ? formatTanggal(dateToISO(prepDate)) : '-';
      statusContentHtml = html`
        <span class="block text-zinc-700">
          Pinjam ${formatTanggal(this.state.mulai)} - ${formatTanggal(this.state.selesai)}.
        </span>
        <span class="mt-0.5 block text-zinc-500">Barang disiapkan ${prepDateText}.</span>
      `;
    }

    const selesaiTerpilih = Boolean(this.state.mulai && this.state.selesai);

    content.innerHTML = html`
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-zinc-100 p-4">
        <h2 id="calendar-title" class="text-sm font-semibold text-zinc-900">
          ${model.label}
        </h2>
        <div class="flex items-center gap-1">
          <button
            type="button"
            data-action="bulan-sebelumnya"
            class="${iconButtonClass()}"
            aria-label="Bulan sebelumnya"
          >
            ${renderIcon('ChevronLeft', 'h-4 w-4')}
          </button>
          <button
            type="button"
            data-action="bulan-berikutnya"
            class="${iconButtonClass()}"
            aria-label="Bulan berikutnya"
          >
            ${renderIcon('ChevronRight', 'h-4 w-4')}
          </button>
        </div>
      </div>

      <!-- Grid Kalender -->
      <div class="px-3 py-4 sm:p-4">
        <!-- Nama Hari -->
        <div class="mx-auto mb-2 grid w-full max-w-[308px] grid-cols-7 text-center">
          ${NAMA_HARI.map(
            (h) => html`
              <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                ${h}
              </span>
            `
          )}
        </div>

        <!-- Grid Tanggal -->
        <div class="mx-auto grid w-full max-w-[308px] grid-cols-7 gap-y-1 text-center" role="grid" aria-labelledby="calendar-title">
          ${model.weeks.map((week) =>
            week.map((day) => this.renderDay(day, this.state.fokusTanggal, today))
          )}
        </div>
      </div>

      <div class="border-t border-zinc-100 bg-zinc-50/50 px-4 py-3 text-left">
        <p class="text-[11px] font-medium leading-relaxed text-zinc-600" aria-live="polite">
          ${statusContentHtml}
        </p>
      </div>

      <!-- Footer -->
      <div class="flex items-center justify-end gap-2 border-t border-zinc-100 p-4">
        <button
          type="button"
          data-action="tutup"
          class="${buttonClass({ variant: 'outline', size: 'sm' })} button-hover-soft-red"
        >
          Batal
        </button>
        <button
          type="button"
          data-action="terapkan"
          ${!selesaiTerpilih ? raw('disabled') : ''}
          class="${buttonClass({ variant: 'default', size: 'lg' })} button-hover-soft-primary disabled:opacity-40"
        >
          Terapkan
        </button>
      </div>
    `.toString();
  }

  renderDay(day, fokusTanggal, today) {
    if (!day.inMonth) {
      return html`
        <div class="flex aspect-square w-full items-center justify-center text-xs text-zinc-400" aria-hidden="true">
          ${day.day}
        </div>
      `;
    }

    const isFokus = day.iso === fokusTanggal;
    const isToday = day.iso === today;
    const disabledReason = day.iso < today
      ? 'tidak bisa melakukan peminjaman kurang dari hari ini'
      : day.reason || 'Tanggal tidak tersedia';

    // Logika warna & pola berdasarkan status & seleksi
    let bgClass = 'hover:bg-zinc-100 text-zinc-700';

    if (day.disabled) {
      bgClass = 'text-zinc-400 cursor-not-allowed';
    } else if (day.isStart || day.isEnd) {
      bgClass = 'bg-zinc-400 text-white font-semibold rounded-full z-10';
    } else if (day.inRange) {
      bgClass = 'text-zinc-500 font-medium z-10';
    }

    // Bangun aria-label lengkap: tanggal + keadaan + alasan bila terkunci
    let labelKeadaan = day.sisa != null ? `Bisa dipilih (sisa ${day.sisa})` : 'Bisa dipilih';
    if (day.disabled) {
      labelKeadaan = `Terkunci (${disabledReason})`;
    } else if (day.isStart) {
      labelKeadaan = 'Mulai dipinjam';
    } else if (day.isEnd) {
      labelKeadaan = 'Selesai dipinjam';
    } else if (day.inRange) {
      labelKeadaan = 'Rentang dipinjam';
    } else if (day.status === 'partial') {
      labelKeadaan = `Sebagian terpakai (sisa ${day.sisa})`;
    } else if (day.status === 'buffer_prep') {
      labelKeadaan = 'Masa persiapan peminjam lain';
    } else if (day.status === 'buffer_check') {
      labelKeadaan = 'Masa pengecekan peminjam lain';
    } else if (day.status === 'booked') {
      labelKeadaan = 'Dipinjam';
    }

    const tglFormatted = formatTanggal(day.iso);
    const ariaLabel = `${tglFormatted}: ${labelKeadaan}`;

    const showMidBand = Boolean(day.inRange && !day.isStart && !day.isEnd);
    const showStartBand = Boolean(day.inRange && day.isStart && !day.isEnd);
    const showEndBand = Boolean(day.inRange && day.isEnd && !day.isStart);

    return html`
      <div
        class="relative aspect-square w-full"
        role="gridcell"
        ${day.disabled ? raw(`title="${escapeHtml(disabledReason)}"`) : ''}
      >
        ${showMidBand ? html`<div aria-hidden="true" class="pointer-events-none absolute inset-y-1/2 right-0 left-0 h-10 -translate-y-1/2 bg-zinc-200"></div>` : ''}
        ${showStartBand ? html`<div aria-hidden="true" class="pointer-events-none absolute inset-y-1/2 left-1/2 right-0 h-10 -translate-y-1/2 bg-zinc-200"></div>` : ''}
        ${showEndBand ? html`<div aria-hidden="true" class="pointer-events-none absolute inset-y-1/2 left-0 right-1/2 h-10 -translate-y-1/2 bg-zinc-200"></div>` : ''}
        
        <button
          type="button"
          data-action="pilih-tanggal"
          data-date="${day.iso}"
          ${day.disabled ? raw('disabled') : ''}
          tabindex="${isFokus ? '0' : '-1'}"
          aria-label="${ariaLabel}"
          class="${cn(
            'relative z-10 flex h-full w-full items-center justify-center rounded-full text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
            bgClass,
            isToday && !day.isStart && !day.isEnd ? 'ring-1 ring-zinc-300 ring-offset-1' : '',
            day.disabled ? '' : 'active:scale-95'
          )}"
        >
          ${day.day}
        </button>
      </div>
    `;
  }

  handleClick(e) {
    // Backdrop click
    if (e.target === this.dialog) {
      this.close();
      return;
    }

    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    const payload = btn.getAttribute('data-date');

    this.dispatch({ type: action, payload });
  }

  handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }

    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
    if (keys.includes(e.key)) {
      e.preventDefault();
      this.dispatch({ type: 'fokus-pindah', payload: e.key });
      
      // Kembalikan fokus ke tombol yang baru
      setTimeout(() => {
        const btn = this.dialog?.querySelector(`button[data-date="${this.state.fokusTanggal}"]`);
        btn?.focus();
      }, 0);
    }
  }

  /**
   * Helper untuk sinkronisasi jumlah unit dari luar kalender.
   */
  updateJumlah(n) {
    return this.dispatch({ type: 'jumlah-berubah', payload: n });
  }

  open(triggerEl = null) {
    this.triggerEl = triggerEl;
    this.dispatch({ type: 'buka' });
  }

  close() {
    this.dispatch({ type: 'tutup' });
  }
}
