import { Easing, interpolate } from 'remotion';

// Exact motion easing curves specified in Section 7.1 & 19.3
export const EASE_OUT_CUBIC = Easing.bezier(0.22, 1, 0.36, 1);
export const EASE_OUT_EXPO = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_UI = Easing.bezier(0.4, 0, 0.2, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

export function clamped(
  frame: number,
  input: [number, number],
  output: [number, number],
  easing = EASE_OUT_CUBIC
): number {
  return interpolate(frame, input, output, {
    easing,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

export function multiStop(
  frame: number,
  inputs: number[],
  outputs: number[],
  easing = EASE_IN_OUT
): number {
  return interpolate(frame, inputs, outputs, {
    easing,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}
