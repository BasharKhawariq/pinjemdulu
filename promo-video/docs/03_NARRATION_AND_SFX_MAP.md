# PinjemDulu — Narration, Soundtrack & SFX Map (v4)

## 1. Master Narration Track

- **Source Audio**: Existing `Alqis` Indonesian voiceover (`media_1797340416780_fd96ecbc.mpeg`, `77.166 s`, converted to stereo WAV `public/audio/vo_alqis.wav`).
- **Playback Speed & Pitch**: Exact original `1.0x` pacing across the `80.00 s` (`2400 frames @ 30 fps`) master composition (`-1.5 dB` pre-norm bus level).

## 2. Original Soundtrack & Expressive SFX (`scripts/generate-audio.py`)

- **Music Groove**: **116 BPM** upbeat tech-pop / SaaS groove (`Bm9 -> Gmaj7 -> Dmaj9 -> Aadd9`), ducked dynamically `-10.0 dB` via a `10 ms` RMS speech detector (`-34 dBFS` threshold, `55 ms` attack, `300 ms` release) in `scripts/mix-audio.py`, fading gently from `78.5 s` to `80.0 s`.
- **Expanded 13-Asset SFX Palette (`public/audio/sfx/`)**:
  - `sfx_bubble_low.wav`, `sfx_bubble_mid.wav`, `sfx_bubble_high.wav` — ascending liquid marimba/water-drop bubble pops (reference-matched to `WhatsApp_Video_2026-12-16_at_13.14.53.mp4`) for staggered words, stacking pills, and spotlight focus beats.
  - `sfx_whip_sweep.wav` — crisp diagonal cloth/ribbon whip sweep (`640 Hz` + `2100 Hz` rising bandpass wave) aligned to diagonal ribbon wipes.
  - `sfx_meet_chime.wav` & `sfx_sonic_logo.wav` — harmonic brand reveal & finale chimes.
  - `sfx_click.wav`, `sfx_key.wav`, `sfx_tick.wav`, `sfx_chime.wav`, `sfx_portal_sweep.wav`, `sfx_whoosh_fast.wav`, `sfx_card_pop.wav`.

## 3. Master Loudness Verification (`ffmpeg -af ebur128=peak=true`)

Measured directly on the final encoded `PinjemDulu_Promotional_Video.mp4` (`AAC-LC, 48000 Hz, stereo, 253 kb/s`):
- **Integrated Loudness (`I`)**: `-14.2 LUFS` (Threshold `-24.4 LUFS`)
- **Loudness Range (`LRA`)**: `2.1 LU` (Threshold `-34.3 LUFS`)
- **True Peak**: `-1.5 dBFS`

## 4. Complete 59-Cue SFX Sheet (`public/audio/sfx_cue_sheet.json`)

| ID | Time (s) | Sound File | Gain (dB) | Act / Event |
| :--- | :--- | :--- | :--- | :--- |
| `SFX-01` | 0.02 | `sfx_bubble_low.wav` | -13.5 | Intro bubble pop 1: Square logo + Bayangin |
| `SFX-02` | 1.05 | `sfx_bubble_mid.wav` | -14.0 | Intro bubble pop 2: Acara |
| `SFX-03` | 1.38 | `sfx_bubble_mid.wav` | -14.5 | Intro bubble pop 3: tinggal |
| `SFX-04` | 1.72 | `sfx_bubble_high.wav` | -13.5 | Intro bubble pop 4: seminggu lagi |
| `SFX-05` | 2.84 | `sfx_bubble_mid.wav` | -14.0 | Intro accent: proyektor belum dapet |
| `SFX-06` | 4.25 | `sfx_whip_sweep.wav` | -11.5 | Diagonal whip wipe Intro -> Problem |
| `SFX-07` | 4.60 | `sfx_bubble_low.wav` | -14.5 | Problem card 1 bubble pop |
| `SFX-08` | 5.25 | `sfx_bubble_mid.wav` | -14.5 | Problem card 2 bubble pop |
| `SFX-09` | 5.95 | `sfx_bubble_high.wav` | -14.5 | Problem card 3 bubble pop |
| `SFX-10` | 6.80 | `sfx_bubble_mid.wav` | -14.5 | Problem card 4 bubble pop |
| `SFX-11` | 7.72 | `sfx_tick.wav` | -14.0 | Problem alert focus: Eh udah dipinjam orang lain |
| `SFX-12` | 9.85 | `sfx_whoosh_fast.wav` | -13.0 | Collapse into Ribet banget kan |
| `SFX-13` | 11.98 | `sfx_portal_sweep.wav` | -10.0 | Clean portal burst into Use Case brand reveal |
| `SFX-14` | 12.42 | `sfx_meet_chime.wav` | -12.0 | Real square logo + wordmark reveal chime |
| `SFX-15` | 14.90 | `sfx_whoosh_fast.wav` | -14.0 | UI rises from bottom glow with flanking labels |
| `SFX-16` | 18.45 | `sfx_bubble_mid.wav` | -14.5 | OKI badges converge around square PinjemDulu logo |
| `SFX-17` | 23.40 | `sfx_whip_sweep.wav` | -11.0 | Curved diagonal blue ribbon whip into Search use case |
| `SFX-18` | 24.72 | `sfx_click.wav` | -13.0 | Cursor clicks search bar |
| `SFX-19..23` | 25.00–25.60 | `sfx_key.wav` (5×) | -17.5 | Typing `"Proyektor"` chars 1, 3, 5, 7, 9 |
| `SFX-24` | 26.00 | `sfx_click.wav` | -13.0 | Click Proyektor card |
| `SFX-25` | 26.15 | `sfx_whoosh_fast.wav` | -14.5 | Sweep into Detail Barang |
| `SFX-26` | 27.72 | `sfx_bubble_mid.wav` | -15.5 | Spotlight Kondisi Baik |
| `SFX-27` | 28.90 | `sfx_bubble_high.wav` | -15.5 | Spotlight OKI BEM |
| `SFX-28` | 34.85 | `sfx_click.wav` | -13.0 | Click Ajukan Peminjaman |
| `SFX-29` | 34.95 | `sfx_whoosh_fast.wav` | -14.5 | Slide sweep into Ajukan form |
| `SFX-30` | 36.80 | `sfx_click.wav` | -13.5 | Click Tanggal trigger |
| `SFX-31` | 37.05 | `sfx_bubble_mid.wav` | -14.5 | RangeCalendar modal pop |
| `SFX-32` | 37.85 | `sfx_click.wav` | -14.0 | Date range pick |
| `SFX-33` | 38.42 | `sfx_click.wav` | -14.0 | Click Terapkan |
| `SFX-34` | 38.95 | `sfx_bubble_high.wav` | -14.5 | Confirm modal pop |
| `SFX-35` | 39.58 | `sfx_click.wav` | -13.0 | Click Kirim |
| `SFX-36` | 39.80 | `sfx_chime.wav` | -11.5 | Verified Pengajuan Berhasil Dikirim! chime |
| `SFX-37` | 40.42 | `sfx_whip_sweep.wav` | -13.5 | Sweep onto Jadwal Peminjaman calendar |
| `SFX-38` | 46.55 | `sfx_whip_sweep.wav` | -12.0 | Curved ribbon wipe into Pengajuan Saya card |
| `SFX-39` | 48.25 | `sfx_whoosh_fast.wav` | -14.5 | Reveal Pengajuan Saya UI |
| `SFX-40` | 49.35 | `sfx_tick.wav` | -15.0 | Tab Disetujui |
| `SFX-41` | 50.75 | `sfx_tick.wav` | -15.0 | Tab Dipinjam |
| `SFX-42` | 52.80 | `sfx_bubble_high.wav` | -14.5 | Detail Peminjaman modal |
| `SFX-43` | 54.76 | `sfx_whip_sweep.wav` | -11.5 | Curved navy ribbon wipe to Mode Penanggung Jawab |
| `SFX-44` | 56.45 | `sfx_whoosh_fast.wav` | -14.5 | Kelola Peminjaman swings into view |
| `SFX-45` | 58.90 | `sfx_bubble_mid.wav` | -14.5 | Approve confirm modal |
| `SFX-46` | 60.62 | `sfx_whoosh_fast.wav` | -14.5 | Stacked multi-plane Pickup & Return |
| `SFX-47` | 62.15 | `sfx_bubble_high.wav` | -15.0 | Return condition plane focus |
| `SFX-48` | 64.25 | `sfx_click.wav` | -13.0 | Click WhatsApp reminder |
| `SFX-49` | 64.45 | `sfx_bubble_mid.wav` | -14.0 | WhatsApp reminder modal pop |
| `SFX-50` | 67.12 | `sfx_whip_sweep.wav` | -11.0 | Curved diagonal whip into CTA bridge |
| `SFX-51` | 67.60 | `sfx_bubble_low.wav` | -14.5 | CTA pill 1 pop |
| `SFX-52` | 68.15 | `sfx_bubble_mid.wav` | -14.5 | CTA pill 2 pop |
| `SFX-53` | 68.70 | `sfx_bubble_high.wav` | -14.5 | CTA pill 3 pop |
| `SFX-54` | 70.75 | `sfx_whoosh_fast.wav` | -13.0 | Morph to Buka PinjemDulu interactive CTA |
| `SFX-55` | 72.10 | `sfx_bubble_mid.wav` | -14.0 | Buka PinjemDulu pill appears |
| `SFX-56` | 73.95 | `sfx_click.wav` | -12.0 | Cursor clicks Buka PinjemDulu CTA button |
| `SFX-57` | 74.38 | `sfx_portal_sweep.wav` | -10.5 | Arrow circle expands into pure white lockup canvas |
| `SFX-58` | 75.08 | `sfx_bubble_high.wav` | -13.5 | Mau pinjam kinetic pop |
| `SFX-59` | 76.04 | `sfx_sonic_logo.wav` | -10.5 | Final PinjemDulu real-app lockup & PinjemDulu aja! |
