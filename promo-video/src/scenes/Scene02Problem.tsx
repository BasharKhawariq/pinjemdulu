import React from 'react';
import { AbsoluteFill } from 'remotion';
import { BRAND, FONTS } from '../config/brand';
import { clamped, EASE_OUT_CUBIC, EASE_OUT_EXPO, EASE_IN_OUT } from '../lib/motion';
import { Sparkle, CurvedArc } from '../components/Sparkle';

interface Props {
  frame: number; // Act 2 PROBLEM: 4.28s - 12.50s (local f0..f246 relative to s02ProblemStart = f128)
}

interface StackedCard {
  text: string;
  sub: string;
  startFrame: number;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  rot: number;
  variant: 'blue' | 'navy' | 'white' | 'rose';
}

const PROBLEM_CARDS: StackedCard[] = [
  {
    text: '“Kak, proyektor BEM ready?”',
    sub: 'Chat Sekretariat',
    startFrame: 9,
    x: -290,
    y: 170,
    fromX: -520,
    fromY: 340,
    rot: -4,
    variant: 'blue',
  },
  {
    text: '“Cek buku pinjaman dulu ya...”',
    sub: 'Menunggu PJ',
    startFrame: 29,
    x: 280,
    y: 120,
    fromX: 540,
    fromY: 280,
    rot: 3,
    variant: 'white',
  },
  {
    text: '“Belum dibales dari tadi 😭”',
    sub: 'Panitia Acara',
    startFrame: 50,
    x: -305,
    y: -35,
    fromX: -540,
    fromY: -120,
    rot: 2.5,
    variant: 'navy',
  },
  {
    text: '“Chat ke OKI mana lagi?”',
    sub: 'Koordinasi Manual',
    startFrame: 76,
    x: 265,
    y: -85,
    fromX: 540,
    fromY: -180,
    rot: -2.8,
    variant: 'white',
  },
  {
    text: '“Eh, udah dipinjam orang lain!”',
    sub: 'Stok Habis',
    startFrame: 102,
    x: 0,
    y: 22,
    fromX: 0,
    fromY: 260,
    rot: 0,
    variant: 'rose',
  },
];

/**
 * Act 2 — PROBLEM (4.28s - 12.50s)
 * Clean Gojek diagonal sweep reveal + bouncing indicator + depth-blurred focus stack
 * culminating cleanly in "Ribet banget, kan?" and radial white transition to Use Case.
 */
export const Scene02Problem: React.FC<Props> = ({ frame }) => {
  // Bouncing electric dot
  const dotX = clamped(frame, [4, 155], [-500, 440], EASE_IN_OUT);
  const dotY = Math.sin(frame * 0.28) * 85 - 205;

  // Alert focus highlights card 5 while gently depth-blurring background cards (Gojek 00:07-00:08)
  const alertFocusProg = clamped(frame, [104, 118], [0, 1], EASE_OUT_CUBIC);

  // Collapse cards cleanly into "Ribet banget, kan?"
  const collapseProg = clamped(frame, [162, 180], [0, 1], EASE_IN_OUT);
  const punchOp = clamped(frame, [168, 180], [0, 1], EASE_OUT_CUBIC);
  const punchScale = clamped(frame, [168, 184], [0.82, 1], EASE_OUT_EXPO);

  // Clean pure white radial burst at 12.02s (local f232..f244) into pure #FFFFFF Act 3!
  const whitePortalRadius =
    frame >= 231 ? clamped(frame, [231, 243], [0, 145], EASE_OUT_EXPO) : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#F3F6FC',
        fontFamily: FONTS.promo,
        overflow: 'hidden',
      }}
    >
      <CurvedArc size={1150} strokeColor="rgba(31, 81, 198, 0.14)" strokeWidth={2} rotate={frame * 0.6} />

      {/* Bouncing electric blue dot */}
      {collapseProg < 0.9 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 30,
            height: 30,
            borderRadius: '50%',
            backgroundColor: BRAND.brand,
            boxShadow: '0 8px 24px rgba(31, 81, 198, 0.45)',
            transform: `translate(${dotX}px, ${dotY}px)`,
            opacity: 1 - collapseProg,
          }}
        />
      )}

      {/* Depth-Blurred Stacking Problem Pills */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {PROBLEM_CARDS.map((card) => {
          const enter = clamped(frame, [card.startFrame, card.startFrame + 14], [0, 1], EASE_OUT_EXPO);
          const x =
            card.fromX +
            (card.x - card.fromX) * enter +
            collapseProg * (card.x >= 0 ? 520 : -520);
          const y =
            card.fromY +
            (card.y - card.fromY) * enter +
            collapseProg * (card.y >= 0 ? 240 : -240);
          const isAlert = card.variant === 'rose';
          const bgBlur = !isAlert ? alertFocusProg * 2.4 : 0;
          const op = enter * (1 - collapseProg * 0.94) * (isAlert ? 1 : 1 - alertFocusProg * 0.25);

          const colors =
            card.variant === 'blue'
              ? { bg: BRAND.brand, fg: '#FFFFFF', sub: '#DBEAFE', border: 'transparent' }
              : card.variant === 'navy'
              ? { bg: BRAND.primary, fg: '#FFFFFF', sub: '#93C5FD', border: 'transparent' }
              : card.variant === 'rose'
              ? { bg: '#E11D48', fg: '#FFFFFF', sub: '#FFE4E6', border: 'transparent' }
              : { bg: '#FFFFFF', fg: BRAND.primary, sub: BRAND.mutedForeground, border: BRAND.border };

          if (op <= 0.01) return null;

          return (
            <div
              key={card.text}
              style={{
                position: 'absolute',
                padding: isAlert ? '24px 38px' : '20px 32px',
                borderRadius: 9999,
                backgroundColor: colors.bg,
                color: colors.fg,
                border: `1.5px solid ${colors.border}`,
                boxShadow: isAlert
                  ? '0 32px 72px -12px rgba(225, 29, 72, 0.38)'
                  : '0 22px 54px -16px rgba(20, 44, 82, 0.20)',
                transform: `translate(${x}px, ${y}px) rotate(${card.rot}deg) scale(${
                  (isAlert ? 0.92 + 0.14 * enter : 0.88 + 0.12 * enter)
                })`,
                opacity: op,
                filter:
                  collapseProg * 8 + bgBlur > 0.2
                    ? `blur(${(collapseProg * 8 + bgBlur).toFixed(2)}px)`
                    : undefined,
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                whiteSpace: 'nowrap',
                zIndex: isAlert ? 10 : 5,
              }}
            >
              <span style={{ fontSize: isAlert ? 32 : 28, fontWeight: 700, letterSpacing: '-0.02em' }}>
                {card.text}
              </span>
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  padding: '6px 14px',
                  borderRadius: 9999,
                  backgroundColor:
                    card.variant === 'white' ? BRAND.softGray : 'rgba(255, 255, 255, 0.18)',
                  color: colors.sub,
                }}
              >
                {card.sub}
              </span>
            </div>
          );
        })}
      </div>

      {/* Punch: "Ribet banget, kan?" */}
      {punchOp > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: punchOp,
            transform: `scale(${punchScale})`,
            zIndex: 15,
          }}
        >
          <div style={{ fontSize: 78, fontWeight: 800, letterSpacing: '-0.035em', color: BRAND.primary }}>
            Ribet banget, <span style={{ color: BRAND.brand }}>kan?</span>
          </div>
          <div
            style={{
              marginTop: 14,
              fontSize: 26,
              fontWeight: 500,
              color: BRAND.mutedForeground,
            }}
          >
            Chat manual bikin acara keteteran.
          </div>
        </div>
      )}

      {/* Clean White Circular Expansion Portal into Act 3 (12.02s -> pure #FFFFFF) */}
      {whitePortalRadius > 0.1 && (
        <AbsoluteFill
          style={{
            backgroundColor: BRAND.pureWhite,
            clipPath:
              whitePortalRadius < 144 ? `circle(${whitePortalRadius}% at 50% 50%)` : undefined,
            zIndex: 40,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
