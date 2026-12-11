import { markNotificationsRead } from '../lib/navigation.js';
/**
 * Halaman Pengelolaan > Kelola Peminjaman.
 * Data berasal dari service mock frontend, dengan aksi setujui/tolak untuk demo.
 */
import {
  getPeminjaman,
  getKelolaPeminjaman,
  updateMockPeminjamanStatus,
  updateMockPeminjamanPickup,
} from "../services/peminjaman.js";
import { STATUS_PEMINJAMAN } from "../lib/constants.js";
import { formatTanggal } from "../lib/format.js";
import { renderIcon } from "../ui/icons.js";
import { escapeHtml } from "../ui/html.js";
import { renderSearchInput } from "../ui/search-input.js";
import { renderModal as renderModalComponent } from "../ui/modal.js";
import { renderFilterButton } from "../ui/filter.js";
import { renderStatusChip } from "../ui/status-chip.js";
import { selectClass, inputClass } from "../ui/classes.js";
import { validateFotoFile } from "../lib/inventaris-form.js";
import { compressImageToDataUrl } from "./kelola-inventaris-form.js";
import { renderOrganisasiLogo } from "../ui/organisasi-badge.js";
import { renderEmptyState } from "../ui/empty-state.js";
import { renderContainerLoading, renderTableLoadingRow } from "../ui/loading-state.js";
import { mountFileDropZones, unmountFileDropZones } from "../ui/file-drop.js";

const OKI_LIST = [
  "BEM",
  "HMTI",
  "HME",
  "HIMANIA",
  "RISPOL",
  "HMS",
  "THEATRISIC",
  "PP",
];

let rows = [];
let isLoading = false;
let searchTerm = "";
let okiFilter = "all";
let tanggalFilter = "";
let statusFilter = "all";
let currentPage = 1;
const PAGE_SIZE = 5;
let rootElement = null;
let clickHandler = null;
let inputHandler = null;
let toastMessage = "";
let toastType = "success";
let toastTimeout = null;
let modalRow = null;
let feedbackModal = null;
let confirmModal = null;
let rejectReason = "";
let rejectReasonError = "";
let rejectReasonValidationCount = 0;
let pickupModal = null;
let pickupData = { tanggalPengambilan: "", fotoPengambilan: "", error: "", tanggalError: "", fotoError: "" };
let changeHandler = null;

function dateLabel(value) {
  if (!value) return "—";
  try {
    return formatTanggal(String(value).slice(0, 10));
  } catch {
    return String(value).slice(0, 10);
  }
}

function todayIsoDate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function personName(row) {
  return (
    row.pengguna?.nama || row.peminjam?.nama || row.namaPeminjam || "Peminjam"
  );
}

function organizationName(row) {
  return (
    row.peminjam?.displayOrganization ||
    row.pengguna?.displayOrganization ||
    row.okiPeminjam ||
    row.organisasi ||
    (typeof row.peminjam?.organisasi === 'string' ? row.peminjam.organisasi : row.peminjam?.organisasi?.namaOrganisasi) ||
    row.peminjam?.namaOrganisasi ||
    row.inventaris?.namaOrganisasi ||
    row.barang?.namaOrganisasi ||
    "Organisasi"
  );
}

function itemName(row) {
  return (
    row.inventaris?.namaBarang ||
    row.barang?.namaBarang ||
    row.barang?.nama ||
    "Barang inventaris"
  );
}

function initials(name) {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || "")
      .join("")
      .toUpperCase() || "P"
  );
}

function countActiveFilters() {
  let count = 0;
  if (okiFilter && okiFilter !== "all") count++;
  if (tanggalFilter) count++;
  if (statusFilter && statusFilter !== "all") count++;
  return count;
}

function matchTanggalPeminjaman(row, selectedDate) {
  if (!selectedDate) return true;
  const start = String(
    row.startDate || row.mulai || row.tanggalMulai || "",
  ).slice(0, 10);
  const end = String(
    row.endDate || row.selesai || row.tanggalSelesai || start,
  ).slice(0, 10);
  if (!start) return false;
  return (
    selectedDate === start || (selectedDate >= start && selectedDate <= end)
  );
}

function matchStatus(rowStatus, filterStatus) {
  if (!filterStatus || filterStatus === "all") return true;
  const r = String(rowStatus || "").toLowerCase();
  const f = String(filterStatus || "").toLowerCase();
  if (
    f === STATUS_PEMINJAMAN.DIAJUKAN ||
    f === "diajukan" ||
    f === "menunggu_persetujuan"
  ) {
    return (
      r === STATUS_PEMINJAMAN.DIAJUKAN ||
      r === "diajukan" ||
      r === "menunggu_persetujuan"
    );
  }
  if (f === STATUS_PEMINJAMAN.DISETUJUI || f === "disetujui") {
    return r === STATUS_PEMINJAMAN.DISETUJUI || r === "disetujui";
  }
  if (
    f === STATUS_PEMINJAMAN.DIPINJAM ||
    f === "dipinjam" ||
    f === "sedang dipinjam" ||
    f === "sedang_dipinjam"
  ) {
    return (
      r === STATUS_PEMINJAMAN.DIPINJAM ||
      r === "dipinjam" ||
      r === "sedang dipinjam" ||
      r === "sedang_dipinjam"
    );
  }
  if (f === STATUS_PEMINJAMAN.DITOLAK || f === "ditolak") {
    return r === STATUS_PEMINJAMAN.DITOLAK || r === "ditolak";
  }
  return r === f || r.replaceAll("_", " ") === f.replaceAll("_", " ");
}

function matchOki(row, filterOki) {
  if (!filterOki || filterOki === "all") return true;
  const org = organizationName(row);
  return org.toLowerCase() === filterOki.toLowerCase();
}

function visibleRows() {
  const q = searchTerm.trim().toLowerCase();
  return rows.filter((row) => {
    const mOki = matchOki(row, okiFilter);
    const mTanggal = matchTanggalPeminjaman(row, tanggalFilter);
    const mStatus = matchStatus(row.status, statusFilter);
    const mQuery =
      !q ||
      `${personName(row)} ${organizationName(row)} ${itemName(row)}`
        .toLowerCase()
        .includes(q);
    return mOki && mTanggal && mStatus && mQuery;
  });
}

/**
 * Hitung daftar baris yang tampil pada halaman saat ini (dipakai tabel & kartu).
 */
function getVisiblePageRows() {
  const filtered = visibleRows();
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, pages);
  const start = (currentPage - 1) * PAGE_SIZE;
  return { filtered, start, pageRows: filtered.slice(start, start + PAGE_SIZE) };
}

function isPending(row) {
  const value = String(row.status).toLowerCase();
  return (
    row.status === STATUS_PEMINJAMAN.DIAJUKAN ||
    value === "diajukan" ||
    value === "menunggu_persetujuan"
  );
}

function isApproved(row) {
  return (
    row.status === STATUS_PEMINJAMAN.DISETUJUI ||
    String(row.status).toLowerCase() === "disetujui"
  );
}

function isBorrowed(row) {
  return (
    row.status === STATUS_PEMINJAMAN.DIPINJAM ||
    String(row.status).toLowerCase() === "dipinjam"
  );
}

/**
 * Render grup tombol aksi baris/kartu peminjaman (Detail / Setujui / Tolak / Ambil).
 * @param {object} row
 * @param {string} [sizeClass='h-8 w-8'] Ukuran tombol ikon (h-8 w-8 di tabel, h-10 w-10 di kartu).
 */
function renderActions(row, sizeClass = "h-8 w-8") {
  const id = String(row.id || row.idPeminjaman);
  const baseClass = `inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-xl transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`;
  return `<div class="flex items-center justify-center gap-0" role="group" aria-label="Aksi peminjaman">
    <button type="button" data-action="detail" data-id="${escapeHtml(id)}" title="Lihat detail" aria-label="Lihat detail" class="${baseClass} text-slate-400 hover:bg-slate-100 hover:text-slate-700">${renderIcon("Info", "h-4 w-4")}</button>
    ${
      isPending(row)
        ? `<button type="button" data-action="approve" data-id="${escapeHtml(id)}" title="Setujui pengajuan" aria-label="Setujui pengajuan" class="${baseClass} text-green-600 hover:bg-green-50">${renderIcon("CircleCheck", "h-4 w-4")}</button>
      <button type="button" data-action="reject" data-id="${escapeHtml(id)}" title="Tolak pengajuan" aria-label="Tolak pengajuan" class="${baseClass} text-red-600 hover:bg-red-50">${renderIcon("CircleX", "h-4 w-4")}</button>`
        : isApproved(row)
          ? `<button type="button" data-action="pickup" data-id="${escapeHtml(id)}" title="Konfirmasi pengambilan" aria-label="Konfirmasi pengambilan" class="${baseClass} text-slate-400 hover:bg-slate-100 hover:text-slate-700">${renderIcon("HandCoins", "h-4 w-4")}</button>`
          : ""
    }
  </div>`;
}

/**
 * Render baris tunggal dalam tabel peminjaman (desktop >= md).
 */
function renderTableRow(row, index, start) {
  const name = personName(row);
  const org = organizationName(row);
  return `<tr class="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50/60">
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-400">${start + index + 1}</td>
      <td class="min-w-[210px] px-4 py-3">
        <div class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-semibold text-white">${escapeHtml(initials(name))}</span>
          <span class="min-w-0"><span class="block truncate text-xs font-medium text-slate-500">${escapeHtml(name)}</span><span class="mt-1 flex items-center gap-1.5 text-[11px] text-slate-700">${renderOrganisasiLogo(org, row.peminjam?.logoUrl || row.logoPeminjamUrl, 'h-3.5 w-3.5')}<span>${escapeHtml(org)}</span></span></span>
        </div>
      </td>
      <td class="min-w-[150px] px-4 py-4 text-xs text-slate-400">${escapeHtml(itemName(row))}</td>
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-400">${escapeHtml(dateLabel(row.startDate || row.mulai || row.tanggalMulai))}</td>
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-400">${escapeHtml(isBorrowed(row) ? dateLabel(row.tanggalPengambilan) : "—")}</td>
      <td class="whitespace-nowrap px-4 py-4 text-center text-xs text-slate-400">${escapeHtml(dateLabel(row.endDate || row.selesai || row.tanggalSelesai))}</td>
      <td class="px-4 py-4 text-center text-xs text-slate-400">${escapeHtml(row.jumlahPinjam ?? row.jumlahUnit ?? 1)}</td>
      <td class="px-4 py-4 text-center">${renderStatusChip({ status: row.status })}</td>
      <td class="whitespace-nowrap px-1 py-4">${renderActions(row, "h-8 w-8")}</td>
    </tr>`;
}

/**
 * Render kartu peminjaman untuk tampilan mobile (< md).
 */
function renderCard(row, index, start) {
  const name = personName(row);
  const org = organizationName(row);
  const delay = Math.min(index, 11) * 40;
  return `<article class="pd-rise-in rounded-xl border border-slate-100 bg-white p-4 shadow-sm" style="animation-delay:${delay}ms">
      <div class="flex items-start justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2.5">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-semibold text-white">${escapeHtml(initials(name))}</span>
          <span class="min-w-0">
            <span class="block truncate text-sm font-semibold text-slate-800">${escapeHtml(name)}</span>
            <span class="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">${renderOrganisasiLogo(org, row.peminjam?.logoUrl || row.logoPeminjamUrl, 'h-3.5 w-3.5')}<span>${escapeHtml(org)}</span></span>
          </span>
        </div>
        <div class="shrink-0">${renderStatusChip({ status: row.status })}</div>
      </div>
      <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div class="col-span-2">
          <dt class="text-slate-400">Barang Dipinjam</dt>
          <dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(itemName(row))}</dd>
        </div>
        <div>
          <dt class="text-slate-400">Tanggal Mulai</dt>
          <dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(dateLabel(row.startDate || row.mulai || row.tanggalMulai))}</dd>
        </div>
        <div>
          <dt class="text-slate-400">Tanggal Selesai</dt>
          <dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(dateLabel(row.endDate || row.selesai || row.tanggalSelesai))}</dd>
        </div>
        <div>
          <dt class="text-slate-400">Tanggal Pengambilan</dt>
          <dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(isBorrowed(row) ? dateLabel(row.tanggalPengambilan) : "—")}</dd>
        </div>
        <div>
          <dt class="text-slate-400">Jumlah Unit</dt>
          <dd class="mt-0.5 font-medium text-slate-700">${escapeHtml(row.jumlahPinjam ?? row.jumlahUnit ?? 1)}</dd>
        </div>
      </dl>
      <div class="mt-3 flex justify-end gap-1 border-t border-slate-100 pt-3">
        ${renderActions(row, "h-10 w-10")}
      </div>
    </article>`;
}

function renderTableRows() {
  if (isLoading) {
    return renderTableLoadingRow({ colspan: 9, message: "Memuat data peminjaman..." });
  }
  const { start, pageRows } = getVisiblePageRows();
  if (!pageRows.length) return renderEmptyState({ colspan: 9 });
  return pageRows.map((row, index) => renderTableRow(row, index, start)).join("");
}

function renderCards() {
  if (isLoading) {
    return renderContainerLoading({ message: "Memuat data peminjaman..." });
  }
  const { start, pageRows } = getVisiblePageRows();
  if (!pageRows.length) return renderEmptyState({});
  return pageRows.map((row, index) => renderCard(row, index, start)).join("");
}

import { renderPagination as renderSharedPagination } from "../ui/pagination.js";

function renderPagination() {
  const pages = Math.max(1, Math.ceil(visibleRows().length / PAGE_SIZE));
  return renderSharedPagination({
    currentPage,
    totalPages: pages,
    prevAction: "prev",
    nextAction: "next",
    showNumbers: false,
    className: "justify-end",
  });
}

function isPickupNotStarted(data = pickupData) {
  return Boolean(data?.startDate && todayIsoDate() < data.startDate);
}

function renderModal() {
  if (pickupModal) {
    const isNotStarted = isPickupNotStarted();
    const minDate = pickupData.startDate || todayIsoDate();
    const maxDate = pickupData.endDate || "";
    const dateBoxClass = isNotStarted
      ? "relative flex h-12 w-full cursor-not-allowed items-center rounded-xl border border-slate-200 bg-slate-100 px-4 opacity-60"
      : `relative flex h-12 w-full cursor-pointer items-center rounded-xl border ${pickupData.tanggalError ? "border-rose-400" : "border-slate-200"} bg-white px-4 transition-colors hover:border-slate-300 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15`;
    const photoButtonClass = isNotStarted
      ? "flex min-h-[150px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-100 p-4 text-center opacity-60 cursor-not-allowed"
      : `flex min-h-[150px] w-full flex-col items-center justify-center rounded-2xl border border-dashed ${pickupData.fotoError ? "border-rose-400" : "border-slate-300"} bg-slate-50 p-4 text-center transition-colors hover:bg-slate-100`;
    return `<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4" data-modal-backdrop>
      <section role="dialog" aria-modal="true" aria-labelledby="pickup-title" class="pd-pop-in max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="pickup-title" class="text-2xl font-semibold tracking-tight text-slate-900">Pengambilan Barang</h2>
        ${isNotStarted ? `<div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2">
          <span>⚠️</span>
          <span><strong>Perhatian:</strong> Periode peminjaman baru dimulai pada tanggal <strong>${escapeHtml(dateLabel(pickupData.startDate))}</strong>. Pengambilan barang belum dapat diproses sebelum tanggal mulai.</span>
        </div>` : ''}
        <div class="mt-5 space-y-4 text-sm">
          <div>
            <label for="tanggal-pengambilan" class="mb-2 block text-sm font-semibold text-slate-900">Tanggal Pengambilan</label>
            <div data-action="open-pickup-date" ${isNotStarted ? 'aria-disabled="true"' : ''} class="${dateBoxClass}">
              <span id="pickup-date-display" class="pointer-events-none flex-1 text-sm ${pickupData.tanggalPengambilan && !isNotStarted ? 'text-slate-800' : 'text-slate-400'}">${pickupData.tanggalPengambilan && !isNotStarted ? escapeHtml(dateLabel(pickupData.tanggalPengambilan)) : 'Pilih Tanggal'}</span>
              <span class="pointer-events-none ml-3 text-slate-400">${renderIcon('CalendarDays', 'h-5 w-5 text-slate-400')}</span>
              <input type="date" id="tanggal-pengambilan" aria-label="Pilih tanggal pengambilan" min="${escapeHtml(minDate)}" ${maxDate ? `max="${escapeHtml(maxDate)}"` : ''} value="${escapeHtml(isNotStarted ? '' : pickupData.tanggalPengambilan)}" ${isNotStarted ? 'disabled' : ''} class="pointer-events-none absolute inset-0 h-full w-full ${isNotStarted ? 'cursor-not-allowed' : 'cursor-pointer'} opacity-0" style="color-scheme:light">
            </div>
            ${pickupData.tanggalError ? `<p id="pickup-date-error" role="alert" class="mt-1 text-xs text-rose-600">${escapeHtml(pickupData.tanggalError)}</p>` : ''}
          </div>
          <div><p class="mb-2 text-sm font-semibold text-slate-900">Foto Barang</p><button type="button" data-action="choose-pickup-photo" data-file-drop data-file-drop-input="pickup-photo" ${isNotStarted ? 'disabled aria-disabled="true"' : ''} class="${photoButtonClass}">${pickupData.fotoPengambilan && !isNotStarted ? `<img src="${escapeHtml(pickupData.fotoPengambilan)}" alt="Foto barang" class="max-h-32 rounded-lg object-contain">` : `<img src="assets/img/Image-Dropbox.png" alt="" class="mb-2 h-10 w-10 object-contain"><span class="text-xs font-semibold text-slate-700">Seret foto ke sini, atau Pilih File</span><span class="mt-1 text-[10px] text-slate-400">File harus berformat JPG atau PNG dengan ukuran maksimal 2 MB.</span>`}</button><input id="pickup-photo" type="file" accept="image/jpeg,image/png,image/jpg" ${isNotStarted ? 'disabled' : ''} class="sr-only">${pickupData.error ? `<p class="mt-1 text-xs text-rose-600">${escapeHtml(pickupData.error)}</p>` : ""}${pickupData.fotoError ? `<p role="alert" class="mt-1 text-xs text-rose-600">${escapeHtml(pickupData.fotoError)}</p>` : ""}</div>
        </div>
        <div class="mt-6 flex justify-end gap-3"><button type="button" data-action="close-pickup" class="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 button-hover-soft-red">Batal</button><button type="button" data-action="submit-pickup" ${isNotStarted ? 'disabled class="rounded-xl bg-slate-300 px-6 py-3 text-sm font-semibold text-slate-500 cursor-not-allowed shadow-none"' : 'class="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm button-hover-soft-primary"'}>Kirim</button></div>
      </section>
    </div>`;
  }
  if (confirmModal) {
    if (confirmModal.type === "reject-reason") {
      return `<div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4" data-modal-backdrop>
        <section role="dialog" aria-modal="true" aria-labelledby="reject-loan-title" class="pd-pop-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
          <h2 id="reject-loan-title" class="text-xl font-bold tracking-tight text-slate-900">Permohonan Ditolak</h2>
          <div class="mt-5 space-y-2">
            <label for="form-alasan-penolakan-peminjaman" class="block text-sm font-semibold text-slate-900">Alasan Penolakan</label>
            <textarea id="form-alasan-penolakan-peminjaman" rows="3" placeholder="Masukkan alasan penolakan" style="resize: none" class="w-full resize-none rounded-xl border ${rejectReasonError ? "border-red-300" : "border-slate-200"} bg-white px-4 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-slate-300 focus:ring-2 focus:ring-slate-100">${escapeHtml(rejectReason)}</textarea>
            ${rejectReasonError ? `<div id="reject-loan-reason-error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ${rejectReasonValidationCount > 0 ? "validation-blink" : ""}">Alasan penolakan wajib diisi.</div>` : ""}
          </div>
          <div class="mt-6 flex items-center justify-end gap-3">
            <button type="button" data-action="close-confirm-modal" class="h-12 rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-600 button-hover-soft-red">Batal</button>
            <button type="button" data-action="submit-reject-reason" data-id="${escapeHtml(String(confirmModal.id))}" class="h-12 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground button-hover-soft-primary">Kirim</button>
          </div>
        </section>
      </div>`;
    }
    const isApprove = confirmModal.type === "approve";
    return renderModalComponent({
      variant: isApprove ? "approve" : "reject",
      title: isApprove
        ? "Setujui pengajuan peminjaman?"
        : "Tolak pengajuan peminjaman?",
      description: isApprove
        ? "Saya yakin ingin menyetujui peminjaman ini"
        : "Saya yakin ingin menolak peminjaman ini",
      actions: [
        {
          label: "Kembali",
          action: isApprove ? "close-confirm-modal" : "back-to-reject-reason",
          variant: "outline",
          className: "w-1/2 rounded-xl button-hover-soft-neutral",
        },
        {
          label: isApprove ? "Setujui" : "Tolak",
          action: isApprove ? "execute-approve" : "execute-reject",
          dataId: String(confirmModal.id),
          variant: "default",
          className: isApprove
            ? "w-1/2 rounded-xl bg-emerald-600 text-white button-hover-soft-green"
            : "w-1/2 rounded-xl bg-rose-600 text-white button-hover-soft-red",
        },
      ],
    });
  }

  if (feedbackModal) {
    return renderModalComponent({
      variant: feedbackModal.variant,
      title: feedbackModal.title,
      description: feedbackModal.description,
      primaryAction: {
        label: "Tutup",
        action: "close-feedback-modal",
        className: "w-full rounded-xl bg-primary text-white button-hover-soft-neutral",
      },
    });
  }

  if (!modalRow) return "";
  const row = modalRow;
  const item = row.inventaris || row.barang || {};
  const name = item.namaBarang || row.namaBarang || "Barang inventaris";
  const org = organizationName(row);
  const borrower = row.peminjam || row.pengguna || {};
  const borrowerName = borrower.nama || row.namaPeminjam || "—";
  const borrowerNim = borrower.nim || row.nim || "—";
  const statusValue = String(row.status || "");
  const isDipinjam = row.status === STATUS_PEMINJAMAN.DIPINJAM || statusValue.toLowerCase() === "dipinjam";
  const isTerlambat = row.status === STATUS_PEMINJAMAN.TERLAMBAT || statusValue.toLowerCase() === "terlambat";
  const isDitolak = row.status === STATUS_PEMINJAMAN.DITOLAK || statusValue.toLowerCase() === "ditolak";
  const daysLate = row.waktuTerlambat || 3;
  const dateColumns = [
    { label: "Tanggal Pengajuan", value: dateLabel(row.tanggalPengajuan || row.createdAt) },
    { label: "Tanggal Mulai", value: dateLabel(row.startDate || row.mulai) },
    ...(isDipinjam ? [{ label: "Tanggal Pengambilan", value: dateLabel(row.tanggalPengambilan) }] : []),
    { label: "Tanggal Selesai", value: dateLabel(row.endDate || row.selesai) },
  ];
  return `
    <div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4" data-modal-backdrop>
      <section role="dialog" aria-modal="true" aria-labelledby="detail-title" class="pd-pop-in max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 sm:p-8 shadow-xl">
        <div class="flex items-start justify-between gap-4">
          <h2 id="detail-title" class="text-2xl font-semibold tracking-tight text-slate-900">Detail Peminjaman</h2>
          <button type="button" data-action="close-modal" aria-label="Tutup detail" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors active:scale-95 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">${renderIcon("X", "h-5 w-5")}</button>
        </div>
        <div class="mt-6 space-y-6 text-sm">
          <div class="flex items-center justify-between gap-6">
            <p class="text-base font-medium text-slate-900">Nama Peminjam</p>
            <div class="text-right"><p class="text-base font-medium text-slate-800">${escapeHtml(borrowerName)}</p><p class="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">${renderOrganisasiLogo(org, borrower.logoUrl || row.logoPeminjamUrl, 'h-4 w-4')}<span>${escapeHtml(org)}</span></p></div>
          </div>
          <div class="flex items-center justify-between gap-6"><p class="text-base font-medium text-slate-900">NIM</p><p class="text-base font-medium text-slate-800">${escapeHtml(borrowerNim)}</p></div>
          <div class="flex items-center justify-between gap-6"><p class="text-base font-medium text-slate-900">Nama Barang</p><p class="text-base font-medium text-slate-800 text-right">${escapeHtml(name)}</p></div>
          <div class="flex items-center justify-between gap-6"><p class="text-base font-medium text-slate-900">Jumlah Unit</p><p class="text-base font-medium text-slate-800">${escapeHtml(row.jumlahPinjam ?? row.jumlahUnit ?? 1)}</p></div>
          <div class="grid grid-cols-1 gap-4 ${dateColumns.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} sm:gap-0 sm:divide-x sm:divide-slate-300">
            ${dateColumns.map((date, index) => `<div class="text-center ${index === 0 ? 'sm:px-2' : 'sm:px-4'}"><p class="text-base font-medium text-slate-900">${date.label}</p><p class="mt-3 text-base font-medium text-slate-800">${escapeHtml(date.value)}</p></div>`).join("")}
          </div>
          ${isDipinjam && row.fotoPengambilan ? `<div><p class="text-sm font-medium text-slate-900">Foto Barang Saat Diambil</p><img src="${escapeHtml(row.fotoPengambilan)}" alt="Foto barang saat diambil" class="mt-2 max-h-48 rounded-xl object-contain"></div>` : ""}
          <div class="flex items-center justify-between gap-6"><p class="text-base font-medium text-slate-900">Status</p><div class="flex items-center gap-2">${renderStatusChip({ status: row.status })}${isTerlambat ? `<span class="relative inline-flex items-center text-rose-600" title="Waktu Terlambat: ${daysLate} Hari">${renderIcon("AlertCircle", "h-5 w-5")}</span>` : ""}</div></div>
          ${isDitolak ? `<div><p class="mb-2 text-base font-medium text-slate-900">Alasan Penolakan</p><div class="rounded-2xl border border-slate-100 bg-white px-5 py-4 text-base font-medium text-slate-700">${escapeHtml(row.alasanPenolakan || "Peminjaman tidak dapat diproses karena alasan operasional")}</div></div>` : ""}
          <div><p class="mb-2 text-base font-medium text-slate-900">Keperluan Peminjaman Barang</p><div class="rounded-2xl border border-slate-100 bg-white px-5 py-4 text-base font-medium text-slate-800">${escapeHtml(row.keperluan || "Seminar BEM")}</div></div>
        </div>
        <div class="mt-6 flex justify-end"><button type="button" data-action="close-modal" class="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground button-hover-soft-neutral">Tutup</button></div>
      </section>
    </div>`;
}

async function loadRows() {
  const all = await getKelolaPeminjaman();
  return all || [];
}

function renderContent() {
  const count = visibleRows().length;
  const nAktif = countActiveFilters();
  return `<section class="pd-page-in w-full px-5 pb-8 pt-8 sm:px-6 lg:px-7">
    <div class="mb-9"><h1 class="text-3xl font-semibold tracking-tight text-slate-900">Kelola Peminjaman</h1><p class="mt-1 text-sm text-slate-400">Pantau dan kelola pengajuan peminjaman barang dari peminjam.</p></div>
    <div class="rounded-xl bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.025)] sm:p-6">
      <div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 class="text-lg font-semibold text-slate-900">List Peminjam</h2>
        <div class="flex items-center gap-3">
          ${renderSearchInput({ id: "search-peminjam", value: searchTerm, placeholder: "Cari nama peminjam", ariaLabel: "Cari nama peminjam", className: "w-full sm:w-[260px]" })}
          ${renderFilterButton({
            id: "btn-filter-peminjaman",
            action: "open-filter-dialog",
            title: "Filter kelola peminjaman",
            ariaLabel: "Filter kelola peminjaman",
            countActive: nAktif,
          })}
        </div>
      </div>
      ${toastMessage ? `<div role="status" class="mb-3 rounded-lg px-4 py-2 text-sm ${toastType === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}">${escapeHtml(toastMessage)}</div>` : ""}
      <div class="space-y-4">
        <!-- Daftar Kartu (mobile < md) -->
        <div class="space-y-3 md:hidden" data-card-list>
          ${renderCards()}
        </div>

        <!-- Tabel (desktop >= md) -->
        <div class="hidden w-full overflow-x-auto md:block"><table class="w-full min-w-full border-collapse text-left">
        <thead>
            <tr class="border-b border-slate-100 text-sm leading-[140%] tracking-normal text-slate-400">
            <th class="px-4 py-4 text-center font-semibold">No</th>
            <th class="px-4 py-4 font-semibold">Nama Peminjam</th>
            <th class="px-4 py-4 font-semibold">Barang Dipinjam</th>
            <th class="px-4 py-4 text-center font-semibold">Tanggal Mulai</th>
            <th class="px-4 py-4 text-center font-semibold">Tanggal Pengambilan</th>
            <th class="px-4 py-4 text-center font-semibold">Tanggal Selesai</th>
            <th class="px-4 py-4 text-center font-semibold">Jumlah Unit</th>
            <th class="px-4 py-4 text-center font-semibold">Status</th>
            <th class="px-4 py-4 text-center font-semibold">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${renderTableRows()}
        </tbody>
        </table>
        </div>
      </div>
      <div class="mt-6 flex items-center justify-between gap-3"><p class="text-xs text-slate-400">Menampilkan ${count ? Math.min((currentPage - 1) * PAGE_SIZE + 1, count) : 0}–${Math.min(currentPage * PAGE_SIZE, count)} dari ${count} pengajuan</p>${renderPagination()}</div>
    </div>
  </section>
  ${renderModal()}
  <dialog id="dialog-filter-peminjaman" aria-labelledby="filter-peminjaman-title" style="width: min(512px, calc(100vw - 2rem)); max-width: none;" class="fixed left-1/2 top-1/2 m-0 max-h-[90dvh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-white p-0 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm">
    <div class="pd-pop-in flex flex-col p-5 sm:p-6">
      <div class="flex items-center justify-between border-b border-border pb-3">
        <div class="flex min-w-0 items-center gap-2">
          <h2 id="filter-peminjaman-title" class="text-base font-semibold leading-tight text-foreground">Filter Kelola Peminjaman</h2>
          ${nAktif > 0 ? `<span class="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">${nAktif}</span>` : ""}
        </div>
        <button type="button" data-action="close-filter-dialog" aria-label="Tutup filter" class="ml-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors active:scale-95 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          ${renderIcon("X", "h-4 w-4")}
        </button>
      </div>

      <form id="form-filter-peminjaman" class="mt-4 space-y-4">
        <div class="space-y-1.5">
          <label for="filter-peminjaman-oki" class="block text-sm font-semibold text-foreground">OKI Peminjam</label>
          <div class="relative">
            <select id="filter-peminjaman-oki" name="oki" style="color: ${okiFilter === "all" ? "var(--muted-foreground)" : "var(--foreground)"};" class="${selectClass("appearance-none pr-10 cursor-pointer")}">
              <option value="" disabled hidden style="color: var(--muted-foreground)" ${okiFilter === "all" ? "selected" : ""}>Pilih OKI</option>
              ${OKI_LIST.map((oki) => `<option value="${escapeHtml(oki)}" style="color: var(--foreground)" ${okiFilter === oki ? "selected" : ""}>${escapeHtml(oki)}</option>`).join("")}
            </select>
            <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center">${renderIcon("ChevronDown", "h-4 w-4")}</span>
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="filter-peminjaman-tanggal" class="block text-sm font-semibold text-foreground">Tanggal Peminjaman</label>
          <div class="relative">
            <button type="button" data-action="open-filter-peminjaman-date" aria-label="Pilih tanggal peminjaman" class="${selectClass("justify-between gap-3 text-left font-normal")}">
              <span id="filter-peminjaman-date-display" class="pointer-events-none flex-1 text-sm ${tanggalFilter ? "text-foreground" : "text-muted-foreground"}">${tanggalFilter ? escapeHtml(dateLabel(tanggalFilter)) : "Pilih Tanggal"}</span>
              <span class="pointer-events-none flex shrink-0 items-center text-muted-foreground">${renderIcon("CalendarDays", "h-5 w-5")}</span>
            </button>
            <input type="date" id="filter-peminjaman-tanggal" name="tanggal" aria-label="Pilih tanggal peminjaman" value="${escapeHtml(tanggalFilter)}" tabindex="-1" aria-hidden="true" class="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0" style="color-scheme:light;appearance:none;-webkit-appearance:none" />
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="filter-peminjaman-status" class="block text-sm font-semibold text-foreground">Status</label>
          <div class="relative">
            <select id="filter-peminjaman-status" name="status" style="color: ${statusFilter === "all" ? "var(--muted-foreground)" : "var(--foreground)"};" class="${selectClass("appearance-none pr-10 cursor-pointer")}">
              <option value="" disabled hidden style="color: var(--muted-foreground)" ${statusFilter === "all" ? "selected" : ""}>Pilih status</option>
              <option style="color: var(--foreground)" value="${STATUS_PEMINJAMAN.DIAJUKAN}" ${statusFilter === STATUS_PEMINJAMAN.DIAJUKAN ? "selected" : ""}>Diajukan</option>
              <option style="color: var(--foreground)" value="${STATUS_PEMINJAMAN.DISETUJUI}" ${statusFilter === STATUS_PEMINJAMAN.DISETUJUI ? "selected" : ""}>Disetujui</option>
              <option style="color: var(--foreground)" value="${STATUS_PEMINJAMAN.DIPINJAM}" ${statusFilter === STATUS_PEMINJAMAN.DIPINJAM ? "selected" : ""}>Dipinjam</option>
              <option style="color: var(--foreground)" value="${STATUS_PEMINJAMAN.DITOLAK}" ${statusFilter === STATUS_PEMINJAMAN.DITOLAK ? "selected" : ""}>Ditolak</option>
            </select>
            <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground flex items-center">${renderIcon("ChevronDown", "h-4 w-4")}</span>
          </div>
        </div>
      </form>

      <div class="mt-5 flex items-center justify-end gap-3">
        <button type="button" data-action="reset-filter-dialog" class="filter-reset-link px-2 py-2.5 text-sm font-semibold text-slate-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">Reset</button>
        <button type="button" data-action="apply-filter-dialog" class="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm button-hover-soft-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">Terapkan</button>
      </div>
    </div>
  </dialog>`;
}

function refresh() {
  if (!rootElement) return;
  const search = rootElement.querySelector("#search-peminjam");
  const selection = search
    ? { start: search.selectionStart, end: search.selectionEnd }
    : null;
  rootElement.innerHTML = renderContent();
  const nextSearch = rootElement.querySelector("#search-peminjam");
  if (
    nextSearch &&
    selection &&
    document.activeElement?.id === "search-peminjam"
  ) {
    nextSearch.focus();
    try {
      nextSearch.setSelectionRange(selection.start, selection.end);
    } catch {}
  }
}

export function render() {
  return renderContent();
}

export async function mount(root) {
  rootElement = root;
  mountFileDropZones(root);
  searchTerm = "";
  currentPage = 1;
  toastMessage = "";
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = null;
  modalRow = null;
  feedbackModal = null;
  okiFilter = "all";
  tanggalFilter = "";
  statusFilter = "all";
  isLoading = true;
  if (rootElement) {
    rootElement.innerHTML = renderContent();
  }
  try {
    rows = await loadRows();
    markNotificationsRead('kelola-peminjaman', [STATUS_PEMINJAMAN.DIAJUKAN], rows);
  } finally {
    isLoading = false;
  }
  rootElement.innerHTML = renderContent();

  clickHandler = async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) {
      if (
        event.target.closest("[data-modal-backdrop]") &&
        event.target === event.target.closest("[data-modal-backdrop]")
      ) {
        modalRow = null;
        pickupModal = null;
        refresh();
      }
      return;
    }
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (action === "close-modal") {
      modalRow = null;
      refresh();
      return;
    }
    if (action === "close-feedback-modal") {
      feedbackModal = null;
      refresh();
      return;
    }
    if (action === "detail") {
      modalRow =
        rows.find((row) => String(row.id || row.idPeminjaman) === String(id)) ||
        null;
      refresh();
      return;
    }
    if (action === "pickup") {
      const row = rows.find((item) => String(item.id || item.idPeminjaman) === String(id));
      const startDate = String(row?.startDate || row?.mulai || row?.tanggalMulai || "").slice(0, 10);
      const endDate = String(row?.endDate || row?.selesai || row?.tanggalSelesai || "").slice(0, 10);
      pickupModal = { id, row };
      pickupData = {
        tanggalPengambilan: "",
        fotoPengambilan: "",
        error: "",
        tanggalError: "",
        fotoError: "",
        startDate,
        endDate,
      };
      refresh();
      return;
    }
    if (action === "close-pickup") {
      pickupModal = null;
      refresh();
      return;
    }
    if (action === "open-pickup-date") {
      if (isPickupNotStarted()) return;
      const dateInput = rootElement.querySelector("#tanggal-pengambilan");
      if (dateInput) {
        if (typeof dateInput.showPicker === "function") dateInput.showPicker();
        else {
          dateInput.focus();
          dateInput.click();
        }
      }
      return;
    }
    if (action === "choose-pickup-photo") {
      if (isPickupNotStarted()) return;
      rootElement.querySelector("#pickup-photo")?.click();
      return;
    }
    if (action === "submit-pickup") {
      // Validasi field: pengambilan hanya boleh dalam periode sewa barang (mulai s.d. selesai)
      pickupData.tanggalError = "";
      pickupData.fotoError = "";

      if (pickupData.startDate && todayIsoDate() < pickupData.startDate) {
        pickupData.tanggalError = `Peminjaman belum dimulai. Pengambilan hanya dapat diproses mulai tanggal ${dateLabel(pickupData.startDate)}.`;
      } else if (!pickupData.tanggalPengambilan) {
        pickupData.tanggalError = "Tanggal pengambilan wajib diisi.";
      } else if (pickupData.startDate && pickupData.tanggalPengambilan < pickupData.startDate) {
        pickupData.tanggalError = `Tanggal pengambilan tidak boleh sebelum tanggal mulai (${dateLabel(pickupData.startDate)}).`;
      } else if (pickupData.endDate && pickupData.tanggalPengambilan > pickupData.endDate) {
        pickupData.tanggalError = `Tanggal pengambilan tidak boleh melebihi tanggal selesai (${dateLabel(pickupData.endDate)}).`;
      }

      if (!pickupData.fotoPengambilan) {
        pickupData.fotoError = "Foto barang wajib diisi.";
      }

      if (pickupData.tanggalError || pickupData.fotoError) {
        refresh();
        return;
      }

      try {
        await updateMockPeminjamanPickup(pickupModal.id, pickupData);
        rows = await loadRows();
        pickupModal = null;
        feedbackModal = { variant: "approve", title: "Pengambilan Berhasil", description: "Data pengambilan barang berhasil disimpan dan status menjadi Dipinjam." };
      } catch (error) {
        pickupData.error = error?.message || "Data pengambilan gagal disimpan.";
      }
      refresh();
      return;
    }
    if (action === "prev") {
      currentPage = Math.max(1, currentPage - 1);
      refresh();
      return;
    }
    if (action === "next") {
      currentPage = Math.min(
        Math.max(1, Math.ceil(visibleRows().length / PAGE_SIZE)),
        currentPage + 1,
      );
      refresh();
      return;
    }
    if (action === "open-filter-dialog") {
      rootElement.querySelector("#dialog-filter-peminjaman")?.showModal();
      return;
    }
    if (action === "open-filter-peminjaman-date") {
      const dateInput = rootElement.querySelector("#filter-peminjaman-tanggal");
      try {
        if (typeof dateInput?.showPicker === "function") dateInput.showPicker();
        else dateInput?.click();
      } catch {
        dateInput?.click();
      }
      return;
    }
    if (action === "close-filter-dialog") {
      rootElement.querySelector("#dialog-filter-peminjaman")?.close();
      return;
    }
    if (action === "reset-filter-dialog") {
      // Reset hanya mengembalikan isian popup ke placeholder awal.
      // Popup tetap terbuka dan filter aktif baru berubah setelah Terapkan diklik.
      const form = rootElement.querySelector("#form-filter-peminjaman");
      const okiSelect = form?.querySelector("#filter-peminjaman-oki");
      const statusSelect = form?.querySelector("#filter-peminjaman-status");
      const dateInput = form?.querySelector("#filter-peminjaman-tanggal");
      const dateDisplay = form?.querySelector("#filter-peminjaman-date-display");
      if (okiSelect) {
        okiSelect.value = "";
        okiSelect.classList.add("!text-muted-foreground");
        okiSelect.style.color = "var(--muted-foreground)";
      }
      if (statusSelect) {
        statusSelect.value = "";
        statusSelect.classList.add("!text-muted-foreground");
        statusSelect.style.color = "var(--muted-foreground)";
      }
      if (dateInput) dateInput.value = "";
      if (dateDisplay) {
        dateDisplay.textContent = "Pilih Tanggal";
        dateDisplay.classList.remove("text-foreground");
        dateDisplay.classList.add("text-muted-foreground");
      }
      return;
    }
    if (action === "apply-filter-dialog") {
      okiFilter =
        rootElement.querySelector("#filter-peminjaman-oki")?.value || "all";
      tanggalFilter =
        rootElement.querySelector("#filter-peminjaman-tanggal")?.value || "";
      statusFilter =
        rootElement.querySelector("#filter-peminjaman-status")?.value || "all";
      currentPage = 1;
      rootElement.querySelector("#dialog-filter-peminjaman")?.close();
      refresh();
      return;
    }
    if (action === "approve") {
      confirmModal = { type: "approve", id };
      refresh();
      return;
    }
    if (action === "reject") {
      rejectReason = "";
      rejectReasonError = "";
      rejectReasonValidationCount = 0;
      confirmModal = { type: "reject-reason", id };
      refresh();
      return;
    }
    if (action === "open-reject-reason") {
      rejectReasonError = "";
      confirmModal = { type: "reject-reason", id: confirmModal?.id || id };
      refresh();
      return;
    }
    if (action === "submit-reject-reason") {
      rejectReason = rootElement.querySelector("#form-alasan-penolakan-peminjaman")?.value.trim() || "";
      if (!rejectReason) {
        rejectReasonError = "Alasan penolakan wajib diisi.";
        rejectReasonValidationCount += 1;
        refresh();
        return;
      }
      rejectReasonError = "";
      confirmModal = { type: "reject", id: button.dataset.id || confirmModal?.id };
      refresh();
      return;
    }
    if (action === "back-to-reject-reason") {
      confirmModal = { type: "reject-reason", id: confirmModal?.id || id };
      refresh();
      return;
    }
    if (action === "close-confirm-modal") {
      confirmModal = null;
      refresh();
      return;
    }
    if (action === "execute-approve" || action === "execute-reject") {
      const isApprove = action === "execute-approve";
      const targetId = button.dataset.id || confirmModal?.id;
      confirmModal = null;
      const nextStatus = isApprove
        ? STATUS_PEMINJAMAN.DISETUJUI
        : STATUS_PEMINJAMAN.DITOLAK;
      try {
        await updateMockPeminjamanStatus(targetId, nextStatus, isApprove ? {} : { alasanPenolakan: rejectReason });
        rows = await loadRows();
        toastType = "success";
        toastMessage = isApprove
          ? "Pengajuan berhasil disetujui."
          : "Pengajuan berhasil ditolak.";
        feedbackModal = isApprove
          ? {
              variant: "approve",
              title: "Pengajuan Disetujui",
              description: "Pengajuan peminjaman barang berhasil disetujui dan status telah diperbarui.",
            }
          : {
              variant: "reject",
              title: "Pengajuan Berhasil Ditolak",
              description: "Pengajuan peminjaman barang berhasil ditolak.",
            };
      } catch (error) {
        toastType = "error";
        toastMessage = error?.message || "Status pengajuan gagal diperbarui.";
      }
      refresh();
      if (toastTimeout) clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => {
        toastMessage = "";
        toastTimeout = null;
        refresh();
      }, 3000);
      return;
    }
  };

  inputHandler = (event) => {
    if (event.target.id === "form-alasan-penolakan-peminjaman") {
      rejectReason = event.target.value;
      if (rejectReasonValidationCount > 0) {
        const textarea = event.target;
        const error = rootElement.querySelector("#reject-loan-reason-error");
        if (rejectReason.trim()) {
          rejectReasonError = "";
          error?.remove();
          textarea.classList.remove("border-red-300");
          textarea.classList.add("border-slate-200");
        } else {
          rejectReasonError = "Alasan penolakan wajib diisi.";
          textarea.classList.remove("border-slate-200");
          textarea.classList.add("border-red-300");
          if (!error) {
            const errorElement = document.createElement("div");
            errorElement.id = "reject-loan-reason-error";
            errorElement.setAttribute("role", "alert");
            errorElement.className = "rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 validation-blink";
            errorElement.textContent = "Alasan penolakan wajib diisi.";
            textarea.insertAdjacentElement("afterend", errorElement);
          }
        }
      }
      return;
    }
    if (event.target.id !== "search-peminjam") return;
    searchTerm = event.target.value;
    currentPage = 1;
    const cursor = event.target.selectionStart;
    const filtered = visibleRows();
    const tbody = rootElement.querySelector("tbody");
    if (tbody) tbody.innerHTML = renderTableRows();
    const cardList = rootElement.querySelector("[data-card-list]");
    if (cardList) cardList.innerHTML = renderCards();
    const footer = rootElement.querySelector(
      ".mt-6.flex.items-center.justify-between",
    );
    if (footer)
      footer.innerHTML = `<p class="text-xs text-slate-400">Menampilkan ${filtered.length ? 1 : 0}–${Math.min(PAGE_SIZE, filtered.length)} dari ${filtered.length} pengajuan</p>${renderPagination()}`;
    const input = rootElement.querySelector("#search-peminjam");
    if (input) {
      input.focus();
      try {
        input.setSelectionRange(cursor, cursor);
      } catch {}
    }
  };

  changeHandler = async (event) => {
    if (["filter-peminjaman-oki", "filter-peminjaman-status"].includes(event.target.id)) {
      event.target.classList.toggle("!text-muted-foreground", !event.target.value);
      event.target.style.color = event.target.value ? "var(--foreground)" : "var(--muted-foreground)";
      return;
    }
    if (event.target.id === "filter-peminjaman-tanggal") {
      const selectedDate = event.target.value;
      const dateDisplay = rootElement.querySelector("#filter-peminjaman-date-display");
      if (dateDisplay) {
        dateDisplay.textContent = selectedDate ? dateLabel(selectedDate) : "Pilih Tanggal";
        dateDisplay.classList.toggle("text-muted-foreground", !selectedDate);
        dateDisplay.classList.toggle("text-foreground", !!selectedDate);
      }
      return;
    }
    if (event.target.id === "tanggal-pengambilan") {
      if (isPickupNotStarted()) return;
      pickupData.tanggalPengambilan = event.target.value;
      pickupData.tanggalError = "";
      const dateDisplay = rootElement.querySelector("#pickup-date-display");
      if (dateDisplay) {
        dateDisplay.textContent = pickupData.tanggalPengambilan
          ? dateLabel(pickupData.tanggalPengambilan)
          : "Pilih Tanggal";
        dateDisplay.classList.toggle("text-slate-400", !pickupData.tanggalPengambilan);
        dateDisplay.classList.toggle("text-slate-800", !!pickupData.tanggalPengambilan);
      }
      rootElement.querySelector("#pickup-date-error")?.remove();
      event.target.parentElement?.classList.remove("border-rose-400");
      return;
    }
    if (event.target.id !== "pickup-photo") return;
    if (isPickupNotStarted()) return;
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateFotoFile(file);
    if (error) {
      pickupData.error = error;
      refresh();
      return;
    }
    try {
      pickupData.fotoPengambilan = await compressImageToDataUrl(file);
      pickupData.error = "";
      pickupData.fotoError = "";
      refresh();
    } catch {
      pickupData.error = "Gagal memproses foto barang.";
      refresh();
    }
  };

  rootElement.addEventListener("click", clickHandler);
  rootElement.addEventListener("input", inputHandler);
  rootElement.addEventListener("change", changeHandler);
}

export function unmount() {
  unmountFileDropZones(rootElement);
  if (rootElement && clickHandler)
    rootElement.removeEventListener("click", clickHandler);
  if (rootElement && inputHandler)
    rootElement.removeEventListener("input", inputHandler);
  if (rootElement && changeHandler)
    rootElement.removeEventListener("change", changeHandler);
  rootElement = null;
  clickHandler = null;
  inputHandler = null;
  changeHandler = null;
  rows = [];
  modalRow = null;
  feedbackModal = null;
  confirmModal = null;
  okiFilter = "all";
  tanggalFilter = "";
  statusFilter = "all";
}