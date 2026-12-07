/**
 * detail.js — Halaman Detail Inventaris PinjemDulu.
 * Acuan visual: _sumber/src/app/(peminjam)/peminjam/inventaris/[id]/_components/DetailPage.jsx
 */

import { html, raw, escapeHtml } from '../ui/html.js';
import { buttonClass, badgeClass, cardClass, skeletonClass, alertClass } from '../ui/classes.js';
import { renderIcon } from '../ui/icons.js';
import { getInventarisById, getPeminjamanAktif } from '../services/inventaris.js';
import { getSystemToday } from '../services/peminjaman.js';
import { getDetailViewModel } from '../lib/detail-inventaris.js';
import { plainTextToHtml } from '../lib/deskripsi.js';
import { CATALOG_QUERY_KEY, buildKatalogUrl } from '../lib/catalog-nav.js';
import { renderOrganisasiBadge, renderKategoriBadge } from './inventaris.js';
import {
  initScheduleState,
  renderInlineScheduleCalendar,
  mountScheduleCalendar,
} from '../ui/schedule-calendar.js';
import { formatTanggal } from '../lib/format.js';
import { addToKeranjang } from '../state/keranjang.js';

/**
 * Render skeleton loading untuk halaman detail.
 * @returns {import('../ui/html.js').SafeHtml}
 */
export function renderDetailSkeleton() {
  return html`
    <div class="mx-auto w-full max-w-none space-y-4">
      <div class="flex items-center gap-3">
        <div class="${skeletonClass('h-10 w-10 rounded-full')}"></div>
        <div class="${skeletonClass('h-8 w-64 rounded-xl')}"></div>
      </div>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.14fr)_minmax(0,1fr)]">
        <div class="space-y-3">
          <div class="${skeletonClass('aspect-[16/9] w-full rounded-2xl')}"></div>
          <div class="${skeletonClass('h-48 w-full rounded-2xl')}"></div>
        </div>
        <div>
          <div class="${skeletonClass('h-96 w-full rounded-2xl')}"></div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render konten lengkap detail inventaris setelah data tersedia.
 * @param {object} vm - View model dari getDetailViewModel
 * @param {string} hrefKatalog
 * @param {string} [today] - Tanggal sistem (ISO) untuk menandai keterlambatan.
 * @returns {import('../ui/html.js').SafeHtml}
 */
export function renderDetailContent(vm, hrefKatalog = '#/inventaris', today = getSystemToday()) {
  const hrefAjukan = `#/inventaris/${encodeURIComponent(vm.idInventaris)}/ajukan`;

  // Deskripsi aman (baris ganda jadi p, baris tunggal jadi br)
  const deskripsiHtml = vm.deskripsiBarang
    ? raw(plainTextToHtml(vm.deskripsiBarang))
    : html`<p class="text-sm text-zinc-400">Deskripsi belum tersedia.</p>`;

  // Gambar atau fallback
  const imageMarkup = vm.thumbnail
    ? html`
        <img
          src="${vm.thumbnail}"
          alt="Gambar ${vm.namaBarang}"
          class="h-full w-full object-contain p-4"
          loading="lazy"
          onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\'flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-400\'><svg class=\'h-12 w-12\' xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'1.6\'><path d=\'m7.5 4.27 9 5.15\'/><path d=\'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\'/><path d=\'m3.3 7 8.7 5 8.7-5\'/><path d=\'M12 22V12\'/></svg><span class=\'text-sm font-medium\'>Tanpa gambar</span></div>';"
        />
      `
    : html`
        <div class="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-400">
          ${renderIcon('Package', 'h-12 w-12')}
          <span class="text-sm font-medium">Tanpa gambar</span>
        </div>
      `;

  // Tombol Ajukan & Peringatan
  let alertBox = raw('');
  let buttonMarkup = raw('');

  if (vm.ajukanStatus.code === 'OKI_SENDIRI') {
    alertBox = html`
      <div role="alert" class="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 mb-5">
        <span class="mt-0.5 shrink-0">${renderIcon('Ban', 'h-5 w-5')}</span>
        <div class="text-xs leading-relaxed sm:text-sm">
          <p class="font-semibold">Barang milik OKI Anda</p>
          <p class="mt-0.5 opacity-90">${vm.ajukanStatus.alasan}</p>
        </div>
      </div>
    `;
    buttonMarkup = html`
      <button
        type="button"
        disabled
        aria-disabled="true"
        class="${buttonClass({ size: 'sm' })} w-full rounded-2xl font-semibold opacity-60 cursor-not-allowed"
      >
        ${renderIcon('Ban', 'mr-2 h-4 w-4')}
        <span>Barang Milik OKI Anda</span>
      </button>
    `;
  } else if (vm.ajukanStatus.code === 'INVENTARIS_RUSAK') {
    alertBox = html`
      <div role="alert" class="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900 mb-5">
        <span class="mt-0.5 shrink-0 text-rose-600">${renderIcon('AlertTriangle', 'h-5 w-5')}</span>
        <div class="text-xs leading-relaxed sm:text-sm">
          <p class="font-semibold">Barang Dalam Kondisi Rusak</p>
          <p class="mt-0.5 opacity-90">${vm.ajukanStatus.alasan}</p>
        </div>
      </div>
    `;
    buttonMarkup = html`
      <button
        type="button"
        disabled
        aria-disabled="true"
        class="${buttonClass({ size: 'sm' })} w-full rounded-2xl font-semibold opacity-60 cursor-not-allowed"
      >
        ${renderIcon('AlertTriangle', 'mr-2 h-4 w-4')}
        <span>Barang Rusak (Tidak Dapat Dipinjam)</span>
      </button>
    `;
  } else if (vm.ajukanStatus.code === 'STOK_HABIS') {
    buttonMarkup = html`
      <button
        type="button"
        disabled
        aria-disabled="true"
        class="${buttonClass({ size: 'sm' })} w-full rounded-2xl font-semibold opacity-60 cursor-not-allowed"
      >
        ${renderIcon('Ban', 'mr-2 h-4 w-4')}
        <span>Stok Tidak Tersedia</span>
      </button>
    `;
  } else if (vm.ajukanStatus.code === 'STOK_TERLAMBAT') {
    alertBox = html`
      <div role="alert" class="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900 mb-5">
        <span class="mt-0.5 shrink-0 text-rose-600">${renderIcon('AlertTriangle', 'h-5 w-5')}</span>
        <div class="text-xs leading-relaxed sm:text-sm">
          <p class="font-semibold">Stok Terlambat Dikembalikan</p>
          <p class="mt-0.5 opacity-90">${vm.ajukanStatus.alasan}</p>
        </div>
      </div>
    `;
    buttonMarkup = html`
      <button
        type="button"
        disabled
        aria-disabled="true"
        class="${buttonClass({ size: 'sm' })} w-full rounded-2xl font-semibold opacity-60 cursor-not-allowed"
      >
        ${renderIcon('Clock', 'mr-2 h-4 w-4')}
        <span>Stok Belum Dikembalikan</span>
      </button>
    `;
  } else {
    buttonMarkup = html`
      <div class="flex flex-col gap-2">
        <a
          href="${hrefAjukan}"
          id="btn-ajukan-peminjaman"
          aria-label="Ajukan peminjaman ${vm.namaBarang}"
          class="${buttonClass({ variant: 'default', size: 'sm' })} w-full rounded-2xl font-semibold shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          Ajukan Peminjaman
        </a>
        <button
          type="button"
          id="btn-tambah-keranjang"
          data-action="tambah-keranjang"
          data-id="${vm.idInventaris}"
          aria-label="Tambah ${vm.namaBarang} ke keranjang"
          class="${buttonClass({ variant: 'outline', size: 'sm' })} w-full rounded-2xl font-semibold gap-2"
        >
          ${renderIcon('ShoppingCart', 'h-4 w-4')}
          <span>Tambah ke Keranjang</span>
        </button>
      </div>
    `;
  }

  // Kalender jadwal tampil langsung di kolom kanan halaman detail.
  const adaJadwal = vm.jadwal.length > 0;

  const jadwalSection = adaJadwal
    ? html`
        <div data-schedule-inline>
          ${renderInlineScheduleCalendar(
            initScheduleState({ bookings: vm.jadwal, today }),
            { bookings: vm.jadwal, today }
          )}
        </div>
      `
    : html`
        <div class="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
          <p class="text-sm font-semibold text-zinc-900">Belum ada jadwal peminjaman</p>
          <p class="mt-1 text-xs text-zinc-500">
            Saat ini belum ada kegiatan yang memesan barang ini di masa mendatang.
          </p>
        </div>
      `;

  return html`
    <div class="pd-page-in mx-auto w-full max-w-none">
      <!-- Baris Header Navigasi -->
      <div class="mb-4 flex items-start justify-between gap-3">
        <div class="flex min-w-0 items-start gap-3">
          <a
            href="${hrefKatalog}"
            aria-label="Kembali ke katalog inventaris"
            class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition active:scale-95 button-hover-soft-neutral"
          >
            ${renderIcon('ArrowLeft', 'h-3.5 w-3.5')}
          </a>
          <h1 class="truncate text-base font-semibold tracking-tight text-zinc-900">
            ${vm.namaBarang}
          </h1>
        </div>
        <div>
          ${renderKategoriBadge(vm.namaKategori)}
        </div>
      </div>

      <!-- Grid Konten 2 Kolom -->
      <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.14fr)_minmax(0,1fr)]">
        <!-- Kolom Kiri: Foto Besar + Detail Barang -->
        <div class="space-y-2.5">
          <div class="pd-fade-in overflow-hidden rounded-xl">
            <div class="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-zinc-100">
              ${imageMarkup}
            </div>
          </div>

          <div class="${cardClass('overflow-hidden rounded-xl shadow-sm bg-white border border-zinc-200 p-4 space-y-4')}">
            <header>
              <h2 class="text-sm font-semibold text-zinc-900">
                Detail Barang Inventaris
              </h2>
            </header>

            ${alertBox}

            <!-- Baris Informasi -->
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-3 text-xs">
                <span class="font-medium text-zinc-700">Ketersediaan Unit</span>
                <span class="text-right font-medium text-zinc-800">
                  <span>${vm.isRusak ? 0 : vm.sisaBerikutnya} dari ${vm.totalBarang}</span>
                  ${!vm.isRusak && vm.tanggalPalingCepat
                    ? html`<span class="mt-0.5 block text-[11px] text-zinc-500">Per ${formatTanggal(vm.tanggalPalingCepat)}</span>`
                    : ''}
                </span>
              </div>

              <div class="flex items-center justify-between gap-3 text-xs">
                <span class="font-medium text-zinc-700">Kondisi</span>
                <span class="${badgeClass(vm.isRusak ? 'danger' : 'success')}">${vm.labelKondisi}</span>
              </div>

              <div class="flex items-center justify-between gap-3 text-xs">
                <span class="font-medium text-zinc-700">Ketersediaan</span>
                <div>
                  ${vm.tersedia
                    ? html`<span class="${badgeClass('success')}">Tersedia</span>`
                    : vm.isRusak
                      ? html`<span class="${badgeClass('danger')}">Rusak (Tidak Tersedia)</span>`
                      : html`<span class="${badgeClass('danger')}">Tidak Tersedia</span>`}
                </div>
              </div>

              <div class="flex items-center justify-between gap-3 text-xs">
                <span class="font-medium text-zinc-700">Pemilik Inventaris</span>
                <div>${renderOrganisasiBadge(vm.namaOrganisasi, vm.logoUrl)}</div>
              </div>
            </div>

            <!-- Deskripsi Barang -->
            <div>
              <span class="mb-1.5 block text-sm font-medium text-zinc-700">
                Deskripsi
              </span>
              <div class="text-[11px] leading-relaxed text-zinc-600">
                ${deskripsiHtml}
              </div>
            </div>

            <!-- Tombol Aksi -->
            <div class="pt-1">
              ${buttonMarkup}
            </div>
          </div>
        </div>

        <!-- Kolom Kanan: Jadwal Peminjaman -->
        <section aria-labelledby="jadwal-heading">
          <div class="mb-3">
            <h2 id="jadwal-heading" class="text-sm font-semibold text-zinc-900">
              Jadwal Peminjaman
            </h2>
            <p class="mt-0.5 text-xs leading-4 text-zinc-500">
              Klik jadwal untuk melihat ketersediaan!
            </p>
          </div>
          ${jadwalSection}
        </section>
      </div>
    </div>
  `;
}

/**
 * Render kerangka awal halaman detail inventaris (skeleton).
 * @param {object} [ctx]
 * @returns {string}
 */
export function render(ctx = {}) {
  void ctx;
  return html`
    <div id="detail-page-root" class="w-full">
      ${renderDetailSkeleton()}
    </div>
  `.toString();
}

/**
 * Pasang interaksi dan fetch data detail inventaris.
 * @param {HTMLElement} root
 * @param {object} [ctx]
 * @returns {() => void} unmount callback
 */
export async function mount(root, ctx = {}) {
  if (!root) return;

  const container = root.querySelector('#detail-page-root') || root;
  const id = ctx.params?.id || '';

  // Dapatkan URL katalog dari query yang tersimpan di sessionStorage
  let hrefKatalog = '#/inventaris';
  try {
    const savedQuery = sessionStorage.getItem(CATALOG_QUERY_KEY);
    if (savedQuery) {
      hrefKatalog = buildKatalogUrl('#/inventaris', savedQuery);
    }
  } catch {
    /* abaikan */
  }

  if (!id) {
    container.innerHTML = html`
      <div class="w-full">
        <div class="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center sm:p-12">
          <div class="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            ${renderIcon('AlertTriangle', 'h-7 w-7')}
          </div>
          <h2 class="text-lg font-semibold text-zinc-900 sm:text-xl">Barang tidak ditemukan</h2>
          <p class="mx-auto mt-2 max-w-md text-sm text-zinc-500">
            ID barang inventaris tidak valid atau tidak disertakan.
          </p>
          <div class="mt-5">
            <a href="${hrefKatalog}" class="${buttonClass({ variant: 'default' })} rounded-xl button-hover-soft-neutral">
              Kembali ke Katalog
            </a>
          </div>
        </div>
      </div>
    `.toString();
    return;
  }

  let isCancelled = false;
  let scheduleCalendar = null;
  let currentVm = null;

  async function loadDetail() {
    container.innerHTML = renderDetailSkeleton().toString();

    try {
      const [inv, jadwalList] = await Promise.all([
        getInventarisById(id),
        getPeminjamanAktif(id).catch(() => []),
      ]);

      if (isCancelled) return;

      const todayIso = getSystemToday();
      const vm = getDetailViewModel(inv, jadwalList, ctx.user, todayIso);
      currentVm = vm;
      container.innerHTML = renderDetailContent(vm, hrefKatalog, todayIso).toString();

      // Pasang popup kalender jadwal di atas markup yang sudah dirender.
      scheduleCalendar?.unmount();
      scheduleCalendar = mountScheduleCalendar(container, {
        namaBarang: vm.namaBarang,
        totalBarang: vm.totalBarang,
        bookings: vm.jadwal,
        today: todayIso,
      });
    } catch (err) {
      if (isCancelled) return;

      const isNotFound = err?.status === 404 || err?.statusCode === 404;
      if (isNotFound) {
        container.innerHTML = html`
          <div class="w-full">
            <div class="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center sm:p-12">
              <div class="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                ${renderIcon('AlertTriangle', 'h-7 w-7')}
              </div>
              <h2 class="text-lg font-semibold text-zinc-900 sm:text-xl">Barang tidak ditemukan</h2>
              <p class="mx-auto mt-2 max-w-md text-sm text-zinc-500">
                Barang dengan ID yang Anda cari tidak tersedia atau sudah dihapus.
              </p>
              <div class="mt-5">
                <a href="${hrefKatalog}" class="${buttonClass({ variant: 'default' })} rounded-xl">
                  Kembali ke Katalog
                </a>
              </div>
            </div>
          </div>
        `.toString();
        return;
      }

      container.innerHTML = html`
        <div class="w-full">
          <div class="rounded-2xl border border-dashed border-rose-200 bg-rose-50/60 p-6 text-center sm:p-10">
            <div class="mx-auto mb-2 text-rose-600 inline-flex">
              ${renderIcon('AlertTriangle', 'h-7 w-7')}
            </div>
            <h2 class="text-base font-semibold text-zinc-900 sm:text-lg">Gagal memuat detail barang</h2>
            <p class="mx-auto mt-1 max-w-md text-sm text-zinc-500">
              Silakan coba beberapa saat lagi atau kembali ke katalog.
            </p>
            <div class="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                data-action="retry-detail"
                class="${buttonClass({ variant: 'outline' })} rounded-xl gap-2"
              >
                ${renderIcon('RefreshCw', 'h-4 w-4')}
                <span>Coba Lagi</span>
              </button>
              <a href="${hrefKatalog}" class="${buttonClass({ variant: 'ghost' })} rounded-xl">
                Ke Katalog
              </a>
            </div>
          </div>
        </div>
      `.toString();
    }
  }

  loadDetail();

  // Umpan balik singkat pada tombol setelah barang berhasil ditambahkan.
  function flashAddedKeranjang(btn) {
    if (!btn || btn.dataset.added === '1') return;
    const original = btn.innerHTML;
    btn.dataset.added = '1';
    btn.disabled = true;
    btn.innerHTML = `${renderIcon('Check', 'h-4 w-4')}<span>Ditambahkan ke Keranjang</span>`;
    window.setTimeout(() => {
      if (!btn.isConnected) return;
      btn.innerHTML = original;
      btn.disabled = false;
      delete btn.dataset.added;
    }, 1200);
  }

  // Delegasi Event Klik untuk Retry & Tambah ke keranjang (kalender jadwal
  // dikelola komponennya sendiri).
  function handleClick(e) {
    const retryBtn = e.target.closest('[data-action="retry-detail"]');
    if (retryBtn) {
      loadDetail();
      return;
    }

    const tambahBtn = e.target.closest('[data-action="tambah-keranjang"]');
    if (tambahBtn) {
      if (!currentVm) return;
      addToKeranjang({
        idInventaris: currentVm.idInventaris,
        jumlah: 1,
        namaBarang: currentVm.namaBarang,
        oki: currentVm.namaOrganisasi,
      });
      flashAddedKeranjang(tambahBtn);
      return;
    }
  }

  container.addEventListener('click', handleClick);

  return function unmount() {
    isCancelled = true;
    container.removeEventListener('click', handleClick);
    scheduleCalendar?.unmount();
    scheduleCalendar = null;
  };
}
