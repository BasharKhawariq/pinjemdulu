/**
 * store.js — Pembungkus penyimpanan lokal (localStorage) & sesi tab (sessionStorage)
 * dengan fallback ke memori untuk lingkungan tanpa DOM / Node.js test runner.
 * Semua kunci diawali 'pd:v1:'.
 */

const KEY_PREFIX = 'pd:v1:';
const memoryStores = {
  local: new Map(),
  session: new Map(),
};

function getMemoryStore(storageType = 'local') {
  return storageType === 'session' ? memoryStores.session : memoryStores.local;
}

function getWebStorage(storageType = 'local') {
  if (typeof window === 'undefined') {
    return null;
  }
  const prop = storageType === 'session' ? 'sessionStorage' : 'localStorage';
  let candidate = null;
  try {
    candidate = window[prop] ?? globalThis?.[prop] ?? null;
  } catch {
    return null;
  }
  if (!candidate) {
    return null;
  }
  try {
    const probe = '__pd_probe__';
    candidate.setItem(probe, '1');
    candidate.removeItem(probe);
    return candidate;
  } catch {
    return null;
  }
}

/**
 * Muat data dari penyimpanan tertentu ('local' | 'session').
 * Jika belum ada dan `seed` diberikan, simpan dan kembalikan nilai `seed`.
 *
 * @param {'local'|'session'} storageType
 * @param {string} key
 * @param {any|(() => any)} [seed]
 * @returns {any}
 */
export function loadFrom(storageType, key, seed) {
  const fullKey = `${KEY_PREFIX}${key}`;
  const storage = getWebStorage(storageType);
  const mem = getMemoryStore(storageType);

  if (storage) {
    try {
      const raw = storage.getItem(fullKey);
      if (raw !== null) {
        return JSON.parse(raw);
      }
      if (seed !== undefined) {
        const val = typeof seed === 'function' ? seed() : seed;
        saveTo(storageType, key, val);
        return val;
      }
      return null;
    } catch {
      // jika parsing gagal, fallback
    }
  }

  if (mem.has(fullKey)) {
    return mem.get(fullKey);
  }

  if (seed !== undefined) {
    const val = typeof seed === 'function' ? seed() : seed;
    saveTo(storageType, key, val);
    return val;
  }

  return null;
}

/**
 * Muat data dari penyimpanan lokal.
 * Jika belum ada dan `seed` diberikan, simpan dan kembalikan nilai `seed`.
 *
 * @param {string} key
 * @param {any|(() => any)} [seed]
 * @returns {any}
 */
export function load(key, seed) {
  return loadFrom('local', key, seed);
}

/**
 * Periksa apakah suatu galat merupakan QuotaExceededError dari penyimpanan browser.
 * @param {any} err
 * @returns {boolean}
 */
export function isQuotaExceededError(err) {
  if (!err) return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014 ||
    err.number === -2147024882 ||
    (typeof err.message === 'string' && /quota/i.test(err.message))
  );
}

/**
 * Simpan data ke penyimpanan tertentu ('local' | 'session').
 *
 * @param {'local'|'session'} storageType
 * @param {string} key
 * @param {any} value
 * @returns {any}
 */
export function saveTo(storageType, key, value) {
  const fullKey = `${KEY_PREFIX}${key}`;
  const storage = getWebStorage(storageType);
  const mem = getMemoryStore(storageType);

  if (storage) {
    try {
      storage.setItem(fullKey, JSON.stringify(value));
    } catch (err) {
      if (isQuotaExceededError(err)) {
        const error = new Error(
          'Penyimpanan browser penuh. Tidak dapat menyimpan data inventaris atau foto. Coba gunakan foto dengan resolusi lebih kecil atau bersihkan penyimpanan browser.'
        );
        error.name = 'QuotaExceededError';
        error.code = 'QUOTA_EXCEEDED';
        throw error;
      }
      // abaikan kesalahan non-kuota
    }
  }

  mem.set(fullKey, value);
  return value;
}

/**
 * Simpan data ke penyimpanan lokal.
 *
 * @param {string} key
 * @param {any} value
 * @returns {any}
 */
export function save(key, value) {
  return saveTo('local', key, value);
}

/**
 * Hapus data dari penyimpanan tertentu ('local' | 'session') berdasarkan kunci.
 *
 * @param {'local'|'session'} storageType
 * @param {string} key
 */
export function removeFrom(storageType, key) {
  const fullKey = `${KEY_PREFIX}${key}`;
  const storage = getWebStorage(storageType);
  const mem = getMemoryStore(storageType);

  if (storage) {
    try {
      storage.removeItem(fullKey);
    } catch {
      // abaikan
    }
  }

  mem.delete(fullKey);
}

/**
 * Hapus data dari penyimpanan lokal berdasarkan kunci.
 *
 * @param {string} key
 */
export function remove(key) {
  removeFrom('local', key);
}

function clearPrefixedKeys(storage) {
  if (!storage) return;
  try {
    const toRemove = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(KEY_PREFIX)) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      storage.removeItem(k);
    }
  } catch {
    // abaikan
  }
}

/**
 * Reset seluruh data berawalan 'pd:v1:'.
 * Mengembalikan penyimpanan ke kondisi kosong (sehingga panggilan load berikutnya memakai seed).
 */
export function reset() {
  clearPrefixedKeys(getWebStorage('local'));
  clearPrefixedKeys(getWebStorage('session'));
  memoryStores.local.clear();
  memoryStores.session.clear();
}
