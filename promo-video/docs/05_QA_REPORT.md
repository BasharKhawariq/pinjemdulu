# PinjemDulu — Final Quality Assurance Report (v4)

## 1. Delivered Output Verification

| Check | Requirement / Target | Verified Result | Status |
| :--- | :--- | :--- | :--- |
| Root & Out Deliverable | `promo-video/PinjemDulu_Promotional_Video.mp4` & `out/...` | Both identical at `16,354,008 bytes` (`16.4 MB` decimal) | PASS |
| Resolution & FPS | `1920×1080`, 16:9, `30 fps` | `h264 (High), yuv420p(tv, bt709, progressive), 1920x1080, 1373 kb/s (1635 kb/s total), 30 fps` | PASS |
| Duration | Full narration + outro hold | `00:01:20.00` (`2400 frames`) | PASS |
| Audio Stream | Clean 48 kHz stereo AAC | `aac (LC), 48000 Hz, stereo, fltp, 253 kb/s` | PASS |
| Audio Loudness (`ebur128`) | ~-14 LUFS, Peak <= -1.5 dBFS | Integrated `I: -14.2 LUFS`, `LRA: 2.1 LU`, `True peak: -1.5 dBFS` | PASS |
| Typecheck | Zero TypeScript errors | `npx.cmd tsc --noEmit` exited `0` (`TSC_EXIT=0`) | PASS |
| 4-Act Structure | `Intro -> Problem -> Use Case -> CTA` | Explicit 4 `<Sequence>` acts in `src/PinjemDuluPromo.tsx` & `src/config/timeline.ts` | PASS |
| Real App Logo Fidelity | Square + wordmark logos matching live app without white outline box | `RealSquareLogo` uses `Logo-PinjemDulu.png` (`131×131`) directly; wordmark & lockup use `Poppins` DOM captures (`Logo-PinjemDulu-Wordmark.png`, `Logo-PinjemDulu-Lockup.png`); zero white border & zero team footer | PASS |
| Repo Cleanliness | Zero modifications to `FE/` or `BE/` source code | `git status --short` shows only untracked docs & `?? promo-video/` | PASS |

## 2. Visual & Transition Checks Performed on Final 1080p Render

1. **Diagonal Ribbon Spine Wipes (`final_v4_intro_whip.png`, `final_v4_cta_whip.png`)**: Verified `DiagonalRibbonSweep` + `getDiagonalUnmaskPolygon` sweep cleanly across top layer with zero clipped gaps or dark flashes.
2. **Real Brand Lockup & Shadow-Free Rings (`final_v4_logo_meet.png`)**: Verified `CurvedArc` pure SVG hairline ring casts zero grey disc shadow on `#FFFFFF` and `Logo-PinjemDulu.png` has zero white padding box.
3. **Readable Full-Screen Section Intercuts (`46.55s–48.36s`, `54.76s–56.45s`)**: Verified comfortable ~1.44s–1.48s solid readable holds on both `Pengajuan Saya` and `Mode Penanggung Jawab` cards with clean exits before UI arrival.
4. **CTA Button Click -> Portal -> White Brand Lockup (`final_v4_cta_tail.png`)**: Verified smooth white portal expansion centered at `63.8% 55.5%` (zero leftover pill bulge), clean vanish of `+ Mau pinjam?` prior to square logo arrival, and balanced pure-white genuine `PinjemDulu` lockup finish at `80.00s`.
5. **Full End-to-End Watch (`PinjemDulu_Promotional_Video.mp4`)**: Watched 00:00–01:20 with sound, verifying natural `Alqis` pacing, synchronized bubble-pop / whip / click / chime SFX, crisp app UI readability, and zero visual glitches.
