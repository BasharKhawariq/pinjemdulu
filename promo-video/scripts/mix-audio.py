import os
import json
import wave
import subprocess
import numpy as np

SR = 44100
TOTAL_S = 80.0
N_TOTAL = int(TOTAL_S * SR)

ROOT = os.path.dirname(os.path.dirname(__file__))
AUDIO_DIR = os.path.join(ROOT, 'public', 'audio')
SFX_DIR = os.path.join(AUDIO_DIR, 'sfx')
VO_SRC = r"C:\Users\Win11\.gemini\antigravity\brain\0a7e66b0-2117-4949-bb1f-ef0ea54b762a\.user_uploaded\media_1797340416780_fd96ecbc.mpeg"
FFMPEG = r"C:\Program Files\Common Files\AEJuice\ffmpeg.exe"

# High-energy Gojek-inspired 4-Act SFX Cue Sheet (Intro -> Problem -> Use Case -> CTA)
SFX_CUES = [
    # ACT 1: INTRO (0.00s - 4.55s)
    {"id": "SFX-01", "file": "sfx_bubble_low.wav",   "time": 0.02,  "gain_db": -13.5, "event": "Intro bubble pop 1: Square logo + Bayangin"},
    {"id": "SFX-02", "file": "sfx_bubble_mid.wav",   "time": 1.05,  "gain_db": -14.0, "event": "Intro bubble pop 2: Acara"},
    {"id": "SFX-03", "file": "sfx_bubble_mid.wav",   "time": 1.38,  "gain_db": -14.5, "event": "Intro bubble pop 3: tinggal"},
    {"id": "SFX-04", "file": "sfx_bubble_high.wav",  "time": 1.72,  "gain_db": -13.5, "event": "Intro bubble pop 4: seminggu lagi"},
    {"id": "SFX-05", "file": "sfx_bubble_mid.wav",   "time": 2.84,  "gain_db": -14.0, "event": "Intro accent: proyektor belum dapet"},
    # ACT 2: PROBLEM (4.28s - 12.50s)
    {"id": "SFX-06", "file": "sfx_whip_sweep.wav",   "time": 4.25,  "gain_db": -11.5, "event": "Diagonal whip wipe Intro -> Problem"},
    {"id": "SFX-07", "file": "sfx_bubble_low.wav",   "time": 4.60,  "gain_db": -14.5, "event": "Problem card 1 bubble pop"},
    {"id": "SFX-08", "file": "sfx_bubble_mid.wav",   "time": 5.25,  "gain_db": -14.5, "event": "Problem card 2 bubble pop"},
    {"id": "SFX-09", "file": "sfx_bubble_high.wav",  "time": 5.95,  "gain_db": -14.5, "event": "Problem card 3 bubble pop"},
    {"id": "SFX-10", "file": "sfx_bubble_mid.wav",   "time": 6.80,  "gain_db": -14.5, "event": "Problem card 4 bubble pop"},
    {"id": "SFX-11", "file": "sfx_tick.wav",         "time": 7.72,  "gain_db": -14.0, "event": "Problem alert focus: Eh udah dipinjam orang lain"},
    {"id": "SFX-12", "file": "sfx_whoosh_fast.wav",  "time": 9.85,  "gain_db": -13.0, "event": "Collapse into Ribet banget kan"},
    # ACT 3: USE CASE (12.27s - 67.45s)
    {"id": "SFX-13", "file": "sfx_portal_sweep.wav", "time": 11.98, "gain_db": -10.0, "event": "Clean portal burst into Use Case brand reveal"},
    {"id": "SFX-14", "file": "sfx_meet_chime.wav",   "time": 12.42, "gain_db": -12.0, "event": "Real square logo + wordmark reveal chime"},
    {"id": "SFX-15", "file": "sfx_whoosh_fast.wav",  "time": 14.90, "gain_db": -14.0, "event": "UI rises from bottom glow with flanking labels"},
    {"id": "SFX-16", "file": "sfx_bubble_mid.wav",   "time": 18.45, "gain_db": -14.5, "event": "OKI badges converge around square PinjemDulu logo"},
    {"id": "SFX-17", "file": "sfx_whip_sweep.wav",   "time": 23.40, "gain_db": -11.0, "event": "Curved diagonal blue ribbon whip into Search use case"},
    {"id": "SFX-18", "file": "sfx_click.wav",        "time": 24.72, "gain_db": -13.0, "event": "Cursor clicks search bar"},
    {"id": "SFX-19", "file": "sfx_key.wav",          "time": 25.00, "gain_db": -17.5, "event": "Typing char 1"},
    {"id": "SFX-20", "file": "sfx_key.wav",          "time": 25.15, "gain_db": -17.5, "event": "Typing char 3"},
    {"id": "SFX-21", "file": "sfx_key.wav",          "time": 25.30, "gain_db": -17.5, "event": "Typing char 5"},
    {"id": "SFX-22", "file": "sfx_key.wav",          "time": 25.45, "gain_db": -17.5, "event": "Typing char 7"},
    {"id": "SFX-23", "file": "sfx_key.wav",          "time": 25.60, "gain_db": -17.5, "event": "Typing char 9"},
    {"id": "SFX-24", "file": "sfx_click.wav",        "time": 26.00, "gain_db": -13.0, "event": "Click Proyektor card"},
    {"id": "SFX-25", "file": "sfx_whoosh_fast.wav",  "time": 26.15, "gain_db": -14.5, "event": "Sweep into Detail Barang"},
    {"id": "SFX-26", "file": "sfx_bubble_mid.wav",   "time": 27.72, "gain_db": -15.5, "event": "Spotlight Kondisi Baik"},
    {"id": "SFX-27", "file": "sfx_bubble_high.wav",  "time": 28.90, "gain_db": -15.5, "event": "Spotlight OKI BEM"},
    {"id": "SFX-28", "file": "sfx_click.wav",        "time": 34.85, "gain_db": -13.0, "event": "Click Ajukan Peminjaman"},
    {"id": "SFX-29", "file": "sfx_whoosh_fast.wav",  "time": 34.95, "gain_db": -14.5, "event": "Slide sweep into Ajukan form"},
    {"id": "SFX-30", "file": "sfx_click.wav",        "time": 36.80, "gain_db": -13.5, "event": "Click Tanggal trigger"},
    {"id": "SFX-31", "file": "sfx_bubble_mid.wav",   "time": 37.05, "gain_db": -14.5, "event": "RangeCalendar modal pop"},
    {"id": "SFX-32", "file": "sfx_click.wav",        "time": 37.85, "gain_db": -14.0, "event": "Date range pick"},
    {"id": "SFX-33", "file": "sfx_click.wav",        "time": 38.42, "gain_db": -14.0, "event": "Click Terapkan"},
    {"id": "SFX-34", "file": "sfx_bubble_high.wav",  "time": 38.95, "gain_db": -14.5, "event": "Confirm modal pop"},
    {"id": "SFX-35", "file": "sfx_click.wav",        "time": 39.58, "gain_db": -13.0, "event": "Click Kirim"},
    {"id": "SFX-36", "file": "sfx_chime.wav",        "time": 39.80, "gain_db": -11.5, "event": "Verified Pengajuan Berhasil Dikirim! chime"},
    {"id": "SFX-37", "file": "sfx_whip_sweep.wav",   "time": 40.42, "gain_db": -13.5, "event": "Sweep onto Jadwal Peminjaman calendar"},
    {"id": "SFX-38", "file": "sfx_whip_sweep.wav",   "time": 46.55, "gain_db": -12.0, "event": "Curved ribbon wipe into Pengajuan Saya card"},
    {"id": "SFX-39", "file": "sfx_whoosh_fast.wav",  "time": 48.25, "gain_db": -14.5, "event": "Reveal Pengajuan Saya UI"},
    {"id": "SFX-40", "file": "sfx_tick.wav",         "time": 49.35, "gain_db": -15.0, "event": "Tab Disetujui"},
    {"id": "SFX-41", "file": "sfx_tick.wav",         "time": 50.75, "gain_db": -15.0, "event": "Tab Dipinjam"},
    {"id": "SFX-42", "file": "sfx_bubble_high.wav",  "time": 52.80, "gain_db": -14.5, "event": "Detail Peminjaman modal"},
    {"id": "SFX-43", "file": "sfx_whip_sweep.wav",   "time": 54.76, "gain_db": -11.5, "event": "Curved navy ribbon wipe to Mode Penanggung Jawab"},
    {"id": "SFX-44", "file": "sfx_whoosh_fast.wav",  "time": 56.45, "gain_db": -14.5, "event": "Kelola Peminjaman swings into view"},
    {"id": "SFX-45", "file": "sfx_bubble_mid.wav",   "time": 58.90, "gain_db": -14.5, "event": "Approve confirm modal"},
    {"id": "SFX-46", "file": "sfx_whoosh_fast.wav",  "time": 60.62, "gain_db": -14.5, "event": "Stacked multi-plane Pickup & Return"},
    {"id": "SFX-47", "file": "sfx_bubble_high.wav",  "time": 62.15, "gain_db": -15.0, "event": "Return condition plane focus"},
    {"id": "SFX-48", "file": "sfx_click.wav",        "time": 64.25, "gain_db": -13.0, "event": "Click WhatsApp reminder"},
    {"id": "SFX-49", "file": "sfx_bubble_mid.wav",   "time": 64.45, "gain_db": -14.0, "event": "WhatsApp reminder modal pop"},
    # ACT 4: CTA (67.10s - 80.00s)
    {"id": "SFX-50", "file": "sfx_whip_sweep.wav",   "time": 67.12, "gain_db": -11.0, "event": "Curved diagonal whip into CTA bridge"},
    {"id": "SFX-51", "file": "sfx_bubble_low.wav",   "time": 67.60, "gain_db": -14.5, "event": "CTA pill 1 pop"},
    {"id": "SFX-52", "file": "sfx_bubble_mid.wav",   "time": 68.15, "gain_db": -14.5, "event": "CTA pill 2 pop"},
    {"id": "SFX-53", "file": "sfx_bubble_high.wav",  "time": 68.70, "gain_db": -14.5, "event": "CTA pill 3 pop"},
    {"id": "SFX-54", "file": "sfx_whoosh_fast.wav",  "time": 70.75, "gain_db": -13.0, "event": "Morph to Buka PinjemDulu interactive CTA"},
    {"id": "SFX-55", "file": "sfx_bubble_mid.wav",   "time": 72.10, "gain_db": -14.0, "event": "Buka PinjemDulu pill appears"},
    {"id": "SFX-56", "file": "sfx_click.wav",        "time": 73.95, "gain_db": -12.0, "event": "Cursor clicks Buka PinjemDulu CTA button"},
    {"id": "SFX-57", "file": "sfx_portal_sweep.wav", "time": 74.38, "gain_db": -10.5, "event": "Arrow circle expands into pure white lockup canvas"},
    {"id": "SFX-58", "file": "sfx_bubble_high.wav",  "time": 75.08, "gain_db": -13.5, "event": "Mau pinjam kinetic pop"},
    {"id": "SFX-59", "file": "sfx_sonic_logo.wav",   "time": 76.04, "gain_db": -10.5, "event": "Final PinjemDulu real-app lockup & PinjemDulu aja!"},
]


def read_wav(path):
    with wave.open(path, 'rb') as w:
        ch = w.getnchannels()
        sr = w.getframerate()
        assert sr == SR, f"Expected {SR}, got {sr}"
        raw = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
        if ch == 1:
            return np.column_stack((raw, raw))
        return raw.reshape(-1, 2)


def write_wav(path, stereo):
    clipped = np.clip(stereo, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def db_to_lin(db):
    return 10.0 ** (db / 20.0)


def main():
    vo_wav = os.path.join(AUDIO_DIR, 'vo_alqis.wav')
    subprocess.run([FFMPEG, '-y', '-i', VO_SRC, '-ar', str(SR), '-ac', '2', vo_wav],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    vo_raw = read_wav(vo_wav)
    vo = np.zeros((N_TOTAL, 2), dtype=np.float64)
    vo[:min(len(vo_raw), N_TOTAL)] = vo_raw[:min(len(vo_raw), N_TOTAL)]

    music_raw = read_wav(os.path.join(AUDIO_DIR, 'music_bed.wav'))
    music = np.zeros((N_TOTAL, 2), dtype=np.float64)
    music[:min(len(music_raw), N_TOTAL)] = music_raw[:min(len(music_raw), N_TOTAL)]

    # Voice-presence ducking envelope (10ms blocks)
    hop = int(0.01 * SR)
    n_blocks = N_TOTAL // hop
    vo_mono = 0.5 * (vo[:, 0] + vo[:, 1])
    vo_rms = np.array([
        np.sqrt(np.mean(vo_mono[i * hop:(i + 1) * hop] ** 2) + 1e-12)
        for i in range(n_blocks)
    ])
    active = (vo_rms > db_to_lin(-34.0)).astype(np.float64)
    env_b = np.zeros(n_blocks)
    att = 1.0 - np.exp(-0.01 / 0.055)
    rel = 1.0 - np.exp(-0.01 / 0.30)
    cur = 0.0
    for i in range(n_blocks):
        target = active[i]
        coeff = att if target > cur else rel
        cur += coeff * (target - cur)
        env_b[i] = cur

    env_s = np.interp(np.arange(N_TOTAL), np.arange(n_blocks) * hop, env_b)
    # Energetic groove sits warmly under voice (-14 dB in gaps, ducked -10 dB when voice speaks)
    music_gain = db_to_lin(-14.5) * (1.0 - env_s * (1.0 - db_to_lin(-10.0)))
    music_ducked = music * music_gain[:, None]

    sfx_bus = np.zeros((N_TOTAL, 2), dtype=np.float64)
    for cue in SFX_CUES:
        p = os.path.join(SFX_DIR, cue['file'])
        s = read_wav(p) * db_to_lin(cue['gain_db'])
        i0 = int(round(cue['time'] * SR))
        i1 = min(N_TOTAL, i0 + len(s))
        if i1 > i0:
            sfx_bus[i0:i1] += s[:i1 - i0]

    vo_bus = vo * db_to_lin(-1.5)
    pre_mix = vo_bus + music_ducked + sfx_bus
    pre_path = os.path.join(AUDIO_DIR, 'pre_master.wav')
    write_wav(pre_path, pre_mix)

    master_wav = os.path.join(AUDIO_DIR, 'master_audio.wav')
    p1 = subprocess.run([
        FFMPEG, '-y', '-i', pre_path,
        '-af', 'loudnorm=I=-14:TP=-1.5:LRA=7:print_format=json',
        '-f', 'null', '-'
    ], capture_output=True, text=True)
    stderr_txt = p1.stderr
    stats = json.loads(stderr_txt[stderr_txt.rfind('{'):stderr_txt.rfind('}') + 1])
    print('Pass 1 loudness:', stats)

    af2 = (
        f"loudnorm=I=-14:TP=-1.5:LRA=7:linear=true"
        f":measured_I={stats['input_i']}"
        f":measured_LRA={stats['input_lra']}"
        f":measured_TP={stats['input_tp']}"
        f":measured_thresh={stats['input_thresh']}"
        f":offset={stats['target_offset']}"
    )
    subprocess.run([FFMPEG, '-y', '-i', pre_path, '-af', af2, '-ar', str(SR), '-ac', '2', master_wav],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    p2 = subprocess.run([FFMPEG, '-i', master_wav, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                        capture_output=True, text=True)
    for line in p2.stderr.splitlines()[-10:]:
        if line.strip():
            print(line)

    with open(os.path.join(AUDIO_DIR, 'sfx_cue_sheet.json'), 'w', encoding='utf-8') as f:
        json.dump(SFX_CUES, f, indent=2)


if __name__ == '__main__':
    main()
