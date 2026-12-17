import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const FE_ROOT = path.resolve('..', 'FE');
const OUT_DIR = path.resolve('public', 'brand');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath === '/__logo_stage.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/css/tokens.css" />
  <link rel="stylesheet" href="/css/app.css" />
  <style>
    html, body { background: transparent !important; margin: 0; padding: 32px; font-family: 'Poppins', sans-serif; }
  </style>
</head>
<body>
  <!-- Exact Full Sidebar Brand Lockup (FE/js/ui/sidebar.js lines 44-61) -->
  <div id="lockup-full" style="display:inline-flex;align-items:center;gap:14px;padding:6px;">
    <img src="/assets/img/Logo-PinjemDulu.png" alt="Logo PinjemDulu" style="width:52px;height:52px;border-radius:12px;object-fit:contain;" />
    <div style="display:flex;flex-direction:column;line-height:1;">
      <span style="white-space:nowrap;font-size:28px;font-weight:600;letter-spacing:-0.025em;">
        <span style="color:#18181B;">Pinjem</span><span style="color:#142C52;">Dulu</span>
      </span>
      <span style="margin-top:5px;white-space:nowrap;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.14em;color:#71717A;">
        INVENTARIS OKI KAMPUS
      </span>
    </div>
  </div>

  <br /><br />

  <!-- Exact Text-Only Portion of Full Sidebar Brand Lockup -->
  <div id="wordmark-full" style="display:inline-flex;flex-direction:column;line-height:1;padding:6px 4px;">
    <span style="white-space:nowrap;font-size:28px;font-weight:600;letter-spacing:-0.025em;">
      <span style="color:#18181B;">Pinjem</span><span style="color:#142C52;">Dulu</span>
    </span>
    <span style="margin-top:5px;white-space:nowrap;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.14em;color:#71717A;">
      INVENTARIS OKI KAMPUS
    </span>
  </div>

  <br /><br />

  <!-- Exact Login Page Brand Lockup (FE/js/pages/login.js lines 212-221) -->
  <div id="lockup-simple" style="display:inline-flex;align-items:center;gap:14px;padding:6px;">
    <img src="/assets/img/Logo-PinjemDulu.png" alt="Logo PinjemDulu" style="width:52px;height:52px;border-radius:14px;object-fit:contain;" />
    <span style="white-space:nowrap;font-size:29px;font-weight:600;letter-spacing:-0.025em;">
      <span style="color:#18181B;">Pinjem</span><span style="color:#142C52;">Dulu</span>
    </span>
  </div>

  <br /><br />

  <!-- Exact Text-Only Portion of Simple Brand Lockup -->
  <div id="wordmark-simple" style="display:inline-flex;align-items:baseline;padding:6px 4px;">
    <span style="white-space:nowrap;font-size:29px;font-weight:600;letter-spacing:-0.025em;">
      <span style="color:#18181B;">Pinjem</span><span style="color:#142C52;">Dulu</span>
    </span>
  </div>
</body>
</html>`);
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
    server.listen(4179, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--disable-gpu-sandbox', '--no-sandbox'],
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1200, height: 900 },
      deviceScaleFactor: 5,
    });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:4179/__logo_stage.html', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);

    const targets = [
      ['#lockup-full', 'Logo-PinjemDulu-Lockup.png'],
      ['#wordmark-full', 'Logo-PinjemDulu-Wordmark.png'],
      ['#lockup-simple', 'Logo-PinjemDulu-Simple.png'],
      ['#wordmark-simple', 'Logo-PinjemDulu-Simple-Text.png'],
    ];
    for (const [sel, file] of targets) {
      await page.locator(sel).screenshot({
        path: path.join(OUT_DIR, file),
        omitBackground: true,
      });
    }
    console.log('Captured all real-app brand PNGs');
  } finally {
    await browser.close();
    server.close();
  }
}

main();
