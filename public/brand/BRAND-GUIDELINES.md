# Dev Plaza — Brand Usage Guide

**Selected direction:** **The Plaza** — four modular rounded blocks framing an open 45° diamond courtyard, with the top-right block accented in **Signal Emerald** to evoke shipped, verified software.

## 1. Logo Assets

| Asset | File | Use when |
| :--- | :--- | :--- |
| Horizontal lockup (color) | `/logo.svg` (`brand/dev-plaza-horizontal-color.svg`) | Primary logo on light backgrounds (navbar, docs, decks) |
| Horizontal lockup (on dark) | `brand/dev-plaza-horizontal-on-dark.svg` | Dark mode UI, dark hero banners (optically thinned) |
| Horizontal lockup (mono) | `brand/dev-plaza-horizontal-black.svg` / `-white.svg` | Single-color print, watermarks, embossing |
| Stacked lockup | `brand/dev-plaza-stacked-color.svg` / `-black.svg` / `-white.svg` | Square cards, cover images, social avatars with text |
| Symbol (master) | `/logo-symbol.svg` (`brand/dev-plaza-symbol-color.svg`) | Avatars, badges, app icons, square placements |
| Symbol (on dark) | `brand/dev-plaza-symbol-on-dark.svg` | Dark surfaces (wider inner channels to counter irradiation) |
| Symbol (small / favicon) | `/favicon.svg` (`brand/dev-plaza-symbol-small.svg`) | 16–32 px tabs, adaptive light/dark via `prefers-color-scheme` |
| Wordmark only | `brand/dev-plaza-wordmark-black.svg` / `-white.svg` | Tight horizontal strips where symbol is already present |
| Web & PWA icons | `/favicon.ico`, `/apple-touch-icon.png`, `/icon-192.png`, `/icon-512.png`, `/site.webmanifest` | Browser tabs, iOS home screen, Android/PWA install |

All final SVGs use pure outlined vector paths — **zero live `<text>`, filters, gradients, or embedded rasters**.

## 2. Colour Palette

| Name | Role | HEX | RGB | Contrast |
| :--- | :--- | :--- | :--- | :--- |
| **Obsidian** | Primary ink, dark tile background | `#111113` | `17, 17, 19` | `18.8:1` on white |
| **Signal Emerald** | Signature top-right quadrant (light UI) | `#059669` | `5, 150, 105` | `3.77:1` on white (large/graphic use) |
| **Emerald Bright** | Accent quadrant on dark UI | `#10B981` | `16, 185, 129` | `8.3:1` on Obsidian |
| **Emerald Text** | Accessible small text / links on light UI | `#047857` | `4, 120, 87` | `5.48:1` on white (WCAG AA) |
| **Pure White** | Reversed mark, light surface | `#FFFFFF` | `255, 255, 255` | — |

## 3. Clear Space & Minimum Sizes

- **Clear space:** keep at least **`1×` the width of one outer quadrant block** (`~35%` of the symbol height) clear on every side of the mark or lockup.
- **Minimum sizes:**
  - Symbol (standard): `24 px` digital / `8 mm` print
  - Symbol (small-size / favicon cut): `16 px` digital
  - Horizontal lockup: `110 px` wide digital / `28 mm` print
  - Stacked lockup: `72 px` wide digital / `20 mm` print

## 4. Typography

- **Outlined lockup paths:** constructed from **Noto Sans Bold** (`SIL OFL` — permitted for commercial logo use).
- **UI & body copy pairing:** **Geist Variable** (already bundled via `@fontsource-variable/geist` in the app).

## 5. Do / Don't

- **Do** use the `on-dark` / `white` optically thinned files on dark backgrounds.
- **Do** keep the Signal Emerald block strictly in the **top-right** position.
- **Don't** rotate, skew, stretch, or re-space the four blocks relative to each other.
- **Don't** add drop shadows, outer glows, gradients, or outlines around the mark.
- **Don't** place `#059669` directly on `#111113` for small marks — switch to `#10B981` (`on-dark` variant).

## 6. Approved `<head>` Snippet

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
```

## 7. Notes & Trademark Reminder

- Perform a trademark search and reverse-image search before formal registration or public launch.
- Production SVGs are ready for web; generate CMYK/Pantone print proofs (e.g. PDF/EPS) via Inkscape/Illustrator if producing physical merchandise or signage.
