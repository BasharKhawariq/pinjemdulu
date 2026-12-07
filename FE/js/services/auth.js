import { mockUsers } from '../data/index.js';
import { ROLES, STATUS_AKUN } from '../lib/constants.js';
import { delay, isMockEnabled, apiFetch } from './client.js';
import { createCaptcha as generateCaptcha, checkCaptcha } from '../lib/captcha.js';
import {
  setToken,
  getToken,
  getUser,
  updateUser,
  login as loginSession,
  expireSession,
} from '../state/session.js';

let mockUsersMutable = [...mockUsers];
const mockCaptchaStore = new Map();

/**
 * Reset state auth mock (untuk pengujian).
 */
export function _resetAuthMockState() {
  mockUsersMutable = [...mockUsers];
  mockCaptchaStore.clear();
}

function getUsersMock() {
  return mockUsersMutable;
}

function normalizeOrganisasiItem(item, fallbackRole = null, fallbackIsPj = null) {
  if (!item || typeof item !== 'object') return null;
  const idOrganisasi = item.idOrganisasi ?? item.id ?? null;
  const rawRole = item.roleAsli ?? item.role ?? fallbackRole;
  const isPj = Boolean(
    item.isPj ??
    fallbackIsPj ??
    (rawRole === 'Penanggung Jawab' || rawRole === ROLES.PENANGGUNG_JAWAB)
  );
  const nama = item.nama || item.namaOrganisasi || item.singkatan || '';
  const namaOrganisasi = item.namaOrganisasi || nama;
  const singkatan = item.singkatan || nama;
  const roleAsli = rawRole === ROLES.PENANGGUNG_JAWAB
    ? 'Penanggung Jawab'
    : (rawRole === ROLES.PEMINJAM ? 'Peminjam' : (rawRole || (isPj ? 'Penanggung Jawab' : 'Peminjam')));

  return {
    ...item,
    id: idOrganisasi,
    idOrganisasi,
    nama,
    namaOrganisasi,
    singkatan,
    logoUrl: item.logoUrl || null,
    role: isPj ? ROLES.PENANGGUNG_JAWAB : ROLES.PEMINJAM,
    roleAsli,
    isPj,
  };
}

function sanitizeUser(raw) {
  if (!raw) return null;
  const isPj = Boolean(
    raw?.isPj ??
    (raw?.role === 'Penanggung Jawab' || raw?.role === ROLES.PENANGGUNG_JAWAB)
  );
  const idOrganisasi = raw.idOrganisasi ?? raw.organisasi?.idOrganisasi ?? raw.organisasi?.id ?? null;
  const base = {
    id: raw.id,
    nama: raw.nama,
    namaPengguna: raw.namaPengguna || raw.nama || '',
    nim: raw.nim,
    noWhatsapp: raw.noWhatsapp || raw.no_whatsapp || '',
    email: raw.email,
    idOrganisasi,
    organisasi: raw.organisasi,
    role: raw.role,
    isPj,
  };
  if (Array.isArray(raw.organisasiList)) {
    base.organisasiList = raw.organisasiList.map((item) => normalizeOrganisasiItem(item)).filter(Boolean);
  } else if (raw.organisasi && typeof raw.organisasi === 'object') {
    const item = normalizeOrganisasiItem(raw.organisasi, raw.role, isPj);
    if (item) {
      base.organisasiList = [item];
    }
  }
  return base;
}

/**
 * Normalisasi data user profil dari BE ke struktur FE yang terpadu.
 * @param {object} rawUser
 * @returns {object|null}
 */
export function normalizeUser(rawUser) {
  if (!rawUser) return null;
  const isPj = Boolean(
    rawUser?.isPj ??
    (rawUser?.role === 'Penanggung Jawab' || rawUser?.role === ROLES.PENANGGUNG_JAWAB)
  );

  const rawOrg = rawUser?.organisasi;
  const resolvedOrgId = rawUser?.idOrganisasi
    ?? (rawOrg && typeof rawOrg === 'object' ? (rawOrg.idOrganisasi ?? rawOrg.id ?? null) : null);

  const org = rawOrg && typeof rawOrg === 'object' ? {
    ...rawOrg,
    id: resolvedOrgId,
    idOrganisasi: resolvedOrgId,
    nama: rawOrg.nama || rawOrg.namaOrganisasi || rawOrg.singkatan || '',
    namaOrganisasi: rawOrg.namaOrganisasi || rawOrg.nama || rawOrg.singkatan || '',
    singkatan: rawOrg.singkatan || rawOrg.nama || rawOrg.namaOrganisasi || '',
    logoUrl: rawOrg.logoUrl || null,
  } : rawOrg;

  const roleAsli = rawUser?.roleAsli
    || (rawUser?.role === ROLES.PENANGGUNG_JAWAB
      ? 'Penanggung Jawab'
      : (rawUser?.role === ROLES.PEMINJAM
        ? 'Peminjam'
        : (rawUser?.role || (isPj ? 'Penanggung Jawab' : 'Peminjam'))));

  const organisasiList = Array.isArray(rawUser?.organisasiList)
    ? rawUser.organisasiList.map((item) => normalizeOrganisasiItem(item)).filter(Boolean)
    : (org && typeof org === 'object'
      ? [normalizeOrganisasiItem({ ...org, idOrganisasi: resolvedOrgId, role: roleAsli, isPj })].filter(Boolean)
      : []);

  return {
    ...rawUser,
    id: rawUser?.nim || rawUser?.id,
    nim: rawUser?.nim || '',
    noWhatsapp: rawUser?.noWhatsapp || rawUser?.no_whatsapp || '',
    nama: rawUser?.namaPengguna || rawUser?.nama || '',
    namaPengguna: rawUser?.namaPengguna || rawUser?.nama || '',
    role: isPj ? ROLES.PENANGGUNG_JAWAB : ROLES.PEMINJAM,
    roleAsli,
    isPj,
    idOrganisasi: resolvedOrgId,
    organisasi: org,
    organisasiList,
  };
}

function applyAuthSessionResponse(res, fallbackPatch = null) {
  const token = res?.token && typeof res.token === 'string' ? res.token : null;
  if (res?.user) {
    const normalized = normalizeUser(res.user);
    if (token) {
      normalized.token = token;
    }
    loginSession(normalized, token);
    return normalized;
  }

  if (token) {
    setToken(token);
  }

  if (fallbackPatch && typeof fallbackPatch === 'object') {
    const currentUser = getUser();
    if (currentUser) {
      const updated = normalizeUser({ ...currentUser, ...fallbackPatch });
      if (token) {
        updated.token = token;
      }
      loginSession(updated, token);
      return updated;
    }
  }

  return null;
}

/**
 * Buat captcha baru dan simpan di store sementara.
 * @returns {{ captchaId: string, text: string, answer: string }}
 */
export function createCaptcha() {
  const { captchaId, text } = generateCaptcha();
  mockCaptchaStore.set(captchaId, { answer: text, createdAt: Date.now() });
  return { captchaId, text, answer: text };
}

/**
 * Ambil captcha baru untuk tampilan UI.
 * @returns {{ captchaId: string, text: string }}
 */
export function getCaptcha() {
  const { captchaId, text } = createCaptcha();
  return { captchaId, text };
}

function validateCaptchaMock(captchaId, answer) {
  if (!captchaId || !answer) return false;
  const rec = mockCaptchaStore.get(captchaId);
  if (!rec) return false;
  mockCaptchaStore.delete(captchaId);
  if (Date.now() - rec.createdAt > 5 * 60 * 1000) return false;
  return checkCaptcha(rec.answer, answer);
}

function captchaError() {
  const err = new Error('Jawaban captcha salah atau sudah kadaluarsa.');
  err.statusCode = 422;
  err.errors = { captchaAnswer: 'Jawaban captcha salah atau sudah kadaluarsa.' };
  return err;
}

/**
 * Layanan autentikasi login.
 * Mendukung login menggunakan NIM (utama) maupun email (kompatibilitas).
 * @param {{ nim?: string, email?: string, password?: string, captchaId?: string, captchaAnswer?: string }} payload
 * @returns {Promise<{ user: object, token?: string }>}
 */
export async function login(payload, passwordArg) {
  let nim, email, password, captchaId, captchaAnswer;
  if (typeof payload === 'string') {
    nim = payload;
    password = passwordArg;
  } else {
    ({ nim, email, password, captchaId, captchaAnswer } = payload || {});
  }

  if (isMockEnabled()) {
    void password; // MOCK: kata sandi tidak diverifikasi
    await delay(30);

    // MOCK-QUICKLOGIN melewati pemeriksaan captcha (khusus panel masuk cepat)
    if (captchaId !== 'MOCK-QUICKLOGIN') {
      if (!validateCaptchaMock(captchaId, captchaAnswer)) {
        throw captchaError();
      }
    }

    const nimKey = String(nim || '').trim();
    const emailKey = String(email || '').trim().toLowerCase();
    const user = getUsersMock().find((u) => {
      if (nimKey && String(u.nim || '').trim() === nimKey) return true;
      if (emailKey && typeof u.email === 'string' && u.email.toLowerCase() === emailKey) return true;
      return false;
    });

    if (!user) {
      const err = new Error(nimKey ? 'NIM tidak terdaftar.' : 'Email tidak terdaftar.');
      err.statusCode = 401;
      throw err;
    }

    const status = user.statusAkun || user.status_akun;
    if (status !== STATUS_AKUN.AKTIF) {
      const err = new Error('Akun nonaktif, hubungi penanggung jawab.');
      err.statusCode = 403;
      throw err;
    }

    return { user: sanitizeUser(user) };
  }

  // --- Real API Mode ---
  // Validasi captcha di sisi klien jika captchaId disertakan
  if (captchaId && captchaId !== 'MOCK-QUICKLOGIN') {
    if (!validateCaptchaMock(captchaId, captchaAnswer)) {
      throw captchaError();
    }
  }

  const nimValue = String(nim || '').trim();
  const passwordValue = String(password || '');

  const response = await apiFetch('/api/login', {
    method: 'POST',
    body: {
      nim: nimValue,
      password: passwordValue,
    },
  });

  const { token } = response || {};
  const normalizedUser = applyAuthSessionResponse(response);

  return { user: normalizedUser, token };
}

/**
 * Pindah ke OKI aktif lain dalam daftar keanggotaan aktif pengguna.
 * @param {number|string} idOrganisasi
 * @returns {Promise<{ token?: string, expiresAt?: string, user: object }>}
 */
export async function switchOki(idOrganisasi) {
  if (idOrganisasi === null || idOrganisasi === undefined || String(idOrganisasi).trim() === '') {
    const err = new Error('Organisasi tujuan wajib dipilih');
    err.statusCode = 422;
    err.code = 'VALIDASI_GAGAL';
    err.errors = { idOrganisasi: 'Organisasi tujuan wajib dipilih' };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    const currentUser = getUser();
    if (!currentUser) {
      const err = new Error('Sesi tidak valid atau sudah berakhir. Silakan login kembali.');
      err.statusCode = 401;
      err.code = 'TIDAK_TERAUTENTIKASI';
      throw err;
    }

    const list = Array.isArray(currentUser.organisasiList) ? currentUser.organisasiList : [];
    const target = list.find((o) => String(o.idOrganisasi ?? o.id) === String(idOrganisasi));
    if (!target) {
      const err = new Error('Anda tidak terdaftar sebagai anggota pada OKI tersebut');
      err.statusCode = 403;
      err.code = 'BUKAN_ANGGOTA_OKI';
      throw err;
    }
    if (target.statusAkun === STATUS_AKUN.NONAKTIF || target.statusAktif === false) {
      const err = new Error('Keanggotaan Anda pada OKI tersebut nonaktif, hubungi penanggung jawab');
      err.statusCode = 403;
      err.code = 'AKUN_NONAKTIF';
      throw err;
    }

    const targetId = target.idOrganisasi ?? target.id;
    const switched = normalizeUser({
      ...currentUser,
      idOrganisasi: targetId,
      role: target.roleAsli || target.role,
      isPj: target.isPj,
      organisasi: {
        id: targetId,
        idOrganisasi: targetId,
        nama: target.nama || target.namaOrganisasi || target.singkatan || '',
        namaOrganisasi: target.namaOrganisasi || target.nama || target.singkatan || '',
        singkatan: target.singkatan || target.nama || '',
        logoUrl: target.logoUrl || null,
      },
    });
    const mockToken = getToken() ? `mock-token-${targetId}` : null;
    if (mockToken) {
      switched.token = mockToken;
    }
    loginSession(switched, mockToken);
    return { token: mockToken, user: switched };
  }

  const numericId = Number(idOrganisasi);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    const err = new Error('ID organisasi tidak valid');
    err.statusCode = 422;
    err.code = 'VALIDASI_GAGAL';
    err.errors = { idOrganisasi: 'ID organisasi tidak valid' };
    throw err;
  }

  const res = await apiFetch('/api/auth/switch-oki', {
    method: 'POST',
    body: { idOrganisasi: numericId },
  });
  const user = applyAuthSessionResponse(res);
  return { ...res, user };
}

/**
 * Ambil data profil pengguna yang sedang login dari backend (/api/me)
 * atau dari state sesi lokal pada mode mock.
 * @returns {Promise<{ user: object|null }>}
 */
export async function getMe() {
  if (isMockEnabled()) {
    const sessionUser = getUser();
    return { user: sessionUser };
  }

  try {
    const rawUser = await apiFetch('/api/me');
    if (!rawUser) return { user: null };

    const normalizedUser = normalizeUser(rawUser);
    return { user: normalizedUser };
  } catch (err) {
    if (err?.statusCode === 401 || (err?.statusCode === 403 && err?.code === 'AKUN_NONAKTIF')) {
      return { user: null };
    }
    throw err;
  }
}

/**
 * Periksa keabsahan sesi saat ini ke backend atau state lokal.
 * Jika sesi di backend kedaluwarsa atau tidak valid, sesi lokal akan di-logout otomatis.
 * @returns {Promise<object|null>}
 */
export async function checkSession() {
  if (isMockEnabled()) {
    return getUser();
  }

  const token = getToken();
  if (!token) {
    return null;
  }

  try {
    const { user } = await getMe();
    if (!user) {
      expireSession(token);
      return null;
    }
    const cached = getUser();
    const syncedUser = cached?.token && !user.token ? { ...user, token: cached.token } : user;
    if (!cached || JSON.stringify(cached) !== JSON.stringify(syncedUser)) {
      updateUser(syncedUser, { dispatch: true });
    }
    return syncedUser;
  } catch (err) {
    if (err?.statusCode === 401 || (err?.statusCode === 403 && err?.code === 'AKUN_NONAKTIF')) {
      expireSession(token);
      return null;
    }
    throw err;
  }
}

/**
 * Ambil data pengguna aktif berdasarkan ID (kompatibilitas mock / getMe).
 * @param {string} userId
 * @returns {Promise<{ user: object|null }>}
 */
export async function getCurrentUser(userId) {
  if (isMockEnabled()) {
    await delay(30);
    if (!userId) return { user: null };
    const user = getUsersMock().find((u) => u.id === userId);
    const status = user?.statusAkun || user?.status_akun;
    if (!user || status !== STATUS_AKUN.AKTIF) return { user: null };
    return { user: sanitizeUser(user) };
  }

  return getMe();
}

/**
 * Layanan Cek Password Sebelum Mengubah Password.
 * Memastikan password baru tidak sama dengan password saat ini dan password saat ini valid.
 * @param {{ passwordLama: string, passwordBaru: string }} payload
 * @returns {Promise<{ valid: boolean, message: string }>}
 */
export async function cekPassword(payload) {
  const { passwordLama, passwordBaru } = payload || {};
  const current = String(passwordLama || '').trim();
  const next = String(passwordBaru || '').trim();

  if (!current) {
    const err = new Error('Password saat ini wajib diisi');
    err.statusCode = 422;
    err.errors = { passwordLama: 'Password saat ini wajib diisi' };
    throw err;
  }
  if (!next) {
    const err = new Error('Password baru wajib diisi');
    err.statusCode = 422;
    err.errors = { passwordBaru: 'Password baru minimal 8 karakter' };
    throw err;
  }
  if (next.length < 8) {
    const err = new Error('Password baru minimal 8 karakter');
    err.statusCode = 422;
    err.errors = { passwordBaru: 'Password baru minimal 8 karakter' };
    throw err;
  }
  if (next === current) {
    const err = new Error('Password baru tidak boleh sama dengan password saat ini.');
    err.statusCode = 422;
    err.code = 'PASSWORD_SAMA';
    err.errors = { passwordBaru: 'Password baru tidak boleh sama dengan password saat ini.' };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    return { valid: true, message: 'Password valid dan dapat digunakan' };
  }

  return await apiFetch('/api/cek-password', {
    method: 'POST',
    body: {
      passwordLama: current,
      passwordBaru: next,
    },
  });
}

/**
 * Layanan Ubah Password.
 * @param {{ passwordLama: string, passwordBaru: string, konfirmasiPassword: string }} payload
 * @returns {Promise<{ message: string, token?: string, user?: object }>}
 */
export async function ubahPassword(payload) {
  const { passwordLama, passwordBaru, konfirmasiPassword } = payload || {};

  if (!passwordLama) {
    const err = new Error('Password saat ini wajib diisi');
    err.statusCode = 422;
    err.errors = { passwordLama: 'Password saat ini wajib diisi' };
    throw err;
  }
  if (!passwordBaru || passwordBaru.length < 8) {
    const err = new Error('Password baru minimal 8 karakter');
    err.statusCode = 422;
    err.errors = { passwordBaru: 'Password baru minimal 8 karakter' };
    throw err;
  }
  if (konfirmasiPassword !== passwordBaru) {
    const err = new Error('Konfirmasi password harus sama dengan password baru');
    err.statusCode = 422;
    err.errors = { konfirmasiPassword: 'Konfirmasi password harus sama dengan password baru' };
    throw err;
  }
  if (passwordBaru === passwordLama) {
    const err = new Error('Password baru tidak boleh sama dengan password saat ini.');
    err.statusCode = 422;
    err.code = 'PASSWORD_SAMA';
    err.errors = { passwordBaru: 'Password baru tidak boleh sama dengan password saat ini.' };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    return { message: 'Password berhasil diubah' };
  }

  const res = await apiFetch('/api/ubah-password', {
    method: 'POST',
    body: {
      passwordLama,
      passwordBaru,
      konfirmasiPassword,
    },
  });

  const user = applyAuthSessionResponse(res);
  return user ? { ...res, user } : res;
}

/**
 * Layanan Ubah Nama Pengguna (global untuk pemilik akun).
 * @param {{ namaPengguna?: string, nama?: string }} payload
 * @returns {Promise<{ message: string, namaPengguna?: string, token?: string, user?: object }>}
 */
export async function ubahNama(payload) {
  const rawNama = payload?.namaPengguna ?? payload?.nama ?? '';
  const namaStr = String(rawNama).trim();
  if (!namaStr) {
    const err = new Error('Nama pengguna wajib diisi');
    err.statusCode = 422;
    err.errors = { namaPengguna: 'Nama pengguna wajib diisi' };
    throw err;
  }
  if (namaStr.length > 100) {
    const err = new Error('Nama pengguna maksimal 100 karakter');
    err.statusCode = 422;
    err.errors = { namaPengguna: 'Nama pengguna maksimal 100 karakter' };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    const currentUser = getUser();
    if (currentUser?.nim) {
      mockUsersMutable
        .filter((u) => String(u.nim || '').trim() === String(currentUser.nim).trim())
        .forEach((u) => {
          u.nama = namaStr;
          u.namaPengguna = namaStr;
        });
    }
    const updatedUser = currentUser
      ? applyAuthSessionResponse(null, { nama: namaStr, namaPengguna: namaStr })
      : null;
    return { message: 'Nama pengguna berhasil diubah', namaPengguna: namaStr, user: updatedUser };
  }

  const res = await apiFetch('/api/ubah-nama', {
    method: 'POST',
    body: { namaPengguna: namaStr },
  });

  const user = applyAuthSessionResponse(res, { nama: namaStr, namaPengguna: namaStr });
  return { ...res, user };
}

/**
 * Layanan Ubah Nomor WhatsApp (memperbarui token JWT yang diterbitkan backend).
 * @param {{ noWhatsapp: string }} payload
 * @returns {Promise<{ message: string, noWhatsapp?: string, token?: string, user?: object }>}
 */
export async function ubahWhatsapp(payload) {
  const { noWhatsapp } = payload || {};
  const waStr = String(noWhatsapp || '').trim();
  if (!waStr) {
    const err = new Error('Nomor WhatsApp wajib diisi');
    err.statusCode = 422;
    err.errors = { noWhatsapp: 'Nomor WhatsApp wajib diisi' };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    const currentUser = getUser();
    if (currentUser?.nim) {
      mockUsersMutable
        .filter((u) => String(u.nim || '').trim() === String(currentUser.nim).trim())
        .forEach((u) => {
          u.noWhatsapp = waStr;
        });
    }
    const updatedUser = currentUser
      ? applyAuthSessionResponse(null, { noWhatsapp: waStr })
      : null;
    return { message: 'Nomor WhatsApp berhasil diubah', noWhatsapp: waStr, user: updatedUser };
  }

  const res = await apiFetch('/api/ubah-whatsapp', {
    method: 'POST',
    body: { noWhatsapp: waStr },
  });

  const user = applyAuthSessionResponse(res, { noWhatsapp: waStr });
  return { ...res, user };
}

/**
 * Layanan Permintaan Lupa Password (mengirim tiket ubah password ke PJ OKI).
 * @param {{ nim: string, noWhatsapp: string }} payload
 * @returns {Promise<{ message: string }>}
 */
export async function lupaPassword(payload) {
  const { nim, noWhatsapp } = payload || {};
  const nimStr = String(nim || '').trim();
  const waStr = String(noWhatsapp || '').trim();

  if (!nimStr) {
    const err = new Error('NIM wajib diisi');
    err.statusCode = 422;
    err.errors = { nim: 'NIM wajib diisi' };
    throw err;
  }
  if (!waStr) {
    const err = new Error('Nomor WhatsApp wajib diisi');
    err.statusCode = 422;
    err.errors = { noWhatsapp: 'Nomor WhatsApp wajib diisi' };
    throw err;
  }
  const whatsappDigits = waStr.replace(/\D/g, '');
  const normalizedWhatsappDigits = whatsappDigits.startsWith('62')
    ? whatsappDigits.slice(2)
    : whatsappDigits.replace(/^0+/, '');
  if (!/^[0-9+\s()-]+$/.test(waStr) || normalizedWhatsappDigits.length < 10 || normalizedWhatsappDigits.length > 20) {
    const message = 'Nomor WhatsApp harus terdiri dari minimal 10 angka.';
    const err = new Error(message);
    err.statusCode = 422;
    err.errors = { noWhatsapp: message };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    const user = getUsersMock().find((u) => String(u.nim || '').trim() === nimStr);
    if (!user) {
      const err = new Error('NIM tidak terdaftar');
      err.statusCode = 404;
      err.code = 'NIM_TIDAK_TERDAFTAR';
      throw err;
    }

    const savedWhatsapp = String(user.noWhatsapp || user.no_whatsapp || '').replace(/\D/g, '');
    const normalizeWhatsapp = (digits) => (
      digits.startsWith('62') ? digits.slice(2) : digits.replace(/^0+/, '')
    );
    if (!savedWhatsapp || normalizeWhatsapp(savedWhatsapp) !== normalizeWhatsapp(whatsappDigits)) {
      const message = 'Nomor WhatsApp tidak sesuai dengan NIM tersebut.';
      const err = new Error(message);
      err.statusCode = 422;
      err.code = 'WHATSAPP_TIDAK_SESUAI';
      err.errors = { noWhatsapp: message };
      throw err;
    }

    return { message: 'Permintaan ubah password dikirim ke penanggung jawab OKI Anda' };
  }

  return await apiFetch('/api/lupa-password', {
    method: 'POST',
    body: {
      nim: nimStr,
      noWhatsapp: waStr,
    },
  });
}

const PESAN_TAUTAN_TIDAK_VALID = 'Tautan tidak valid, sudah dipakai atau kedaluwarsa';

function tautanTidakValidError() {
  const err = new Error(PESAN_TAUTAN_TIDAK_VALID);
  err.statusCode = 400;
  err.code = 'TAUTAN_TIDAK_VALID';
  return err;
}

/**
 * Layanan Cek Token Reset Password.
 * Dipanggil saat halaman ubah password pertama kali dibuka. Hanya MEMERIKSA token
 * (GET /api/reset-password/cek) tanpa mengonsumsinya, sehingga tautan yang sudah
 * dipakai/kedaluwarsa bisa langsung ditolak sebelum user mengisi form.
 * Mode mock: token berawalan "dipakai", "expired", "kedaluwarsa" atau "invalid" dianggap tidak valid.
 * @param {{ token: string }} payload
 * @returns {Promise<{ valid: boolean }>}
 * @throws {Error} statusCode 400 + code TAUTAN_TIDAK_VALID bila tautan tidak bisa dipakai
 */
export async function cekTokenReset(payload) {
  const tokenStr = String(payload?.token || '').trim();
  if (!tokenStr) {
    throw tautanTidakValidError();
  }

  if (isMockEnabled()) {
    await delay(30);
    if (/^(dipakai|used|expired|kedaluwarsa|invalid)/i.test(tokenStr)) {
      throw tautanTidakValidError();
    }
    return { valid: true };
  }

  return await apiFetch(`/api/reset-password/cek?token=${encodeURIComponent(tokenStr)}`);
}

/**
 * Layanan Reset Password menggunakan token tautan.
 * @param {{ token: string, passwordBaru: string, konfirmasiPassword: string }} payload
 * @returns {Promise<{ message: string }>}
 */
export async function resetPassword(payload) {
  const { token, passwordBaru, konfirmasiPassword } = payload || {};
  const tokenStr = String(token || '').trim();

  if (!tokenStr) {
    const err = new Error('Tautan ubah password tidak valid atau sudah kedaluwarsa.');
    err.statusCode = 400;
    err.code = 'TAUTAN_TIDAK_VALID';
    throw err;
  }
  if (!passwordBaru || passwordBaru.length < 8) {
    const err = new Error('Password baru minimal 8 karakter');
    err.statusCode = 422;
    err.errors = { passwordBaru: 'Password baru minimal 8 karakter' };
    throw err;
  }
  if (konfirmasiPassword !== passwordBaru) {
    const err = new Error('Konfirmasi password harus sama dengan password baru');
    err.statusCode = 422;
    err.errors = { konfirmasiPassword: 'Konfirmasi password harus sama dengan password baru' };
    throw err;
  }

  if (isMockEnabled()) {
    await delay(30);
    return { message: 'Password berhasil diubah. Silakan login dengan password baru.' };
  }

  return await apiFetch('/api/reset-password', {
    method: 'POST',
    body: {
      token: tokenStr,
      passwordBaru,
      konfirmasiPassword,
    },
  });
}
