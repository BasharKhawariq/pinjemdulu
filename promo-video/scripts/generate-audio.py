import os
import wave
import numpy as np

SR = 44100
DURATION = 80.0
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'public', 'audio')
SFX_DIR = os.path.join(OUT_DIR, 'sfx')
os.makedirs(SFX_DIR, exist_ok=True)


def write_wav_stereo(path, left, right):
    left = np.clip(left, -0.98, 0.98)
    right = np.clip(right, -0.98, 0.98)
    interleaved = np.column_stack((left, right)).reshape(-1)
    pcm = (interleaved * 32767.0).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def soft_bandpass(x, f_center, width):
    freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
    X = np.fft.rfft(x)
    resp = np.exp(-0.5 * ((freqs - f_center) / max(width, 20.0)) ** 2)
    return np.fft.irfft(X * resp, n=len(x))


def place(buf_l, buf_r, start_s, sig_l, sig_r):
    i0 = int(round(start_s * SR))
    if i0 < 0 or i0 >= len(buf_l):
        return
    i1 = min(len(buf_l), i0 + len(sig_l))
    cnt = i1 - i0
    buf_l[i0:i1] += sig_l[:cnt]
    buf_r[i0:i1] += sig_r[:cnt]


def punchy_kick(amp=0.42):
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    f = 48.0 + 115.0 * np.exp(-t / 0.018)
    phase = 2 * np.pi * np.cumsum(f) / SR
    env = (1 - np.exp(-t / 0.002)) * np.exp(-t / 0.065)
    click = np.sin(2 * np.pi * 1600 * t) * np.exp(-t / 0.003) * 0.18
    k = (np.sin(phase) * env + click) * amp
    return k, k


def crisp_clap(rng, amp=0.16):
    n = int(0.13 * SR)
    t = np.arange(n) / SR
    noise = rng.normal(0, 1, n)
    bp = soft_bandpass(noise, 1850, 900)
    # Tight 3-burst clap transient
    burst = (np.exp(-t / 0.024) + 0.65 * np.exp(-np.maximum(0, t - 0.011) / 0.022) * (t >= 0.011))
    sig = bp * burst * amp
    return sig * 0.96, sig * 1.04


def crisp_hat(rng, open_hat=False, amp=0.065):
    dur = 0.14 if open_hat else 0.045
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.normal(0, 1, n)
    hp = soft_bandpass(noise, 8200, 2600)
    decay = 0.045 if open_hat else 0.012
    sig = hp * np.exp(-t / decay) * amp
    return sig * 0.92, sig * 1.08


def synth_pluck(freq, dur_s=0.35, amp=0.16, pan=0.0):
    n = int(dur_s * SR)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.004)) * np.exp(-t / (dur_s * 0.34))
    # Bright modern SaaS harmonic pluck (soft saw-like stack, zero harsh aliasing)
    sig = (
        1.00 * np.sin(2 * np.pi * freq * t)
        + 0.45 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t / 0.12)
        + 0.22 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t / 0.08)
        + 0.10 * np.sin(2 * np.pi * freq * 4.0 * t) * np.exp(-t / 0.05)
    ) * env * amp
    lg = np.sqrt(0.5 * (1.0 - pan))
    rg = np.sqrt(0.5 * (1.0 + pan))
    return sig * lg, sig * rg


def bouncy_bass(freq, dur_s=0.28, amp=0.24):
    n = int(dur_s * SR)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.005)) * np.exp(-t / (dur_s * 0.55))
    sig = (np.sin(2 * np.pi * freq * t) + 0.30 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t / 0.09)) * env * amp
    return sig, sig


def warm_pad_chord(freqs, dur_s, amp=0.14):
    n = int(dur_s * SR)
    t = np.arange(n) / SR
    env = np.ones(n)
    att = min(int(0.18 * SR), n // 3)
    rel = min(int(0.35 * SR), n // 3)
    env[:att] = np.sin(np.linspace(0, np.pi / 2, att)) ** 2
    env[-rel:] = np.cos(np.linspace(0, np.pi / 2, rel)) ** 2
    L = np.zeros(n)
    R = np.zeros(n)
    for i, f in enumerate(freqs):
        det = 0.0028
        pan = -0.4 + 0.8 * (i / max(1, len(freqs) - 1))
        lo = 0.65 * np.sin(2 * np.pi * f * (1 - det) * t) + 0.25 * np.sin(2 * np.pi * f * 2 * (1 - det) * t)
        ro = 0.65 * np.sin(2 * np.pi * f * (1 + det) * t) + 0.25 * np.sin(2 * np.pi * f * 2 * (1 + det) * t)
        L += lo * (1 - 0.3 * pan)
        R += ro * (1 + 0.3 * pan)
    norm = amp / max(1, len(freqs))
    return L * env * norm, R * env * norm


def generate_music():
    n_total = int(DURATION * SR)
    L = np.zeros(n_total, dtype=np.float64)
    R = np.zeros(n_total, dtype=np.float64)
    rng = np.random.default_rng(777)

    # Upbeat 116 BPM modern tech-pop / SaaS explainer groove!
    # 1 beat = 0.5172s, 1 bar (4 beats) = 2.069s, 16th = 0.1293s
    beat_s = 60.0 / 116.0
    step16 = beat_s / 4.0

    # Energetic uplifting chord progression: Bm9 -> Gmaj7 -> Dmaj9 -> Aadd9
    chords = [
        # (bass_Hz, pad_freqs, arp_freqs)
        (123.47 * 0.5, [246.94, 293.66, 369.99, 440.00], [293.66, 369.99, 440.00, 587.33]),
        (98.00 * 0.5,  [196.00, 246.94, 293.66, 369.99], [246.94, 293.66, 369.99, 493.88]),
        (146.83 * 0.5, [220.00, 293.66, 369.99, 440.00], [293.66, 369.99, 440.00, 587.33]),
        (110.00 * 0.5, [220.00, 277.18, 329.63, 440.00], [277.18, 329.63, 440.00, 554.37]),
    ]

    # Part A: 0.00s - 12.42s (Snappy rhythmic build-up: tight muted pulse + rhythmic pluck)
    t_cur = 0.0
    bar_idx = 0
    while t_cur < 12.2:
        bass_f, pad_f, arp_f = chords[bar_idx % 2]
        pl, pr = warm_pad_chord(pad_f, beat_s * 4.1, amp=0.14)
        place(L, R, t_cur, pl, pr)
        for s16 in range(16):
            st = t_cur + s16 * step16
            if st >= 12.35:
                break
            if s16 in (0, 6, 10):
                kl, kr = punchy_kick(amp=0.28)
                place(L, R, st, kl, kr)
            if s16 in (4, 12) and bar_idx >= 2:
                cl, cr = crisp_clap(rng, amp=0.10)
                place(L, R, st, cl, cr)
            if s16 % 2 == 1:
                hl, hr = crisp_hat(rng, False, amp=0.045)
                place(L, R, st, hl, hr)
            if s16 in (0, 3, 6, 8, 11, 14):
                f = arp_f[s16 % len(arp_f)]
                nl, nr = synth_pluck(f, 0.25, amp=0.095, pan=-0.3 + 0.6 * ((s16 % 4) / 3))
                place(L, R, st, nl, nr)
        t_cur += beat_s * 4
        bar_idx += 1

    # Part B: 12.42s - 75.80s (Full driving 4-on-the-floor upbeat SaaS groove!)
    t_cur = 12.42
    bar_idx = 0
    groove_order = [2, 3, 0, 1]  # Dmaj9 -> Aadd9 -> Bm9 -> Gmaj7
    while t_cur < 75.60:
        bass_f, pad_f, arp_f = chords[groove_order[bar_idx % 4]]
        is_boost = (12.42 <= t_cur <= 24.5) or (t_cur >= 67.0)
        pl, pr = warm_pad_chord(pad_f, beat_s * 4.15, amp=0.18 if is_boost else 0.15)
        place(L, R, t_cur, pl, pr)

        for s16 in range(16):
            st = t_cur + s16 * step16
            if st >= 75.80:
                break
            # Driving 4-on-the-floor kick
            if s16 in (0, 4, 8, 12):
                kl, kr = punchy_kick(amp=0.38 if is_boost else 0.33)
                place(L, R, st, kl, kr)
            # Crisp clap on 2 & 4
            if s16 in (4, 12):
                cl, cr = crisp_clap(rng, amp=0.15 if is_boost else 0.12)
                place(L, R, st, cl, cr)
            # Snappy 16th hat groove
            if s16 in (2, 6, 10, 14):
                hl, hr = crisp_hat(rng, open_hat=(s16 == 14), amp=0.068)
                place(L, R, st, hl, hr)
            elif s16 % 2 == 1:
                hl, hr = crisp_hat(rng, open_hat=False, amp=0.032)
                place(L, R, st, hl, hr)

            # Syncopated bouncy bassline
            if s16 in (0, 3, 6, 8, 10, 14):
                bf = bass_f * (2.0 if s16 == 14 else 1.0)
                bl, br = bouncy_bass(bf, 0.24, amp=0.22)
                place(L, R, st, bl, br)

            # Energetic rhythmic pluck arpeggio + chord stabs
            if s16 in (0, 2, 3, 6, 8, 10, 12, 14):
                f = arp_f[(s16 // 2 + bar_idx) % len(arp_f)]
                if is_boost and s16 in (6, 14):
                    f *= 2.0
                pan = -0.45 + 0.9 * ((s16 % 8) / 7.0)
                nl, nr = synth_pluck(f, 0.26, amp=0.09 if is_boost else 0.072, pan=pan)
                place(L, R, st, nl, nr)

        t_cur += beat_s * 4
        bar_idx += 1

    # Part C: Final punchy resolve at 76.06s ("PinjemDulu aja!") -> 80.00s
    kl, kr = punchy_kick(amp=0.40)
    place(L, R, 76.06, kl, kr)
    pl, pr = warm_pad_chord(chords[2][1] + [587.33], 4.0, amp=0.24)
    place(L, R, 76.06, pl, pr)
    for idx, f in enumerate([293.66, 440.00, 587.33, 880.00]):
        nl, nr = synth_pluck(f, 1.4, amp=0.14, pan=-0.3 + 0.2 * idx)
        place(L, R, 76.06 + idx * 0.055, nl, nr)

    # Tight spatial room ambience
    L_out = L.copy()
    R_out = R.copy()
    for d_ms, g in [(31, 0.11), (67, 0.08), (113, 0.05)]:
        d = int(d_ms * SR / 1000)
        L_out[d:] += R[:-d] * g
        R_out[d:] += L[:-d] * g

    # Fade out smoothly 78.5s -> 80.0s
    f0 = int(78.5 * SR)
    fade = n_total - f0
    curve = np.cos(np.linspace(0, np.pi / 2, fade)) ** 1.5
    L_out[f0:] *= curve
    R_out[f0:] *= curve

    write_wav_stereo(os.path.join(OUT_DIR, 'music_bed.wav'), L_out, R_out)
    print('Generated energetic 116 BPM music_bed.wav')


def generate_sfx():
    rng = np.random.default_rng(123)

    # 1. Fast snappy airy whoosh (0.30s)
    n = int(0.30 * SR)
    t = np.arange(n) / SR
    noise = rng.normal(0, 1, n)
    sig = (soft_bandpass(noise, 720, 350) * 0.55 + soft_bandpass(noise, 1850, 700) * 0.45)
    sig *= (np.sin(np.pi * t / 0.30) ** 1.5) * 0.42
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_whoosh_fast.wav'), sig * 0.94, sig * 1.06)

    # 2. Portal explosion / deep sweep (0.55s)
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    noise = rng.normal(0, 1, n)
    air = soft_bandpass(noise, 520, 320) * (np.sin(np.pi * t / 0.55) ** 1.4) * 0.36
    f_sw = 55 + 95 * (np.sin(np.pi * t / 0.55) ** 1.2)
    sub = np.sin(2 * np.pi * np.cumsum(f_sw) / SR) * (np.sin(np.pi * t / 0.55) ** 1.3) * 0.44
    sig = air + sub
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_portal_sweep.wav'), sig, sig)

    # 3. Bouncy UI card pop (0.10s)
    n = int(0.10 * SR)
    t = np.arange(n) / SR
    f = 480 + 540 * (1 - np.exp(-t / 0.012))
    pop = np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - np.exp(-t / 0.002)) * np.exp(-t / 0.024) * 0.46
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_card_pop.wav'), pop, pop)

    # 4. Crisp tactile UI click (0.04s)
    n = int(0.04 * SR)
    t = np.arange(n) / SR
    c = (np.sin(2 * np.pi * 2450 * t) * np.exp(-t / 0.0035) * 0.36
         + np.sin(2 * np.pi * 220 * t) * np.exp(-t / 0.009) * 0.40)
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_click.wav'), c, c)

    # 5. Fast key tap (0.025s)
    n = int(0.025 * SR)
    t = np.arange(n) / SR
    k = (np.sin(2 * np.pi * 1650 * t) * 0.25 + np.sin(2 * np.pi * 820 * t) * 0.25) * np.exp(-t / 0.004)
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_key.wav'), k, k)

    # 6. Crisp UI tick (0.03s)
    n = int(0.03 * SR)
    t = np.arange(n) / SR
    tk = np.sin(2 * np.pi * 1320 * t) * np.exp(-t / 0.0055) * 0.36
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_tick.wav'), tk, tk)

    # 7. Bright upbeat confirmation chime (0.55s)
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    c1 = np.sin(2 * np.pi * 587.33 * t) * (1 - np.exp(-t / 0.004)) * np.exp(-t / 0.18) * 0.28
    t2 = np.maximum(0.0, t - 0.07)
    c2 = (t >= 0.07) * np.sin(2 * np.pi * 880.00 * t2) * (1 - np.exp(-t2 / 0.004)) * np.exp(-t2 / 0.24) * 0.30
    t3 = np.maximum(0.0, t - 0.14)
    c3 = (t >= 0.14) * np.sin(2 * np.pi * 1174.66 * t3) * (1 - np.exp(-t3 / 0.004)) * np.exp(-t3 / 0.26) * 0.22
    ch = c1 + c2 + c3
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_chime.wav'), ch * 0.94, ch * 1.06)

    # 8. Snappy punch sonic logo (1.1s)
    l1, r1 = synth_pluck(293.66, 1.1, amp=0.24, pan=-0.2)
    l2, r2 = synth_pluck(440.00, 1.1, amp=0.20, pan=0.2)
    l3, r3 = synth_pluck(587.33, 1.1, amp=0.18, pan=0.0)
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_sonic_logo.wav'), l1 + l2 + l3, r1 + r2 + r3)

    # 9-11. Gojek-inspired liquid marimba/water-drop bubble pops (low/mid/high)
    for label, f0, f1 in [('low', 390, 620), ('mid', 520, 820), ('high', 660, 1040)]:
        nb = int(0.085 * SR)
        tb = np.arange(nb) / SR
        fb = f0 + (f1 - f0) * (1 - np.exp(-tb / 0.011))
        bloop = (
            np.sin(2 * np.pi * np.cumsum(fb) / SR) * 0.78
            + np.sin(2 * np.pi * 2.0 * np.cumsum(fb) / SR) * 0.18 * np.exp(-tb / 0.015)
        ) * (1 - np.exp(-tb / 0.0018)) * np.exp(-tb / 0.022) * 0.48
        write_wav_stereo(os.path.join(SFX_DIR, f'sfx_bubble_{label}.wav'), bloop, bloop)

    # 12. Crisp diagonal cloth/ribbon whip sweep (0.36s)
    nw = int(0.36 * SR)
    tw = np.arange(nw) / SR
    wnoise = rng.normal(0, 1, nw)
    # Rising bandpass peak gives fast ribbon-slash sensation
    whip_lo = soft_bandpass(wnoise, 640, 280) * np.exp(-((tw - 0.12) ** 2) / (2 * 0.055 ** 2))
    whip_hi = soft_bandpass(wnoise, 2100, 850) * np.exp(-((tw - 0.17) ** 2) / (2 * 0.048 ** 2))
    whip_sub = np.sin(2 * np.pi * (85 + 65 * np.sin(np.pi * tw / 0.36)) * tw) * (np.sin(np.pi * tw / 0.36) ** 2) * 0.25
    wsig = (whip_lo * 0.55 + whip_hi * 0.60) * 0.52 + whip_sub
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_whip_sweep.wav'), wsig * 0.92, wsig * 1.08)

    # 13. Meet Logo sparkling rise shimmer (0.65s)
    nm = int(0.65 * SR)
    tm = np.arange(nm) / SR
    m1, m2 = synth_pluck(587.33, 0.65, amp=0.18, pan=-0.25)
    m3, m4 = synth_pluck(880.00, 0.65, amp=0.16, pan=0.25)
    s_env = (1 - np.exp(-tm / 0.02)) * np.exp(-tm / 0.22)
    shimmer = np.sin(2 * np.pi * 1760 * tm) * s_env * 0.08
    write_wav_stereo(os.path.join(SFX_DIR, 'sfx_meet_chime.wav'), m1 + m3 + shimmer, m2 + m4 + shimmer)
    print('Generated all 13 expressive SFX WAVs')


if __name__ == '__main__':
    generate_music()
    generate_sfx()
