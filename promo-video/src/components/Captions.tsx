import React from 'react';
import { BRAND, FONTS } from '../config/brand';

interface TopPillProps {
  badge: string;
  headline: string;
  opacity: number;
  yOffset?: number;
  dark?: boolean;
}

/**
 * Restrained top editorial context pill positioned cleanly in negative space ABOVE the browser frame.
 * Never obscures application UI controls.
 */
export const TopContextPill: React.FC<TopPillProps> = ({
  badge,
  headline,
  opacity,
  yOffset = 0,
  dark = false,
}) => {
  if (opacity <= 0.01) return null;
  return (
    <div
      style={{
        position: 'absolute',
        top: 32,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 14,
        opacity,
        transform: `translateY(${yOffset}px)`,
        fontFamily: FONTS.promo,
        zIndex: 50,
        pointerEvents: 'none',
      }}
    >
      <span
        style={{
          padding: '7px 16px',
          borderRadius: 9999,
          backgroundColor: dark ? 'rgba(56, 189, 248, 0.16)' : BRAND.infoBg,
          color: dark ? '#BAE6FD' : BRAND.infoFg,
          fontSize: 16,
          fontWeight: 600,
          letterSpacing: '0.02em',
          border: dark ? '1px solid rgba(56, 189, 248, 0.30)' : '1px solid rgba(30, 58, 138, 0.12)',
        }}
      >
        {badge}
      </span>
      <span
        style={{
          fontSize: 23,
          fontWeight: 600,
          letterSpacing: '-0.015em',
          color: dark ? '#FFFFFF' : BRAND.primary,
        }}
      >
        {headline}
      </span>
    </div>
  );
};
