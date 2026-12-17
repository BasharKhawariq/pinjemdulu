import React from 'react';
import { Composition } from 'remotion';
import { PinjemDuluPromo } from './PinjemDuluPromo';
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from './config/timeline';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="PinjemDuluPromo"
      component={PinjemDuluPromo}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
  );
};
