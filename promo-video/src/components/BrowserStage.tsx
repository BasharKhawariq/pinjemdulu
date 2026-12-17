import React from 'react';
import { BRAND } from '../config/brand';

export interface SpotlightRect {
  leftPct: number;
  topPct: number;
  wPct: number;
  hPct: number;
  opacity?: number;
}

interface BrowserStageProps {
  children: React.ReactNode;
  stageScale?: number;
  stageY?: number;
  stageX?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  camZoom?: number;
  camFocusX?: number;
  camFocusY?: number;
  opacity?: number;
  spotlight?: SpotlightRect | null;
  darkBorder?: boolean;
}

/**
 * Floating 16:9 Product Surface preserving 100% genuine UI aspect ratio & Poppins proportions.
 * Supports energetic multi-axis perspective pans while settling flat for sharp UI reading.
 */
export const BrowserStage: React.FC<BrowserStageProps> = ({
  children,
  stageScale = 0.86,
  stageY = 18,
  stageX = 0,
  rotateX = 0,
  rotateY = 0,
  rotateZ = 0,
  camZoom = 1,
  camFocusX = 50,
  camFocusY = 50,
  opacity = 1,
  spotlight = null,
  darkBorder = false,
}) => {
  const W = 1600;
  const H = 900;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        perspective: '1600px',
        pointerEvents: 'none',
        opacity,
      }}
    >
      <div
        style={{
          width: W,
          height: H,
          borderRadius: 24,
          overflow: 'hidden',
          backgroundColor: BRAND.pureWhite,
          border: darkBorder
            ? '1.5px solid rgba(56, 189, 248, 0.35)'
            : '1.5px solid rgba(20, 44, 82, 0.12)',
          boxShadow: darkBorder
            ? '0 40px 100px -20px rgba(0, 0, 0, 0.55), 0 0 40px rgba(31, 81, 198, 0.25)'
            : '0 40px 95px -20px rgba(15, 23, 42, 0.26), 0 14px 34px -12px rgba(31, 81, 198, 0.14)',
          transform: `translate3d(${stageX}px, ${stageY}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${stageScale})`,
          transformOrigin: 'center center',
          position: 'relative',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            transform: `scale(${camZoom})`,
            transformOrigin: `${camFocusX}% ${camFocusY}%`,
          }}
        >
          {children}
          {spotlight && (spotlight.opacity ?? 1) > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: `${spotlight.leftPct}%`,
                top: `${spotlight.topPct}%`,
                width: `${spotlight.wPct}%`,
                height: `${spotlight.hPct}%`,
                borderRadius: 12,
                border: `2.5px solid ${BRAND.brand}`,
                backgroundColor: 'rgba(31, 81, 198, 0.08)',
                boxShadow: '0 0 0 6px rgba(31, 81, 198, 0.14)',
                opacity: spotlight.opacity ?? 1,
                pointerEvents: 'none',
                zIndex: 30,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
