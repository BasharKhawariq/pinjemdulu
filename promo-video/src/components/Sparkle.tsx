import React from 'react';

interface SparkleProps {
  size?: number;
  color?: string;
  glow?: string;
  rotate?: number;
  scale?: number;
  opacity?: number;
  style?: React.CSSProperties;
}

/**
 * PinjemDulu's signature 4-point concave diamond star (matching Logo-PinjemDulu.png icon geometry).
 */
export const Sparkle: React.FC<SparkleProps> = ({
  size = 44,
  color = '#38BDF8',
  glow,
  rotate = 0,
  scale = 1,
  opacity = 1,
  style,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      style={{
        display: 'inline-block',
        opacity,
        transform: `rotate(${rotate}deg) scale(${scale})`,
        filter: glow ? `drop-shadow(0 0 18px ${glow})` : undefined,
        ...style,
      }}
    >
      <path
        d="M50 0 C54 36 64 46 100 50 C64 54 54 64 50 100 C46 64 36 54 0 50 C36 46 46 36 50 0 Z"
        fill={color}
      />
    </svg>
  );
};

interface ArcProps {
  size?: number;
  strokeColor?: string;
  strokeWidth?: number;
  opacity?: number;
  rotate?: number;
  scale?: number;
  top?: string | number;
  left?: string | number;
}

/**
 * Pure SVG thin circular arc with ZERO box-shadow artifact on white or dark canvases.
 */
export const CurvedArc: React.FC<ArcProps> = ({
  size = 1100,
  strokeColor = 'rgba(31, 81, 198, 0.18)',
  strokeWidth = 2.5,
  opacity = 1,
  rotate = 0,
  scale = 1,
  top = '50%',
  left = '50%',
}) => {
  if (opacity <= 0.01) return null;
  const r = size / 2 - strokeWidth;
  const c = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
      style={{
        position: 'absolute',
        top,
        left,
        opacity,
        transform: `translate(-50%, -50%) rotate(${rotate}deg) scale(${scale})`,
        pointerEvents: 'none',
      }}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${c * 0.42} ${c * 0.58}`}
      />
    </svg>
  );
};
