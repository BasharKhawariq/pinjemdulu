import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const FE_ROOT = path.resolve('..', 'FE');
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
    server.listen(4176, '127.0.0.1', () => resolve(server));
  });
}

const pctBox = (b) => b ? {
  xPct: +((b.x + b.width / 2) / 1600 * 100).toFixed(2),
  yPct: +((b.y + b.height / 2) / 900 * 100).toFixed(2),
  leftPct: +(b.x / 1600 * 100).toFixed(2),
  topPct: +(b.y / 900 * 100).toFixed(2),
  wPct: +(b.width / 1600 * 100).toFixed(2),
  hPct: +(b.height / 900 * 100).toFixed(2),
} : null;

async function main() {
  const server = await startServer();
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, args: ['--disable-gpu-sandbox', '--no-sandbox'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const out = {};
  try {
    await page.goto('http://127.0.0.1:4176/#/login', { waitUntil: 'networkidle' });
    const cap = await page.textContent('#captcha-text-display');
    await page.fill('#login-nim', '254107020789');
    await page.fill('#login-password', '254107020789');
    await page.fill('#login-captcha-answer', (cap || '').trim());
    await page.click('#btn-login-submit');
    await page.waitForFunction(() => !location.hash.includes('#/login'));

    await page.goto('http://127.0.0.1:4176/#/inventaris', { waitUntil: 'networkidle' });
    await page.waitForSelector('#katalog-search-input');
    await page.waitForTimeout(400);
    out.searchInput = pctBox(await page.locator('#katalog-search-input').boundingBox());
    out.proyektorCard = pctBox(await page.locator('[data-action="view-detail"][data-id="inv-1"]').boundingBox());

    await page.goto('http://127.0.0.1:4176/#/inventaris/inv-1', { waitUntil: 'networkidle' });
    await page.waitForSelector('#btn-ajukan-peminjaman');
    await page.waitForTimeout(400);
    out.detailInfoRows = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.space-y-1\\.5 > div')];
      return rows.map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent.replace(/\s+/g, ' ').trim(), leftPct: +(r.left/1600*100).toFixed(2), topPct: +(r.top/900*100).toFixed(2), wPct: +(r.width/1600*100).toFixed(2), hPct: +(r.height/900*100).toFixed(2) };
      });
    });
    out.jadwalSection = pctBox(await page.locator('[aria-labelledby="jadwal-heading"]').boundingBox());
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForTimeout(200);
    out.btnAjukanScrolled = pctBox(await page.locator('#btn-ajukan-peminjaman').boundingBox());

    await page.click('#btn-ajukan-peminjaman');
    await page.waitForSelector('#tanggal-peminjaman-trigger');
    await page.waitForTimeout(400);
    out.calTrigger = pctBox(await page.locator('#tanggal-peminjaman-trigger').boundingBox());
    out.btnKirimForm = pctBox(await page.locator('[data-action="kirim"]').boundingBox());

    await page.click('#tanggal-peminjaman-trigger');
    await page.waitForSelector('#calendar-container dialog[open]');
    await page.waitForTimeout(400);
    out.calDay18 = pctBox(await page.locator('#calendar-container dialog[open] button[data-date="2026-12-18"]').boundingBox());
    out.calDay20 = pctBox(await page.locator('#calendar-container dialog[open] button[data-date="2026-12-20"]').boundingBox());
    out.calApply = pctBox(await page.locator('#calendar-container dialog[open] button:has-text("Terapkan")').boundingBox());

    await page.goto('http://127.0.0.1:4176/#/pengajuan-saya/peminjaman', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-tab="disetujui"]');
    await page.waitForTimeout(400);
    out.tabDisetujui = pctBox(await page.locator('[data-tab="disetujui"]').boundingBox());
    out.tabDipinjam = pctBox(await page.locator('[data-tab="dipinjam"]').boundingBox());
    await page.click('[data-tab="dipinjam"]');
    await page.waitForTimeout(400);
    out.firstInfoBtn = pctBox(await page.locator('table [data-detail]').first().boundingBox());

    // PJ context
    const ctx2 = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
    const p2 = await ctx2.newPage();
    await p2.goto('http://127.0.0.1:4176/#/login', { waitUntil: 'networkidle' });
    const cap2 = await p2.textContent('#captcha-text-display');
    await p2.fill('#login-nim', '2101987654');
    await p2.fill('#login-password', '2101987654');
    await p2.fill('#login-captcha-answer', (cap2 || '').trim());
    await p2.click('#btn-login-submit');
    await p2.waitForFunction(() => !location.hash.includes('#/login'));
    await p2.goto('http://127.0.0.1:4176/#/kelola/peminjaman', { waitUntil: 'networkidle' });
    await p2.waitForSelector('table [data-action="approve"]');
    await p2.waitForTimeout(400);
    out.pjApproveBtn = pctBox(await p2.locator('table [data-action="approve"]').first().boundingBox());

    await p2.goto('http://127.0.0.1:4176/#/kelola/pengembalian', { waitUntil: 'networkidle' });
    await p2.waitForSelector('table [data-action="send-whatsapp-reminder"]');
    await p2.waitForTimeout(400);
    out.pjWaBtn = pctBox(await p2.locator('table [data-action="send-whatsapp-reminder"]').first().boundingBox());

    console.log(JSON.stringify(out, null, 2));
    fs.writeFileSync('captures/ui-coords.json', JSON.stringify(out, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
