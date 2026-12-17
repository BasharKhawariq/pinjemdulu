import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, FONTS } from '../config/brand';
import { clamped, multiStop, EASE_OUT_CUBIC, EASE_OUT_EXPO, EASE_IN_OUT } from '../lib/motion';
import { Sparkle, CurvedArc } from '../components/Sparkle';
import { RealBrandSplitLockup } from '../components/RealLogo';
import { Cursor } from '../components/Cursor';

interface Props {
  /** Local frame relative to SCENES.s04CtaStart (f2013 = 67.10s) -> length 387f (through 80.00s) */
  frame: number;
}

const BENEFITS = [
  { badge: 'Katalog Lengkap', title: 'Inventaris OKI Terpusat', delay: 14 },
  { badge: 'Anti Bentrok', title: 'Jadwal & Kuota Transparan', delay: 30 },
  { badge: 'Real-time', title: 'Status & Pengembalian Rapi', delay: 46 },
];

/**
 * Act 4 — CTA (67.10s - 80.00s)
 * Part 1 (67.10s-70.75s): Clean diagonal reveal -> 3 fanned screens & bubbling value pills
 * Part 2 (70.75s-74.95s): Interactive "Buka PinjemDulu ->" CTA pill click + circular arrow expansion wipe (Gojek 00:09-00:11)
 * Part 3 (74.95s-80.00s): Pure crisp white canvas with genuine PinjemDulu Square -> Full Real-App Lockup + "PinjemDulu aja!"
 */
export const Scene04CTA: React.FC<Props> = ({ frame }) => {
  // Part 1: Compact 3-screen showcase + bubbling capability pills (ready at f0 behind ribbon whip -> f114)
  const p1Op =
    frame < 102
      ? 1
      : clamped(frame, [102, 114], [1, 0], EASE_IN_OUT);
  const spread = clamped(frame, [2, 22], [0, 1], EASE_OUT_EXPO);
  const flyOut = frame >= 102 ? clamped(frame, [102, 114], [0, 1], EASE_IN_OUT) : 0;

  // Part 2: Royal Navy Canvas + "Buka PinjemDulu ->" Pill CTA + White Circle Expansion Portal (f106..f236 -> 70.63s..74.97s)
  const p2Active = frame >= 106 && frame < 240;
  const p2Op = clamped(frame, [106, 120], [0, 1], EASE_OUT_CUBIC);
  const btnPop = clamped(frame, [145, 162], [0.78, 1], EASE_OUT_EXPO);
  const btnOp = clamped(frame, [145, 156], [0, 1], EASE_OUT_CUBIC);
  // Cursor clicks button at 73.95s = local f205 (global 2218)
  const isClicking = frame >= 204 && frame <= 212;
  const btnPress = isClicking
    ? multiStop(frame, [204, 207, 212], [1, 0.94, 1], EASE_OUT_CUBIC)
    : 1;
  // Clean white circular portal anchored dead-center on the button arrow (63.8% 55.5%)
  const whitePortalR = frame >= 218 ? clamped(frame, [218, 234], [1.8, 145], EASE_IN_OUT) : 0;
  const btnHideOnExpand = frame >= 218 ? clamped(frame, [217, 221], [1, 0], EASE_OUT_CUBIC) : 1;

  // Part 3: Pure Crisp White Final Real-App Brand Lockup (f234..f387 -> 74.90s..80.00s)
  const p3Active = frame >= 235;
  // "Mau pinjam?" (f237..f266 -> 75.00s..75.97s) -> cleanly vanishes by f267 before logo enters at f269
  const qOp =
    frame < 258
      ? clamped(frame, [237, 245], [0, 1], EASE_OUT_CUBIC)
      : clamped(frame, [258, 266], [1, 0], EASE_OUT_CUBIC);
  const qScale = clamped(frame, [237, 249], [0.82, 1], EASE_OUT_EXPO);

  // Real Square Emblem -> Real Full Wordmark Expansion + "PinjemDulu aja!" (f269..f387 -> 76.07s..80.00s)
  const lockOp = clamped(frame, [269, 279], [0, 1], EASE_OUT_CUBIC);
  const lockPop = clamped(frame, [269, 283], [0.68, 1], EASE_OUT_EXPO);
  const logoExpand = clamped(frame, [279, 301], [0, 1], EASE_OUT_EXPO);
  const taglineOp = clamped(frame, [289, 303], [0, 1], EASE_OUT_CUBIC);
  const taglineY = clamped(frame, [289, 305], [20, 0], EASE_OUT_EXPO);

  const cardStyle = (x: number, y: number, rotY: number, scale: number, z: number): React.CSSProperties => ({
    position: 'absolute',
    width: 650,
    height: 365,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: BRAND.pureWhite,
    border: '1.5px solid rgba(20, 44, 82, 0.12)',
    boxShadow: '0 30px 68px -18px rgba(20, 44, 82, 0.24)',
    transform: `translate3d(${x}px, ${y}px, 0) rotateY(${rotY}deg) scale(${scale})`,
    zIndex: z,
  });

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #F4F7FE 0%, #FFFFFF 55%, #EFF6FF 100%)',
        fontFamily: FONTS.promo,
        overflow: 'hidden',
      }}
    >
      <CurvedArc size={1320} strokeColor="rgba(31, 81, 198, 0.14)" strokeWidth={2.5} rotate={frame * 0.75} />

      {/* PART 1: Advantage Bridge */}
      {p1Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: p1Op,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              fontSize: 44,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: BRAND.primary,
              transform: `translateY(${-195 - flyOut * 35}px)`,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <Sparkle size={26} color={BRAND.brand} rotate={frame * 2.5} />
            <span>
              Nggak perlu chat <span style={{ color: BRAND.brand }}>satu-satu lagi</span>
            </span>
          </div>

          <div
            style={{
              position: 'relative',
              width: 1520,
              height: 390,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              perspective: 2200,
            }}
          >
            <div style={cardStyle(spread * (-375 - flyOut * 160), 20, spread * 14, 0.85, 2)}>
              <Img
                src={staticFile('captures/12-pengajuan-saya-dipinjam.png')}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div style={cardStyle(spread * (375 + flyOut * 160), 20, spread * -14, 0.85, 2)}>
              <Img
                src={staticFile('captures/15b-pj-kelola-peminjaman-approved.png')}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div style={cardStyle(0, -14 - spread * 8 - flyOut * 25, 0, 1.0 + spread * 0.03, 5)}>
              <Img
                src={staticFile('captures/01-katalog-full.png')}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              transform: `translateY(${48 + flyOut * 35}px)`,
            }}
          >
            {BENEFITS.map((b) => {
              const cardPop = clamped(frame, [b.delay, b.delay + 12], [0, 1], EASE_OUT_EXPO);
              return (
                <div
                  key={b.title}
                  style={{
                    opacity: cardPop,
                    transform: `translateY(${(1 - cardPop) * 26}px) scale(${0.92 + 0.08 * cardPop})`,
                    backgroundColor: BRAND.pureWhite,
                    border: `1.5px solid ${BRAND.border}`,
                    borderRadius: 9999,
                    padding: '15px 28px',
                    boxShadow: '0 18px 40px -14px rgba(20, 44, 82, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: BRAND.brand,
                      backgroundColor: BRAND.infoBg,
                      padding: '4px 10px',
                      borderRadius: 9999,
                    }}
                  >
                    {b.badge}
                  </span>
                  <span style={{ fontSize: 20, fontWeight: 700, color: BRAND.primary }}>
                    {b.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PART 2: Interactive "Buka PinjemDulu ->" CTA Pill + White Circle Arrow Expansion (Gojek 00:09-00:11) */}
      {p2Active && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(155deg, ${BRAND.loginBg} 0%, ${BRAND.primary} 52%, ${BRAND.brand} 100%)`,
            opacity: p2Op,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 25,
          }}
        >
          <CurvedArc size={1180} strokeColor="rgba(56, 189, 248, 0.25)" strokeWidth={2.5} rotate={frame * 0.9} />

          <div
            style={{
              fontSize: 40,
              fontWeight: 700,
              color: 'rgba(255, 255, 255, 0.92)',
              letterSpacing: '-0.02em',
              marginBottom: 34,
              opacity: btnHideOnExpand * clamped(frame, [114, 128], [0, 1], EASE_OUT_CUBIC),
              transform: `translateY(${clamped(frame, [114, 130], [24, 0], EASE_OUT_EXPO)}px)`,
            }}
          >
            Butuh inventaris buat kegiatanmu?
          </div>

          {/* Interactive White Rounded Pill CTA Button */}
          <div
            style={{
              opacity: btnOp * btnHideOnExpand,
              transform: `scale(${btnPop * btnPress})`,
              backgroundColor: BRAND.pureWhite,
              borderRadius: 9999,
              padding: '18px 22px 18px 46px',
              boxShadow: '0 32px 80px -16px rgba(5, 10, 22, 0.55)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 28,
              position: 'relative',
            }}
          >
            <span
              style={{
                fontSize: 48,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: BRAND.primary,
              }}
            >
              Langsung buka PinjemDulu
            </span>

            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                backgroundColor: BRAND.brand,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 12H19M19 12L13 6M19 12L13 18"
                  stroke="#FFFFFF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Clean Circular White Expansion Portal anchored on the CTA arrow circle */}
          {whitePortalR > 0.1 && (
            <AbsoluteFill
              style={{
                backgroundColor: BRAND.pureWhite,
                clipPath: whitePortalR < 144 ? `circle(${whitePortalR}% at 63.8% 55.5%)` : undefined,
                zIndex: 32,
              }}
            />
          )}

          {/* Vector Cursor Clicking the CTA Button */}
          {frame >= 166 && frame < 216 && (
            <Cursor
              frame={frame}
              opacity={clamped(frame, [166, 174], [0, 1], EASE_OUT_CUBIC)}
              waypoints={[
                { frame: 166, xPct: 72, yPct: 76 },
                { frame: 205, xPct: 56, yPct: 55.5, clickAt: 205 },
                { frame: 215, xPct: 56, yPct: 55.5 },
              ]}
            />
          )}
        </AbsoluteFill>
      )}

      {/* PART 3: Clean Pure White Brand Finale with Real Square Emblem & Real Wordmark (ZERO White Box!) */}
      {p3Active && (
        <AbsoluteFill
          style={{
            backgroundColor: BRAND.pureWhite,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 35,
          }}
        >
          {/* Soft ambient bottom blue glow */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '-42%',
              width: 1580,
              height: 860,
              transform: 'translateX(-50%)',
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at center, rgba(31, 81, 198, 0.16) 0%, rgba(56, 189, 248, 0.11) 42%, transparent 72%)',
              filter: 'blur(70px)',
            }}
          />
          <CurvedArc size={1180} strokeColor="rgba(31, 81, 198, 0.12)" strokeWidth={2.5} rotate={frame * 0.7} />

          {/* Beat 3A: "Mau pinjam?" */}
          {qOp > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 18,
                opacity: qOp,
                transform: `scale(${qScale})`,
              }}
            >
              <Sparkle size={42} color={BRAND.brand} glow="rgba(31, 81, 198, 0.40)" rotate={frame * 3.5} />
              <span
                style={{
                  fontSize: 74,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: BRAND.primary,
                }}
              >
                Mau pinjam?
              </span>
            </div>
          )}

          {/* Beat 3B: Genuine Square Logo -> Full Real-App Poppins Lockup + "PinjemDulu aja!" */}
          {lockOp > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: lockOp,
              }}
            >
              <RealBrandSplitLockup
                iconSize={122}
                expand={logoExpand}
                scale={lockPop}
                variant="full"
              />

              <div
                style={{
                  marginTop: 40,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 14,
                  opacity: taglineOp,
                  transform: `translateY(${taglineY}px)`,
                }}
              >
                <Sparkle size={28} color={BRAND.brand} glow="rgba(31, 81, 198, 0.35)" rotate={frame * 2} />
                <span
                  style={{
                    fontSize: 48,
                    fontWeight: 700,
                    letterSpacing: '-0.025em',
                    color: BRAND.brand,
                  }}
                >
                  PinjemDulu aja!
                </span>
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
