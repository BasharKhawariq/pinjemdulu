import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SCENES, sec } from '../config/timeline';
import { clamped, EASE_IN_OUT } from '../lib/motion';
import { DiagonalRibbonSweep } from '../components/WhipWipe';
import { Scene03Reveal } from './Scene03Reveal';
import { Scene04Demo } from './Scene04Demo';

interface Props {
  /** Local frame relative to s03UseCaseStart (12.27s = f368) */
  frame: number;
}

/**
 * Act 3 — USE CASE (12.27s - 67.45s)
 * Combines genuine PinjemDulu brand introduction + OKI convergence (12.27s - 23.95s)
 * and the interactive Peminjam & Penanggung Jawab app demonstration (23.83s - 67.45s).
 */
export const Scene03UseCase: React.FC<Props> = ({ frame }) => {
  const g = SCENES.s03UseCaseStart + frame;
  const revealLocal = frame;
  const demoLocal = g - sec(23.83);
  const whipProg =
    g >= sec(23.40) && g <= sec(23.92)
      ? clamped(g, [sec(23.40), sec(23.92)], [0, 1], EASE_IN_OUT)
      : 0;

  return (
    <AbsoluteFill>
      {g < sec(23.98) && <Scene03Reveal frame={revealLocal} />}
      {g >= sec(23.83) && <Scene04Demo frame={demoLocal} />}
      <DiagonalRibbonSweep progress={whipProg} direction="right-to-left" />
    </AbsoluteFill>
  );
};
