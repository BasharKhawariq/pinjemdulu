import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const FE_ROOT = path.resolve('..', 'FE');
const OUT_DIR = path.resolve('captures');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath === '/env.js') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(`window.__ENV__ = { API_BASE_URL: 'http://localhost:8000', ENABLE_MOCK: true };\n`);
        return;
      }
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(FE_ROOT, rel);
      if (!full.startsWith(FE_ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(4173, '127.0.0.1', () => resolve(server));
  });
}

async function waitSettled(page, ms = 550) {
  await page.waitForTimeout(ms);
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
}

async function loginMock(page, nim) {
  await page.goto('http://127.0.0.1:4173/#/login', { waitUntil: 'networkidle' });
  await page.waitForSelector('#login-nim');
  const cap = await page.textContent('#captcha-text-display');
  await page.fill('#login-nim', nim);
  await page.fill('#login-password', nim);
  await page.fill('#login-captcha-answer', (cap || '').trim());
  await page.click('#btn-login-submit');
  await page.waitForFunction(() => !location.hash.includes('#/login'), { timeout: 10000 });
  await waitSettled(page, 600);
}

async function main() {
  const server = await startServer();
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--disable-gpu-sandbox', '--no-sandbox'],
  });

  const errors = [];
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  const shot = async (name, extraWait = 550) => {
    await waitSettled(page, extraWait);
    const p = path.join(OUT_DIR, name);
    await page.screenshot({ path: p });
    console.log('Captured:', name, 'hash:', await page.evaluate(() => location.hash));
  };

  try {
    // 0. Login Screen
    await page.goto('http://127.0.0.1:4173/#/login', { waitUntil: 'networkidle' });
    await page.waitForSelector('#login-nim');
    await shot('00b-login.png');

    // 1. Login as Peminjam (Maitri Sakti, NIM 254107020789)
    await loginMock(page, '254107020789');
    await page.goto('http://127.0.0.1:4173/#/dashboard-peminjam', { waitUntil: 'networkidle' });
    await shot('00-dashboard-peminjam.png');

    // 2. Katalog full
    await page.goto('http://127.0.0.1:4173/#/inventaris', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-action="view-detail"]');
    await shot('01-katalog-full.png', 800);

    // 3. Typing "Proyektor" step-by-step in Katalog search
    await page.click('#katalog-search-input');
    const word = 'Proyektor';
    for (let i = 1; i <= word.length; i++) {
      await page.fill('#katalog-search-input', word.slice(0, i));
      await page.waitForTimeout(220);
      await page.screenshot({ path: path.join(OUT_DIR, `02-katalog-type-${i}.png`) });
    }
    await shot('02-katalog-filtered-proyektor.png', 500);

    // 4. Open Proyektor Detail Page
    await page.click('[data-action="view-detail"][data-id="inv-1"]');
    await page.waitForSelector('#btn-ajukan-peminjaman');
    await shot('03-detail-proyektor.png', 700);

    // Also capture scrolled view of Proyektor detail showing both CTA buttons cleanly
    await page.evaluate(() => window.scrollTo(0, 120));
    await shot('03c-detail-proyektor-cta.png', 300);

    // 5. Click Ajukan Peminjaman
    await page.click('#btn-ajukan-peminjaman');
    await page.waitForSelector('#form-ajukan');
    await shot('04-ajukan-form-initial.png', 600);

    // 6. Open Range Calendar
    await page.click('#tanggal-peminjaman-trigger');
    await page.waitForSelector('#calendar-container dialog[open]');
    await shot('05-ajukan-calendar-open.png', 750);

    // Pick valid date range
    const picked = await page.evaluate(() => {
      const dlg = document.querySelector('#calendar-container dialog[open]');
      const btns = [...dlg.querySelectorAll('button[data-date]:not([disabled])')];
      if (btns.length >= 3) {
        btns[0].click();
        return { first: btns[0].getAttribute('data-date'), third: btns[2].getAttribute('data-date') };
      }
      return {};
    });
    await page.waitForTimeout(200);
    if (picked.third) {
      await page.evaluate((targetDate) => {
        const dlg = document.querySelector('#calendar-container dialog[open]');
        const btn = dlg.querySelector(`button[data-date="${targetDate}"]:not([disabled])`);
        if (btn) btn.click();
      }, picked.third);
    }
    await shot('06-ajukan-calendar-range-selected.png', 400);

    // Click Terapkan
    await page.evaluate(() => {
      const dlg = document.querySelector('#calendar-container dialog[open]');
      const applyBtn = [...dlg.querySelectorAll('button')].find((b) => /terapkan/i.test(b.textContent || ''));
      if (applyBtn) applyBtn.click();
    });
    await page.fill('#input-keperluan', 'Seminar & Workshop OKI Politeknik Negeri Malang');
    await shot('07-ajukan-form-filled.png', 450);

    // Click Kirim Pengajuan -> Confirm Dialog
    await page.click('[data-action="kirim"]');
    await page.waitForSelector('#dialog-konfirmasi-kirim[open]');
    await shot('08-ajukan-confirm-modal.png', 1000);

    // Confirm Send -> Success Dialog (wait 4200ms so modal-success.gif checkmark settles clearly!)
    await page.click('#dialog-konfirmasi-kirim [data-action="konfirmasi-kirim"]');
    await page.waitForSelector('#dialog-sukses[open]');
    await shot('09-ajukan-success-modal.png', 4200);

    // 7. Pengajuan Saya > Peminjaman (Diajukan, Disetujui, Dipinjam)
    await page.goto('http://127.0.0.1:4173/#/pengajuan-saya/peminjaman', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-tab="diajukan"]');
    await shot('10-pengajuan-saya-diajukan.png', 700);

    await page.click('[data-tab="disetujui"]');
    await shot('11-pengajuan-saya-disetujui.png', 600);

    await page.click('[data-tab="dipinjam"]');
    await shot('12-pengajuan-saya-dipinjam.png', 600);

    // Visible desktop table detail button
    const detailLoc = page.locator('table [data-detail]').first();
    if (await detailLoc.isVisible()) {
      await detailLoc.click();
      await page.waitForSelector('[data-modal-overlay], [data-modal-backdrop]');
      await shot('13-pengajuan-saya-detail-modal.png', 750);
    }

    // 8. Logout & Login as PJ Inventaris (Siti Rahma, NIM 2101987654)
    await page.evaluate(() => localStorage.clear());
    await loginMock(page, '2101987654');

    await page.goto('http://127.0.0.1:4173/#/dashboard-pj', { waitUntil: 'networkidle' });
    await shot('14-dashboard-pj.png', 800);

    await page.goto('http://127.0.0.1:4173/#/kelola/peminjaman', { waitUntil: 'networkidle' });
    await page.waitForSelector('table tbody tr');
    await shot('15-pj-kelola-peminjaman.png', 750);

    // Click visible Approve button in table
    const approveLoc = page.locator('table [data-action="approve"]').first();
    if (await approveLoc.count() > 0 && await approveLoc.isVisible()) {
      await approveLoc.click();
      await page.waitForSelector('[data-modal-backdrop]');
      await shot('16-pj-confirm-approve-modal.png', 1000);
      await page.click('[data-action="close-confirm-modal"]');
      await waitSettled(page, 650);
    }

    // Click visible Pickup button in table
    const pickupLoc = page.locator('table [data-action="pickup"]').first();
    if (await pickupLoc.count() > 0 && await pickupLoc.isVisible()) {
      await pickupLoc.click();
      await page.waitForSelector('[data-modal-backdrop]');
      await shot('17-pj-pickup-modal.png', 750);
      await page.click('[data-action="close-pickup"]');
      await waitSettled(page, 650);
    }

    // 9. Kelola Pengembalian -> WhatsApp Reminder & Return Condition Form
    await page.goto('http://127.0.0.1:4173/#/kelola/pengembalian', { waitUntil: 'networkidle' });
    await page.waitForSelector('table tbody tr');
    await shot('18-pj-kelola-pengembalian.png', 750);

    const waLoc = page.locator('table [data-action="send-whatsapp-reminder"]').first();
    if (await waLoc.count() > 0 && await waLoc.isVisible()) {
      await waLoc.click();
      await page.waitForSelector('[data-modal-backdrop]');
      await shot('19-pj-whatsapp-reminder-modal.png', 750);
      await page.click('[data-action="close-modal"]');
      await waitSettled(page, 650);
    }

    const retApproveLoc = page.locator('table [data-action="confirm"]').first();
    if (await retApproveLoc.count() > 0 && await retApproveLoc.isVisible()) {
      await retApproveLoc.click();
      await page.waitForSelector('[data-action="open-form-approve"]');
      await page.click('[data-action="open-form-approve"]');
      await page.waitForSelector('#form-sanksi');
      await shot('20-pj-return-condition-form.png', 750);
      await page.evaluate(() => window.scrollTo(0, 320));
      await shot('20b-pj-return-condition-form-bottom.png', 300);
    }

    console.log('Console/Page errors:', errors.length, errors);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
