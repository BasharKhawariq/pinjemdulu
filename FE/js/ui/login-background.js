/**
 * login-background.js — Latar animasi & interaktif halaman login PinjemDulu.
 *
 * Port vanilla (tanpa React) dari dua komponen WebberUI:
 *   - "Aurora Background" — https://webberui.com/docs/aurora-background
 *   - "Gradient Mesh"     — https://webberui.com/docs/gradient-mesh
 *
 * CLI resmi (`npx webberui@latest add ...`) hanya menghasilkan komponen React +
 * Motion sehingga tidak dapat dipakai pada proyek vanilla ini. Implementasi di
 * bawah mengikuti perilaku sumber resminya:
 *   - Tiga blob aurora melayang dengan periode berbeda (17 / 23 / 19 detik) dan
 *     kedalaman parallax berbeda (14 / -10 / 8) agar tidak pernah sinkron.
 *   - Lima titik gradient mesh bergerak pada dua sumbu dengan periode berbeda;
 *     `MESH_SPEED` (0.6) adalah pengali kecepatan seperti prop `speed` (semakin
 *     kecil semakin lambat, periode dibagi nilai ini).
 *   - Grain SVG inline (feTurbulence) untuk mengurangi banding.
 *   - Lapisan glow kursor independen (tanpa menggantikan parallax aurora).
 *
 * Semua drift memakai animasi CSS dengan `animation-direction: alternate`
 * (padanan `repeatType: "mirror"` pada Motion). JS hanya menangani pointer
 * berfrekuensi tinggi lewat `requestAnimationFrame` untuk menjaga performa.
 */

import { raw } from './html.js';

/** Tiga blob aurora: warna, posisi, kedalaman parallax, periode, dan arah drift. */
const AURORA_BLOBS = [
  {
    color: 'var(--pd-aurora-1)',
    box: 'left:-12%;top:-18%;width:68%;height:68%;',
    depth: 14,
    duration: 17,
    move: { x: 58, y: 44, scale: 1.16 },
    blur: 76,
    stop: 72,
  },
  {
    color: 'var(--pd-aurora-2)',
    box: 'right:-16%;top:4%;width:64%;height:64%;',
    depth: -10,
    duration: 23,
    move: { x: -62, y: 38, scale: 1.12 },
    blur: 84,
    stop: 72,
  },
  {
    color: 'var(--pd-aurora-3)',
    box: 'left:16%;bottom:-24%;width:72%;height:72%;',
    depth: 8,
    duration: 19,
    move: { x: 46, y: -46, scale: 1.1 },
    blur: 92,
    stop: 74,
  },
];

/** Pengali kecepatan drift gradient mesh (prop `speed`), 0.5–0.8 = lambat. */
const MESH_SPEED = 0.6;

/** Lima titik gradient mesh: warna, posisi, kedalaman, periode tiap sumbu, drift. */
const MESH_POINTS = [
  { color: 'var(--pd-mesh-1)', box: 'left:6%;top:12%;width:46%;height:46%;', depth: 6, periodX: 15, periodY: 21, move: { x: 46, y: 34 }, blur: 68 },
  { color: 'var(--pd-mesh-2)', box: 'right:2%;top:6%;width:42%;height:42%;', depth: -8, periodX: 19, periodY: 14, move: { x: -54, y: 30 }, blur: 74 },
  { color: 'var(--pd-mesh-3)', box: 'left:24%;top:42%;width:50%;height:50%;', depth: 9, periodX: 22, periodY: 17, move: { x: 38, y: -42 }, blur: 82 },
  { color: 'var(--pd-mesh-4)', box: 'right:8%;bottom:4%;width:40%;height:40%;', depth: -6, periodX: 13, periodY: 20, move: { x: -34, y: -30 }, blur: 70 },
  { color: 'var(--pd-mesh-5)', box: 'left:4%;bottom:0%;width:44%;height:44%;', depth: 5, periodX: 18, periodY: 12, move: { x: 50, y: 26 }, blur: 78 },
];

/** Intensitas maksimum glow utama & trail kursor. */
const GLOW_PEAK = 0.6;
const TRAIL_PEAK = 0.4;

function buildAuroraBlob(blob) {
  return `
        <div class="pd-aurora-blob absolute" style="${blob.box}--pd-depth:${blob.depth};">
          <div
            class="pd-aurora-blob-inner block h-full w-full rounded-full"
            style="--pd-dx:${blob.move.x}px;--pd-dy:${blob.move.y}px;--pd-ds:${blob.move.scale};animation-duration:${blob.duration}s;will-change:transform;background:radial-gradient(closest-side, ${blob.color} 0%, transparent ${blob.stop}%);filter:blur(${blob.blur}px);"
          ></div>
        </div>`;
}

function buildMeshPoint(point) {
  const durationX = (point.periodX / MESH_SPEED).toFixed(1);
  const durationY = (point.periodY / MESH_SPEED).toFixed(1);
  return `
        <div class="pd-mesh-point absolute" style="${point.box}--pd-depth:${point.depth};">
          <div class="pd-mesh-x h-full w-full" style="--pd-dx:${point.move.x}px;--pd-dy:${point.move.y}px;animation-duration:${durationX}s;will-change:transform;">
            <div
              class="pd-mesh-y h-full w-full rounded-full"
              style="animation-duration:${durationY}s;will-change:transform;background:radial-gradient(closest-side, ${point.color} 0%, transparent 74%);filter:blur(${point.blur}px);"
            ></div>
          </div>
        </div>`;
}

/**
 * Merender seluruh lapisan latar (base, aurora, mesh, vignette, grain, glow).
 * Semua elemen dekoratif: `pointer-events-none` + `aria-hidden`.
 * @returns {import('./html.js').SafeHtml}
 */
export function renderLoginBackground() {
  const aurora = AURORA_BLOBS.map(buildAuroraBlob).join('');
  const mesh = MESH_POINTS.map(buildMeshPoint).join('');
  return raw(`
      <div class="pd-login-bg pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" data-pd-bg>
        <div class="pd-aurora absolute inset-0">${aurora}
        </div>
        <div class="pd-mesh absolute inset-0">${mesh}
        </div>
        <div class="pd-login-vignette absolute inset-0"></div>
        <div class="pd-login-grain absolute inset-0"></div>
        <div class="pd-glow" data-pd-glow></div>
        <div class="pd-glow pd-glow--trail" data-pd-glow-trail></div>
      </div>
  `);
}

/**
 * Memasang parallax kursor (menulis CSS var pada lapisan latar) dan glow kursor
 * di atas `root`. Ringan & bersih: hanya satu rAF loop, listener pasif, dan
 * seluruhnya dibersihkan lewat fungsi cleanup.
 *
 * Dinonaktifkan otomatis saat `prefers-reduced-motion: reduce` atau pada
 * perangkat sentuh (`hover: none` / `pointer: coarse`), sehingga efek khusus
 * kursor tidak pernah mengganggu interaksi layar sentuh.
 *
 * @param {HTMLElement} root
 * @returns {() => void} fungsi cleanup
 */
export function mountLoginBackground(root) {
  if (!root) return () => {};
  const doc = root.ownerDocument || document;
  const win = doc.defaultView || window;
  if (!win || typeof win.requestAnimationFrame !== 'function') return () => {};

  const reduceQuery = typeof win.matchMedia === 'function' ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const fineQuery = typeof win.matchMedia === 'function' ? win.matchMedia('(hover: hover) and (pointer: fine)') : null;

  const refs = { bg: null, glow: null, trail: null };
  const rect = { left: 0, top: 0, width: 0, height: 0 };
  const pointer = { active: false, x: 0, y: 0 };
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  const mainGlow = { x: 0, y: 0, tx: 0, ty: 0, opacity: 0 };
  const trailGlow = { x: 0, y: 0, tx: 0, ty: 0, opacity: 0 };

  let speed = 0;
  let rafId = 0;
  let lastTs = 0;
  let running = false;

  function canRun() {
    const reduced = reduceQuery ? reduceQuery.matches : false;
    const fine = fineQuery ? fineQuery.matches : true;
    return !reduced && fine;
  }

  function measure() {
    if (!refs.bg) return;
    const box = refs.bg.getBoundingClientRect();
    rect.left = box.left;
    rect.top = box.top;
    rect.width = box.width || win.innerWidth;
    rect.height = box.height || win.innerHeight;
  }

  // Elemen latar bisa tergantikan saat halaman di-render ulang (innerHTML),
  // jadi referensi diselesaikan ulang dengan pemeriksaan isConnected yang murah.
  function resolveRefs() {
    if (refs.bg && refs.bg.isConnected) return true;
    refs.bg = root.querySelector('[data-pd-bg]');
    refs.glow = root.querySelector('[data-pd-glow]');
    refs.trail = root.querySelector('[data-pd-glow-trail]');
    if (refs.bg) measure();
    return !!(refs.bg && refs.glow && refs.trail);
  }

  function frame(ts) {
    if (doc.hidden) {
      rafId = 0;
      return;
    }
    rafId = win.requestAnimationFrame(frame);
    if (!resolveRefs()) return;

    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;

    // Parallax kursor: interpolasi halus (redaman eksponensial) agar tidak jitter.
    const kParallax = 1 - Math.exp(-dt * 5);
    parallax.x += (parallax.tx - parallax.x) * kParallax;
    parallax.y += (parallax.ty - parallax.y) * kParallax;
    refs.bg.style.setProperty('--pd-px', parallax.x.toFixed(4));
    refs.bg.style.setProperty('--pd-py', parallax.y.toFixed(4));

    let glowTarget = 0;
    let trailTarget = 0;
    if (pointer.active) {
      mainGlow.tx = pointer.x;
      mainGlow.ty = pointer.y;
      trailGlow.tx = pointer.x;
      trailGlow.ty = pointer.y;
      // Intensitas mengikuti kecepatan gerak kursor (makin cepat makin terang).
      const moved = Math.hypot(mainGlow.tx - mainGlow.x, mainGlow.ty - mainGlow.y);
      speed += (moved - speed) * (1 - Math.exp(-dt * 10));
      const intensity = Math.min(speed / 60, 1);
      glowTarget = GLOW_PEAK * (0.5 + 0.5 * intensity);
      trailTarget = TRAIL_PEAK * (0.45 + 0.55 * intensity);
    } else {
      speed += (0 - speed) * (1 - Math.exp(-dt * 10));
    }

    // Glow utama mengikuti lebih cepat; trail memakai redaman lebih lambat
    // sehingga tertinggal sedikit di belakang kursor (efek jejak halus).
    const kGlow = 1 - Math.exp(-dt * 13);
    mainGlow.x += (mainGlow.tx - mainGlow.x) * kGlow;
    mainGlow.y += (mainGlow.ty - mainGlow.y) * kGlow;
    mainGlow.opacity += (glowTarget - mainGlow.opacity) * (1 - Math.exp(-dt * 9));

    const kTrail = 1 - Math.exp(-dt * 6.5);
    trailGlow.x += (trailGlow.tx - trailGlow.x) * kTrail;
    trailGlow.y += (trailGlow.ty - trailGlow.y) * kTrail;
    trailGlow.opacity += (trailTarget - trailGlow.opacity) * (1 - Math.exp(-dt * 7));

    refs.glow.style.transform = `translate3d(${mainGlow.x.toFixed(1)}px, ${mainGlow.y.toFixed(1)}px, 0)`;
    refs.glow.style.opacity = mainGlow.opacity.toFixed(3);
    refs.trail.style.transform = `translate3d(${trailGlow.x.toFixed(1)}px, ${trailGlow.y.toFixed(1)}px, 0)`;
    refs.trail.style.opacity = trailGlow.opacity.toFixed(3);
  }

  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (!refs.bg || !refs.bg.isConnected) resolveRefs();
    if (!refs.bg) return;
    if (!rect.width || !rect.height) measure();

    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    if (!pointer.active) {
      mainGlow.x = mainGlow.tx = px;
      mainGlow.y = mainGlow.ty = py;
      trailGlow.x = trailGlow.tx = px;
      trailGlow.y = trailGlow.ty = py;
      pointer.active = true;
    }

    pointer.x = px;
    pointer.y = py;
    parallax.tx = Math.max(-1, Math.min(1, (px / rect.width) * 2 - 1));
    parallax.ty = Math.max(-1, Math.min(1, (py / rect.height) * 2 - 1));
  }

  function onPointerEnd() {
    pointer.active = false;
    parallax.tx = 0;
    parallax.ty = 0;
  }

  function onVisibility() {
    if (doc.hidden) {
      if (rafId) {
        win.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (running && !rafId) {
      lastTs = 0;
      rafId = win.requestAnimationFrame(frame);
    }
  }

  function start() {
    if (running || !canRun()) return;
    running = true;
    resolveRefs();
    measure();
    win.addEventListener('pointermove', onPointerMove, { passive: true });
    win.addEventListener('resize', measure, { passive: true });
    win.addEventListener('scroll', measure, { passive: true });
    win.addEventListener('blur', onPointerEnd);
    doc.addEventListener('mouseleave', onPointerEnd);
    doc.addEventListener('visibilitychange', onVisibility);
    lastTs = 0;
    if (!rafId) rafId = win.requestAnimationFrame(frame);
  }

  function stop() {
    if (running) {
      running = false;
      win.removeEventListener('pointermove', onPointerMove);
      win.removeEventListener('resize', measure);
      win.removeEventListener('scroll', measure);
      win.removeEventListener('blur', onPointerEnd);
      doc.removeEventListener('mouseleave', onPointerEnd);
      doc.removeEventListener('visibilitychange', onVisibility);
    }
    if (rafId) {
      win.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pointer.active = false;
    if (refs.glow) refs.glow.style.opacity = '0';
    if (refs.trail) refs.trail.style.opacity = '0';
    if (refs.bg) {
      refs.bg.style.setProperty('--pd-px', '0');
      refs.bg.style.setProperty('--pd-py', '0');
    }
    refs.bg = null;
    refs.glow = null;
    refs.trail = null;
  }

  function onPreferenceChange() {
    if (canRun()) start();
    else stop();
  }

  if (reduceQuery && typeof reduceQuery.addEventListener === 'function') {
    reduceQuery.addEventListener('change', onPreferenceChange);
  }
  if (fineQuery && typeof fineQuery.addEventListener === 'function') {
    fineQuery.addEventListener('change', onPreferenceChange);
  }

  start();

  return function cleanup() {
    stop();
    if (reduceQuery && typeof reduceQuery.removeEventListener === 'function') {
      reduceQuery.removeEventListener('change', onPreferenceChange);
    }
    if (fineQuery && typeof fineQuery.removeEventListener === 'function') {
      fineQuery.removeEventListener('change', onPreferenceChange);
    }
  };
}
