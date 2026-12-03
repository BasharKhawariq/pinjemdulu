import test from 'node:test';
import assert from 'node:assert/strict';

import { STATUS_PEMINJAMAN } from '../js/lib/constants.js';
import { getDayStatus } from '../js/lib/date-rules.js';
import { getPhase, reduceRangeSelection, isRangeStillValid } from '../js/lib/range-selection.js';

const ctx = {
  bookings: [],
  totalBarang: 2,
  jumlahPinjam: 1,
  today: '2026-10-01',
};

function reduce(state, date, overrides = {}) {
  return reduceRangeSelection(state, date, {
    ...ctx,
    ...overrides,
    options: {
      totalBarang: overrides.totalBarang ?? ctx.totalBarang,
      jumlah: overrides.jumlahPinjam ?? ctx.jumlahPinjam,
      today: overrides.today ?? ctx.today,
    },
  });
}

test('getPhase membedakan start, end, dan done', () => {
  assert.equal(getPhase({ start: null, end: null }), 'start');
  assert.equal(getPhase({ start: '2026-10-03', end: null }), 'end');
  assert.equal(getPhase({ start: '2026-10-03', end: '2026-10-03' }), 'done');
});

test('pemilihan mulai tepat H+2 lalu rentang satu hari', () => {
  const first = reduce({ start: null, end: null }, '2026-10-03');
  assert.deepEqual(first, {
    state: { start: '2026-10-03', end: null },
    accepted: true,
    reason: '',
  });
  const same = reduce(first.state, '2026-10-03');
  assert.equal(same.accepted, true);
  assert.deepEqual(same.state, { start: '2026-10-03', end: '2026-10-03' });
});

test('tanggal sebelum H+2 ditolak', () => {
  const result = reduce({ start: null, end: null }, '2026-10-02');
  assert.equal(result.accepted, false);
  assert.match(result.reason, /tersedia/);
});

test('klik sebelum mulai yang valid otomatis membentuk rentang [clicked, start] jika valid, atau ulang mulai jika terhalang booking', () => {
  const result = reduce({ start: '2026-10-10', end: null }, '2026-10-05');
  assert.equal(result.accepted, true);
  assert.deepEqual(result.state, { start: '2026-10-05', end: '2026-10-10' });

  const blockedBetween = reduce({ start: '2026-10-10', end: null }, '2026-10-03', {
    totalBarang: 1,
    bookings: [
      {
        status: STATUS_PEMINJAMAN.DIPINJAM,
        mulai: '2026-10-06',
        selesai: '2026-10-07',
        jumlahPinjam: 1,
      },
    ],
  });
  assert.equal(blockedBetween.accepted, true);
  assert.deepEqual(blockedBetween.state, { start: '2026-10-03', end: null });
});

test('memundurkan end atau start saat rentang sudah terpilih tidak mereset pasangan tanggalnya', () => {
  // Rentang 10-03 s.d. 10-12: memundurkan end dari 10-12 menjadi 10-10 -> otomatis jadi 10-03 s.d. 10-10
  const shrinkEnd = reduce({ start: '2026-10-03', end: '2026-10-12' }, '2026-10-10');
  assert.equal(shrinkEnd.accepted, true);
  assert.deepEqual(shrinkEnd.state, { start: '2026-10-03', end: '2026-10-10' });

  // Rentang 10-05 s.d. 10-12: memundurkan start dari 10-05 menjadi 10-03 -> otomatis jadi 10-03 s.d. 10-12
  const moveStartEarlier = reduce({ start: '2026-10-05', end: '2026-10-12' }, '2026-10-03');
  assert.equal(moveStartEarlier.accepted, true);
  assert.deepEqual(moveStartEarlier.state, { start: '2026-10-03', end: '2026-10-12' });

  // Jika dimundurkan ke start melewati booking yang memblokir, aman memulai pilihan baru di tanggal tersebut
  const blockedStartEarlier = reduce({ start: '2026-10-08', end: '2026-10-12' }, '2026-10-03', {
    totalBarang: 1,
    bookings: [
      {
        status: STATUS_PEMINJAMAN.DIPINJAM,
        mulai: '2026-10-05',
        selesai: '2026-10-06',
        jumlahPinjam: 1,
      },
    ],
  });
  assert.equal(blockedStartEarlier.accepted, true);
  assert.deepEqual(blockedStartEarlier.state, { start: '2026-10-03', end: null });
});

test('klik di luar batas akhir ditolak', () => {
  const booking = {
    status: STATUS_PEMINJAMAN.DIPINJAM,
    mulai: '2026-10-10',
    selesai: '2026-10-12',
    jumlahPinjam: 1,
  };
  const result = reduce({ start: '2026-10-03', end: null }, '2026-10-10', {
    bookings: [booking],
    totalBarang: 1,
  });
  assert.equal(result.accepted, false);
  assert.match(result.reason, /bentrok/);
});

test('jumlah unit lebih besar dari kuota menolak mulai', () => {
  const result = reduce({ start: null, end: null }, '2026-10-03', {
    totalBarang: 2,
    jumlahPinjam: 3,
  });
  assert.equal(result.accepted, false);
});

test('status buffer persiapan dan pengecekan berbagi hari tetap deterministik', () => {
  const bookings = [
    {
      status: STATUS_PEMINJAMAN.DIPINJAM,
      mulai: '2026-10-10',
      selesai: '2026-10-12',
      jumlahPinjam: 1,
    },
    {
      status: STATUS_PEMINJAMAN.DIPINJAM,
      mulai: '2026-10-14',
      selesai: '2026-10-16',
      jumlahPinjam: 1,
    },
  ];
  const status = getDayStatus('2026-10-13', {
    bookings,
    totalBarang: 2,
    jumlahPinjam: 1,
    today: '2026-10-01',
  });
  assert.equal(status.status, 'buffer_prep');
  assert.equal(status.sisa, 1);
});

test('getDayStatus mencakup past, full, check, out_of_range, dan free', () => {
  const booking = {
    status: STATUS_PEMINJAMAN.DIPINJAM,
    mulai: '2026-10-10',
    selesai: '2026-10-12',
    jumlahPinjam: 1,
  };
  const base = { bookings: [booking], totalBarang: 2, jumlahPinjam: 1, today: '2026-10-01' };
  assert.equal(getDayStatus('2026-10-02', base).status, 'past');
  assert.equal(getDayStatus('2026-10-10', { ...base, totalBarang: 1 }).status, 'full');
  assert.equal(getDayStatus('2026-10-13', base).status, 'buffer_check');
  assert.equal(
    getDayStatus('2026-10-10', {
      ...base,
      totalBarang: 1,
      phase: 'end',
      start: '2026-10-03',
    }).status,
    'out_of_range'
  );
  assert.equal(getDayStatus('2026-10-05', base).status, 'free');
  for (const date of ['2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06']) {
    const status = getDayStatus(date, base);
    assert.equal(status.status === 'free', true);
  }
});

test('isRangeStillValid: valid jika null/parsial atau kuota masih cukup', () => {
  assert.equal(isRangeStillValid(null, ctx), true);
  assert.equal(isRangeStillValid({ startDate: null, endDate: null }, ctx), true);
  assert.equal(isRangeStillValid({ startDate: '2026-10-03', endDate: null }, ctx), true);

  // Kuota 2, pinjam 1 -> valid
  assert.equal(
    isRangeStillValid(
      { startDate: '2026-10-03', endDate: '2026-10-05' },
      { ...ctx, totalBarang: 2, jumlahPinjam: 1 }
    ),
    true
  );

  // Kuota 2, pinjam 3 -> tidak valid
  assert.equal(
    isRangeStillValid(
      { startDate: '2026-10-03', endDate: '2026-10-05' },
      { ...ctx, totalBarang: 2, jumlahPinjam: 3 }
    ),
    false
  );
});

test('getDayStatus pada fase end tetap membiarkan tanggal valid sebelum start tersedia (tidak disabled)', () => {
  const dayBeforeStart = getDayStatus('2026-11-29', {
    bookings: [],
    totalBarang: 2,
    jumlahPinjam: 1,
    today: '2026-11-27',
    phase: 'end',
    start: '2026-11-30',
  });
  assert.equal(dayBeforeStart.disabled, false);
  assert.equal(dayBeforeStart.status, 'free');

  // Tanggal sebelum H+2 tetap disabled
  const dayBeforeEarliest = getDayStatus('2026-11-28', {
    bookings: [],
    totalBarang: 2,
    jumlahPinjam: 1,
    today: '2026-11-27',
    phase: 'end',
    start: '2026-11-30',
  });
  assert.equal(dayBeforeEarliest.disabled, true);
  assert.equal(dayBeforeEarliest.status, 'past');
});
