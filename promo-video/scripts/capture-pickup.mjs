import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const FE_ROOT = path.resolve('..', 'FE');
const OUT_DIR = path.resolve('captures');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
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
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(4175, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  const server = await startServer();
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--disable-gpu-sandbox', '--no-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  try {
    await page.goto('http://127.0.0.1:4175/#/login', { waitUntil: 'networkidle' });
    const cap = await page.textContent('#captcha-text-display');
    await page.fill('#login-nim', '2101987654');
    await page.fill('#login-password', '2101987654');
    await page.fill('#login-captcha-answer', (cap || '').trim());
    await page.click('#btn-login-submit');
    await page.waitForFunction(() => !location.hash.includes('#/login'));
    await page.waitForTimeout(500);

    await page.goto('http://127.0.0.1:4175/#/kelola/peminjaman', { waitUntil: 'networkidle' });
    await page.waitForSelector('table tbody tr');
    // Go to page 2 where Disetujui rows live, or approve row 1
    await page.locator('table [data-action="approve"]').first().click();
    await page.waitForSelector('[data-action="execute-approve"]');
    await page.click('[data-action="execute-approve"]');
    await page.waitForSelector('[data-action="close-feedback-modal"]');
    await page.click('[data-action="close-feedback-modal"]');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, '15b-pj-kelola-peminjaman-approved.png') });

    const pickupLoc = page.locator('table [data-action="pickup"]').first();
    await pickupLoc.waitFor({ state: 'visible' });
    await pickupLoc.click();
    await page.waitForSelector('#pickup-title');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, '17-pj-pickup-modal.png') });
    console.log('Captured 15b and 17-pj-pickup-modal.png');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
