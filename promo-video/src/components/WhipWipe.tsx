import React from 'react';
import { AbsoluteFill } from 'remotion';
import { BRAND } from '../config/brand';

interface WhipProps {
  /** Progress 0 -> 1 across transition */
  progress: number;
  direction?: 'left-to-right' | 'right-to-left';
  accentColor?: string;
}

/**
 * Diagonal slanted ribbon sweep polygon helper so the incoming scene
 * unmasks smoothly directly along the spine of the moving ribbon.
 */
export const getDiagonalUnmaskPolygon = (
  progress: number,
  direction: 'left-to-right' | 'right-to-left' = 'left-to-right'
): string | undefined => {
  if (progress <= 0) return 'polygon(0 0, 0 0, 0 0, 0 0)';
  if (progress >= 1) return undefined;
  const cx = direction === 'left-to-right' ? -25 + progress * 150 : 125 - progress * 150;
  if (direction === 'left-to-right') {
    return `polygon(-20% 0%, ${cx + 9}% 0%, ${cx - 9}% 100%, -20% 100%)`;
  }
  return `polygon(${cx + 9}% 0%, 120% 0%, 120% 100%, ${cx - 9}% 100%)`;
};

/**
 * Gojek-inspired curved diagonal ribbon sweep transition (`WhatsApp_Video_2026-12-16` 00:05-00:06).
 */
export const DiagonalRibbonSweep: React.FC<WhipProps> = ({
  progress,
  direction = 'left-to-right',
  accentColor = BRAND.brand,
}) => {
  if (progress <= 0.005 || progress >= 0.995) return null;

  const cx = direction === 'left-to-right' ? -25 + progress * 150 : 125 - progress * 150;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', zIndex: 90 }}>
      <div
        style={{
          position: 'absolute',
          top: '-25%',
          left: `${cx}%`,
          width: 460,
          height: '150%',
          transform: 'translateX(-50%) skewX(-18deg)',
          background: `linear-gradient(180deg, ${BRAND.primary} 0%, ${accentColor} 52%, ${BRAND.cyanAccent} 100%)`,
          boxShadow: '0 0 70px rgba(31, 81, 198, 0.42)',
        }}
      />
    </AbsoluteFill>
  );
};
