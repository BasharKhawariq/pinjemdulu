import React from 'react';
import { Img, staticFile } from 'remotion';

interface SquareProps {
  size?: number;
  scale?: number;
  rotate?: number;
  shadow?: string;
  style?: React.CSSProperties;
}

/**
 * Genuine PinjemDulu square squircle emblem (`FE/assets/img/Logo-PinjemDulu.png`).
 * Rendered directly WITHOUT any white padded box or border outline, matching the real app UI.
 */
export const RealSquareLogo: React.FC<SquareProps> = ({
  size = 116,
  scale = 1,
  rotate = 0,
  shadow = '0 18px 42px -10px rgba(20, 44, 82, 0.34)',
  style,
}) => {
  return (
    <div
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: Math.round(size * 0.25),
        overflow: 'hidden',
        boxShadow: shadow,
        transform: `scale(${scale}) rotate(${rotate}deg)`,
        ...style,
      }}
    >
      <Img
        src={staticFile('brand/Logo-PinjemDulu.png')}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          objectFit: 'contain',
        }}
      />
    </div>
  );
};

interface SplitProps {
  /** Square emblem height in px */
  iconSize?: number;
  /** 0 = centered square emblem only; 1 = smoothly split with full genuine wordmark beside it */
  expand?: number;
  scale?: number;
  variant?: 'full' | 'simple';
}

/**
 * Authentic two-piece PinjemDulu brand animation:
 * 1) Genuine square emblem (`Logo-PinjemDulu.png`, zero white outline) pops centered
 * 2) Slides leftward as the genuine Poppins wordmark PNG captured from FE slides/wipes open beside it.
 */
export const RealBrandSplitLockup: React.FC<SplitProps> = ({
  iconSize = 112,
  expand = 1,
  scale = 1,
  variant = 'full',
}) => {
  // Proportions match FE/js/ui/sidebar.js (52px icon -> gap 14px -> 820x275 wordmark at 1:1 ratio)
  const ratio = variant === 'full' ? 820 / 275 : 850 / 280;
  const wordHeight = Math.round(iconSize * 1.06);
  const fullWordWidth = Math.round(wordHeight * ratio);
  const gap = Math.round(iconSize * 0.26);

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${scale})`,
      }}
    >
      <RealSquareLogo size={iconSize} />
      <div
        style={{
          width: Math.round(expand * fullWordWidth),
          height: wordHeight,
          marginLeft: Math.round(expand * gap),
          overflow: 'hidden',
          opacity: expand > 0.05 ? Math.min(1, expand * 1.25) : 0,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <Img
          src={staticFile(
            variant === 'full'
              ? 'brand/Logo-PinjemDulu-Wordmark.png'
              : 'brand/Logo-PinjemDulu-Simple-Text.png'
          )}
          style={{
            width: fullWordWidth,
            height: wordHeight,
            display: 'block',
            objectFit: 'contain',
            maxWidth: 'none',
          }}
        />
      </div>
    </div>
  );
};
