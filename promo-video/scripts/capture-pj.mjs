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
    server.listen(4174, '127.0.0.1', () => resolve(server));
  });
}

async function waitSettled(page, ms = 600) {
  await page.waitForTimeout(ms);
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
}

async function loginMock(page, nim) {
  await page.goto('http://127.0.0.1:4174/#/login', { waitUntil: 'networkidle' });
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
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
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

  const shot = async (name, extraWait = 650) => {
    await waitSettled(page, extraWait);
    await page.screenshot({ path: path.join(OUT_DIR, name) });
    console.log('Captured:', name, 'hash:', await page.evaluate(() => location.hash));
  };

  try {
    // Login as PJ Inventaris (Siti Rahma, NIM 2101987654)
    await loginMock(page, '2101987654');

    await page.goto('http://127.0.0.1:4174/#/dashboard-pj', { waitUntil: 'networkidle' });
    await shot('14-dashboard-pj.png', 900);

    await page.goto('http://127.0.0.1:4174/#/kelola/peminjaman', { waitUntil: 'networkidle' });
    await page.waitForSelector('table tbody tr');
    await shot('15-pj-kelola-peminjaman.png', 800);

    const approveLoc = page.locator('table [data-action="approve"]').first();
    if (await approveLoc.count() > 0 && await approveLoc.isVisible()) {
      await approveLoc.click();
      await page.waitForSelector('[data-modal-backdrop]');
      await shot('16-pj-confirm-approve-modal.png', 1100);
      await page.click('[data-action="close-confirm-modal"]');
      await waitSettled(page, 700);
    }

    const pickupLoc = page.locator('table [data-action="pickup"]').first();
    if (await pickupLoc.count() > 0 && await pickupLoc.isVisible()) {
      await pickupLoc.click();
      await page.waitForSelector('[data-modal-backdrop]');
      await shot('17-pj-pickup-modal.png', 800);
      await page.click('[data-action="close-pickup"]');
      await waitSettled(page, 700);
    }

    await page.goto('http://127.0.0.1:4174/#/kelola/pengembalian', { waitUntil: 'networkidle' });
    await page.waitForSelector('table tbody tr');
    await shot('18-pj-kelola-pengembalian.png', 800);

    const waLoc = page.locator('table [data-action="send-whatsapp-reminder"]').first();
    if (await waLoc.count() > 0 && await waLoc.isVisible()) {
      await waLoc.click();
      await page.waitForSelector('[data-modal-backdrop]');
      await shot('19-pj-whatsapp-reminder-modal.png', 800);
      await page.click('[data-action="close-modal"]');
      await waitSettled(page, 700);
    }

    const retApproveLoc = page.locator('table [data-action="confirm"]').first();
    if (await retApproveLoc.count() > 0 && await retApproveLoc.isVisible()) {
      await retApproveLoc.click();
      await page.waitForSelector('[data-action="open-form-approve"]');
      await page.click('[data-action="open-form-approve"]');
      await page.waitForSelector('#form-sanksi');
      await shot('20-pj-return-condition-form.png', 800);
      await page.evaluate(() => window.scrollTo(0, 320));
      await shot('20b-pj-return-condition-form-bottom.png', 350);
    }

    console.log('PJ Console/Page errors:', errors.length, errors);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
