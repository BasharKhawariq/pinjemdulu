/**
 * router.js — Router hash client-side PinjemDulu terintegrasi dengan Route Guard.
 */

import { resolveRoute } from './lib/route-guard.js';
import * as LoginPage from './pages/login.js';
import * as DashboardPeminjamPage from './pages/dashboard-peminjam.js';
import * as DashboardPjPage from './pages/dashboard-pj.js';
import * as InventarisPage from './pages/inventaris.js';
import * as DetailPage from './pages/detail.js';
import * as KelolaInventarisPage from './pages/kelola-inventaris.js';
import * as KelolaPeminjamanPage from './pages/kelola-peminjaman.js';
import * as KelolaPengembalianPage from './pages/kelola-pengembalian.js';
import * as KelolaPengajuanPjPage from './pages/kelola-pengajuan-pj.js';
import * as KelolaPenggunaPage from './pages/kelola-pengguna.js';
import * as KelolaInventarisFormPage from './pages/kelola-inventaris-form.js';
import * as KelolaKategoriPage from './pages/kelola-kategori.js';
import * as AjukanPage from './pages/ajukan.js';
import * as KeranjangPage from './pages/keranjang.js';
import * as PeminjamanPage from './pages/peminjaman.js';
import * as PengembalianPage from './pages/pengembalian.js';
import * as PengajuanPjPage from './pages/pengajuan-pj.js';
import * as TataTertibPage from './pages/tata-tertib.js';
import * as ProfilPage from './pages/profil.js';
import * as ResetPasswordPage from './pages/reset-password.js';
import * as PlaceholderPage from './pages/placeholder.js';
import * as NotFoundPage from './pages/notfound.js';

const MODULES = {
  login: LoginPage,
  'dashboard-peminjam': DashboardPeminjamPage,
  'dashboard-pj': DashboardPjPage,
  inventaris: InventarisPage,
  detail: DetailPage,
  ajukan: AjukanPage,
  keranjang: KeranjangPage,
  peminjaman: PeminjamanPage,
  pengembalian: PengembalianPage,
  'pengajuan-pj': PengajuanPjPage,
  'tata-tertib': TataTertibPage,
  profil: ProfilPage,
  'reset-password': ResetPasswordPage,
  'kelola-inventaris': KelolaInventarisPage,
  'kelola-peminjaman': KelolaPeminjamanPage,
  'kelola-pengembalian': KelolaPengembalianPage,
  'kelola-pengajuan-pj': KelolaPengajuanPjPage,
  'kelola-pengguna': KelolaPenggunaPage,
  'kelola-inventaris-tambah': KelolaInventarisFormPage,
  'kelola-inventaris-ubah': KelolaInventarisFormPage,
  'kelola-kategori': KelolaKategoriPage,
  notfound: NotFoundPage,
};

/**
 * Ekstrak query parameters dari hash URL.
 * @param {string} hash
 * @returns {object}
 */
export function parseQueryParams(hash) {
  if (!hash || typeof hash !== 'string') return {};
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return {};

  const searchParams = new URLSearchParams(hash.slice(qIndex + 1));
  const result = {};
  for (const [key, value] of searchParams.entries()) {
    result[key] = value;
  }
  return result;
}

/**
 * Navigasikan ke path hash baru.
 * @param {string} targetPath
 * @param {boolean} [replace=false]
 */
export function navigate(targetPath, replace = false) {
  if (typeof window === 'undefined') return;

  const formatted = targetPath.startsWith('#') ? targetPath : `#${targetPath}`;
  if (replace) {
    const url = new URL(window.location.href);
    url.hash = formatted;
    window.location.replace(url.href);
  } else {
    window.location.hash = formatted;
  }
}

let currentPageModule = null;
let currentUnmountFn = null;
let lastHashSeen = '';
const KELOLA_INVENTARIS_TAB_KEY = 'pinjemdulu:last-kelola-inventaris-tab';

function unmountCurrentPage(appRoot) {
  if (typeof currentUnmountFn === 'function') {
    try {
      currentUnmountFn();
    } catch {
      /* abaikan */
    }
    currentUnmountFn = null;
  }

  if (currentPageModule && typeof currentPageModule.unmount === 'function') {
    try {
      currentPageModule.unmount(appRoot);
    } catch {
      /* abaikan */
    }
  }

  currentPageModule = null;
}

/**
 * Tangani perubahan rute saat ini dengan Route Guard.
 * @param {HTMLElement} appRoot
 * @param {object} [ctx]
 * @param {() => void} [onRouteResolved]
 */
export async function handleRouteChange(appRoot, ctx = {}, onRouteResolved = null) {
  if (typeof window === 'undefined' || !appRoot) return;

  let currentHash = window.location.hash || '';
  const user = ctx.user || null;

  // Pertahankan tab terakhir pada kelompok Kelola Inventaris/Kelola Kategori
  // ketika pengguna kembali dari halaman lain melalui navigasi sidebar.
  const cleanCurrentHash = currentHash.split('?')[0].replace(/\/+$/, '');
  const cleanPreviousHash = String(lastHashSeen || '').split('?')[0].replace(/\/+$/, '');
  const isKelolaInventoryTab = ['#/kelola/inventaris', '#/kelola/kategori'].includes(cleanCurrentHash);
  const wasOnKelolaInventoryTab = ['#/kelola/inventaris', '#/kelola/kategori'].includes(cleanPreviousHash);
  if (isKelolaInventoryTab && !wasOnKelolaInventoryTab && cleanCurrentHash === '#/kelola/inventaris') {
    try {
      const rememberedTab = window.sessionStorage.getItem(KELOLA_INVENTARIS_TAB_KEY);
      if (rememberedTab === '#/kelola/kategori') {
        currentHash = rememberedTab;
        window.location.hash = rememberedTab;
      }
    } catch { /* sessionStorage dapat tidak tersedia pada mode privat tertentu */ }
  }
  const finalCleanHash = currentHash.split('?')[0].replace(/\/+$/, '');
  if (['#/kelola/inventaris', '#/kelola/kategori'].includes(finalCleanHash)) {
    try { window.sessionStorage.setItem(KELOLA_INVENTARIS_TAB_KEY, finalCleanHash); } catch { /* abaikan */ }
  }
  lastHashSeen = currentHash;

  const resolution = resolveRoute({ hash: currentHash, user });
  if (resolution.type === 'redirect') {
    unmountCurrentPage(appRoot);
    navigate(resolution.to, true);
    return;
  }

  const routeName = resolution.route;
  const targetModule = MODULES[routeName] || NotFoundPage;

  unmountCurrentPage(appRoot);

  currentPageModule = targetModule;

  const pageCtx = {
    ...ctx,
    route: routeName,
    path: currentHash,
    cleanPath: currentHash.split('?')[0],
    params: resolution.params || {},
    query: parseQueryParams(currentHash),
    user,
  };

  if (typeof targetModule.render === 'function') {
    appRoot.innerHTML = targetModule.render(pageCtx);
  }

  if (typeof targetModule.mount === 'function') {
    const maybeUnmount = await targetModule.mount(appRoot, pageCtx);
    if (currentPageModule === targetModule && typeof maybeUnmount === 'function') {
      currentUnmountFn = maybeUnmount;
    }
  }

  if (onRouteResolved) {
    onRouteResolved(pageCtx);
  }
}
