/**
 * navbar.js — Header aplikasi (bilah atas) PinjemDulu.
 */

import { renderIcon } from './icons.js';
import { escapeHtml } from './html.js';

/**
 * Render markup header / navbar.
 * @param {{ title: string, icon: string|null, keranjangCount?: number }} props
 * @returns {string}
 */
export function renderNavbar({ title = '', icon = null, keranjangCount = 0 } = {}) {
  const safeTitle = escapeHtml(title || 'PinjemDulu');
  const count = Math.max(0, Number(keranjangCount) || 0);
  const iconHtml = icon
    ? `<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-primary">${renderIcon(icon, 'h-5 w-5')}</span>`
    : '';

  const cartHtml = `
        <a
          href="#/keranjang"
          data-action="open-keranjang"
          aria-label="Buka keranjang peminjaman${count > 0 ? ` (${count} barang)` : ''}"
          class="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ${renderIcon('ShoppingCart', 'h-5 w-5')}
          ${count > 0
            ? `<span class="absolute -right-1.5 -top-1.5 inline-flex h-5 ${count < 10 ? 'w-5 p-0' : 'min-w-[1.25rem] px-1'} shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold leading-none text-white shadow-sm" aria-hidden="true">${count > 99 ? '99+' : count}</span>`
            : ''}
        </a>`;

  return `
    <header class="relative border-b border-zinc-100 bg-white px-4 py-4 sm:px-7">
      <div class="flex min-w-0 items-center gap-3">
        <button
          type="button"
          data-action="open-drawer"
          aria-label="Buka menu"
          class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          ${renderIcon('Menu', 'h-6 w-6')}
        </button>

        <div class="flex min-w-0 flex-1 items-center gap-3">
          ${iconHtml}
          <h1 class="min-w-0 truncate text-xl font-semibold text-zinc-900 sm:text-2xl">
            ${safeTitle}
          </h1>
        </div>

        ${cartHtml}
      </div>
    </header>
  `;
}
