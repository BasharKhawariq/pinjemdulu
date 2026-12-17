import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, FONTS } from '../config/brand';
import { clamped, multiStop, EASE_OUT_CUBIC, EASE_OUT_EXPO, EASE_IN_OUT } from '../lib/motion';
import { BrowserStage } from '../components/BrowserStage';
import { CurvedArc } from '../components/Sparkle';
import { RealSquareLogo, RealBrandSplitLockup } from '../components/RealLogo';

interface Props {
  frame: number; // local frame relative to f368 (12.27s) -> 354 frames through 24.07s
}

const OKI_CONVERGE = [
  { name: 'BEM', file: 'brand/oki/BEM.png', startX: -670, startY: -225, endX: -450, endY: -140, tint: '#DBEAFE' },
  { name: 'HMTI', file: 'brand/oki/HMTI.png', startX: 670, startY: -215, endX: 450, endY: -140, tint: '#FEF3C7' },
  { name: 'HME', file: 'brand/oki/HME.png', startX: -740, startY: 15, endX: -510, endY: 5, tint: '#FEE2E2' },
  { name: 'HMS', file: 'brand/oki/HMS.png', startX: 740, startY: 25, endX: 510, endY: 5, tint: '#E0E7FF' },
  { name: 'HIMANIA', file: 'brand/oki/HIMANIA.png', startX: -650, startY: 245, endX: -440, endY: 150, tint: '#DCFCE7' },
  { name: 'RISPOL', file: 'brand/oki/RISPOL.png', startX: 650, startY: 245, endX: 440, endY: 150, tint: '#E0F2FE' },
];

/**
 * Act 3 Part A — USE CASE: Genuine Real-App Logo Reveal & Floating Platform Intro (12.27s - 23.95s)
 * Beat 1 (12.35s-14.88s): Gojek "Meet [Square Logo] -> [Full Poppins Lockup]" (NO white box outline!)
 * Beat 2 (14.88s-18.60s): Gojek bottom-glow UI rise flanked left/right by clean capability copy
 * Beat 3 (18.60s-22.00s): OKI badges orbiting/converging around genuine PinjemDulu emblem on clean white
 * Beat 4 (22.00s-23.95s): Full Katalog settles cleanly into Interactive Search via DiagonalRibbonSweep!
 */
export const Scene03Reveal: React.FC<Props> = ({ frame }) => {
  const sceneOp = clamped(frame, [0, 6], [0, 1], EASE_OUT_CUBIC);

  // BEAT 1: "Kenalin," + Genuine Square Emblem -> Full Real Wordmark Split (f4..f78 -> 12.40s..14.87s)
  const b1Op =
    frame < 70
      ? clamped(frame, [4, 12], [0, 1], EASE_OUT_CUBIC)
      : clamped(frame, [70, 82], [1, 0], EASE_IN_OUT);
  const logoPop = clamped(frame, [4, 16], [0.55, 1], EASE_OUT_EXPO);
  const wordExpand = clamped(frame, [16, 36], [0, 1], EASE_OUT_EXPO);

  // BEAT 2: Floating Katalog UI rises upward from bottom halo glow flanked Left/Right (f78..f188 -> 14.87s..18.53s)
  const b2Op =
    frame < 176
      ? clamped(frame, [76, 86], [0, 1], EASE_OUT_CUBIC)
      : clamped(frame, [176, 188], [1, 0], EASE_IN_OUT);
  const floatUiY = clamped(frame, [78, 108], [260, 26], EASE_OUT_EXPO);
  const flankOp = clamped(frame, [90, 108], [0, 1], EASE_OUT_CUBIC);
  const flankSpread = clamped(frame, [90, 114], [40, 0], EASE_OUT_EXPO);

  // BEAT 3: OKI Hub Convergence around genuine Square Emblem (f184..f292 -> 18.40s..22.00s)
  const b3Op =
    frame < 282
      ? clamped(frame, [182, 194], [0, 1], EASE_OUT_CUBIC)
      : clamped(frame, [282, 296], [1, 0], EASE_IN_OUT);
  const convergeT = clamped(frame, [190, 272], [0, 1], EASE_IN_OUT);
  const hubPulse = frame >= 268 ? clamped(frame, [268, 288], [1, 1.22], EASE_OUT_EXPO) : 1;

  // BEAT 4: Settling Katalog UI into Interactive Demo via Diagonal Whip (f284..f352 -> 21.73s..24.00s)
  const b4Op = clamped(frame, [284, 298], [0, 1], EASE_OUT_CUBIC);
  const uiY = clamped(frame, [286, 332], [220, 26], EASE_OUT_EXPO);
  const uiScale = clamped(frame, [286, 338], [0.76, 0.87], EASE_OUT_EXPO);
  const uiRotX = clamped(frame, [286, 338], [9, 0], EASE_OUT_EXPO);
  const uiRotY = clamped(frame, [286, 338], [-6, 0], EASE_OUT_EXPO);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: BRAND.pureWhite,
        fontFamily: FONTS.promo,
        overflow: 'hidden',
        opacity: sceneOp,
      }}
    >
      {/* Gojek/Supahub bottom radial blue aura */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: '-44%',
          width: 1620,
          height: 920,
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          background:
            'radial-gradient(ellipse at center, rgba(31, 81, 198, 0.20) 0%, rgba(56, 189, 248, 0.13) 40%, transparent 72%)',
          filter: 'blur(70px)',
        }}
      />

      <CurvedArc
        size={1120}
        strokeColor="rgba(31, 81, 198, 0.22)"
        strokeWidth={2.5}
        rotate={frame * 0.85}
        opacity={b2Op + b3Op}
      />
      <CurvedArc
        size={1460}
        strokeColor="rgba(56, 189, 248, 0.20)"
        strokeWidth={2}
        rotate={-frame * 0.65}
        opacity={b2Op + b3Op}
      />

      {/* BEAT 1: "Kenalin" -> Genuine Square Logo pops centered -> expands Real Poppins Wordmark */}
      {b1Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 28,
            opacity: b1Op,
          }}
        >
          <div
            style={{
              fontSize: 32,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: BRAND.brand,
              opacity: multiStop(frame, [2, 10, 56, 68], [0, 1, 1, 0]),
            }}
          >
            Sekarang ada
          </div>

          <RealBrandSplitLockup
            iconSize={124}
            expand={wordExpand}
            scale={logoPop}
            variant="full"
          />
        </div>
      )}

      {/* BEAT 2: Floating Real UI Rising from Bottom Glow Flanked Left & Right */}
      {b2Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: b2Op,
          }}
        >
          {/* Left Flanking Text */}
          <div
            style={{
              position: 'absolute',
              left: 88,
              top: '44%',
              opacity: flankOp,
              transform: `translateX(${-flankSpread}px)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              zIndex: 20,
            }}
          >
            <span
              style={{
                fontSize: 44,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: BRAND.primary,
                lineHeight: 1.15,
              }}
            >
              Satu Tempat,
            </span>
            <span style={{ fontSize: 22, fontWeight: 600, color: BRAND.brand, marginTop: 6 }}>
              Cari &amp; Ajukan Cepat
            </span>
          </div>

          {/* Right Flanking Text */}
          <div
            style={{
              position: 'absolute',
              right: 88,
              top: '44%',
              opacity: flankOp,
              transform: `translateX(${flankSpread}px)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              textAlign: 'right',
              zIndex: 20,
            }}
          >
            <span
              style={{
                fontSize: 44,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: BRAND.primary,
                lineHeight: 1.15,
              }}
            >
              Semua OKI,
            </span>
            <span style={{ fontSize: 22, fontWeight: 600, color: BRAND.brand, marginTop: 6 }}>
              Terdata &amp; Transparan
            </span>
          </div>

          {/* Center Floating UI Rising Up */}
          <BrowserStage
            stageScale={0.58}
            stageY={floatUiY}
            rotateX={4}
            opacity={b2Op}
          >
            <Img
              src={staticFile('captures/01-katalog-full.png')}
              style={{ width: '100%', height: '100%', display: 'block' }}
            />
          </BrowserStage>
        </div>
      )}

      {/* BEAT 3: OKI Hub Convergence around Genuine Square Emblem (no white outline!) */}
      {b3Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: b3Op,
          }}
        >
          {OKI_CONVERGE.map((oki) => {
            const x = oki.startX + (oki.endX - oki.startX) * convergeT * 0.65;
            const y = oki.startY + (oki.endY - oki.startY) * convergeT * 0.65;
            return (
              <div
                key={oki.name}
                style={{
                  position: 'absolute',
                  transform: `translate(${x}px, ${y}px)`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 24px',
                  borderRadius: 9999,
                  backgroundColor: oki.tint,
                  border: '1.5px solid rgba(20, 44, 82, 0.08)',
                  boxShadow: '0 16px 36px -12px rgba(20, 44, 82, 0.16)',
                }}
              >
                <Img
                  src={staticFile(oki.file)}
                  style={{ width: 32, height: 32, objectFit: 'contain' }}
                />
                <span style={{ fontSize: 22, fontWeight: 700, color: BRAND.primary }}>
                  {oki.name}
                </span>
              </div>
            );
          })}

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20,
              transform: `scale(${hubPulse})`,
            }}
          >
            <RealSquareLogo size={126} />
            <div
              style={{
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: BRAND.primary,
                textAlign: 'center',
              }}
            >
              Antar-OKI · <span style={{ color: BRAND.brand }}>Politeknik Negeri Malang</span>
            </div>
          </div>
        </div>
      )}

      {/* BEAT 4: Settling Full Katalog Stage -> DiagonalRibbonSweep into Search */}
      {b4Op > 0.01 && (
        <BrowserStage
          stageScale={uiScale}
          stageY={uiY}
          rotateX={uiRotX}
          rotateY={uiRotY}
          opacity={b4Op}
        >
          <Img
            src={staticFile('captures/01-katalog-full.png')}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        </BrowserStage>
      )}
    </AbsoluteFill>
  );
};
