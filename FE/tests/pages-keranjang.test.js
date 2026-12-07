import test from 'node:test';
import assert from 'node:assert/strict';

import * as KeranjangPage from '../js/pages/keranjang.js';

function renderCart({ formState = {}, noAvailable = false } = {}) {
  return KeranjangPage.render({
    items: [{ idInventaris: 'inv-1', namaBarang: 'Proyektor', jumlah: 1 }],
    details: { 'inv-1': { totalBarang: 2 } },
    user: { nim: '123456789012', nama: 'Pengguna', singkatan: 'HMM' },
    formState: {
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      keperluan: '',
      isSubmitting: false,
      errors: {},
      ...formState,
    },
    today: '2026-12-08',
    loading: false,
    noAvailable,
  }).toString();
}

function getSubmitButton(html) {
  return html.match(/<button[^>]*data-action="kirim"[^>]*>/)?.[0] || '';
}

test('keranjang: tombol kirim aktif saat tanggal dipilih meski keperluan kosong', () => {
  const button = getSubmitButton(renderCart());

  assert.ok(button, 'tombol Kirim Pengajuan dirender');
  assert.doesNotMatch(button, /\sdisabled(?:\s|>)/);
});

test('keranjang: tombol kirim tetap nonaktif bila tanggal belum lengkap', () => {
  const button = getSubmitButton(renderCart({
    formState: { endDate: null, keperluan: 'Keperluan kegiatan' },
  }));

  assert.match(button, /\sdisabled(?:\s|>)/);
});

test('keranjang: tombol kirim tetap nonaktif bila tidak ada tanggal tersedia', () => {
  const button = getSubmitButton(renderCart({ noAvailable: true }));

  assert.match(button, /\sdisabled(?:\s|>)/);
});
