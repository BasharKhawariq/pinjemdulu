/**
 * session.js — Manajemen sesi pengguna aktif dan token JWT PinjemDulu.
 * Pola hybrid multi-tab:
 * - Token & sesi tab aktif disimpan di sessionStorage (pd:v1:session, pd:v1:token).
 * - Salinan sesi/OKI terakhir juga disimpan di localStorage agar tab baru / restart
 *   browser tetap terautentikasi dengan OKI terakhir, sementara tab yang sudah
 *   terbuka tetap independen lewat sessionStorage-nya masing-masing.
 */

import * as store from './store.js';

export const SESSION_KEY = 'session'; // Disimpan sebagai 'pd:v1:session'
export const TOKEN_KEY = 'token';     // Disimpan sebagai 'pd:v1:token'

function readHybrid(key) {
  const tabVal = store.loadFrom('session', key);
  if (tabVal !== null) {
    return tabVal;
  }
  const sharedVal = store.loadFrom('local', key);
  if (sharedVal !== null) {
    store.saveTo('session', key, sharedVal);
    return sharedVal;
  }
  return null;
}

function writeBoth(key, value) {
  store.saveTo('session', key, value);
  store.saveTo('local', key, value);
}

function removeBoth(key) {
  store.removeFrom('session', key);
  store.removeFrom('local', key);
}

function dispatchSessionChange(detail) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent('pd:session-change', {
        detail,
      })
    );
  }
}

/**
 * Dapatkan token JWT yang tersimpan untuk tab ini (fallback ke localStorage lalu disalin ke tab).
 * @returns {string|null}
 */
export function getToken() {
  const token = readHybrid(TOKEN_KEY);
  return token || null;
}

/**
 * Simpan token JWT di tab aktif dan localStorage, atau hapus keduanya bila null/kosong.
 * @param {string|null} token
 */
export function setToken(token) {
  if (token && typeof token === 'string') {
    writeBoth(TOKEN_KEY, token);
  } else {
    removeBoth(TOKEN_KEY);
  }
}

/**
 * Dapatkan data pengguna yang sedang login saat ini untuk tab ini.
 * @returns {object|null}
 */
export function getUser() {
  const user = readHybrid(SESSION_KEY);
  return user || null;
}

/**
 * Alias untuk getUser() agar kompatibel dengan modul lain.
 * @returns {object|null}
 */
export function getCurrentUser() {
  return getUser();
}

/**
 * Perbarui snapshot profil pengguna yang tersimpan tanpa menimpa token aktif.
 * @param {object} user
 * @param {{ dispatch?: boolean }} [options]
 * @returns {object}
 */
export function updateUser(user, { dispatch = false } = {}) {
  if (!user || typeof user !== 'object') {
    throw new Error('Data pengguna tidak valid untuk pembaruan sesi.');
  }
  writeBoth(SESSION_KEY, user);
  if (dispatch) {
    dispatchSessionChange(user);
  }
  return user;
}

/**
 * Simpan sesi login (atau hasil switch OKI) pada tab aktif dan localStorage.
 * @param {object} user
 * @param {string|null} [token]
 * @returns {object}
 */
export function login(user, token = null) {
  if (!user || typeof user !== 'object') {
    throw new Error('Data pengguna tidak valid untuk sesi login.');
  }

  const resolvedToken = token || user.token || null;
  if (resolvedToken && typeof resolvedToken === 'string') {
    setToken(resolvedToken);
  }

  writeBoth(SESSION_KEY, user);
  dispatchSessionChange(user);

  return user;
}

/**
 * Hapus sesi login dan token JWT (logout eksplisit pada tab aktif & localStorage).
 */
export function logout() {
  removeBoth(SESSION_KEY);
  removeBoth(TOKEN_KEY);
  dispatchSessionChange(null);
}

/**
 * Kedaluwarsakan sesi tab saat token ditolak (401/nonaktif).
 * Salinan di localStorage hanya dihapus bila masih memegang token gagal yang sama,
 * agar sesi tab lain yang lebih baru (mis. setelah ubah profil/switch OKI) tetap aman.
 * @param {string|null} [failedToken=null]
 */
export function expireSession(failedToken = null) {
  const tabToken = store.loadFrom('session', TOKEN_KEY);
  const sharedToken = store.loadFrom('local', TOKEN_KEY);

  store.removeFrom('session', SESSION_KEY);
  store.removeFrom('session', TOKEN_KEY);

  const targetToken = failedToken || tabToken;
  if (!targetToken || !sharedToken || sharedToken === targetToken) {
    store.removeFrom('local', SESSION_KEY);
    store.removeFrom('local', TOKEN_KEY);
  }

  dispatchSessionChange(null);
}

/**
 * Reset sesi dan token (untuk keperluan unit test).
 */
export function _resetSession() {
  removeBoth(SESSION_KEY);
  removeBoth(TOKEN_KEY);
}
