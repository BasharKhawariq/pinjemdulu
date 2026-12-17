import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { SCENES, TOTAL_FRAMES } from './config/timeline';
import { Scene01Opening } from './scenes/Scene01Opening';
import { Scene02Problem } from './scenes/Scene02Problem';
import { Scene03UseCase } from './scenes/Scene03UseCase';
import { Scene04CTA } from './scenes/Scene04CTA';
import { DiagonalRibbonSweep, getDiagonalUnmaskPolygon } from './components/WhipWipe';
import { clamped, EASE_IN_OUT } from './lib/motion';

/**
 * PinjemDulu 1080p Promotional Composition — Structured cleanly as 4 Acts:
 *   1. INTRO    (0.00s - 4.55s)
 *   2. PROBLEM  (4.25s - 12.50s)
 *   3. USE CASE (12.27s - 67.45s)
 *   4. CTA      (67.10s - 80.00s)
 */
export const PinjemDuluPromo: React.FC = () => {
  const frame = useCurrentFrame();
  const s = (t: number) => Math.round(t * 30);

  // Diagonal ribbon transition 1 (Intro -> Problem: 4.25s -> 4.55s)
  const whip1 =
    frame >= s(4.25) && frame <= s(4.55)
      ? clamped(frame, [s(4.25), s(4.55)], [0, 1], EASE_IN_OUT)
      : frame > s(4.55)
      ? 1
      : 0;

  // Diagonal ribbon transition 2 (Use Case -> CTA: 67.10s -> 67.42s)
  const whip2 =
    frame >= s(67.10) && frame <= s(67.42)
      ? clamped(frame, [s(67.10), s(67.42)], [0, 1], EASE_IN_OUT)
      : frame > s(67.42)
      ? 1
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#FFFFFF' }}>
      <Audio src={staticFile('audio/master_audio.wav')} />

      {/* Act 1: INTRO */}
      <Sequence
        from={SCENES.s01IntroStart}
        durationInFrames={SCENES.s01IntroEnd - SCENES.s01IntroStart}
      >
        <Scene01Opening frame={frame - SCENES.s01IntroStart} />
      </Sequence>

      {/* Act 2: PROBLEM (unmasked cleanly along spine of DiagonalRibbonSweep 1) */}
      <Sequence
        from={SCENES.s02ProblemStart}
        durationInFrames={SCENES.s02ProblemEnd - SCENES.s02ProblemStart}
      >
        <AbsoluteFill
          style={{
            clipPath: frame <= s(4.55) ? getDiagonalUnmaskPolygon(whip1, 'left-to-right') : undefined,
          }}
        >
          <Scene02Problem frame={frame - SCENES.s02ProblemStart} />
        </AbsoluteFill>
      </Sequence>

      {/* Act 3: USE CASE (Brand Reveal + Peminjam & Penanggung Jawab Flows) */}
      <Sequence
        from={SCENES.s03UseCaseStart}
        durationInFrames={SCENES.s03UseCaseEnd - SCENES.s03UseCaseStart}
      >
        <Scene03UseCase frame={frame - SCENES.s03UseCaseStart} />
      </Sequence>

      {/* Act 4: CTA (unmasked cleanly along spine of DiagonalRibbonSweep 2) */}
      <Sequence
        from={SCENES.s04CtaStart}
        durationInFrames={TOTAL_FRAMES - SCENES.s04CtaStart}
      >
        <AbsoluteFill
          style={{
            clipPath: frame <= s(67.42) ? getDiagonalUnmaskPolygon(whip2, 'left-to-right') : undefined,
          }}
        >
          <Scene04CTA frame={frame - SCENES.s04CtaStart} />
        </AbsoluteFill>
      </Sequence>

      {/* Master Cross-Act Diagonal Ribbon Sweeps */}
      <DiagonalRibbonSweep progress={whip1} direction="left-to-right" />
      <DiagonalRibbonSweep progress={whip2} direction="left-to-right" />
    </AbsoluteFill>
  );
};
