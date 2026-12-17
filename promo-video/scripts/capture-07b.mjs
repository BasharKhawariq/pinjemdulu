import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const FE_ROOT = path.resolve('..', 'FE');
const OUT_DIR = path.resolve('public', 'captures');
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
    server.listen(4177, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  const server = await startServer();
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, args: ['--disable-gpu-sandbox', '--no-sandbox'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  try {
    await page.goto('http://127.0.0.1:4177/#/login', { waitUntil: 'networkidle' });
    const cap = await page.textContent('#captcha-text-display');
    await page.fill('#login-nim', '254107020789');
    await page.fill('#login-password', '254107020789');
    await page.fill('#login-captcha-answer', (cap || '').trim());
    await page.click('#btn-login-submit');
    await page.waitForFunction(() => !location.hash.includes('#/login'));

    await page.goto('http://127.0.0.1:4177/#/inventaris/inv-1/ajukan', { waitUntil: 'networkidle' });
    await page.waitForSelector('#tanggal-peminjaman-trigger');
    await page.click('#tanggal-peminjaman-trigger');
    await page.waitForSelector('#calendar-container dialog[open]');
    await page.click('#calendar-container dialog[open] button[data-date="2026-12-18"]');
    await page.click('#calendar-container dialog[open] button[data-date="2026-12-20"]');
    await page.click('#calendar-container dialog[open] button:has-text("Terapkan")');
    await page.fill('#input-keperluan', 'Seminar & Workshop OKI Politeknik Negeri Malang');
    await page.evaluate(() => window.scrollTo(0, 310));
    await page.waitForTimeout(350);
    const box = await page.locator('[data-action="kirim"]').boundingBox();
    console.log('Scrolled btnKirimForm pct:', box ? {
      xPct: +((box.x + box.width/2)/1600*100).toFixed(2),
      yPct: +((box.y + box.height/2)/900*100).toFixed(2),
    } : null);
    await page.screenshot({ path: path.join(OUT_DIR, '07b-ajukan-form-scrolled.png') });
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
