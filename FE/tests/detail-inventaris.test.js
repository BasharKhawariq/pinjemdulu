import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getDetailViewModel,
  getAjukanButtonStatus,
  filterAndSortJadwal,
  ALASAN_TOMBOL_AJUKAN,
} from '../js/lib/detail-inventaris.js';
import { ROLES, STATUS_PEMINJAMAN } from '../js/lib/constants.js';
import { getBookingRanges } from '../js/lib/schedule-calendar-model.js';

const mockInvBaik = {
  idInventaris: 'inv-1',
  namaBarang: 'Proyektor Epson',
  namaKategori: 'Elektronik',
  idOrganisasi: 'oki-bem',
  namaOrganisasi: 'BEM Polinema',
  totalBarang: 5,
  sisaHariIni: 3,
  kondisi: 'baik',
  deskripsiBarang: 'Proyektor kualitas HD.',
};

test('detail-inventaris: getDetailViewModel mengembalikan null jika barang tidak ada', () => {
  assert.equal(getDetailViewModel(null), null);
  assert.equal(getDetailViewModel(undefined), null);
});

test('detail-inventaris: tombol dinonaktifkan jika kondisi rusak (INVENTARIS_RUSAK)', () => {
  const invRusak = { ...mockInvBaik, kondisi: 'rusak' };
  const user = { role: ROLES.PEMINJAM, idOrganisasi: 'oki-hmti' };

  const status = getAjukanButtonStatus(invRusak, user);
  assert.equal(status.enabled, false);
  assert.equal(status.code, 'INVENTARIS_RUSAK');
  assert.equal(status.alasan, ALASAN_TOMBOL_AJUKAN.INVENTARIS_RUSAK);

  const vm = getDetailViewModel(invRusak, [], user);
  assert.equal(vm.ajukanStatus.enabled, false);
  assert.equal(vm.ajukanStatus.code, 'INVENTARIS_RUSAK');
  assert.equal(vm.sisaHariIni, 0); // barang rusak tidak tersedia
  assert.equal(vm.tersedia, false);
});

test('detail-inventaris: tombol dinonaktifkan jika PJ mencoba meminjam barang OKI sendiri (OKI_SENDIRI)', () => {
  const userPJ = {
    role: ROLES.PENANGGUNG_JAWAB,
    organisasi: { idOrganisasi: 'oki-bem', namaOrganisasi: 'BEM Polinema' },
  };

  const status = getAjukanButtonStatus(mockInvBaik, userPJ);
  assert.equal(status.enabled, false);
  assert.equal(status.code, 'OKI_SENDIRI');
  assert.equal(status.alasan, ALASAN_TOMBOL_AJUKAN.OKI_SENDIRI);
});

test('detail-inventaris: PJ dari OKI LAIN diizinkan meminjam barang OKI lain', () => {
  const userPJBeda = {
    role: ROLES.PENANGGUNG_JAWAB,
    organisasi: { idOrganisasi: 'oki-hmti', namaOrganisasi: 'HMTI' },
  };

  const status = getAjukanButtonStatus(mockInvBaik, userPJBeda);
  assert.equal(status.enabled, true);
  assert.equal(status.code, null);
  assert.equal(status.alasan, '');
});

test('detail-inventaris: tombol dinonaktifkan jika stok master habis (STOK_HABIS bila totalBarang 0)', () => {
  const invHabis = { ...mockInvBaik, totalBarang: 0, sisaHariIni: 0 };
  const user = { role: ROLES.PEMINJAM, idOrganisasi: 'oki-hmti' };

  const status = getAjukanButtonStatus(invHabis, user);
  assert.equal(status.enabled, false);
  assert.equal(status.code, 'STOK_HABIS');
  assert.equal(status.alasan, ALASAN_TOMBOL_AJUKAN.STOK_HABIS);
});

test('detail-inventaris: tombol tetap aktif jika sisaHariIni 0 tetapi totalBarang > 0', () => {
  const invSisaNol = { ...mockInvBaik, totalBarang: 5, sisaHariIni: 0 };
  const user = { role: ROLES.PEMINJAM, idOrganisasi: 'oki-hmti' };

  const status = getAjukanButtonStatus(invSisaNol, user);
  assert.equal(status.enabled, true);
  assert.equal(status.code, null);
  assert.equal(status.alasan, '');
});

test('detail-inventaris: filterAndSortJadwal hanya menyertakan status menahan dan mengurutkan berdasarkan tanggal mulai', () => {
  const rawJadwal = [
    {
      id: 'j-3',
      startDate: '2026-10-25',
      endDate: '2026-10-28',
      status: STATUS_PEMINJAMAN.DISETUJUI,
      jumlahPinjam: 1,
      keperluan: 'Seminar Nasional',
      namaOrganisasi: 'HMTI',
      namaPeminjam: 'Budi Rahasia', // data pribadi
      nim: '2141720000', // data pribadi
    },
    {
      id: 'j-ignore-ditolak',
      startDate: '2026-10-10',
      endDate: '2026-10-12',
      status: STATUS_PEMINJAMAN.DITOLAK,
      jumlahPinjam: 2,
    },
    {
      id: 'j-1',
      startDate: '2026-10-15',
      endDate: '2026-10-18',
      status: STATUS_PEMINJAMAN.DIAJUKAN,
      jumlahPinjam: 2,
      keperluan: 'Workshop Robotik',
      namaOrganisasi: 'UKM Robotika',
    },
    {
      id: 'j-ignore-selesai',
      startDate: '2026-10-01',
      endDate: '2026-10-05',
      status: STATUS_PEMINJAMAN.DIKEMBALIKAN,
      jumlahPinjam: 1,
    },
  ];

  const hasil = filterAndSortJadwal(rawJadwal);
  assert.equal(hasil.length, 2);

  // j-1 (15 Okt) harus muncul sebelum j-3 (25 Okt)
  assert.equal(hasil[0].id, 'j-1');
  assert.equal(hasil[0].startDate, '2026-10-15');
  assert.equal(hasil[0].keperluan, 'Workshop Robotik');

  assert.equal(hasil[1].id, 'j-3');
  assert.equal(hasil[1].startDate, '2026-10-25');
  assert.equal(hasil[1].keperluan, 'Seminar Nasional');

  // Pastikan data pribadi tidak disertakan di objek hasil sanitasi
  assert.equal('namaPeminjam' in hasil[1], false);
  assert.equal('nim' in hasil[1], false);
});

test('filterAndSortJadwal: mendukung dan menormalisasi status PascalCase dari API (Disetujui, Dipinjam)', () => {
  const hasil = filterAndSortJadwal([
    {
      idPeminjaman: 101,
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      status: 'Disetujui',
      jumlahPinjam: 1,
      keperluan: 'Pelatihan',
    },
    {
      idPeminjaman: 102,
      startDate: '2026-12-20',
      endDate: '2026-12-21',
      status: 'Dipinjam',
      jumlahPinjam: 1,
      keperluan: 'Lomba',
    },
    {
      idPeminjaman: 103,
      startDate: '2026-12-25',
      endDate: '2026-12-26',
      status: 'Ditolak',
      jumlahPinjam: 1,
    },
  ]);

  assert.equal(hasil.length, 2);
  assert.equal(hasil[0].status, STATUS_PEMINJAMAN.DISETUJUI);
  assert.equal(hasil[1].status, STATUS_PEMINJAMAN.DIPINJAM);
});

test('filterAndSortJadwal: tanggal buffer default mencakup satu hari persiapan dan pengecekan', () => {
  const [booking] = filterAndSortJadwal([
    {
      id: 'buffer-default',
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      status: STATUS_PEMINJAMAN.DISETUJUI,
      jumlahPinjam: 1,
    },
  ]);
  const ranges = getBookingRanges(booking);

  assert.equal(ranges.bufFrom, '2026-12-09');
  assert.equal(ranges.bufTo, '2026-12-13');
});

test('detail-inventaris: memetakan okiPeminjam, mempromosikan status Dipinjam lewat jatuh tempo menjadi Terlambat, dan membatasi pengajuan saat semua unit terlambat', () => {
  const jadwal = [
    {
      idPeminjaman: 201,
      startDate: '2026-11-22',
      endDate: '2026-11-23',
      status: 'Dipinjam',
      jumlahPinjam: 1,
      keperluan: 'Rapat Rutin',
      okiPeminjam: 'PP',
    },
  ];

  const user = { role: ROLES.PEMINJAM, idOrganisasi: 'oki-hmti' };

  // Kasus totalBarang = 1 (semua unit terlambat)
  const vm1 = getDetailViewModel({ ...mockInvBaik, totalBarang: 1, sisaHariIni: 0 }, jadwal, user, '2026-12-02');
  assert.equal(vm1.jadwal[0].status, STATUS_PEMINJAMAN.TERLAMBAT);
  assert.equal(vm1.jadwal[0].namaOrganisasi, 'PP');
  assert.equal(vm1.ajukanStatus.enabled, false);
  assert.equal(vm1.ajukanStatus.code, 'STOK_TERLAMBAT');

  // Kasus totalBarang = 3 (masih ada 2 unit tersedia)
  const vm3 = getDetailViewModel({ ...mockInvBaik, totalBarang: 3, sisaHariIni: 2 }, jadwal, user, '2026-12-02');
  assert.equal(vm3.jadwal[0].status, STATUS_PEMINJAMAN.TERLAMBAT);
  assert.equal(vm3.ajukanStatus.enabled, true);
});

test('detail-inventaris: sisa hari ini mengurangi unit terlambat dan peminjaman disetujui yang mencakup hari ini', () => {
  const jadwal = [
    {
      idPeminjaman: 301,
      startDate: '2026-11-20',
      endDate: '2026-11-23',
      status: 'Terlambat',
      jumlahPinjam: 2,
      keperluan: 'Latihan',
      okiPeminjam: 'BEM',
    },
    {
      idPeminjaman: 302,
      startDate: '2026-11-22',
      endDate: '2026-11-23',
      status: 'Terlambat',
      jumlahPinjam: 2,
      keperluan: 'Diksar',
      okiPeminjam: 'PP',
    },
    {
      idPeminjaman: 303,
      startDate: '2026-11-29',
      endDate: '2026-12-06',
      status: 'Disetujui',
      jumlahPinjam: 1,
      keperluan: 'Presentasi',
      okiPeminjam: 'HMM',
    },
  ];
  const vm = getDetailViewModel(
    { ...mockInvBaik, totalBarang: 5, sisaHariIni: 1 },
    jadwal,
    { role: ROLES.PEMINJAM },
    '2026-12-04'
  );
  assert.equal(vm.sisaBerikutnya, 1);
  assert.equal(vm.tanggalPalingCepat > '2026-12-04', true);
  assert.equal(vm.tersedia, true);
});
