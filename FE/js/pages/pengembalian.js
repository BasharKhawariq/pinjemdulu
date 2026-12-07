import { markNotificationsRead } from '../lib/navigation.js';
import { getPeminjaman } from '../services/peminjaman.js';
import { ajukanPengembalian, getPengembalian, ajukanUlangPengembalian } from '../services/pengembalian.js';
import { isMockEnabled } from '../services/client.js';
import { STATUS_PEMINJAMAN } from '../lib/constants.js';
import { formatTanggal } from '../lib/format.js';
import { renderIcon } from '../ui/icons.js';
import { escapeHtml } from '../ui/html.js';
import { renderSearchInput } from '../ui/search-input.js';
import { renderStatusChip } from '../ui/status-chip.js';
import { renderModal as renderGlobalModal } from '../ui/modal.js';
import { renderOrganisasiLogo } from '../ui/organisasi-badge.js';
import { renderEmptyState } from '../ui/empty-state.js';
import { renderTableLoadingRow, renderContainerLoading } from '../ui/loading-state.js';

const TABS = [
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'dikembalikan', label: 'Dikembalikan' },
  { key: 'terlambat', label: 'Terlambat' },
  { key: 'ditolak', label: 'Ditolak' },
];

const DEMO_ROWS = [];

let isLoading = false;
let activeTab = 'menunggu';
let searchTerm = '';
let currentPage = 1;
const PAGE_SIZE = 5;
let rootElement = null;
let onClickHandler = null;
let onInputHandler = null;
let onKeyDownHandler = null;
let actionDialog = null;

function dateLabel(value) {
  return value ? formatTanggal(String(value).slice(0, 10)) : '—';
}

function getFilteredRows() {
  const term = searchTerm.trim().toLowerCase();
  return DEMO_ROWS.filter((row) => row.status === activeTab)
    .filter((row) => !term || `${row.namaBarang} ${row.organisasi}`.toLowerCase().includes(term));
}

function renderTabs() {
  return TABS.map((tab) => {
    const selected = activeTab === tab.key;
    return `<button type="button" data-tab="${tab.key}" role="tab" aria-selected="${selected}"
      class="shrink-0 cursor-pointer select-none rounded-lg px-4 py-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 ${selected ? 'bg-blue-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'}">${tab.label}</button>`;
  }).join('');
}

function getVisibleRows() {
  const rows = getFilteredRows();
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);
  return { start, visible };
}

function isReturnableStatus(status) {
  return status === 'ditolak' || status === 'terlambat' || status === STATUS_PEMINJAMAN.TERLAMBAT;
}

function renderActions(row, sizeClass = 'h-8 w-8') {
  const isTerlambat = row.status === 'terlambat' || row.status === STATUS_PEMINJAMAN.TERLAMBAT;
  const actionLabel = isTerlambat ? 'Ajukan pengembalian' : 'Ajukan kembali pengembalian';
  const again = isReturnableStatus(row.status)
    ? `<button type="button" data-return-again="${escapeHtml(row.id)}" aria-label="${actionLabel}" title="${actionLabel}" class="mr-1 inline-flex ${sizeClass} items-center justify-center rounded-full text-emerald-600 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">${renderIcon('CircleCheck', 'h-[18px] w-[18px]')}</button>`
    : '';
  return `${again}<button type="button" data-detail="${escapeHtml(row.id)}" aria-label="Lihat detail ${escapeHtml(row.namaBarang)}" title="Lihat detail" class="inline-flex ${sizeClass} items-center justify-center rounded-full text-slate-400 transition hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">${renderIcon('Info', 'h-[17px] w-[17px]')}</button>`;
}

function renderTableRow(row, number) {
  return `
    <tr class="border-b border-zinc-100 transition-colors last:border-0 hover:bg-zinc-50/60">
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-500">${number}</td>
      <td class="min-w-[180px] px-4 py-3">
        <div class="max-w-[220px] truncate text-xs font-medium text-slate-500" title="${escapeHtml(row.namaBarang)}">${escapeHtml(row.namaBarang)}</div>
        <div class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
          ${renderOrganisasiLogo(row.organisasi, row.logoUrl, 'h-3.5 w-3.5')}
          <span>${escapeHtml(row.organisasi)}</span>
        </div>
      </td>
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-500">${escapeHtml(dateLabel(row.tanggalMulai))}</td>
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-500">${escapeHtml(dateLabel(row.tanggalSelesai))}</td>
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-500">${escapeHtml(dateLabel(row.tanggalDikembalikan))}</td>
      <td class="px-4 py-4 text-center text-xs text-slate-600">${row.jumlahUnit}</td>
      <td class="px-4 py-4 text-center">${renderStatusChip({ status: row.status })}</td>
      <td class="px-4 py-4 text-center"><div class="inline-flex items-center justify-center gap-1">${renderActions(row)}</div></td>
    </tr>`;
}

function renderRows() {
  if (isLoading) {
    return renderTableLoadingRow({ colspan: 8, message: 'Memuat data pengembalian...' });
  }
  const { start, visible } = getVisibleRows();
  if (!visible.length) {
    return renderEmptyState({ colspan: 8 });
  }
  return visible.map((row, index) => renderTableRow(row, start + index + 1)).join('');
}

function renderCard(row, index) {
  const delay = Math.min(index, 11) * 40;
  return `
    <article class="pd-rise-in flex flex-col gap-3 rounded-xl border border-zinc-100 bg-white p-4 shadow-sm" style="animation-delay:${delay}ms">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-slate-800" title="${escapeHtml(row.namaBarang)}">${escapeHtml(row.namaBarang)}</p>
          <div class="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            ${renderOrganisasiLogo(row.organisasi, row.logoUrl, 'h-3.5 w-3.5')}
            <span class="truncate">${escapeHtml(row.organisasi)}</span>
          </div>
        </div>
        <div class="shrink-0">${renderStatusChip({ status: row.status })}</div>
      </div>
      <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div><dt class="text-slate-400">Mulai</dt><dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(dateLabel(row.tanggalMulai))}</dd></div>
        <div><dt class="text-slate-400">Selesai</dt><dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(dateLabel(row.tanggalSelesai))}</dd></div>
        <div><dt class="text-slate-400">Dikembalikan</dt><dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(dateLabel(row.tanggalDikembalikan))}</dd></div>
        <div><dt class="text-slate-400">Jumlah</dt><dd class="mt-0.5 font-medium text-slate-700">${row.jumlahUnit} unit</dd></div>
      </dl>
      <div class="flex justify-end gap-1 border-t border-zinc-100 pt-3">
        ${renderActions(row, 'h-10 w-10')}
      </div>
    </article>`;
}

function renderCards() {
  if (isLoading) {
    return renderContainerLoading({ message: 'Memuat data pengembalian...' });
  }
  const { visible } = getVisibleRows();
  if (!visible.length) {
    return renderEmptyState({ classContainer: 'py-10' });
  }
  return `<div class="space-y-3">${visible.map((row, index) => renderCard(row, index)).join('')}</div>`;
}

import { renderPagination as renderSharedPagination } from '../ui/pagination.js';

function renderPagination() {
  const count = getFilteredRows().length;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(currentPage, pages);
  const from = count ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(page * PAGE_SIZE, count);
  return `<div class="mt-6 flex items-center justify-between gap-3">
    <p class="text-xs text-slate-400">Menampilkan ${from}–${to} dari ${count} pengajuan</p>
    ${renderSharedPagination({
      currentPage: page,
      totalPages: pages,
      attrType: 'data-page',
      showNumbers: false,
    })}
  </div>`;
}

function renderDetail(row) {
  const isTerlambat = row.status === 'terlambat' || row.status === STATUS_PEMINJAMAN.TERLAMBAT;
  const isDikembalikan = row.status === 'dikembalikan' || row.status === STATUS_PEMINJAMAN.DIKEMBALIKAN || row.status === 'selesai';
  const isDitolak = row.status === 'ditolak' || row.status === STATUS_PEMINJAMAN.DITOLAK;
  const daysLate = row.waktuTerlambat || 3;
  const dateColumns = [
    { label: 'Tanggal Mulai', value: dateLabel(row.tanggalMulai) },
    { label: 'Tanggal Pengambilan', value: row.tanggalPengambilan ? dateLabel(row.tanggalPengambilan) : '–' },
    { label: 'Tanggal Selesai', value: dateLabel(row.tanggalSelesai) },
    { label: 'Tanggal Pengembalian', value: row.tanggalDikembalikan ? dateLabel(row.tanggalDikembalikan) : '–' },
  ];
  return `<div class="pd-fade-in fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4" data-modal-overlay>
    <section role="dialog" aria-modal="true" aria-labelledby="return-detail-title" class="pd-pop-in max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8">
      <div class="flex items-start justify-between gap-4">
        <h2 id="return-detail-title" class="text-2xl font-semibold tracking-tight text-slate-900">${isDitolak ? 'Detail Penolakan' : 'Detail Pengembalian'}</h2>
        <button type="button" data-close-detail aria-label="Tutup detail" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95">${renderIcon('X', 'h-5 w-5')}</button>
      </div>

      <div class="mt-6 space-y-6 text-sm">
        <div class="flex items-center justify-between gap-6">
          <p class="text-base font-semibold text-slate-900">Barang Dipinjam</p>
          <div class="text-right">
            <p class="text-base font-medium text-slate-800">${escapeHtml(row.namaBarang)}</p>
            <p class="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">${renderOrganisasiLogo(row.organisasi, row.logoUrl, 'h-4 w-4')}<span>${escapeHtml(row.organisasi)}</span></p>
          </div>
        </div>
        <div class="flex items-center justify-between gap-6"><p class="text-base font-semibold text-slate-900">Jumlah Unit</p><p class="text-base font-medium text-slate-800">${escapeHtml(row.jumlahUnit || 1)}</p></div>

        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-slate-300">
          ${dateColumns.map((date, index) => `<div class="text-center ${index === 0 ? 'sm:px-2' : 'sm:px-4'}"><p class="text-sm font-semibold text-slate-900 sm:text-base">${date.label}</p><p class="mt-3 text-sm font-medium text-slate-800 sm:text-base">${escapeHtml(date.value)}</p></div>`).join('')}
        </div>

        <div class="flex items-center justify-between gap-6">
          <p class="text-base font-semibold text-slate-900">Status</p>
          <div class="flex items-center gap-2">
            ${isTerlambat ? `
              <div class="relative group inline-flex items-center">
                <span class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-rose-700 transition-colors hover:bg-rose-50 hover:text-rose-800" aria-label="Informasi keterlambatan">
                  ${renderIcon('AlertCircle', 'h-6 w-6')}
                </span>
                <div class="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-30 whitespace-nowrap rounded-xl bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-xl border border-slate-200">
                  Waktu Terlambat: ${daysLate} Hari
                  <div class="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-white"></div>
                </div>
              </div>
            ` : ''}
            ${renderStatusChip({ status: row.status })}
          </div>
        </div>

        ${(isDikembalikan || isTerlambat) && row.diprosesOleh ? `<div class="flex items-center justify-between gap-6"><p class="text-base font-semibold text-slate-900">Diproses Oleh</p><p class="text-base font-medium text-slate-800">${escapeHtml(row.diprosesOleh)}</p></div>` : ''}
        ${isDitolak ? `<div><p class="mb-2 text-base font-semibold text-slate-900">Alasan Penolakan</p><div class="rounded-2xl border border-slate-100 bg-white px-5 py-4 text-base font-medium text-slate-700">${escapeHtml(row.alasanPenolakan || 'Pengembalian ditolak oleh pengelola.')}</div></div>` : ''}
        <div><p class="mb-2 text-base font-semibold text-slate-900">Keperluan Peminjaman Barang</p><div class="rounded-2xl border border-slate-100 bg-white px-5 py-4 text-base font-medium text-slate-800">${escapeHtml(row.keperluan || 'Seminar BEM')}</div></div>
      </div>

      <div class="mt-6 flex justify-end">
        <button type="button" data-close-detail data-autofocus class="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors button-hover-soft-neutral active:scale-95">Tutup</button>
      </div>
    </section>
  </div>`;
}

function renderActionDialogs() {
  return `${renderGlobalModal({
    asDialog: true,
    id: 'dialog-pengembalian-konfirmasi',
    titleId: 'dialog-pengembalian-konfirmasi-title',
    variant: 'send',
    title: 'Ajukan Kembali Pengembalian?',
    description: 'Periksa kembali data pengajuan yang akan anda kirim',
    content: '<p role="alert" data-return-error class="hidden mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"></p>',
    actions: [
      { label: 'Kembali', action: 'close-return-dialog', variant: 'outline', className: 'w-1/2 rounded-xl button-hover-soft-neutral' },
      { label: 'Kirim', action: 'submit-return-again', variant: 'default', className: 'w-1/2 rounded-xl bg-primary text-white button-hover-soft-primary' },
    ],
  })}${renderGlobalModal({
    asDialog: true,
    id: 'dialog-pengembalian-sukses',
    titleId: 'dialog-pengembalian-sukses-title',
    variant: 'success',
    title: 'Pengembalian Berhasil Dikirim Kembali!',
    description: 'Anda telah berhasil mengirimkan kembali pengajuan pengembalian.',
    actions: [
      { label: 'Kembali', action: 'close-return-dialog', variant: 'default', className: 'w-full rounded-xl bg-primary text-white button-hover-soft-neutral' },
    ],
  })}`;
}

function syncReturnDialogCopy(mode = 'ditolak') {
  const isTerlambat = mode === 'terlambat';
  const dialogConfirm = rootElement?.querySelector('#dialog-pengembalian-konfirmasi');
  const dialogSukses = rootElement?.querySelector('#dialog-pengembalian-sukses');
  const confirmTitle = dialogConfirm?.querySelector?.('#dialog-pengembalian-konfirmasi-title');
  const successTitle = dialogSukses?.querySelector?.('#dialog-pengembalian-sukses-title');
  const successDesc = dialogSukses?.querySelector?.('p.text-slate-500');
  if (confirmTitle) {
    confirmTitle.textContent = isTerlambat ? 'Ajukan Pengembalian?' : 'Ajukan Kembali Pengembalian?';
  }
  if (successTitle) {
    successTitle.textContent = isTerlambat ? 'Pengembalian Berhasil Dikirim!' : 'Pengembalian Berhasil Dikirim Kembali!';
  }
  if (successDesc) {
    successDesc.textContent = isTerlambat
      ? 'Anda telah berhasil mengirimkan pengajuan pengembalian.'
      : 'Anda telah berhasil mengirimkan kembali pengajuan pengembalian.';
  }
}

function syncReturnConfirmDialogUi(submitting, errorMessage = '') {
  const dialogConfirm = rootElement?.querySelector('#dialog-pengembalian-konfirmasi');
  if (!dialogConfirm) return;
  const closeBtn = dialogConfirm.querySelector('[data-action="close-return-dialog"]');
  const submitBtn = dialogConfirm.querySelector('[data-action="submit-return-again"]');
  const errorEl = dialogConfirm.querySelector('[data-return-error]');
  if (closeBtn) closeBtn.disabled = submitting;
  if (submitBtn) {
    submitBtn.disabled = submitting;
    submitBtn.textContent = submitting ? 'Mengirim...' : 'Kirim';
  }
  if (errorEl) {
    if (errorMessage) {
      errorEl.textContent = errorMessage;
      errorEl.classList?.remove?.('hidden');
    } else {
      errorEl.textContent = '';
      errorEl.classList?.add?.('hidden');
    }
  }
}

function refreshTable() {
  const body = rootElement?.querySelector('[data-table-body]');
  if (body) body.innerHTML = renderRows();
  const cards = rootElement?.querySelector('[data-card-list]');
  if (cards) cards.innerHTML = renderCards();
  const pagination = rootElement?.querySelector('[data-pagination]');
  if (pagination) pagination.innerHTML = renderPagination();
  const tabs = rootElement?.querySelector('[data-tabs]');
  if (tabs) tabs.innerHTML = renderTabs();
  const title = rootElement?.querySelector('[data-list-title]');
  if (title) title.textContent = `List Barang ${TABS.find((tab) => tab.key === activeTab)?.label || 'Pengembalian'}`;
}

export function render() {
  return `<section class="pd-page-in w-full px-5 pb-8 pt-8 sm:px-6 lg:px-7">
    <div class="mb-9">
      <h1 class="text-3xl font-semibold tracking-tight text-slate-900">Pengembalian</h1>
      <p class="mt-1 text-sm text-slate-400">Pantau status pengembalian dan riwayat pengembalian barangmu.</p>
    </div>

    <div class="mb-3 inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-white p-1.5" data-tabs role="tablist" aria-label="Filter status pengembalian">${renderTabs()}</div>

    <div class="rounded-xl bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.025)] sm:p-6">
      <div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 data-list-title class="text-lg font-semibold text-slate-900">List Barang ${TABS.find((tab) => tab.key === activeTab)?.label || 'Pengembalian'}</h2>
        ${renderSearchInput({ dataSearch: true, value: searchTerm, placeholder: 'Cari barang inventaris', ariaLabel: 'Cari barang inventaris', className: 'w-full sm:w-[260px]' })}
      </div>
      <div class="md:hidden" data-card-list>${renderCards()}</div>
      <div class="hidden w-full overflow-x-auto md:block">
        <table class="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr class="border-b border-zinc-100 text-sm leading-[140%] text-slate-400">
              <th class="px-4 py-4 text-center font-semibold">No</th>
              <th class="px-4 py-4 font-semibold">Nama Barang</th>
              <th class="px-4 py-4 text-center font-semibold">Tanggal Mulai</th>
              <th class="px-4 py-4 text-center font-semibold">Tanggal Selesai</th>
              <th class="px-4 py-4 text-center font-semibold">Tanggal Dikembalikan</th>
              <th class="px-4 py-4 text-center font-semibold">Jumlah Unit</th>
              <th class="px-4 py-4 text-center font-semibold">Status</th>
              <th class="px-4 py-4 text-center font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody data-table-body class="divide-y divide-zinc-50">${renderRows()}</tbody>
        </table>
      </div>
      <div data-pagination>${renderPagination()}</div>
    </div>
  </section>
  <div data-detail-modal></div>
  <div data-action-dialog>${renderActionDialogs()}</div>`;
}

export async function mount(root, ctx = {}) {
  if (rootElement) unmount(rootElement);
  rootElement = root;
  activeTab = 'menunggu';
  searchTerm = '';
  currentPage = 1;
  actionDialog = null;
  isLoading = true;
  refreshTable();
  try {
    const all = isMockEnabled() ? await getPeminjaman() : await getPengembalian();
    const mapped = all.filter((p) => {
      const s = String(p.status).toLowerCase();
      return (
        s === STATUS_PEMINJAMAN.MENUNGGU_KONFIRMASI_PENGEMBALIAN ||
        s === STATUS_PEMINJAMAN.DIKEMBALIKAN ||
        s === STATUS_PEMINJAMAN.TERLAMBAT ||
        s === STATUS_PEMINJAMAN.DITOLAK ||
        s === 'menunggu_pengembalian' ||
        s === 'menunggu' ||
        s === 'selesai' ||
        s === 'dikembalikan' ||
        s === 'terlambat' ||
        s === 'ditolak'
      );
    }).map((p) => {
      const s = String(p.status).toLowerCase();
      let tabKey = 'menunggu';
      if (s === STATUS_PEMINJAMAN.DIKEMBALIKAN || s === 'selesai' || s === 'dikembalikan') tabKey = 'dikembalikan';
      if (s === STATUS_PEMINJAMAN.TERLAMBAT || s === 'terlambat') tabKey = 'terlambat';
      if (s === STATUS_PEMINJAMAN.DITOLAK || s === 'ditolak') tabKey = 'ditolak';
      const rowId = isMockEnabled()
        ? String(p.id || p.idPengembalian || p.idPeminjaman)
        : (p.idPengembalian != null ? `kembali-${p.idPengembalian}` : `pinjam-${p.idPeminjaman || p.id}`);
      return {
        id: rowId,
        idPengembalian: p.idPengembalian,
        idPeminjaman: p.idPeminjaman,
        namaBarang: p.inventaris?.namaBarang || p.barang?.namaBarang || p.namaBarang,
        organisasi: p.inventaris?.namaOrganisasi || p.barang?.namaOrganisasi || p.organisasi || p.namaOrganisasi || 'Organisasi',
        logoUrl: p.inventaris?.logoUrl || p.barang?.logoUrl || p.logoUrl,
        tanggalMulai: p.startDate || p.mulai || p.tanggalMulai,
        tanggalSelesai: p.endDate || p.selesai || p.tanggalSelesai,
        tanggalDikembalikan: p.tanggalPengembalian || p.tanggalDikembalikan,
        tanggalPengambilan: p.tanggalPengambilan,
        jumlahUnit: p.jumlahPinjam ?? p.jumlahUnit ?? 1,
        status: tabKey,
        keperluan: p.keperluan,
        diprosesOleh: p.diprosesOleh,
        alasanPenolakan: p.alasanPenolakan,
        kondisiPengembalian: p.kondisiPengembalian,
        fotoKondisi: p.fotoKondisi,
        waktuTerlambat: p.waktuTerlambat,
      };
    });
    DEMO_ROWS.length = 0;
    if (mapped.length) {
      DEMO_ROWS.push(...mapped);
    }
  } catch {
    DEMO_ROWS.length = 0;
  } finally {
    isLoading = false;
  }
  refreshTable();
  onClickHandler = async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) {
      activeTab = tab.dataset.tab;
      const statusByTab = {
        dikembalikan: [STATUS_PEMINJAMAN.DIKEMBALIKAN, 'dikembalikan', 'selesai'],
        terlambat: [STATUS_PEMINJAMAN.TERLAMBAT, 'terlambat'],
        ditolak: [STATUS_PEMINJAMAN.DITOLAK, 'ditolak'],
      };
      if (statusByTab[activeTab]) markNotificationsRead('pengembalian-saya', statusByTab[activeTab]);
      currentPage = 1; refreshTable(); return;
    }
    const returnAgain = event.target.closest('[data-return-again]');
    if (returnAgain) {
      if (actionDialog?.submitting) return;
      const targetRow = DEMO_ROWS.find((row) => row.id === returnAgain.dataset.returnAgain);
      const mode = targetRow?.status === 'terlambat' ? 'terlambat' : 'ditolak';
      actionDialog = { type: 'confirm', id: returnAgain.dataset.returnAgain, mode, submitting: false };
      syncReturnDialogCopy(mode);
      syncReturnConfirmDialogUi(false, '');
      const dialogConfirm = rootElement?.querySelector('#dialog-pengembalian-konfirmasi');
      if (dialogConfirm && !dialogConfirm.open) {
        dialogConfirm.showModal?.();
      }
      return;
    }
    const dialogConfirmEl = rootElement?.querySelector('#dialog-pengembalian-konfirmasi');
    const dialogSuksesEl = rootElement?.querySelector('#dialog-pengembalian-sukses');
    if (event.target === dialogConfirmEl || event.target === dialogSuksesEl) {
      if (actionDialog?.submitting) return;
      if (dialogConfirmEl?.open) dialogConfirmEl.close?.();
      if (dialogSuksesEl?.open) dialogSuksesEl.close?.();
      actionDialog = null;
      return;
    }
    const modalAction = event.target.closest('[data-action]');
    if (modalAction?.dataset.action === 'close-return-dialog') {
      if (actionDialog?.submitting) return;
      if (dialogConfirmEl?.open) dialogConfirmEl.close?.();
      if (dialogSuksesEl?.open) dialogSuksesEl.close?.();
      actionDialog = null;
      return;
    }
    if (modalAction?.dataset.action === 'submit-return-again') {
      if (actionDialog?.submitting) return;
      const target = DEMO_ROWS.find((row) => row.id === actionDialog?.id);
      if (!target) return;
      actionDialog.submitting = true;
      const mode = actionDialog.mode || (target.status === 'terlambat' ? 'terlambat' : 'ditolak');
      syncReturnConfirmDialogUi(true, '');
      try {
        let res = null;
        if (!isMockEnabled() && target.idPengembalian) {
          res = await ajukanUlangPengembalian(target.idPengembalian);
        } else {
          res = await ajukanPengembalian(target.idPeminjaman || target.id);
        }
        if (res?.idPengembalian) {
          target.idPengembalian = res.idPengembalian;
        }
        target.status = 'menunggu';
        target.tanggalDikembalikan = null;
        target.alasanPenolakan = null;
        actionDialog = { type: 'success', mode, submitting: false };
        syncReturnDialogCopy(mode);
        refreshTable();
        if (dialogSuksesEl && !dialogSuksesEl.open) {
          dialogSuksesEl.showModal?.();
        }
        if (dialogConfirmEl?.open) {
          dialogConfirmEl.close?.();
        }
        syncReturnConfirmDialogUi(false, '');
      } catch (err) {
        if (actionDialog) actionDialog.submitting = false;
        const fallbackMsg = mode === 'terlambat'
          ? 'Gagal mengajukan pengembalian.'
          : 'Gagal mengajukan kembali pengembalian.';
        syncReturnConfirmDialogUi(false, err?.message || fallbackMsg);
      }
      return;
    }
    const page = event.target.closest('[data-page]');
    if (page && !page.disabled) {
      const pages = Math.max(1, Math.ceil(getFilteredRows().length / PAGE_SIZE));
      currentPage = page.dataset.page === 'next' ? Math.min(pages, currentPage + 1) : Math.max(1, currentPage - 1);
      refreshTable(); return;
    }
    const detail = event.target.closest('[data-detail]');
    if (detail) {
      const row = DEMO_ROWS.find((item) => item.id === detail.dataset.detail);
      if (row) rootElement.querySelector('[data-detail-modal]').innerHTML = renderDetail(row);
      return;
    }
    if (event.target.closest('[data-close-detail]') || event.target.matches('[data-modal-overlay]')) {
      rootElement.querySelector('[data-detail-modal]').innerHTML = '';
    }
  };
  onInputHandler = (event) => {
    if (!event.target.matches('[data-search]')) return;
    searchTerm = event.target.value;
    currentPage = 1;
    refreshTable();
    const input = rootElement.querySelector('[data-search]');
    if (input) { input.value = searchTerm; input.focus(); input.setSelectionRange(searchTerm.length, searchTerm.length); }
  };
  onKeyDownHandler = (event) => {
    if (event.key !== 'Escape') return;
    const dialogConfirm = rootElement?.querySelector('#dialog-pengembalian-konfirmasi');
    const dialogSukses = rootElement?.querySelector('#dialog-pengembalian-sukses');
    if (dialogConfirm?.open) {
      if (actionDialog?.submitting) {
        event.preventDefault();
        return;
      }
      actionDialog = null;
    } else if (dialogSukses?.open) {
      actionDialog = null;
    }
  };
  root.addEventListener('click', onClickHandler);
  root.addEventListener('input', onInputHandler);
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKeyDownHandler);
}

export function unmount(root) {
  if (root && onClickHandler) root.removeEventListener('click', onClickHandler);
  if (root && onInputHandler) root.removeEventListener('input', onInputHandler);
  if (typeof window !== 'undefined' && onKeyDownHandler) window.removeEventListener('keydown', onKeyDownHandler);
  actionDialog = null;
  rootElement = null;
  onClickHandler = null;
  onInputHandler = null;
  onKeyDownHandler = null;
}
