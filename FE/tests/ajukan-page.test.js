import test from 'node:test';
import assert from 'node:assert/strict';
import { getAjukanGate, hitungRingkasan, getMaxJumlah } from '../js/lib/ajukan-page.js';
import { ROLES } from '../js/lib/constants.js';

test('getAjukanGate memblokir barang tidak ada atau rusak', () => {
  assert.deepEqual(getAjukanGate(null, null), { canAjukan: false, reason: 'Barang tidak ditemukan.' });
  
  const rusak = { kondisi: 'rusak' };
  assert.deepEqual(getAjukanGate(null, rusak), { canAjukan: false, reason: 'Barang dalam kondisi rusak tidak dapat dipinjam.' });
});

test('getAjukanGate memblokir PJ meminjam barang OKI sendiri', () => {
  const user = { role: ROLES.PENANGGUNG_JAWAB, idOrganisasi: 'oki-1' };
  const item = { idOrganisasi: 'oki-1', kondisi: 'baik' };
  
  assert.deepEqual(getAjukanGate(user, item), { canAjukan: false, reason: 'Barang milik OKI Anda tidak dapat dipinjam.' });
  
  const itemLain = { idOrganisasi: 'oki-2', kondisi: 'baik' };
  assert.deepEqual(getAjukanGate(user, itemLain), { canAjukan: true });
});

test('hitungRingkasan menghitung lama pinjam dan buffer dengan benar', () => {
  const res = hitungRingkasan('2026-10-10', '2026-10-12');
  assert.equal(res.lama, 3);
  assert.equal(res.mulai, '10 Okt 2026');
  assert.equal(res.selesai, '12 Okt 2026');
  assert.equal(res.persiapan, '09 Okt 2026');
  assert.equal(res.pengecekan, '13 Okt 2026');
});

test('getMaxJumlah mengembalikan totalBarang jika tanggal belum dipilih', () => {
  assert.equal(getMaxJumlah(null, null, { totalBarang: 5 }), 5);
});

test('getMaxJumlah menghitung sisa kuota jika tanggal dipilih', () => {
  const ctx = {
    totalBarang: 5,
    today: '2026-10-01',
    bookings: [
      { mulai: '2026-10-10', selesai: '2026-10-12', jumlahPinjam: 3, status: 'disetujui' }
    ]
  };
  // Rentang 10-12 bertabrakan dengan booking (3 unit). Sisa 5-3 = 2.
  assert.equal(getMaxJumlah('2026-10-10', '2026-10-12', ctx), 2);
});

test('getAjukanGate & getMaxJumlah membatasi peminjaman saat stok berstatus terlambat (total 1 maupun > 1)', () => {
  const user = { role: ROLES.PEMINJAM, idOrganisasi: 'oki-2' };
  const overdueBookings = [
    { startDate: '2026-11-22', endDate: '2026-11-23', jumlahPinjam: 1, status: 'sedang_dipinjam' },
  ];

  // Stok 1, 1 unit terlambat -> gate memblokir pengajuan baru
  const gate1 = getAjukanGate(user, { idOrganisasi: 'oki-1', kondisi: 'baik', totalBarang: 1 }, overdueBookings, '2026-12-02');
  assert.equal(gate1.canAjukan, false);
  assert.match(gate1.reason, /terlambat/i);

  // Stok 3, 1 unit terlambat -> boleh pinjam, tetapi maxJumlah tanpa tanggal turun jadi 2
  const gate3 = getAjukanGate(user, { idOrganisasi: 'oki-1', kondisi: 'baik', totalBarang: 3 }, overdueBookings, '2026-12-02');
  assert.equal(gate3.canAjukan, true);
  assert.equal(getMaxJumlah(null, null, { totalBarang: 3, bookings: overdueBookings, today: '2026-12-02' }), 2);
});
