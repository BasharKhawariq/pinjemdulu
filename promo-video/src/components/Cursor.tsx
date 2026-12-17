import React from 'react';
import { interpolate } from 'remotion';
import { EASE_OUT_CUBIC, EASE_IN_OUT } from '../lib/motion';

export interface CursorWaypoint {
  frame: number;
  xPct: number;
  yPct: number;
  clickAt?: number; // exact frame when click pulse occurs
}

interface CursorProps {
  frame: number;
  waypoints: CursorWaypoint[];
  opacity?: number;
}

/**
 * Clean external vector pointer cursor (separate from application UI).
 * Interpolates smoothly between verified UI coordinates with subtle click scale & ripple.
 */
export const Cursor: React.FC<CursorProps> = ({ frame, waypoints, opacity = 1 }) => {
  if (!waypoints.length || opacity <= 0.01) return null;

  let xPct = waypoints[0].xPct;
  let yPct = waypoints[0].yPct;

  if (frame >= waypoints[waypoints.length - 1].frame) {
    xPct = waypoints[waypoints.length - 1].xPct;
    yPct = waypoints[waypoints.length - 1].yPct;
  } else {
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      if (frame >= a.frame && frame <= b.frame) {
        if (a.frame === b.frame) {
          xPct = b.xPct;
          yPct = b.yPct;
        } else {
          xPct = interpolate(frame, [a.frame, b.frame], [a.xPct, b.xPct], {
            easing: EASE_IN_OUT,
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          yPct = interpolate(frame, [a.frame, b.frame], [a.yPct, b.yPct], {
            easing: EASE_IN_OUT,
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
        }
        break;
      }
    }
  }

  // Click micro-scale & subtle ripple ring ONLY at verified click frames
  let scale = 1;
  let rippleProg = -1;
  for (const wp of waypoints) {
    if (wp.clickAt !== undefined) {
      const dt = frame - wp.clickAt;
      if (dt >= -2 && dt <= 14) {
        if (dt >= -2 && dt <= 5) {
          scale = interpolate(dt, [-2, 1, 5], [1, 0.82, 1], {
            easing: EASE_OUT_CUBIC,
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
        }
        if (dt >= 0 && dt <= 14) {
          rippleProg = dt / 14;
        }
      }
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: `${xPct}%`,
        top: `${yPct}%`,
        transform: `translate(-4px, -3px) scale(${scale})`,
        transformOrigin: '4px 3px',
        pointerEvents: 'none',
        opacity,
        zIndex: 40,
      }}
    >
      {rippleProg >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: 4,
            top: 3,
            width: 34,
            height: 34,
            borderRadius: '9999px',
            border: '2.5px solid rgba(31, 81, 198, 0.65)',
            transform: `translate(-50%, -50%) scale(${0.35 + rippleProg * 1.15})`,
            opacity: (1 - rippleProg) * 0.85,
          }}
        />
      )}
      <svg
        width="30"
        height="34"
        viewBox="0 0 28 32"
        fill="none"
        style={{ filter: 'drop-shadow(0 5px 10px rgba(15, 23, 42, 0.35))' }}
      >
        <path
          d="M3 2L24 14.5L14.8 16.8L19.2 26.2L15.4 28L11 18.6L4.5 24.5L3 2Z"
          fill="#151517"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
