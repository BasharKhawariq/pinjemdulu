import test from 'node:test';
import assert from 'node:assert/strict';

import { STATUS_PEMINJAMAN } from '../js/lib/constants.js';
import { buildScheduleMonthModel, getBookingRanges } from '../js/lib/schedule-calendar-model.js';

function getDay(model, iso) {
  return model.weeks.flat().find((day) => day.iso === iso);
}

test('schedule calendar starts weeks on Sunday', () => {
  const model = buildScheduleMonthModel({ year: 2026, month: 10 });

  assert.equal(model.weeks[0][0].iso, '2026-09-27');
  assert.equal(model.weeks[0][4].iso, '2026-10-01');
});

test('schedule calendar prioritizes borrowed and buffer dates before overdue', () => {
  const bookings = [
    {
      id: 'late',
      startDate: '2026-10-01',
      endDate: '2026-10-03',
      bufferStartDate: '2026-09-30',
      bufferEndDate: '2026-10-04',
      status: STATUS_PEMINJAMAN.TERLAMBAT,
    },
    {
      id: 'approved',
      startDate: '2026-10-10',
      endDate: '2026-10-11',
      bufferStartDate: '2026-10-09',
      bufferEndDate: '2026-10-12',
      status: STATUS_PEMINJAMAN.DISETUJUI,
    },
    {
      id: 'overlapping-approved',
      startDate: '2026-10-05',
      endDate: '2026-10-06',
      bufferStartDate: '2026-10-04',
      bufferEndDate: '2026-10-07',
      status: STATUS_PEMINJAMAN.DISETUJUI,
    },
  ];
  const model = buildScheduleMonthModel({
    year: 2026,
    month: 10,
    today: '2026-10-08',
    bookings,
  });

  assert.equal(getDay(model, '2026-10-04').kind, 'buffer');
  assert.equal(getDay(model, '2026-10-05').kind, 'booked');
  assert.equal(getDay(model, '2026-10-07').kind, 'buffer');
  assert.equal(getDay(model, '2026-10-08').isToday, true);
  assert.equal(getDay(model, '2026-10-08').kind, 'overdue');
  assert.equal(getDay(model, '2026-10-09').kind, 'buffer');
  assert.equal(getDay(model, '2026-10-10').kind, 'booked');
  assert.equal(getDay(model, '2026-10-12').kind, 'buffer');
});

test('calendar uses the standard one-day buffer when API dates are absent', () => {
  const ranges = getBookingRanges({
    startDate: '2026-10-10',
    endDate: '2026-10-12',
    status: STATUS_PEMINJAMAN.DISETUJUI,
  });

  assert.equal(ranges.bufFrom, '2026-10-09');
  assert.equal(ranges.bufTo, '2026-10-13');
});
