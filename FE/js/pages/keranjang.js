/**
 * keranjang.js — Halaman checkout keranjang (#/keranjang).
 *
 * Keranjang adalah "jalan masuk kedua" ke proses pengajuan peminjaman yang sama:
 * satu tombol kirim memakai `POST /api/peminjaman/batch` yang menjalankan
 * `sp_ajukan_peminjaman` per barang dalam satu transaksi. Alur transaksi satu
 * barang (form di detail barang) tidak diubah.
 *
 * Kalender memakai SATU tanggal untuk seluruh keranjang. Tanggal hanya bisa
 * dipilih bila SEMUA barang lolos aturan yang sama dengan form satu barang
 * (H+2, kuota unit, 1 hari persiapan sebelum, 1 hari pengecekan sesudah).
 * Perhitungan per barang memakai modul `date-rules.js` yang sama (tidak
 * menduplikasi aturan berbeda).
 */

import { html, raw } from '../ui/html.js';
import { renderIcon } from '../ui/icons.js';
import { buttonClass, iconButtonClass, cn } from '../ui/classes.js';
import { renderModal } from '../ui/modal.js';
import { RangeCalendar, renderRangeCalendarTrigger } from '../ui/range-calendar.js';
import { getInventarisById, getPeminjamanAktif } from '../services/inventaris.js';
import { createPeminjamanBatch, getSystemToday } from '../services/peminjaman.js';
import { getUser } from '../state/session.js';
import { getKeranjang, updateJumlah, removeFromKeranjang, clearKeranjang } from '../state/keranjang.js';
import { getOverdueLockedQuota, getMaxUnitsForRange } from '../lib/date-rules.js';
import {
  getKeranjangRangeInfo,
  hasAnyAvailableStart,
  buildKeranjangMonthModel,
  createKeranjangSelectionContext,
} from '../lib/keranjang-calendar.js';
import { formatRentangTanggal } from '../lib/ajukan-page.js';
import { navigate } from '../router.js';

const PENGATURAN_AWAL = () => ({
  startDate: null,
  endDate: null,
  keperluan: '',
  isSubmitting: false,
  isSuccess: false,
  showConfirmModal: false,
  errors: {},
  failedItems: {},
  generalError: '',
});

function renderConfirmDialog(formState) {
  return renderModal({
    asDialog: true,
    id: 'dialog-konfirmasi-kirim-keranjang',
    titleId: 'dialog-konfirmasi-kirim-keranjang-title',
    variant: 'send',
    title: 'Kirim Pengajuan?',
    description: 'Seluruh barang pada keranjang akan diajukan sekaligus.',
    maxWidth: 'max-w-sm',
    actions: [
      {
        label: 'Kembali',
        action: 'tutup-dialog-konfirmasi',
        variant: 'outline',
        className: 'flex-1 rounded-xl',
        disabled: formState.isSubmitting,
      },
      {
        label: formState.isSubmitting ? 'Mengirim...' : 'Kirim',
        action: 'konfirmasi-kirim',
        variant: 'default',
        className: 'flex-1 rounded-xl',
        disabled: formState.isSubmitting,
      },
    ],
  });
}

function renderSuccessDialog() {
  return renderModal({
    asDialog: true,
    id: 'dialog-sukses-keranjang',
    titleId: 'dialog-sukses-keranjang-title',
    variant: 'success',
    title: 'Pengajuan Berhasil Dikirim!',
    description: 'Seluruh barang pada keranjang telah diajukan peminjaman.',
    maxWidth: 'max-w-sm',
    actions: [
      {
        label: 'Lihat Pengajuan Saya',
        action: 'ke-pengajuan-saya',
        variant: 'default',
        className: 'w-full rounded-xl',
      },
    ],
  });
}

/**
 * Kartu satu item keranjang (ubah jumlah, hapus, penanda kuota kurang/gagal).
 * @returns {import('../ui/html.js').SafeHtml}
 */
function renderItemCard(item, detail, { today, formState, perItemMap, blockerSet, failed }) {
  const id = String(item.idInventaris);
  const d = detail || {};
  const totalBarang = Number(d.totalBarang) || 0;
  const bookings = Array.isArray(d.bookings) ? d.bookings : [];
  const hasRange = Boolean(formState.startDate && formState.endDate);

  const maxUnits = hasRange
    ? getMaxUnitsForRange(formState.startDate, formState.endDate, { bookings, totalBarang, today })
    : Math.max(0, totalBarang - getOverdueLockedQuota(bookings, today));

  const perItem = perItemMap.get(id);
  const kurang = perItem ? Boolean(perItem.kurang) : item.jumlah > maxUnits;
  const failedMsg = failed[id];
  const isBlocker = blockerSet.has(id);

  const warning = failedMsg || (kurang ? `Sisa ${maxUnits} unit, kurang dari ${item.jumlah} unit yang diajukan.` : '');
  const cardCls = warning
    ? 'border-destructive/40 bg-destructive/5'
    : 'border-border bg-white';

  const nama = item.namaBarang || d.namaBarang || 'Barang';
  const oki = item.oki || d.namaOrganisasi || '';

  return html`
    <div class="rounded-2xl border ${cardCls} p-4">
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-foreground">${nama}</p>
          ${oki ? html`<p class="mt-0.5 truncate text-xs text-muted-foreground">${oki}</p>` : ''}
        </div>
        <button
          type="button"
          data-action="hapus-item"
          data-id="${id}"
          aria-label="Hapus ${nama} dari keranjang"
          class="${cn(iconButtonClass(), 'text-zinc-400 hover:text-destructive')}"
        >
          ${renderIcon('Trash2', 'h-4 w-4')}
        </button>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex items-center rounded-xl border border-input bg-background">
          <button
            type="button"
            data-action="kurang-jumlah"
            data-id="${id}"
            aria-label="Kurangi jumlah ${nama}"
            class="inline-flex h-9 w-9 items-center justify-center rounded-l-xl text-lg leading-none text-zinc-600 transition hover:bg-zinc-100 active:scale-95"
          >
            −
          </button>
          <input
            type="number"
            inputmode="numeric"
            min="1"
            max="999"
            value="${item.jumlah}"
            data-role="jumlah"
            data-id="${id}"
            aria-label="Jumlah unit ${nama}"
            class="h-9 w-12 border-x border-input bg-transparent text-center text-sm text-foreground focus:outline-none"
          />
          <button
            type="button"
            data-action="tambah-jumlah"
            data-id="${id}"
            aria-label="Tambah jumlah ${nama}"
            class="inline-flex h-9 w-9 items-center justify-center rounded-r-xl text-zinc-600 transition hover:bg-zinc-100 active:scale-95"
          >
            ${renderIcon('Plus', 'h-4 w-4')}
          </button>
        </div>
        <p class="text-xs ${kurang ? 'font-medium text-destructive' : 'text-muted-foreground'}">
          ${hasRange ? `Tersedia hingga ${maxUnits} unit` : `Tersedia ${maxUnits} unit`}
        </p>
      </div>

      ${warning ? html`<p class="mt-2 text-xs font-medium text-destructive">${warning}</p>` : ''}
      ${!warning && isBlocker
        ? html`<p class="mt-2 text-xs font-medium text-amber-600">Barang ini membatasi ketersediaan tanggal pada keranjang.</p>`
        : ''}
    </div>
  `;
}

/**
 * Render halaman checkout keranjang (murni SafeHtml).
 * @param {object} [props]
 * @returns {import('../ui/html.js').SafeHtml}
 */
function identitasPeminjam(user) {
  return {
    nama: user?.nama || user?.namaPengguna || '',
    nim: user?.nim || '',
    oki:
      user?.displayOrganization ||
      user?.singkatan ||
      user?.organisasi?.singkatan ||
      user?.organisasi?.namaOrganisasi ||
      user?.organisasi?.nama ||
      user?.namaOrganisasi ||
      (typeof user?.organisasi === 'string' ? user.organisasi : ''),
  };
}

export function render(props = {}) {
  const {
    items = null,
    details = {},
    user = null,
    formState = PENGATURAN_AWAL(),
    today = '',
    loading = items === null,
    error = null,
    rangeInfo = null,
    noAvailable = false,
    blockerIds = [],
  } = props;

  if (loading) {
    return html`
      <div class="pd-page-in mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div class="mb-6 h-10 w-56 rounded-xl bg-muted/60 animate-pulse"></div>
        <div class="h-72 rounded-3xl border border-border bg-card p-6 animate-pulse"></div>
      </div>
    `;
  }

  if (error) {
    return html`
      <div class="pd-page-in mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 lg:px-8">
        <div class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          ${renderIcon('AlertCircle', 'h-7 w-7')}
        </div>
        <h1 class="text-xl font-bold text-foreground">Gagal Memuat Keranjang</h1>
        <p class="mt-2 text-sm text-muted-foreground">${error}</p>
        <div class="mt-6 flex justify-center gap-3">
          <a href="#/inventaris" class="${buttonClass({ variant: 'outline' })} rounded-xl">Kembali ke Katalog</a>
          <button type="button" data-action="coba-lagi" class="${buttonClass({ variant: 'default' })} rounded-xl">Coba Lagi</button>
        </div>
      </div>
    `;
  }

  const header = html`
    <div class="mb-6 flex items-center gap-3">
      <span class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        ${renderIcon('ShoppingCart', 'h-5 w-5')}
      </span>
      <div class="min-w-0">
        <h1 class="text-xl font-semibold text-foreground sm:text-2xl">Keranjang Peminjaman</h1>
        <p class="text-sm text-muted-foreground">
          ${items.length} barang siap diajukan dalam satu pengajuan.
        </p>
      </div>
    </div>
  `;

  if (items.length === 0) {
    return html`
      <div class="pd-page-in mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        ${header}
        <div class="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
          <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
            ${renderIcon('ShoppingCart', 'h-8 w-8')}
          </div>
          <h2 class="text-lg font-semibold text-foreground">Keranjang masih kosong</h2>
          <p class="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Tambahkan barang dari katalog untuk mengajukan beberapa peminjaman sekaligus.
          </p>
          <div class="mt-6 flex justify-center">
            <a href="#/inventaris" class="${buttonClass({ variant: 'default' })} rounded-xl">Jelajahi Katalog</a>
          </div>
        </div>
      </div>
    `;
  }

  const errors = formState.errors || {};
  const failed = formState.failedItems || {};
  const perItemMap = new Map((rangeInfo?.perItem || []).map((p) => [String(p.idInventaris), p]));
  const blockerSet = new Set(blockerIds.map(String));

  const cards = items.map((it) =>
    renderItemCard(it, details[it.idInventaris], { today, formState, perItemMap, blockerSet, failed })
  );

  const rentangText = formatRentangTanggal(formState.startDate, formState.endDate);
  const submitDisabled =
    formState.isSubmitting ||
    noAvailable ||
    !formState.startDate ||
    !formState.endDate;

  return html`
    <div class="pd-page-in mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-8">
      ${header}

      <div class="space-y-3">${cards}</div>

      <div class="mt-6 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <h2 class="mb-4 text-base font-semibold text-foreground">Detail Peminjaman</h2>

        <form id="form-keranjang" novalidate class="space-y-5">
          ${(() => {
            const identitas = identitasPeminjam(user);
            const fieldClass =
              'w-full rounded-xl bg-zinc-100 border-0 px-4 py-3 text-sm text-foreground font-medium cursor-default focus:outline-none';
            return html`
              <div>
                <label for="display-nama" class="mb-2 block text-sm font-semibold text-foreground">Nama Lengkap</label>
                <input type="text" id="display-nama" readonly value="${identitas.nama}" class="${fieldClass}" />
              </div>
              <div>
                <label for="display-nim" class="mb-2 block text-sm font-semibold text-foreground">NIM</label>
                <input type="text" id="display-nim" readonly value="${identitas.nim}" class="${fieldClass}" />
              </div>
              <div>
                <label for="display-oki" class="mb-2 block text-sm font-semibold text-foreground">OKI Peminjam</label>
                <input type="text" id="display-oki" readonly value="${identitas.oki}" class="${fieldClass}" />
              </div>
            `;
          })()}

          <div>
            <label for="keranjang-tanggal-trigger" class="mb-2 block text-sm font-semibold text-foreground">
              Tanggal Peminjaman
            </label>
            ${renderRangeCalendarTrigger({
              value: rentangText,
              placeholder: 'Pilih tanggal peminjaman',
              id: 'keranjang-tanggal-trigger',
              ariaDescribedBy: errors.tanggal ? 'error-tanggal-keranjang' : 'status-tanggal-keranjang',
              hasError: Boolean(errors.tanggal),
            })}
            <p id="status-tanggal-keranjang" class="mt-1.5 text-xs text-muted-foreground" aria-live="polite">
              Satu tanggal untuk seluruh barang. Tanggal yang bentrok pada salah satu barang otomatis dinonaktifkan.
            </p>
            ${errors.tanggal
              ? html`<p id="error-tanggal-keranjang" class="mt-1 text-xs font-medium text-destructive">${errors.tanggal}</p>`
              : ''}
          </div>

          <div>
            <label for="input-keperluan-keranjang" class="mb-2 block text-sm font-semibold text-foreground">
              Keperluan Peminjaman Barang
            </label>
            <textarea
              id="input-keperluan-keranjang"
              rows="3"
              maxlength="500"
              placeholder="Contoh : Kebutuhan Seminar Kaderisasi OKI"
              ${errors.keperluan ? raw('aria-invalid="true"') : ''}
              aria-describedby="char-counter-keranjang${errors.keperluan ? ' error-keperluan-keranjang' : ''}"
              class="${cn(
                'flex w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                errors.keperluan ? 'border-destructive focus-visible:ring-destructive' : ''
              )}"
            >${formState.keperluan}</textarea>
            <div class="mt-1.5 flex items-center justify-between">
              ${errors.keperluan
                ? html`<p id="error-keperluan-keranjang" class="text-xs font-medium text-destructive">${errors.keperluan}</p>`
                : html`<span></span>`}
              <span id="char-counter-keranjang" class="text-xs text-muted-foreground" aria-live="polite">
                ${(formState.keperluan || '').length}/500
              </span>
            </div>
          </div>

          ${noAvailable
            ? html`
                <div class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" role="alert">
                  ${renderIcon('AlertTriangle', 'h-4 w-4 shrink-0 mt-0.5')}
                  <span>
                    Tidak ada tanggal yang muat untuk seluruh barang dalam waktu dekat. Barang penghalang
                    sudah ditandai pada daftar di atas.
                  </span>
                </div>
              `
            : ''}

          ${formState.generalError
            ? html`
                <div class="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive" role="alert">
                  ${renderIcon('AlertCircle', 'h-4 w-4 shrink-0 mt-0.5')}
                  <span>${formState.generalError}</span>
                </div>
              `
            : ''}

          <div class="flex items-center justify-end gap-3 border-t border-border pt-5">
            <a href="#/inventaris" class="${cn(buttonClass({ variant: 'outline' }), 'rounded-xl px-5')}">
              Lanjut Belanja
            </a>
            <button
              type="button"
              data-action="kirim"
              ${submitDisabled ? raw('disabled') : ''}
              class="${cn(buttonClass({ variant: 'default' }), 'rounded-xl px-6 disabled:opacity-50')}"
            >
              ${formState.isSubmitting ? 'Mengirim...' : 'Kirim Pengajuan'}
            </button>
          </div>
        </form>
      </div>

      <div id="calendar-container"></div>

      ${renderConfirmDialog(formState)}
      ${renderSuccessDialog()}
    </div>
  `;
}

let activeCleanup = null;

/**
 * Bersihkan event listener halaman keranjang.
 */
export function unmount() {
  if (typeof activeCleanup === 'function') {
    const cleanup = activeCleanup;
    activeCleanup = null;
    cleanup();
  }
}

/**
 * Pasang interaksi halaman checkout keranjang.
 * @param {HTMLElement} root
 * @param {object} [ctx]
 */
export async function mount(root, ctx = {}) {
  if (!root) return;
  unmount();

  const user = ctx.user || getUser();
  const today = getSystemToday();

  let items = getKeranjang();
  let details = {};
  let loading = true;
  let error = null;
  let rangeInfo = null;
  let noAvailable = false;
  let blockerIds = [];
  let calendar = null;
  let isUnmounted = false;
  let submitInFlight = false;
  let formState = PENGATURAN_AWAL();

  root.innerHTML = render({ loading: true }).toString();

  function calendarItems() {
    return items.map((it) => {
      const d = details[it.idInventaris] || {};
      return {
        idInventaris: it.idInventaris,
        namaBarang: it.namaBarang || d.namaBarang || '',
        jumlah: it.jumlah,
        totalBarang: Number(d.totalBarang) || 0,
        bookings: Array.isArray(d.bookings) ? d.bookings : [],
      };
    });
  }

  function recompute() {
    const list = calendarItems();
    noAvailable = list.length > 0 && !hasAnyAvailableStart(list, today);
    blockerIds = noAvailable
      ? list.filter((it) => !hasAnyAvailableStart([it], today)).map((it) => it.idInventaris)
      : [];
    rangeInfo =
      formState.startDate && formState.endDate
        ? getKeranjangRangeInfo(list, formState.startDate, formState.endDate, today)
        : null;
  }

  async function fetchDetail(id) {
    const [inv, bookings] = await Promise.all([
      getInventarisById(id),
      getPeminjamanAktif(id).catch(() => []),
    ]);
    return {
      idInventaris: String(id),
      totalBarang: Number(inv?.totalBarang) || 0,
      bookings: Array.isArray(bookings) ? bookings : [],
      namaBarang: inv?.namaBarang || '',
      namaOrganisasi: inv?.namaOrganisasi || inv?.organisasi?.namaOrganisasi || '',
    };
  }

  async function loadData() {
    loading = true;
    error = null;
    items = getKeranjang();
    if (items.length === 0) {
      loading = false;
      renderPage();
      return;
    }
    try {
      const results = await Promise.all(items.map((it) => fetchDetail(it.idInventaris)));
      if (isUnmounted) return;
      details = {};
      for (const r of results) details[r.idInventaris] = r;
      loading = false;
      recompute();
      renderPage();
    } catch (err) {
      if (isUnmounted) return;
      loading = false;
      error = err?.message || 'Gagal memuat data barang pada keranjang.';
      renderPage();
    }
  }

  function destroyCalendar() {
    calendar?.unmount?.();
    calendar = null;
  }

  function renderPage() {
    if (isUnmounted) return;
    destroyCalendar();

    root.innerHTML = render({
      items,
      details,
      user,
      formState,
      today,
      loading,
      error,
      rangeInfo,
      noAvailable,
      blockerIds,
    }).toString();

    if (!loading && !error && items.length > 0) {
      const calRoot = root.querySelector('#calendar-container');
      if (calRoot) {
        const selCtx = createKeranjangSelectionContext(calendarItems(), today);
        calendar = new RangeCalendar(calRoot, {
          ctx: { ...selCtx, today },
          buildModel: ({ year, month, today: t, start, end }) =>
            buildKeranjangMonthModel({ year, month, today: t, start, end, items: calendarItems() }),
          initialState: { mulai: formState.startDate, selesai: formState.endDate, jumlah: 1 },
          onTerapkan: (calState) => {
            syncFormInputsFromDom();
            formState = {
              ...formState,
              startDate: calState.mulai,
              endDate: calState.selesai,
              errors: {},
            };
            recompute();
            renderPage();
          },
        });
        calendar.mount();
      }
    }

    const confirmEl = root.querySelector('#dialog-konfirmasi-kirim-keranjang');
    if (confirmEl && formState.showConfirmModal && !confirmEl.open) {
      confirmEl.showModal?.();
    }
  }

  function syncFormInputsFromDom() {
    const ta = root.querySelector('#input-keperluan-keranjang');
    if (ta) formState = { ...formState, keperluan: ta.value };

    root.querySelectorAll('[data-role="jumlah"]').forEach((el) => {
      const id = el.getAttribute('data-id');
      const val = parseInt(el.value, 10);
      if (!Number.isNaN(val)) updateJumlah(id, val);
    });
    items = getKeranjang();
  }

  function handleSubmitAttempt() {
    if (formState.isSubmitting) return;
    syncFormInputsFromDom();
    recompute();

    const errors = {};
    if (items.length === 0) errors.items = 'Keranjang kosong.';
    if (!formState.keperluan || !formState.keperluan.trim()) {
      errors.keperluan = 'Keperluan peminjaman barang wajib diisi.';
    }
    if (!formState.startDate || !formState.endDate) {
      errors.tanggal = 'Tanggal peminjaman wajib dipilih.';
    } else if (noAvailable) {
      errors.tanggal = 'Tidak ada tanggal yang muat untuk seluruh barang.';
    } else if (rangeInfo && !rangeInfo.ok) {
      errors.tanggal = 'Kombinasi tanggal terpilih tidak tersedia untuk seluruh barang.';
    }

    if (Object.keys(errors).length > 0) {
      formState = { ...formState, errors, showConfirmModal: false };
      renderPage();
      return;
    }

    formState = { ...formState, errors: {}, showConfirmModal: true };
    renderPage();
  }

  async function executeSubmit() {
    if (submitInFlight) return;
    submitInFlight = true;
    syncFormInputsFromDom();
    formState = { ...formState, isSubmitting: true, failedItems: {}, generalError: '' };
    renderPage();

    try {
      await createPeminjamanBatch({
        startDate: formState.startDate,
        endDate: formState.endDate,
        keperluan: formState.keperluan,
        items: items.map((it) => ({ idInventaris: it.idInventaris, jumlahPinjam: it.jumlah })),
      });
      if (isUnmounted) return;

      // Sukses: kosongkan keranjang dan arahkan ke Daftar Pengajuan Saya.
      clearKeranjang();
      items = [];
      formState = { ...formState, isSubmitting: false, showConfirmModal: false };

      const confirmEl = root.querySelector('#dialog-konfirmasi-kirim-keranjang');
      confirmEl?.close?.();
      const successEl = root.querySelector('#dialog-sukses-keranjang');
      successEl?.showModal?.();
    } catch (err) {
      if (isUnmounted) return;

      const rawItems = err?.errors?.items || err?.response?.data?.errors?.items || [];
      const failedItems = {};
      for (const f of Array.isArray(rawItems) ? rawItems : []) {
        if (f && f.idInventaris !== null && f.idInventaris !== undefined) {
          failedItems[String(f.idInventaris)] = f.alasan || 'Pengajuan barang ini gagal diproses.';
        }
      }

      formState = {
        ...formState,
        isSubmitting: false,
        showConfirmModal: false,
        failedItems,
        generalError: err?.message || 'Gagal mengirim pengajuan peminjaman.',
      };

      // Muat ulang ketersediaan terbaru agar penanda item akurat.
      try {
        const fresh = await Promise.all(items.map((it) => fetchDetail(it.idInventaris)));
        if (isUnmounted) return;
        for (const r of fresh) details[r.idInventaris] = { ...(details[r.idInventaris] || {}), ...r };
      } catch {
        /* abaikan kegagalan pemuatan ulang */
      }
      recompute();
      renderPage();
    } finally {
      submitInFlight = false;
    }
  }

  function handleClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');
    const busy = submitInFlight;

    if (action === 'coba-lagi') {
      if (busy) return;
      loadData();
      return;
    }

    if (action === 'tambah-jumlah' || action === 'kurang-jumlah') {
      const cur = items.find((it) => String(it.idInventaris) === String(id));
      if (!cur) return;
      const next = action === 'tambah-jumlah' ? cur.jumlah + 1 : cur.jumlah - 1;
      updateJumlah(id, next);
      items = getKeranjang();
      recompute();
      renderPage();
      return;
    }

    if (action === 'hapus-item') {
      removeFromKeranjang(id);
      items = getKeranjang();
      if (items.length === 0) {
        formState = PENGATURAN_AWAL();
        renderPage();
        return;
      }
      recompute();
      renderPage();
      return;
    }

    if (action === 'open-calendar') {
      const triggerEl = root.querySelector('#keranjang-tanggal-trigger');
      calendar?.open(triggerEl);
      return;
    }

    if (action === 'hapus-tanggal') {
      syncFormInputsFromDom();
      formState = { ...formState, startDate: null, endDate: null, errors: {} };
      recompute();
      renderPage();
      return;
    }

    if (action === 'kirim') {
      if (busy) return;
      handleSubmitAttempt();
      return;
    }

    if (action === 'tutup-dialog-konfirmasi') {
      formState = { ...formState, showConfirmModal: false };
      root.querySelector('#dialog-konfirmasi-kirim-keranjang')?.close?.();
      root.querySelector('[data-action="kirim"]')?.focus?.();
      return;
    }

    if (action === 'konfirmasi-kirim') {
      if (busy) return;
      executeSubmit();
      return;
    }

    if (action === 'ke-pengajuan-saya') {
      root.querySelector('#dialog-sukses-keranjang')?.close?.();
      navigate('#/pengajuan-saya/peminjaman');
      return;
    }
  }

  function handleInput(e) {
    if (e.target.id === 'input-keperluan-keranjang') {
      formState = { ...formState, keperluan: e.target.value };
      const counter = root.querySelector('#char-counter-keranjang');
      if (counter) counter.textContent = `${e.target.value.length}/500`;
    }
  }

  function handleChange(e) {
    const el = e.target.closest('[data-role="jumlah"]');
    if (!el) return;
    const id = el.getAttribute('data-id');
    const val = parseInt(el.value, 10);
    updateJumlah(id, Number.isNaN(val) ? 1 : val);
    items = getKeranjang();
    recompute();
    renderPage();
  }

  root.addEventListener('click', handleClick);
  root.addEventListener('input', handleInput);
  root.addEventListener('change', handleChange);

  const cleanup = () => {
    isUnmounted = true;
    submitInFlight = false;
    root.removeEventListener('click', handleClick);
    root.removeEventListener('input', handleInput);
    root.removeEventListener('change', handleChange);
    destroyCalendar();
  };
  activeCleanup = cleanup;

  await loadData();

  return function cleanupMount() {
    if (activeCleanup === cleanup) {
      unmount();
    } else {
      cleanup();
    }
  };
}
