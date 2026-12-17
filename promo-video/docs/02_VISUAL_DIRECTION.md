# PinjemDulu — Visual Direction (v4)

## 1. Visual Inspiration & Aesthetics

Modeled on the crisp kinetic motion grammar of `WhatsApp_Video_2026-12-16_at_13.14.53.mp4` (`@raihanvisuals`), blended with PinjemDulu's real web UI aesthetic (`FE/css/tokens.css`):

- **Bright Editorial Opening & Logo Fidelity**: Crisp `#FFFFFF` / `#F4F8FF` studio canvases paired with soft bottom sky-blue radial auras highlight PinjemDulu's genuine dark-navy squircle logo (`Logo-PinjemDulu.png`, **zero white box outline**) and exact FE Poppins lockups (`Logo-PinjemDulu-Wordmark.png`).
- **Staggered Word Pops (`Intro`)**: Words pop sequentially (`Acara` -> `tinggal` -> `seminggu lagi,`) synchronized to ascending liquid bubble pops before emphasizing the pain point (`tapi proyektor belum dapet.`).
- **Depth-Blurred Stacking Cards (`Problem`)**: Background problem chat cards acquire subtle depth blur (`2.4px`) once the sharp crimson foreground card (`"Eh, udah dipinjam orang lain!"`) snaps forward.
- **Diagonal Slanted Ribbon Wipes (`DiagonalRibbonSweep` / `WhipWipe.tsx`)**: Skewed (`-18deg`) royal-navy/blue glowing ribbons sweep across the screen along their trailing `polygon()` clip spine across major boundaries (`4.25s`, `23.40s`, `46.50s`, `54.70s`, `67.10s`).
- **Interactive Pill CTA Morph (`CTA`)**: Vivid navy-royal canvas with cursor click on `"Langsung buka PinjemDulu ->"`, followed by a circular white portal expanding from the button's arrow coordinate (`63.8% 55.5%`) into pure crisp white (`#FFFFFF`) for the final genuine PinjemDulu brand lockup.

## 2. Genuine Color System (`src/config/brand.ts`)

| Token | Value | Usage |
| :--- | :--- | :--- |
| `pureWhite` | `#FFFFFF` | Studio brand reveal canvas, Problem -> Use Case portal, and CTA ending lockup |
| `primary` | `#142C52` | PinjemDulu primary navy typography, dark intercut surfaces, CTA gradient base |
| `brand` | `#1F51C6` | Diagonal ribbon sweep glow, kinetic word highlights, button arrow badge |
| `cyanAccent` | `#38BDF8` | Sparkle accents, ribbon edge highlight, dark backdrop hairline arcs |
| `loginBg` | `#050A16` | Deep navy gradient anchor for PJ Management mode and CTA interactive backdrop |
| `positiveSolid` | `#16A34A` | Emerald celebratory sparkles on submission confirmation |
| Rose accent (`Scene02`) | `#E11D48` | Problem alert card (`Stok Habis`) and `"belum dapet."` emphasis |

## 3. Core Visual Components

- **`src/components/RealLogo.tsx`**: `RealSquareLogo` (direct squircle PNG without white padding/border) and `RealBrandSplitLockup` (flexbox animation splitting `Logo-PinjemDulu.png` cleanly beside genuine `Logo-PinjemDulu-Wordmark.png`).
- **`src/components/WhipWipe.tsx`**: `DiagonalRibbonSweep` and `getDiagonalUnmaskPolygon` for synchronized diagonal ribbon transitions.
- **`src/components/Sparkle.tsx`**: Vector 4-point `Sparkle` + pure SVG `CurvedArc` (using hairline `<circle strokeDasharray>` with zero 360-degree box-shadow ring artifacts on white).
- **`src/components/BrowserStage.tsx` & `Cursor.tsx`**: Uniformly scaled genuine UI stage with optical zoom (`camZoom`, `camFocusX`, `camFocusY`), spotlights, and DOM-accurate click ripples.
