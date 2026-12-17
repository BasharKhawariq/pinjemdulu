# PinjemDulu — Product & Source Analysis (v4)

## 1. Product Overview

**PinjemDulu** is the centralized intra-campus student organization (**OKI — Organisasi Kemahasiswaan Intra**) inventory borrowing web platform built for **Politeknik Negeri Malang**.

Rather than relying on fragmented direct chats across organizations (`BEM`, `HMTI`, `HME`, `HMS`, `HIMANIA`, `RISPOL`, `THEATRISIC`, `PP`), PinjemDulu unifies equipment discovery, H+2 conflict-free booking, live borrowing tracking, and **Penanggung Jawab (PJ)** approval, pickup/return condition documentation, and WhatsApp overdue reminders.

## 2. Authentic Brand & UI Asset Integration (`FE/` -> `promo-video/public/`)

- **Zero Source Mutation**: Zero files in `FE/` or `BE/` were altered; Playwright intercepts `/env.js` in-memory (`ENABLE_MOCK: true`) using the mock dataset in `FE/js/data/*.js`.
- **Authentic Square & Full Brand Logos (No Self-Generated Brand Text / No White Border)**:
  - `public/brand/Logo-PinjemDulu.png` (`131×131` PNG copied verbatim from `FE/assets/img/Logo-PinjemDulu.png`, rendered directly without any artificial white padding box or border outline, matching `FE/js/ui/sidebar.js` and `FE/js/pages/login.js`).
  - `public/brand/Logo-PinjemDulu-Wordmark.png` (`820×275`, transparent alpha), `public/brand/Logo-PinjemDulu-Lockup.png` (`1170×320`), `public/brand/Logo-PinjemDulu-Simple.png` (`1200×320`), and `public/brand/Logo-PinjemDulu-Simple-Text.png` (`850×280`) — captured directly from real `FE/` DOM markup + `Poppins` SemiBold styling (`#18181B` `"Pinjem"` + `#142C52` `"Dulu"` + `#71717A` `"INVENTARIS OKI KAMPUS"`) via `scripts/capture-logos.mjs` (`deviceScaleFactor: 5`, `omitBackground: true`).
- **OKI Organizational Emblems**: `BEM.png`, `HMTI.png`, `HME.png`, `HMS.png`, `HIMANIA.png`, `RISPOL.png`, `THEATRISIC.png`, `PP.png` -> `public/brand/oki/`.
- **Real Application Screens (`1600×900 @ 2x` -> `3200×1800`)**: Catalog filtering (`01`..`02-katalog-filtered-proyektor.png`), item detail & schedule (`03`, `03c`), booking form & `RangeCalendar` (`04`..`08`), verified checkmark success modal (`09`), `Pengajuan Saya` tabs & detail (`10`..`13`), `Kelola Peminjaman` approval (`15`, `16`, `15b`), pickup & return condition docs (`17`, `20b`), and WhatsApp reminder (`18`, `19`).

## 3. Confirmed Decisions & Video Structure

- **4-Act Video Structure**: Explicitly organized in `src/config/timeline.ts` and `src/PinjemDuluPromo.tsx` as:
  1. **Intro** (`0.00s – 4.55s`) — `Scene01Opening.tsx`
  2. **Problem** (`4.28s – 12.50s`) — `Scene02Problem.tsx`
  3. **Use Case** (`12.27s – 67.45s`) — `Scene03UseCase.tsx` (`Scene03Reveal.tsx` + `Scene04Demo.tsx`)
  4. **CTA** (`67.10s – 80.00s`) — `Scene04CTA.tsx`
- **Voiceover Audio**: Uses the existing `Alqis` Indonesian narration (`77.166 s`) unchanged at natural `1.0x` speed/pitch inside `80.00 s` (`2400 frames @ 30 fps`).
- **No Team Identity Block**: `TEAM_IDENTITY` remains completely removed.
