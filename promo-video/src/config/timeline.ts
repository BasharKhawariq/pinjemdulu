export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const TOTAL_FRAMES = 2400; // 80.00 seconds (77.17s Alqis narration + 2.83s brand hold)

export const sec = (s: number) => Math.round(s * FPS);

/**
 * 4-Act Promo Video Architecture locked to Alqis narration (77.166s):
 *   Act 1 — INTRO:    0.00s - 4.55s   (Staggered Gojek word-pop hook + Square Logo)
 *   Act 2 — PROBLEM:  4.28s - 12.50s  (Depth-blurred stacking pills -> "Ribet banget, kan?")
 *   Act 3 — USE CASE: 12.27s - 67.45s (Real Logo Meet -> UI Rise -> Peminjam & PJ flows)
 *   Act 4 — CTA:      67.10s - 80.00s (Advantage bridge -> Interactive CTA pill wipe -> Real App Lockup)
 */
export const SCENES = {
  s01IntroStart: 0,
  s01IntroEnd: sec(4.55),

  s02ProblemStart: sec(4.28),
  s02ProblemEnd: sec(12.50),

  s03UseCaseStart: sec(12.27),
  s03UseCaseEnd: sec(67.45),

  s04CtaStart: sec(67.10),
  s04CtaEnd: TOTAL_FRAMES,
} as const;
