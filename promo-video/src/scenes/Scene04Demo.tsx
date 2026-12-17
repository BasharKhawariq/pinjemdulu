import React from 'react';
import { AbsoluteFill, Img, staticFile, interpolate } from 'remotion';
import { BRAND, FONTS } from '../config/brand';
import { sec } from '../config/timeline';
import { clamped, multiStop, EASE_OUT_CUBIC, EASE_OUT_EXPO, EASE_IN_OUT } from '../lib/motion';
import { BrowserStage, SpotlightRect } from '../components/BrowserStage';
import { Cursor, CursorWaypoint } from '../components/Cursor';
import { TopContextPill } from '../components/Captions';
import { Sparkle, CurvedArc } from '../components/Sparkle';
import { DiagonalRibbonSweep } from '../components/WhipWipe';

interface Props {
  frame: number;
}

/**
 * Act 3 Part B — USE CASE Interactive Flows (23.83s - 67.45s)
 * Combines Gojek-inspired search focus, curved ribbon wipes, comfortable readable section cards
 * (Pengajuan Saya & Mode Penanggung Jawab), stacked condition views, and WhatsApp reminder flow.
 */
export const Scene04Demo: React.FC<Props> = ({ frame }) => {
  const g = sec(23.83) + frame;

  // --- Screen selection ---
  let screenSrc = 'captures/01-katalog-full.png';
  let overlaySrc: string | null = null;
  let overlayOp = 0;

  if (g < sec(24.95)) {
    screenSrc = 'captures/01-katalog-full.png';
  } else if (g < sec(25.75)) {
    const idx = Math.min(
      9,
      Math.max(1, Math.floor(((g - sec(24.95)) / (sec(25.75) - sec(24.95))) * 9) + 1)
    );
    screenSrc = `captures/02-katalog-type-${idx}.png`;
  } else if (g < sec(26.12)) {
    screenSrc = 'captures/02-katalog-filtered-proyektor.png';
  } else if (g < sec(31.58)) {
    screenSrc = 'captures/03-detail-proyektor.png';
  } else if (g < sec(34.95)) {
    screenSrc = 'captures/03c-detail-proyektor-cta.png';
  } else if (g < sec(36.92)) {
    screenSrc = 'captures/04-ajukan-form-initial.png';
  } else if (g < sec(37.90)) {
    screenSrc = 'captures/05-ajukan-calendar-open.png';
  } else if (g < sec(38.48)) {
    screenSrc = 'captures/06-ajukan-calendar-range-selected.png';
  } else if (g < sec(38.98)) {
    screenSrc = 'captures/07b-ajukan-form-scrolled.png';
  } else if (g < sec(39.72)) {
    screenSrc = 'captures/08-ajukan-confirm-modal.png';
  } else if (g < sec(40.42)) {
    screenSrc = 'captures/09-ajukan-success-modal.png';
  } else if (g < sec(46.75)) {
    screenSrc = 'captures/03-detail-proyektor.png';
  } else if (g < sec(49.40)) {
    screenSrc = 'captures/10-pengajuan-saya-diajukan.png';
  } else if (g < sec(50.80)) {
    screenSrc = 'captures/11-pengajuan-saya-disetujui.png';
  } else if (g < sec(52.88)) {
    screenSrc = 'captures/12-pengajuan-saya-dipinjam.png';
  } else if (g < sec(54.88)) {
    screenSrc = 'captures/13-pengajuan-saya-detail-modal.png';
  } else if (g < sec(58.95)) {
    screenSrc = 'captures/15-pj-kelola-peminjaman.png';
  } else if (g < sec(59.80)) {
    screenSrc = 'captures/16-pj-confirm-approve-modal.png';
  } else if (g < sec(60.62)) {
    screenSrc = 'captures/15b-pj-kelola-peminjaman-approved.png';
  } else if (g < sec(63.62)) {
    // Stacked Dual-Plane Condition Showcase handled explicitly below
    screenSrc = 'captures/17-pj-pickup-modal.png';
  } else if (g < sec(64.42)) {
    screenSrc = 'captures/18-pj-kelola-pengembalian.png';
  } else {
    screenSrc = 'captures/19-pj-whatsapp-reminder-modal.png';
  }

  // Smooth rapid cross-dissolves across distinct page changes
  const crossWindows: Array<[number, number, string]> = [
    [sec(26.05), sec(26.26), 'captures/02-katalog-filtered-proyektor.png'],
    [sec(34.88), sec(35.10), 'captures/03c-detail-proyektor-cta.png'],
    [sec(40.34), sec(40.56), 'captures/09-ajukan-success-modal.png'],
    [sec(63.52), sec(63.76), 'captures/20b-pj-return-condition-form-bottom.png'],
  ];
  for (const [tA, tB, prevImg] of crossWindows) {
    if (g >= tA && g <= tB) {
      overlaySrc = prevImg;
      overlayOp = interpolate(g, [tA, tB], [1, 0], {
        easing: EASE_IN_OUT,
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      break;
    }
  }

  // --- Dynamic Multi-Axis Stage Movement (tilted sweeps that settle cleanly for reading) ---
  let stageScale = 0.87;
  let stageX = 0;
  let stageY = 26;
  let rotateX = 0;
  let rotateY = 0;
  let camZoom = 1.0;
  let camFocusX = 50;
  let camFocusY = 50;

  if (g < sec(26.15)) {
    // 4A Search: energetic push & slight right tilt sweep
    stageScale = multiStop(g, [sec(23.83), sec(24.75), sec(26.05)], [0.87, 0.90, 0.87]);
    stageX = multiStop(g, [sec(23.83), sec(24.75), sec(26.05)], [0, 32, 0]);
    rotateY = multiStop(g, [sec(23.83), sec(24.65), sec(25.60), sec(26.05)], [0, -5, -2, 0]);
    camZoom = multiStop(g, [sec(23.90), sec(24.75), sec(25.65), sec(26.10)], [1.0, 1.40, 1.24, 1.05]);
    camFocusX = multiStop(g, [sec(23.90), sec(24.75), sec(26.10)], [50, 38, 32]);
    camFocusY = multiStop(g, [sec(23.90), sec(24.75), sec(26.10)], [50, 23, 35]);
  } else if (g < sec(33.90)) {
    // 4A Detail: energetic sweep in + pan across Stok / Kondisi / OKI
    stageScale = multiStop(g, [sec(26.15), sec(26.55), sec(31.40), sec(32.20)], [0.87, 0.89, 0.89, 0.86]);
    stageX = multiStop(g, [sec(26.15), sec(26.75), sec(31.20), sec(32.10)], [45, -75, -75, 0]);
    rotateY = multiStop(g, [sec(26.15), sec(26.50), sec(27.00), sec(31.20), sec(32.10)], [6, 3, 0, 0, -4]);
    rotateX = multiStop(g, [sec(26.15), sec(26.60), sec(32.10)], [4, 0, 2]);
    camZoom = multiStop(g, [sec(26.15), sec(26.75), sec(31.20), sec(32.10)], [1.0, 1.56, 1.56, 1.0]);
    camFocusX = multiStop(g, [sec(26.15), sec(26.75), sec(31.20), sec(32.10)], [50, 36, 36, 50]);
    camFocusY = multiStop(g, [sec(26.15), sec(26.75), sec(31.20), sec(32.10)], [50, 74, 74, 50]);
  } else if (g < sec(40.42)) {
    // 4B Borrow Form -> Calendar -> Success
    stageX = multiStop(g, [sec(34.80), sec(35.30), sec(36.70), sec(39.75)], [75, 0, -18, 0]);
    rotateY = multiStop(g, [sec(34.80), sec(35.35), sec(37.20), sec(39.75)], [-7, 0, 3, 0]);
    stageScale = multiStop(g, [sec(36.70), sec(37.20), sec(39.72), sec(40.15)], [0.87, 0.89, 0.89, 0.92]);
    camZoom = multiStop(
      g,
      [sec(36.70), sec(37.25), sec(38.50), sec(38.90), sec(39.72), sec(40.20)],
      [1.0, 1.28, 1.24, 1.0, 1.15, 1.15]
    );
    camFocusX = 50;
    camFocusY = multiStop(g, [sec(36.70), sec(37.25), sec(38.90)], [50, 48, 50]);
  } else if (g < sec(46.84)) {
    // 4B Schedule availability check -> dynamic right pan + pull back
    stageX = multiStop(g, [sec(40.42), sec(40.95), sec(43.65), sec(44.65)], [-65, 35, 35, 0]);
    rotateY = multiStop(g, [sec(40.42), sec(40.95), sec(43.65), sec(44.65)], [6, 0, 0, -3]);
    camZoom = multiStop(g, [sec(40.42), sec(40.95), sec(43.55), sec(44.65)], [1.05, 1.50, 1.50, 1.0]);
    camFocusX = multiStop(g, [sec(40.42), sec(40.95), sec(43.55), sec(44.65)], [50, 81, 81, 50]);
    camFocusY = multiStop(g, [sec(40.42), sec(40.95), sec(43.55), sec(44.65)], [50, 44, 44, 50]);
  } else if (g < sec(54.88)) {
    // 4C Pengajuan Saya -> enters cleanly after 1.8s readable card, pans to Status column -> Detail pop
    stageX = multiStop(g, [sec(48.22), sec(48.75), sec(50.85), sec(53.05)], [110, 0, -45, 0]);
    rotateY = multiStop(g, [sec(48.22), sec(48.75), sec(50.85), sec(53.05)], [-8, 0, 4, 0]);
    stageScale = multiStop(g, [sec(48.22), sec(48.75), sec(52.90), sec(54.40)], [0.82, 0.87, 0.87, 0.91]);
    camZoom = multiStop(g, [sec(50.80), sec(51.35), sec(52.50), sec(53.05)], [1.0, 1.35, 1.35, 1.04]);
    camFocusX = multiStop(g, [sec(50.80), sec(51.35), sec(53.05)], [50, 82, 50]);
    camFocusY = multiStop(g, [sec(50.80), sec(51.35), sec(53.05)], [50, 56, 50]);
  } else if (g < sec(60.62)) {
    // 4D PJ Management in Navy Arc Frame -> enters cleanly at 56.45s after readable card
    stageX = multiStop(g, [sec(56.45), sec(56.98), sec(59.05)], [-90, 0, 0]);
    rotateX = multiStop(g, [sec(56.45), sec(56.98)], [7, 0]);
    rotateY = multiStop(g, [sec(56.45), sec(56.98), sec(59.05)], [7, 0, -2]);
    camZoom = multiStop(g, [sec(56.45), sec(59.05), sec(60.50)], [1.0, 1.12, 1.12]);
  } else if (g >= sec(63.62)) {
    // 4D WhatsApp Reminder push-in -> pull back into Scene 05
    stageScale = multiStop(g, [sec(63.62), sec(64.50), sec(67.05), sec(67.55)], [0.85, 0.89, 0.89, 0.76]);
    rotateY = multiStop(g, [sec(63.62), sec(64.20), sec(64.65)], [5, 0, 0]);
    camZoom = multiStop(g, [sec(64.15), sec(64.85), sec(66.95), sec(67.55)], [1.0, 1.28, 1.28, 1.04]);
  }

  // --- Spotlight focus rectangles ---
  let spotlight: SpotlightRect | null = null;
  if (g >= sec(26.45) && g < sec(27.75)) {
    spotlight = {
      leftPct: 19.8,
      topPct: 64.6,
      wPct: 40.6,
      hPct: 4.4,
      opacity: clamped(g, [sec(26.45), sec(26.75)], [0, 1], EASE_OUT_CUBIC),
    };
  } else if (g >= sec(27.75) && g < sec(28.92)) {
    spotlight = { leftPct: 19.8, topPct: 69.1, wPct: 40.6, hPct: 3.6, opacity: 1 };
  } else if (g >= sec(28.92) && g < sec(31.30)) {
    spotlight = {
      leftPct: 19.8,
      topPct: 76.2,
      wPct: 40.6,
      hPct: 3.4,
      opacity: g > sec(31.0) ? clamped(g, [sec(31.0), sec(31.30)], [1, 0], EASE_IN_OUT) : 1,
    };
  } else if (g >= sec(40.70) && g < sec(43.45)) {
    spotlight = {
      leftPct: 62.3,
      topPct: 22.8,
      wPct: 35.4,
      hPct: 38.2,
      opacity:
        g < sec(41.0)
          ? clamped(g, [sec(40.70), sec(41.0)], [0, 1], EASE_OUT_CUBIC)
          : g > sec(43.15)
          ? clamped(g, [sec(43.15), sec(43.45)], [1, 0], EASE_IN_OUT)
          : 1,
    };
  }

  // --- External Vector Cursor Waypoints ---
  const cursorWaypoints: CursorWaypoint[] = [
    { frame: sec(23.95), xPct: 58, yPct: 45 },
    { frame: sec(24.72), xPct: 38.81, yPct: 23.44, clickAt: sec(24.72) },
    { frame: sec(25.60), xPct: 46, yPct: 23.44 },
    { frame: sec(26.00), xPct: 28.66, yPct: 50.86, clickAt: sec(26.00) },
    { frame: sec(26.40), xPct: 28.66, yPct: 50.86 },

    { frame: sec(33.90), xPct: 48, yPct: 70 },
    { frame: sec(34.85), xPct: 40.09, yPct: 82.77, clickAt: sec(34.85) },
    { frame: sec(35.30), xPct: 45, yPct: 68 },
    { frame: sec(36.80), xPct: 58.75, yPct: 84.44, clickAt: sec(36.80) },
    { frame: sec(37.35), xPct: 52.75, yPct: 49.04, clickAt: sec(37.50) },
    { frame: sec(37.85), xPct: 58.25, yPct: 48.89, clickAt: sec(37.85) },
    { frame: sec(38.42), xPct: 56.91, yPct: 73.10, clickAt: sec(38.42) },
    { frame: sec(38.90), xPct: 88.56, yPct: 87.44, clickAt: sec(38.90) },
    { frame: sec(39.58), xPct: 56.0, yPct: 63.0, clickAt: sec(39.58) },
    { frame: sec(40.15), xPct: 56.0, yPct: 63.0 },

    { frame: sec(48.35), xPct: 26, yPct: 36 },
    { frame: sec(49.35), xPct: 29.58, yPct: 28.56, clickAt: sec(49.35) },
    { frame: sec(50.75), xPct: 35.16, yPct: 28.56, clickAt: sec(50.75) },
    { frame: sec(51.85), xPct: 82, yPct: 54 },
    { frame: sec(52.80), xPct: 93.0, yPct: 53.91, clickAt: sec(52.80) },

    { frame: sec(57.70), xPct: 85, yPct: 48 },
    { frame: sec(58.88), xPct: 91.75, yPct: 47.24, clickAt: sec(58.88) },
    { frame: sec(63.68), xPct: 84, yPct: 66 },
    { frame: sec(64.25), xPct: 91.77, yPct: 66.29, clickAt: sec(64.25) },
    { frame: sec(65.00), xPct: 60.0, yPct: 78.5 },
  ];

  const cursorVisible =
    (g >= sec(24.0) && g <= sec(26.35)) ||
    (g >= sec(34.0) && g <= sec(39.95)) ||
    (g >= sec(48.38) && g <= sec(53.05)) ||
    (g >= sec(57.8) && g <= sec(59.15)) ||
    (g >= sec(63.7) && g <= sec(64.55));

  // --- Kinetic Intercut Beat Cards (full comfortable ~1.5s readable hold + clean exit before UI) ---
  // Beat A: 46.55s - 48.36s ("Pengajuan Saya") -> ~1.48s solid readable text hold synced to "Tinggal cek di Pengajuan Saya"
  const isBeatPengajuan = g >= sec(46.55) && g < sec(48.36);
  const beatPengOp = isBeatPengajuan
    ? clamped(g, [sec(46.55), sec(46.70)], [0, 1], EASE_OUT_EXPO)
    : 0;
  const beatPengTextOp = isBeatPengajuan
    ? multiStop(g, [sec(46.58), sec(46.72), sec(48.14), sec(48.24)], [0, 1, 1, 0], EASE_OUT_CUBIC)
    : 0;
  const beatPengExitY = isBeatPengajuan
    ? clamped(g, [sec(48.22), sec(48.36)], [0, -1080], EASE_IN_OUT)
    : 0;

  // Beat B: 54.76s - 56.45s ("Mode Penanggung Jawab") -> ~1.44s solid readable hold synced to "Buat penanggung jawab inventaris..."
  const isPjDarkMode = g >= sec(54.75) && g < sec(60.75);
  const pjBgOp =
    g >= sec(54.72) && g < sec(60.85)
      ? multiStop(g, [sec(54.72), sec(54.90), sec(60.58), sec(60.85)], [0, 1, 1, 0], EASE_IN_OUT)
      : 0;
  const pjBeatCoverOp =
    g >= sec(54.76) && g < sec(56.45)
      ? clamped(g, [sec(54.76), sec(54.88)], [0, 1], EASE_OUT_CUBIC)
      : 0;
  const pjBeatTextOp =
    g >= sec(54.78) && g < sec(56.45)
      ? multiStop(g, [sec(54.78), sec(54.90), sec(56.30), sec(56.42)], [0, 1, 1, 0], EASE_OUT_CUBIC)
      : 0;
  const beatPengRibbon = g >= sec(46.50) && g < sec(46.78) ? clamped(g, [sec(46.50), sec(46.78)], [0, 1], EASE_IN_OUT) : 0;
  const pjRibbon = g >= sec(54.70) && g < sec(54.98) ? clamped(g, [sec(54.70), sec(54.98)], [0, 1], EASE_IN_OUT) : 0;
  const browserStageOp =
    g >= sec(54.88) && g < sec(56.62)
      ? g < sec(56.45)
        ? 0
        : clamped(g, [sec(56.45), sec(56.60)], [0, 1], EASE_OUT_CUBIC)
      : 1;

  // --- Floating Side Callouts during Detail Zoom (26.45s - 31.30s) ---
  const showSideCallouts = g >= sec(26.45) && g < sec(31.45);
  const callout1Op = g >= sec(26.45) && g < sec(31.45) ? clamped(g, [sec(26.45), sec(26.75)], [0, 1]) : 0;
  const callout2Op = g >= sec(27.75) && g < sec(31.45) ? clamped(g, [sec(27.75), sec(28.05)], [0, 1]) : 0;
  const callout3Op = g >= sec(28.92) && g < sec(31.45) ? clamped(g, [sec(28.92), sec(29.22)], [0, 1]) : 0;

  // --- Dual-Plane Stacked Condition Showcase (60.62s - 63.62s) ---
  const isDualCondition = g >= sec(60.62) && g < sec(63.62);
  const swapPhase = isDualCondition ? clamped(g, [sec(62.00), sec(62.45)], [0, 1], EASE_IN_OUT) : 0;

  // --- Celebratory Sparkles on Verified Success (39.75s - 40.42s) ---
  const showSuccessSparkles = g >= sec(39.75) && g < sec(40.42);
  const spScale = showSuccessSparkles ? clamped(g, [sec(39.75), sec(39.98)], [0.2, 1], EASE_OUT_EXPO) : 0;

  // --- Editorial Top Context Pill ---
  let pillBadge = 'Katalog Inventaris';
  let pillHeadline = 'Cari stok, kondisi, dan OKI pemilik dalam satu tempat';
  if (g >= sec(33.86) && g < sec(40.42)) {
    pillBadge = 'Ajukan Peminjaman';
    pillHeadline = 'Pilih barang, tentukan tanggal, dan kirim pengajuan';
  } else if (g >= sec(40.42) && g < sec(48.25)) {
    pillBadge = 'Cek Ketersediaan';
    pillHeadline = 'Jadwal terpakai terlihat jelas sebelum mengajukan';
  } else if (g >= sec(48.25) && g < sec(56.40)) {
    pillBadge = 'Pengajuan Saya';
    pillHeadline = 'Pantau status pengajuan secara real-time';
  } else if (g >= sec(56.40) && g < sec(60.62)) {
    pillBadge = 'Penanggung Jawab';
    pillHeadline = 'Kelola pengajuan peminjaman lebih praktis';
  } else if (g >= sec(60.62) && g < sec(63.62)) {
    pillBadge = 'Dokumentasi Kondisi';
    pillHeadline = 'Catat kondisi barang saat pengambilan & pengembalian';
  } else if (g >= sec(63.62)) {
    pillBadge = 'Pengingat WhatsApp';
    pillHeadline = 'Kirim pengingat otomatis untuk peminjaman terlambat';
  }

  const pillOp =
    g < sec(66.85)
      ? clamped(frame, [6, 18], [0, 1], EASE_OUT_CUBIC) *
        (1 - beatPengOp) *
        (1 - pjBeatCoverOp) *
        browserStageOp
      : clamped(g, [sec(66.85), sec(67.12)], [1, 0], EASE_IN_OUT);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#F4F7FE',
        fontFamily: FONTS.promo,
        overflow: 'hidden',
      }}
    >
      {/* Dynamic subtle curved arcs rotating behind UI */}
      <CurvedArc
        size={1300}
        strokeColor="rgba(31, 81, 198, 0.16)"
        strokeWidth={2.5}
        rotate={frame * 0.55}
      />
      <CurvedArc
        size={1680}
        strokeColor="rgba(56, 189, 248, 0.14)"
        strokeWidth={2}
        rotate={-frame * 0.45}
      />

      {/* Deep Navy Backdrop Sweep for PJ Management (54.75s - 60.75s) */}
      {pjBgOp > 0.01 && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(155deg, ${BRAND.loginBg} 0%, ${BRAND.primary} 100%)`,
            opacity: pjBgOp,
          }}
        >
          <CurvedArc
            size={1400}
            strokeColor="rgba(56, 189, 248, 0.28)"
            strokeWidth={3}
            rotate={frame * 0.8}
          />
        </AbsoluteFill>
      )}

      <TopContextPill
        badge={pillBadge}
        headline={pillHeadline}
        opacity={pillOp}
        dark={isPjDarkMode}
      />

      {/* Standard Single-Stage UI Views (or Dual-Plane Condition Showcase at 60.62s-63.62s) */}
      {!isDualCondition ? (
        <BrowserStage
          stageScale={stageScale}
          stageX={stageX}
          stageY={stageY}
          rotateX={rotateX}
          rotateY={rotateY}
          camZoom={camZoom}
          camFocusX={camFocusX}
          camFocusY={camFocusY}
          spotlight={spotlight}
          darkBorder={isPjDarkMode}
          opacity={browserStageOp}
        >
          <Img
            src={staticFile(screenSrc)}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
          {overlaySrc && overlayOp > 0.01 && (
            <Img
              src={staticFile(overlaySrc)}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                display: 'block',
                opacity: overlayOp,
              }}
            />
          )}
          {cursorVisible && <Cursor frame={g} waypoints={cursorWaypoints} />}
        </BrowserStage>
      ) : (
        /* Dual-Plane Stacked Condition Logging (Supahub 00:32-00:33 layered cards!) */
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            perspective: '1800px',
          }}
        >
          {/* Plane 1: Pengambilan Barang Modal (17-pj-pickup-modal.png) */}
          <div
            style={{
              position: 'absolute',
              width: 1120,
              height: 630,
              borderRadius: 20,
              overflow: 'hidden',
              backgroundColor: BRAND.pureWhite,
              border: '1.5px solid rgba(20, 44, 82, 0.14)',
              boxShadow: '0 36px 85px -20px rgba(15, 23, 42, 0.30)',
              transform: `translate3d(${-260 - swapPhase * 150}px, ${20 + swapPhase * 14}px, 0) rotateY(${
                6 + swapPhase * 6
              }deg) scale(${1.02 - swapPhase * 0.14})`,
              opacity: 1 - swapPhase * 0.32,
              zIndex: swapPhase < 0.5 ? 5 : 2,
            }}
          >
            <Img
              src={staticFile('captures/17-pj-pickup-modal.png')}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          {/* Plane 2: Form Pengembalian Kondisi Barang (20b-pj-return-condition-form-bottom.png) */}
          <div
            style={{
              position: 'absolute',
              width: 1120,
              height: 630,
              borderRadius: 20,
              overflow: 'hidden',
              backgroundColor: BRAND.pureWhite,
              border: '1.5px solid rgba(20, 44, 82, 0.14)',
              boxShadow: '0 36px 85px -20px rgba(15, 23, 42, 0.30)',
              transform: `translate3d(${280 - swapPhase * 280}px, ${34 - swapPhase * 14}px, 0) rotateY(${
                -8 + swapPhase * 8
              }deg) scale(${0.86 + swapPhase * 0.18})`,
              opacity: 0.72 + swapPhase * 0.28,
              zIndex: swapPhase < 0.5 ? 2 : 5,
            }}
          >
            <Img
              src={staticFile('captures/20b-pj-return-condition-form-bottom.png')}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        </div>
      )}

      {/* Floating Side Callouts during Detail Zoom (positioned cleanly on right edge outside UI card) */}
      {showSideCallouts && (
        <div
          style={{
            position: 'absolute',
            right: 52,
            top: '36%',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            zIndex: 45,
          }}
        >
          {[
            { label: 'Stok Unit Real-time', op: callout1Op, active: g < sec(27.75) },
            { label: 'Kondisi Barang Terdata', op: callout2Op, active: g >= sec(27.75) && g < sec(28.92) },
            { label: 'Identitas OKI Pemilik', op: callout3Op, active: g >= sec(28.92) },
          ].map((c) => (
            <div
              key={c.label}
              style={{
                opacity: c.op,
                transform: `translateX(${(1 - c.op) * 32}px)`,
                padding: '14px 22px',
                borderRadius: 16,
                backgroundColor: c.active ? BRAND.primary : BRAND.pureWhite,
                color: c.active ? '#FFFFFF' : BRAND.primary,
                border: `1.5px solid ${c.active ? BRAND.primary : BRAND.border}`,
                boxShadow: '0 18px 40px -12px rgba(20, 44, 82, 0.24)',
                fontSize: 19,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Sparkle size={18} color={c.active ? '#38BDF8' : BRAND.brand} />
              <span>{c.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Celebratory Sparkle Accents when Verified Submission Succeeds */}
      {showSuccessSparkles && (
        <>
          <Sparkle
            size={48}
            color={BRAND.positiveSolid}
            glow="rgba(22, 163, 74, 0.5)"
            scale={spScale}
            rotate={frame * 4}
            style={{ position: 'absolute', left: 320, top: 210, zIndex: 55 }}
          />
          <Sparkle
            size={38}
            color={BRAND.brand}
            glow="rgba(31, 81, 198, 0.5)"
            scale={spScale}
            rotate={-frame * 3.5}
            style={{ position: 'absolute', right: 330, bottom: 200, zIndex: 55 }}
          />
        </>
      )}

      {/* Floating WhatsApp Callout Pill at 64.55s */}
      {g >= sec(64.55) && g < sec(67.05) && (
        <div
          style={{
            position: 'absolute',
            right: 70,
            bottom: 90,
            padding: '14px 24px',
            borderRadius: 9999,
            backgroundColor: BRAND.primary,
            color: '#FFFFFF',
            fontSize: 20,
            fontWeight: 700,
            boxShadow: '0 20px 44px -10px rgba(20, 44, 82, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            opacity: clamped(g, [sec(64.55), sec(64.85)], [0, 1], EASE_OUT_CUBIC),
            transform: `translateY(${clamped(g, [sec(64.55), sec(64.85)], [22, 0], EASE_OUT_EXPO)}px)`,
            zIndex: 55,
          }}
        >
          <Sparkle size={20} color="#38BDF8" rotate={frame * 3} />
          Pesan Pengingat Siap Kirim
        </div>
      )}

      {/* Kinetic Intercut Card A: "Pengajuan Saya" (46.55s - 48.36s, ~1.48s solid readable hold) */}
      {beatPengOp > 0.01 && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.brand} 100%)`,
            opacity: beatPengOp,
            transform: `translateY(${beatPengExitY}px)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
          }}
        >
          <CurvedArc size={1150} strokeColor="rgba(255, 255, 255, 0.14)" strokeWidth={2.5} rotate={frame * 0.9} />
          <div
            style={{
              opacity: beatPengTextOp,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
            }}
          >
            <span
              style={{
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                padding: '7px 18px',
                borderRadius: 9999,
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                color: '#DBEAFE',
              }}
            >
              Status Peminjaman
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <Sparkle size={54} color="#38BDF8" glow="rgba(56, 189, 248, 0.7)" rotate={frame * 3} />
              <span
                style={{
                  fontSize: 80,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: '#FFFFFF',
                }}
              >
                Pengajuan Saya
              </span>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Kinetic Intercut Banner B: "Mode Penanggung Jawab" (54.76s - 56.45s, ~1.44s solid readable hold) */}
      {pjBeatCoverOp > 0.01 && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(135deg, ${BRAND.loginBg} 0%, ${BRAND.primary} 100%)`,
            opacity: pjBeatCoverOp,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
          }}
        >
          <CurvedArc size={1150} strokeColor="rgba(56, 189, 248, 0.22)" strokeWidth={2.5} rotate={-frame * 0.9} />
          <div
            style={{
              opacity: pjBeatTextOp,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
            }}
          >
            <span
              style={{
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                padding: '7px 18px',
                borderRadius: 9999,
                backgroundColor: 'rgba(56, 189, 248, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#7DD3FC',
              }}
            >
              Panel Admin OKI
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <Sparkle size={54} color="#38BDF8" glow="rgba(56, 189, 248, 0.7)" rotate={-frame * 3} />
              <span
                style={{
                  fontSize: 72,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: '#FFFFFF',
                }}
              >
                Mode Penanggung Jawab
              </span>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Gojek Diagonal Curved Ribbon Wipes across section transitions */}
      <DiagonalRibbonSweep progress={beatPengRibbon} direction="left-to-right" />
      <DiagonalRibbonSweep progress={pjRibbon} direction="right-to-left" />
    </AbsoluteFill>
  );
};
