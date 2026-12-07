/** Halaman profil pengguna aktif. */

import { getInitials } from '../lib/navigation.js';
import { ROLE_LABEL } from '../lib/navigation.js';
import { escapeHtml } from '../ui/html.js';
import { renderIcon, renderWhatsappFlag } from '../ui/icons.js';
import { ROLES } from '../lib/constants.js';
import { renderModal as renderModalComponent } from '../ui/modal.js';
import { ubahNama, ubahPassword, ubahWhatsapp, cekPassword } from '../services/auth.js';
import { renderOrganisasiLogo } from '../ui/organisasi-badge.js';

let rootElement = null;
let clickHandler = null;
let submitHandler = null;
let inputHandler = null;
let modalMode = null; // 'password-form', 'password-cancel', 'password-confirm', 'password-success', 'wa-form', 'wa-confirm', 'wa-success', 'nama-form', 'nama-confirm', 'nama-success'
let passwordError = '';
let whatsappError = '';
let namaError = '';
let pendingPasswordLama = '';
let pendingPasswordBaru = '';
let pendingKonfirmasiPassword = '';
let pendingWhatsapp = '';
let pendingNama = '';

function organizationOf(user) {
  return (
    user?.displayOrganization ||
    user?.organisasi?.namaOrganisasi ||
    user?.organisasi?.nama ||
    user?.organisasi?.singkatan ||
    user?.namaOrganisasi ||
    (typeof user?.organisasi === 'string' ? user.organisasi : null) ||
    '—'
  );
}

function organizationBadge(organization, logoUrl = null) {
  return renderOrganisasiLogo(organization, logoUrl, 'h-5 w-5', 'bg-white shadow-xs');
}

function roleLabel(user) {
  return ROLE_LABEL[user?.role] || (user?.role === ROLES.PEMINJAM ? 'Peminjam' : 'PJ Inventaris');
}

function field(label, value) {
  return `
    <div class="grid gap-1.5 sm:grid-cols-[230px_1fr] sm:items-center">
      <dt class="text-base font-medium text-slate-500">${escapeHtml(label)}</dt>
      <dd class="text-base font-medium text-slate-800">${value}</dd>
    </div>
  `;
}

function cleanWaPrefix(num) {
  if (!num) return '';
  return String(num).replace(/^\+?62\s*-?/, '').trim();
}

export function formatNomorWa(num) {
  if (!num) return '';
  const digits = String(num).replace(/\D/g, '').replace(/^0+/, '').replace(/^62/, '');
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 12)}`;
}

export function formatWaDisplay(num) {
  if (!num) return '+62 812-3643-1837';
  const digits = String(num).replace(/\D/g, '').replace(/^0+/, '').replace(/^62/, '');
  if (!digits) return '+62 812-3643-1837';
  return `+62 ${formatNomorWa(digits)}`;
}

function renderModals(user) {
  if (!modalMode) return '';

  // 1. Password Success
  if (modalMode === 'password-success') {
    return renderModalComponent({
      id: 'modal-password-success',
      title: 'Ubah Password berhasil!',
      description: 'Anda telah berhasil merubah password',
      variant: 'success',
      actions: [{ label: 'Kembali', action: 'close-modal', className: 'w-full rounded-xl bg-primary text-primary-foreground button-hover-soft-neutral' }],
    }).toString();
  }

  // 2. Password Confirm
  if (modalMode === 'password-confirm') {
    return renderModalComponent({
      id: 'modal-password-confirm',
      title: 'Ubah Password ?',
      description: 'Periksa kembali data yang akan anda kirim',
      variant: 'send',
      actions: [
        { label: 'Kembali', action: 'back-password-form', variant: 'outline', className: 'w-1/2 rounded-xl button-hover-soft-neutral' },
        { label: 'Kirim', action: 'confirm-password', className: 'w-1/2 rounded-xl bg-primary text-primary-foreground button-hover-soft-primary' },
      ],
    }).toString();
  }

  // 3. Password Cancel confirmation
  if (modalMode === 'password-cancel') {
    return renderModalComponent({
      id: 'modal-password-cancel',
      title: 'Batal Kirim Form ?',
      description: 'Apakah anda yakin ingin batal mengubah password ?',
      variant: 'error',
      actions: [
        { label: 'Kembali', action: 'back-password-form', variant: 'outline', className: 'w-1/2 rounded-xl button-hover-soft-neutral' },
        { label: 'Batalkan', action: 'close-modal', className: 'w-1/2 rounded-xl bg-primary text-primary-foreground button-hover-soft-red' },
      ],
    }).toString();
  }

  // 4. Password Form
  if (modalMode === 'password-form') {
    return `
      <div class="pd-fade-in fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/30 p-4" data-modal-backdrop>
        <section role="dialog" aria-modal="true" aria-labelledby="password-form-title" class="pd-pop-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 text-left shadow-2xl sm:p-7">
          <h2 id="password-form-title" class="text-xl font-bold text-slate-900">Ubah Password</h2>
          <form id="password-form" class="mt-5 space-y-4" novalidate>
            ${passwordInput('password-lama', 'Password Saat Ini')}
            ${passwordInput('password-baru', 'Password Baru')}
            ${passwordInput('konfirmasi-password', 'Konfirmasi Password Baru')}
            <p id="password-form-error" class="text-xs text-rose-600 ${passwordError ? '' : 'hidden'}">${escapeHtml(passwordError)}</p>
            <div class="flex items-center justify-end gap-3 pt-3">
              <button type="button" data-action="cancel-password-modal"
                class="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-600 transition-colors button-hover-soft-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Batal
              </button>
              <button type="submit"
                class="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors button-hover-soft-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Kirim
              </button>
            </div>
          </form>
        </section>
      </div>
    `;
  }

  // 5. WhatsApp Form
  if (modalMode === 'wa-form') {
    const rawWa = user?.noWhatsapp || user?.no_whatsapp || '';
    const cleanNum = formatNomorWa(rawWa);
    return `
      <div class="pd-fade-in fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/30 p-4" data-modal-backdrop>
        <section role="dialog" aria-modal="true" aria-labelledby="wa-form-title" class="pd-pop-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 text-left shadow-2xl sm:p-7">
          <h2 id="wa-form-title" class="text-xl font-bold text-slate-900">Edit Nomor Whatsapp</h2>
          <form id="whatsapp-form" class="mt-5 space-y-4" novalidate>
            <div>
              <label for="edit-no-whatsapp" class="block text-xs font-medium text-slate-500 mb-1.5">Nomor Whatsapp<span class="text-rose-500">*</span></label>
              <div class="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10">
                <span class="inline-flex h-11 items-center border-r border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-600">+62</span>
                <input
                  id="edit-no-whatsapp"
                  name="noWhatsapp"
                  type="tel"
                  value="${escapeHtml(cleanNum)}"
                  placeholder="812-3456-7895"
                  required
                  class="h-11 flex-1 border-0 border-none bg-transparent px-3 text-sm text-slate-800 outline-none ring-0 shadow-none focus:border-0 focus:border-none focus:outline-none focus:ring-0 focus:shadow-none"
                  style="border: none !important; outline: none !important; box-shadow: none !important;"
                />
                <span class="flex items-center justify-center pr-4">
                  ${renderWhatsappFlag()}
                </span>
              </div>
              <p id="whatsapp-form-error" class="mt-1 text-xs text-rose-600 ${whatsappError ? '' : 'hidden'}">${escapeHtml(whatsappError)}</p>
            </div>
            <div class="flex items-center justify-end gap-3 pt-3">
              <button type="button" data-action="close-modal"
                class="inline-flex h-10 w-[108px] items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-600 transition-colors button-hover-soft-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Batal
              </button>
              <button type="submit"
                class="inline-flex h-10 w-[108px] items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors button-hover-soft-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Edit
              </button>
            </div>
          </form>
        </section>
      </div>
    `;
  }

  // 6. WhatsApp Confirm
  if (modalMode === 'wa-confirm') {
    return renderModalComponent({
      id: 'modal-wa-confirm',
      title: 'Edit Nomor Whatsapp ?',
      description: 'Periksa kembali data yang akan anda kirim',
      variant: 'send',
      actions: [
        { label: 'Kembali', action: 'back-wa-form', variant: 'outline', className: 'w-1/2 rounded-xl button-hover-soft-neutral' },
        { label: 'Kirim', action: 'confirm-wa', className: 'w-1/2 rounded-xl bg-primary text-primary-foreground button-hover-soft-primary' },
      ],
    }).toString();
  }

  // 7. WhatsApp Success
  if (modalMode === 'wa-success') {
    return renderModalComponent({
      id: 'modal-wa-success',
      title: 'Nomor Whatsapp berhasil diubah!',
      description: 'Nomor WhatsApp Anda telah berhasil diperbarui.',
      variant: 'success',
      actions: [{ label: 'Kembali', action: 'close-modal', className: 'w-full rounded-xl bg-primary text-primary-foreground button-hover-soft-neutral' }],
    }).toString();
  }

  // 8. Edit Nama Form
  if (modalMode === 'nama-form') {
    const currentNama = user?.nama || user?.namaPengguna || '';
    return `
      <div class="pd-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
        <section role="dialog" aria-modal="true" aria-labelledby="modal-nama-title" class="pd-modal-panel relative w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
          <div class="mb-4 flex flex-col items-center text-center">
            <div class="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-xs">
              ${renderIcon('Pencil', 'h-6 w-6')}
            </div>
            <h3 id="modal-nama-title" class="mt-4 text-lg font-semibold text-slate-900">Ubah Nama Pengguna</h3>
            <p class="mt-1 text-xs text-slate-500">Perubahan nama berlaku di seluruh keanggotaan OKI Anda.</p>
          </div>
          <form id="nama-form" class="space-y-4">
            <div>
              <label for="edit-nama-pengguna" class="block text-xs font-medium text-slate-500">Nama Pengguna<span class="text-rose-500">*</span></label>
              <input
                id="edit-nama-pengguna"
                name="namaPengguna"
                type="text"
                maxlength="100"
                value="${escapeHtml(currentNama)}"
                placeholder="Masukkan nama lengkap"
                required
                class="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
              />
              <p id="nama-form-error" class="mt-1 text-xs text-rose-600 ${namaError ? '' : 'hidden'}">${escapeHtml(namaError)}</p>
            </div>
            <div class="flex items-center justify-end gap-3 pt-3">
              <button type="button" data-action="close-modal"
                class="inline-flex h-10 w-[108px] items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-600 transition-colors button-hover-soft-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Batal
              </button>
              <button type="submit"
                class="inline-flex h-10 w-[108px] items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors button-hover-soft-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Edit
              </button>
            </div>
          </form>
        </section>
      </div>
    `;
  }

  // 9. Edit Nama Confirm
  if (modalMode === 'nama-confirm') {
    return renderModalComponent({
      id: 'modal-nama-confirm',
      title: 'Simpan Perubahan Nama?',
      description: `Nama pengguna akan diubah menjadi "${pendingNama}". Perubahan berlaku di seluruh OKI akun Anda.`,
      variant: 'send',
      actions: [
        { label: 'Kembali', action: 'back-nama-form', variant: 'outline', className: 'w-1/2 rounded-xl button-hover-soft-neutral' },
        { label: 'Simpan', action: 'confirm-nama', className: 'w-1/2 rounded-xl bg-primary text-primary-foreground button-hover-soft-primary' },
      ],
    }).toString();
  }

  // 10. Edit Nama Success
  if (modalMode === 'nama-success') {
    return renderModalComponent({
      id: 'modal-nama-success',
      title: 'Nama Pengguna berhasil diubah!',
      description: 'Nama pengguna Anda telah diperbarui di seluruh keanggotaan OKI.',
      variant: 'success',
      actions: [{ label: 'Kembali', action: 'close-modal', className: 'w-full rounded-xl bg-primary text-primary-foreground button-hover-soft-neutral' }],
    }).toString();
  }

  return '';
}

function passwordInput(id, label) {
  return `
    <label for="${id}" class="block text-xs font-medium text-slate-500">${escapeHtml(label)}<span class="text-rose-500">*</span>
      <span class="relative mt-1.5 block">
        <input id="${id}" name="${id}" type="password" required class="h-10 w-full rounded-xl border border-slate-200 px-3 pr-10 text-sm text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10">
        <button type="button" data-action="toggle-password" data-target="${id}" aria-label="Tampilkan password" class="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-zinc-100 hover:text-slate-600 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">${renderIcon('Eye', 'h-4 w-4')}</button>
      </span>
    </label>
  `;
}

export function render(ctx = {}) {
  const user = ctx.user || {};
  const name = user.nama || user.namaPengguna || 'Pengguna';
  const organization = organizationOf(user);
  const logoUrl = user?.logoUrl || user?.organisasi?.logoUrl || null;
  const initials = getInitials(name) || 'PD';
  const waDisplay = formatWaDisplay(user.noWhatsapp || user.no_whatsapp);

  return `
    <section class="pd-page-in w-full pb-10">
      <!-- Banner Header -->
      <div class="relative h-36 overflow-visible rounded-[24px] bg-gradient-to-br from-blue-700 via-primary to-blue-950 sm:h-40">
        <span class="absolute -right-4 -top-8 h-28 w-28 rounded-full bg-white/10"></span>
        <span class="absolute right-12 top-10 h-24 w-24 rounded-full bg-white/10"></span>
        <span class="absolute -bottom-10 -left-7 h-28 w-28 rounded-full bg-white/10"></span>
      </div>

      <div class="pd-rise-in relative z-10 -mt-12 flex items-center gap-4 px-7 sm:px-10">
        <div data-profil-initials class="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-white bg-blue-500 text-3xl font-semibold text-white shadow-md">
          ${escapeHtml(initials)}
        </div>
        <div class="min-w-0 mt-12">
          <h2 data-profil-name class="truncate text-xl font-semibold tracking-tight text-slate-900">${escapeHtml(name)}</h2>
          <div class="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-slate-500 sm:text-sm">
            <span>${escapeHtml(user.nim || '—')}</span><span class="text-slate-300">•</span>${organizationBadge(organization, logoUrl)}<span>${escapeHtml(organization)}</span>
          </div>
        </div>
      </div>

      <!-- Card 1: Identitas Pengguna -->
      <article class="pd-rise-in mt-9 rounded-2xl bg-white p-7 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-8" style="animation-delay:60ms">
        <h3 class="text-xl font-semibold tracking-tight text-slate-900">Identitas Pengguna</h3>
        <dl class="mt-5 space-y-5">
          <div class="flex items-center justify-between gap-3">
            <div class="grid flex-1 gap-1.5 sm:grid-cols-[230px_1fr] sm:items-center">
              <dt class="text-base font-medium text-slate-500">Nama</dt>
              <dd class="text-base font-medium text-slate-800" data-nama-display>${escapeHtml(name)}</dd>
            </div>
            <button
              type="button"
              data-action="open-nama-modal"
              aria-label="Edit Nama Pengguna"
              title="Edit Nama Pengguna"
              class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              ${renderIcon('Pencil', 'h-4 w-4')}
            </button>
          </div>
          ${field('NIM', escapeHtml(user.nim || '—'))}
          ${field('Organisasi', `<span class="inline-flex items-center gap-2">${organizationBadge(organization, logoUrl)}${escapeHtml(organization)}</span>`)}
          ${field('Role', `<span class="inline-flex rounded-lg bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">${escapeHtml(roleLabel(user))}</span>`)}
          ${
            Array.isArray(user.organisasiList) && user.organisasiList.length > 1
              ? field(
                  'Keanggotaan OKI',
                  `<div class="flex flex-wrap gap-2">${user.organisasiList
                    .map((org) => {
                      const isCurrent =
                        (user.idOrganisasi != null && String(org.idOrganisasi) === String(user.idOrganisasi)) ||
                        org.isActive === true;
                      const orgName = org.singkatan || org.namaOrganisasi || `OKI ${org.idOrganisasi}`;
                      const orgRole = roleLabel({ role: org.role });
                      return `<span class="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${isCurrent ? 'border-green-200 bg-green-50 text-green-800' : 'border-slate-200 bg-slate-50 text-slate-700'}">${organizationBadge(orgName, org.logoUrl)}<span>${escapeHtml(orgName)}</span><span class="text-slate-400">•</span><span>${escapeHtml(orgRole)}</span>${isCurrent ? '<span class="ml-0.5 rounded-md bg-green-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Aktif</span>' : ''}</span>`;
                    })
                    .join('')}</div>`
                )
              : ''
          }
        </dl>
      </article>

      <!-- Card 2: Informasi Akun (Password & Nomor Whatsapp) -->
      <article class="pd-rise-in mt-6 rounded-2xl bg-white p-7 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-8" style="animation-delay:120ms">
        <h3 class="text-xl font-semibold tracking-tight text-slate-900">Informasi Akun</h3>
        <dl class="mt-5 space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-4">
            <div class="grid gap-1.5 sm:grid-cols-[230px_1fr] sm:items-center">
              <dt class="text-base font-medium text-slate-500">Password</dt>
              <dd class="text-base font-medium tracking-widest text-slate-800">••••••••••</dd>
            </div>
            <button
              type="button"
              data-action="open-password-modal"
              aria-label="Ubah Password"
              class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              ${renderIcon('Pencil', 'h-4 w-4')}
            </button>
          </div>
          <div class="flex items-center justify-between">
            <div class="grid gap-1.5 sm:grid-cols-[230px_1fr] sm:items-center">
              <dt class="text-base font-medium text-slate-500">Nomor Whatsapp</dt>
              <dd class="text-base font-medium text-slate-800" data-wa-display>${escapeHtml(waDisplay)}</dd>
            </div>
            <button
              type="button"
              data-action="open-wa-modal"
              aria-label="Edit Nomor Whatsapp"
              class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              ${renderIcon('Pencil', 'h-4 w-4')}
            </button>
          </div>
        </dl>
      </article>

      <div data-modal-host>${renderModals(user)}</div>
    </section>
  `;
}

export function mount(root, ctx = {}) {
  rootElement = root;

  // Perbarui hanya host modal agar konten halaman tidak dibangun ulang
  // (mencegah animasi pd-page-in/pd-rise-in diputar ulang sehingga tidak ada kedip).
  const syncModals = ({ syncWaDisplay = false, syncNamaDisplay = false } = {}) => {
    const host = rootElement?.querySelector('[data-modal-host]');
    if (host) host.innerHTML = renderModals(ctx.user);
    if (syncWaDisplay) {
      const display = rootElement?.querySelector('[data-wa-display]');
      if (display) display.textContent = formatWaDisplay(ctx.user?.noWhatsapp || ctx.user?.no_whatsapp);
    }
    if (syncNamaDisplay) {
      const nextNama = ctx.user?.nama || ctx.user?.namaPengguna || 'Pengguna';
      const namaDisplay = rootElement?.querySelector('[data-nama-display]');
      const profilName = rootElement?.querySelector('[data-profil-name]');
      const profilInitials = rootElement?.querySelector('[data-profil-initials]');
      if (namaDisplay) namaDisplay.textContent = nextNama;
      if (profilName) profilName.textContent = nextNama;
      if (profilInitials) profilInitials.textContent = getInitials(nextNama) || 'PD';
    }
  };

  clickHandler = async (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'open-password-modal') {
      modalMode = 'password-form';
      passwordError = '';
      syncModals();
    } else if (action === 'cancel-password-modal') {
      modalMode = 'password-cancel';
      syncModals();
    } else if (action === 'back-password-form') {
      modalMode = 'password-form';
      syncModals();
    } else if (action === 'confirm-password') {
      try {
        await ubahPassword({
          passwordLama: pendingPasswordLama,
          passwordBaru: pendingPasswordBaru,
          konfirmasiPassword: pendingKonfirmasiPassword,
        });
        modalMode = 'password-success';
        passwordError = '';
      } catch (err) {
        modalMode = 'password-form';
        passwordError = err?.message || 'Gagal mengubah password.';
      }
      syncModals();
    } else if (action === 'open-wa-modal') {
      modalMode = 'wa-form';
      whatsappError = '';
      syncModals();
    } else if (action === 'back-wa-form') {
      modalMode = 'wa-form';
      syncModals();
    } else if (action === 'confirm-wa') {
      try {
        await ubahWhatsapp({ noWhatsapp: pendingWhatsapp });
        modalMode = 'wa-success';
        whatsappError = '';
        if (ctx.user) ctx.user.noWhatsapp = pendingWhatsapp;
      } catch (err) {
        modalMode = 'wa-form';
        whatsappError = err?.message || 'Gagal mengubah nomor WhatsApp.';
      }
      syncModals({ syncWaDisplay: true });
    } else if (action === 'open-nama-modal') {
      modalMode = 'nama-form';
      namaError = '';
      syncModals();
    } else if (action === 'back-nama-form') {
      modalMode = 'nama-form';
      syncModals();
    } else if (action === 'confirm-nama') {
      try {
        await ubahNama({ namaPengguna: pendingNama });
        modalMode = 'nama-success';
        namaError = '';
        if (ctx.user) {
          ctx.user.nama = pendingNama;
          ctx.user.namaPengguna = pendingNama;
        }
      } catch (err) {
        modalMode = 'nama-form';
        namaError = err?.message || 'Gagal mengubah nama pengguna.';
      }
      syncModals({ syncNamaDisplay: true });
    } else if (action === 'close-modal' || action === 'close-password-modal') {
      modalMode = null;
      passwordError = '';
      whatsappError = '';
      namaError = '';
      syncModals();
    } else if (action === 'toggle-password') {
      const input = rootElement.querySelector(`#${actionEl.dataset.target}`);
      if (input) input.type = input.type === 'password' ? 'text' : 'password';
    }
  };

  submitHandler = async (event) => {
    if (event.target.id === 'password-form') {
      event.preventDefault();
      const form = new FormData(event.target);
      const current = String(form.get('password-lama') || '').trim();
      const next = String(form.get('password-baru') || '').trim();
      const confirmation = String(form.get('konfirmasi-password') || '').trim();
      if (!current || !next || !confirmation) {
        passwordError = 'Semua field password wajib diisi.';
        syncModals();
        return;
      }
      if (next === current) {
        passwordError = 'Password baru tidak boleh sama dengan password saat ini.';
        syncModals();
        return;
      }
      if (next.length < 8) {
        passwordError = 'Password baru minimal 8 karakter.';
        syncModals();
        return;
      }
      if (next !== confirmation) {
        passwordError = 'Konfirmasi password baru tidak cocok.';
        syncModals();
        return;
      }

      try {
        await cekPassword({ passwordLama: current, passwordBaru: next });
        pendingPasswordLama = current;
        pendingPasswordBaru = next;
        pendingKonfirmasiPassword = confirmation;
        passwordError = '';
        modalMode = 'password-confirm';
      } catch (err) {
        passwordError = err?.message || 'Password baru tidak boleh sama dengan password saat ini.';
      }
      syncModals();
    } else if (event.target.id === 'whatsapp-form') {
      event.preventDefault();
      const form = new FormData(event.target);
      const waRaw = String(form.get('noWhatsapp') || '').trim();
      const digits = waRaw.replace(/\D/g, '').replace(/^0+/, '').replace(/^62/, '');
      const currentWa = String(ctx.user?.noWhatsapp || ctx.user?.no_whatsapp || '');
      const currentDigits = currentWa.replace(/\D/g, '').replace(/^0+/, '').replace(/^62/, '');
      if (!digits || digits.length < 8) {
        whatsappError = 'Nomor WhatsApp tidak valid (minimal 8 angka).';
        syncModals();
        return;
      }
      if (digits === currentDigits) {
        whatsappError = 'Nomor WhatsApp baru tidak boleh sama dengan nomor saat ini.';
        syncModals();
        return;
      }
      pendingWhatsapp = `+62 ${formatNomorWa(digits)}`;
      whatsappError = '';
      modalMode = 'wa-confirm';
      syncModals();
    } else if (event.target.id === 'nama-form') {
      event.preventDefault();
      const form = new FormData(event.target);
      const nextNama = String(form.get('namaPengguna') || '').trim();
      const currentNama = String(ctx.user?.nama || ctx.user?.namaPengguna || '').trim();
      if (!nextNama) {
        namaError = 'Nama pengguna wajib diisi.';
        syncModals();
        return;
      }
      if (nextNama.length > 100) {
        namaError = 'Nama pengguna maksimal 100 karakter.';
        syncModals();
        return;
      }
      if (nextNama === currentNama) {
        namaError = 'Nama pengguna baru tidak boleh sama dengan nama saat ini.';
        syncModals();
        return;
      }
      pendingNama = nextNama;
      namaError = '';
      modalMode = 'nama-confirm';
      syncModals();
    }
  };

  inputHandler = (event) => {
    if (event.target.id === 'edit-no-whatsapp') {
      event.target.value = formatNomorWa(event.target.value);
    }
  };

  root.addEventListener('click', clickHandler);
  root.addEventListener('submit', submitHandler);
  root.addEventListener('input', inputHandler);
}

export function unmount() {
  if (rootElement && clickHandler) rootElement.removeEventListener('click', clickHandler);
  if (rootElement && submitHandler) rootElement.removeEventListener('submit', submitHandler);
  if (rootElement && inputHandler) rootElement.removeEventListener('input', inputHandler);
  rootElement = null;
  clickHandler = null;
  submitHandler = null;
  inputHandler = null;
  modalMode = null;
  passwordError = '';
  whatsappError = '';
  namaError = '';
  pendingPasswordLama = '';
  pendingPasswordBaru = '';
  pendingKonfirmasiPassword = '';
  pendingWhatsapp = '';
  pendingNama = '';
}
