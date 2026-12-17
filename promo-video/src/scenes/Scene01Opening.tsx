import React from 'react';
import { AbsoluteFill } from 'remotion';
import { BRAND, FONTS } from '../config/brand';
import { clamped, multiStop, EASE_OUT_CUBIC, EASE_OUT_EXPO, EASE_IN_OUT } from '../lib/motion';
import { Sparkle, CurvedArc } from '../components/Sparkle';
import { RealSquareLogo } from '../components/RealLogo';

interface Props {
  frame: number; // Act 1 INTRO: 0.00s - 4.55s (frames 0..136)
}

/**
 * Act 1 — INTRO (0.00s - 4.55s)
 * Gojek-inspired bright crisp stage: genuine square emblem (no white outline) +
 * staggered kinetic word-by-word pops synced to bubble-pop SFX, exiting via diagonal ribbon whip.
 */
export const Scene01Opening: React.FC<Props> = ({ frame }) => {
  // Beat 1: 0.00s - 1.03s ("Bayangin,")
  const b1Op = frame < 26 ? clamped(frame, [0, 6], [0, 1]) : clamped(frame, [26, 32], [1, 0]);
  const b1LogoScale = clamped(frame, [0, 12], [0.55, 1], EASE_OUT_EXPO);
  const b1TextY = clamped(frame, [2, 13], [22, 0], EASE_OUT_EXPO);

  // Beat 2: 1.03s - 2.82s ("Acara tinggal seminggu lagi,") — staggered word-by-word pop!
  const b2Op =
    frame >= 29
      ? frame < 78
        ? clamped(frame, [29, 34], [0, 1], EASE_OUT_CUBIC)
        : clamped(frame, [78, 86], [1, 0], EASE_IN_OUT)
      : 0;
  const w1Scale = clamped(frame, [30, 40], [0.68, 1], EASE_OUT_EXPO);
  const w2Scale = clamped(frame, [40, 50], [0.68, 1], EASE_OUT_EXPO);
  const w3Scale = clamped(frame, [50, 62], [0.68, 1], EASE_OUT_EXPO);
  const b2Shift = multiStop(frame, [30, 42, 52], [45, 15, 0], EASE_OUT_CUBIC);

  // Beat 3: 2.82s - 4.55s ("tapi proyektor belum dapet.")
  const b3Op = frame >= 82 ? clamped(frame, [82, 90], [0, 1], EASE_OUT_CUBIC) : 0;
  const b3Scale = frame >= 82 ? clamped(frame, [82, 95], [0.88, 1], EASE_OUT_EXPO) : 1;
  const alertPop = frame >= 94 ? clamped(frame, [94, 108], [0.76, 1], EASE_OUT_EXPO) : 0;

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #FFFFFF 0%, #F4F8FF 62%, #E9F1FF 100%)',
        fontFamily: FONTS.promo,
        overflow: 'hidden',
      }}
    >
      {/* Subtle bright sky radial glow & slow rotating concentric arc */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: '-38%',
          width: 1480,
          height: 820,
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          background:
            'radial-gradient(ellipse at center, rgba(31, 81, 198, 0.16) 0%, rgba(56, 189, 248, 0.10) 45%, transparent 72%)',
          filter: 'blur(65px)',
        }}
      />
      <CurvedArc size={1180} strokeColor="rgba(31, 81, 198, 0.10)" strokeWidth={2.5} rotate={frame * 0.7} />

      {/* Beat 1: Square App Logo (NO white box outline!) + "Bayangin," */}
      {b1Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 26,
            opacity: b1Op,
          }}
        >
          <RealSquareLogo size={92} scale={b1LogoScale} />
          <span
            style={{
              fontSize: 96,
              fontWeight: 800,
              letterSpacing: '-0.035em',
              color: BRAND.primary,
              transform: `translateY(${b1TextY}px)`,
            }}
          >
            Bayangin,
          </span>
        </div>
      )}

      {/* Beat 2: Staggered kinetic word-by-word pop */}
      {b2Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
            opacity: b2Op,
          }}
        >
          <div
            style={{
              padding: '8px 22px',
              borderRadius: 9999,
              backgroundColor: BRAND.infoBg,
              border: '1px solid rgba(31, 81, 198, 0.18)',
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: '0.14em',
              color: BRAND.brand,
              textTransform: 'uppercase',
            }}
          >
            H-7 Acara Kampus
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              gap: 20,
              transform: `translateX(${b2Shift}px)`,
            }}
          >
            <span
              style={{
                fontSize: 78,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: BRAND.primary,
                transform: `scale(${w1Scale})`,
                opacity: frame >= 30 ? 1 : 0,
              }}
            >
              Acara
            </span>
            <span
              style={{
                fontSize: 78,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: BRAND.primary,
                transform: `scale(${w2Scale})`,
                opacity: frame >= 40 ? 1 : 0,
              }}
            >
              tinggal
            </span>
            <span
              style={{
                fontSize: 78,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: BRAND.brand,
                transform: `scale(${w3Scale})`,
                opacity: frame >= 50 ? 1 : 0,
              }}
            >
              seminggu lagi,
            </span>
          </div>
        </div>
      )}

      {/* Beat 3: "tapi proyektor belum dapet." */}
      {b3Op > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: b3Op,
            transform: `scale(${b3Scale})`,
          }}
        >
          <div
            style={{
              fontSize: 78,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: BRAND.primary,
              display: 'flex',
              alignItems: 'center',
              gap: 18,
            }}
          >
            <span>tapi proyektor</span>
            {alertPop > 0.01 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 12,
                  color: '#E11D48',
                  transform: `scale(${alertPop})`,
                  opacity: alertPop,
                }}
              >
                <Sparkle size={42} color="#E11D48" glow="rgba(225, 29, 72, 0.45)" rotate={frame * 3} />
                belum dapet.
              </span>
            )}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
