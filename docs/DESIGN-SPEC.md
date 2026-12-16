# DESIGN-SPEC: shot cards

Mobile first (390 px portrait), light and dark. Use theme tokens (`useGrokTheme()` in the canvas: `bg.base`, `bg.subtle`, `border.subtle`, `border.default`, `text.primary/secondary/tertiary`, `radius.full`, `font.label`). Keep the current look and icons. This is a port, not a redesign.

## 1. Colour: one hue per club, two shades
| Club | Base (Short / Half / Pitch) | Dark (Long / Full / ¾) |
|---|---|---|
| 58° | `#dc2626` | `#991b1b` |
| 54° | `#0d9488` | `#115e59` |
| 50° | `#f59e0b` | `#d97706` |
| PW | `#7c3aed` | `#5b21b6` |
| 11w | `#2563eb` (Half) | `#1e3a8a` (Full) |
| 8i | `#ec4899` (Half, pink-500) | `#9d174d` (Full, pink-800) |
Green was not used for 8i: turf is already `#16a34a`, and fuchsia would sit too close to PW violet. Approach club pills use the club's Half/base colour (`#2563eb` / `#ec4899`), with the same selected / muted-unselected fills as the chip club pills (`${color}1A` light, `${color}40` dark).
- **Line style carries swing length:** Short, ½/Half and Pitch are **dotted in the base colour**; Long, Full and ¾ are **solid in the dark shade**. (Code: `isShortStyle = S | H | P`; ¾ `Q` is solid dark.)
- Dotted = `strokeDasharray "0.1 5"` with `strokeLinecap round` (round dots). Finish-oval outline dotted = `"0.1 3"`. Table swatch dotted = `"0.1 4"`.
- Same hexes in both themes. Only fills and opacities change per theme (below).

## 2. Lines and markers
**Rule: every chart line is `strokeWidth 1`, no bold, no halos, no white or contrasting outlines on markers.**

Pattern lane (compliant today):
| Element | Spec |
|---|---|
| Shot land and finish dots (All shots) | `r 2.2`, club colour, `fillOpacity 0.7`, no stroke |
| Shot land→finish connector | width 1, `strokeOpacity 0.35`, dotted for short styles |
| Mean land | `r 2.8`, solid fill, no stroke |
| Mean finish | `r 3.2`, solid fill, no stroke |
| Mean connector | width 1, dotted for short styles |
| Land oval (2σ) | fill club colour, opacity 0.10 light / 0.16 dark, no stroke |
| Finish oval (2σ) | no fill, stroke width 1, `strokeOpacity 0.45`, dotted `"0.1 3"` for short styles |
| Grid | ticks `border.subtle` w1, centre line `border.default` w1. Axis labels 12 px `text.tertiary` |

**Not yet compliant (code today):**
- Flight tracers, table swatches and trend lines use `LW = 2`.
- Flight land marker `r 4.5` with a `1.2` stroke in `markStroke` (= `bg.base`, i.e. **white in light theme**).
- Flight finish marker `r 5.5` with a 2 px stroke.
- Trend dots `r 4`.

Bring these to width 1 and no outline, or get Kevin's call on whether the rule covers only the pattern lane.

## 3. Layout at 390 px
- Page `width="wide"`. Every container sets `minWidth: 0` and `overflowX: hidden`, except the date row.
- **Date row:** `flex nowrap`, gap 8, `overflowX auto`, scrollbar hidden (`scrollbar-width: none` plus a `::-webkit-scrollbar` rule), `touchAction pan-x`, `overscrollBehaviorX contain`.
- **Club row:** wraps, gap 8. **Mode + swing row:** centred, wraps, gap 8, directly under the flight.
- **Pills:** height 32, `padding 0 12`, `radius.full`, **2 px border**, label font, no shrink.
  - Selected: fill = club colour (or `text.primary` for non-club pills), text `bg.base`, weight 700, a leading ✓.
  - Unselected: fill = club colour at `1A` alpha (light) / `40` (dark), or `bg.subtle`; border in the club colour; weight 500.
  - Pressed: `scale(0.96)`, fill darkened 20%.
  - Replay pills flash a lighter fill and a 3 px ring (`ink` at 50% alpha) for 220 ms.
- **Table:** CSS grid, chevron column 20 px, other columns `minmax(0, fr)`. Cells 12 px tabular numerals, headers 11 px `text.secondary` medium. Row min height 40. Row border `border.subtle`. Open row background `bg.subtle`, pressed `border.default`. Total and ±SD are stacked in one cell. In All, the date (and " GT") sits under the swing name at 10 px. The Approach table scrolls horizontally at 390 px (`overflow-x: auto`, touch pan). The chevron (28 px) and Swing column (100 px, swatch stacked over `8i Half` / `11w Full`) are `position: sticky` on the left, with a faint right rule and a background that matches the row (base, open subtle, or pressed). Other columns use fixed comfortable widths and `padding 6px 8px`, `nowrap`, `box-sizing: border-box`, so headers such as Peak and Desc no longer touch. Column set: Swing, n, Carry, Total, Club (mph), Ball (mph), Smash, Launch, Side rpm, Spin, Peak (ft), Desc, Off (land mean ± 1 SD), L/R. Min width 892 px. An open pattern sits under its row as a sticky, full-card-width band, so it does not scroll sideways with the metrics. Check light and dark at 390 px, including a scrolled view of the right-hand columns.
- **Chevron:** 10 px SVG path `M2 1.2 L6 4 L2 6.8`, stroke 1.5, `text.tertiary` closed / `text.secondary` open, rotates 90° (120 ms). **No circle or background.** Old previews show a circle; they're out of date.
- **No legend, no chart titles.** The table's swatch column is the legend. Open issue: the page title, section headings and Approach trend-panel titles still render (PRD §7.4).

## 4. Pattern lane geometry
- SVG viewBox: chip `392 × 150` (pad 16 + plot 360 + 16), Approach `400 × 150` (20 + 360 + 20). Vertical: top 8, plot 120, axis band 22. Rendered `width 100%`, so CSS height = 150 × container width / viewBox width (about 135–140 px at 390). **If Kevin means 150 CSS px literally, set a fixed height.** Flag before changing.
- Distance axis shared by every open lane:
  - chip `xmax = max(50, ceil((max group total + 5)/10)·10)`, ticks 10 yd (20 if xmax > 50);
  - Approach `xmax = 225` (covers the 95–185 yd 8i/11w window), ticks 25, major and labelled every 50 plus xmax.
- Lateral scale per lane: `lat = max(min, ceil((lat0 + 2)/2)·2)` with min 6 (chip) / 8 (Approach). `lat0` is the furthest oval edge from centre, plus every shot in All shots mode. Vertical px per yd = `min(1.4·sx, (120 − 16)/(2·lat))`.
- Distance runs left→right from the tee. **Right of target = down.**

## 5. Flight view
- SVG `1188 × 630`, `bg.base` background. Ground fill: `#eef2f0` light / `bg.elevated` dark. Turf `#16a34a` at 0.10 light / 0.16 dark. Grid lines width 1 (`border.subtle`, majors `border.default`: chip every 10 yd, Approach every 50 yd).
- Pinhole camera, positions in metres:
  - Chip: `CAM_CHIP` (≤ 50 yd, no pitch). With pitches: `CAM_PITCH_60`, or `CAM_PITCH_80` when the furthest total is > 55.
  - Approach: one fixed camera, far 225, half-width 50 (same envelope for 8i and 11w).
  - Copy the constants from the canvas verbatim.
- Draw order: ovals (Averages only), then tracks sorted longest first, then the tee marker.
- Animation timing: flight `0.8 + carry/30` s (chip) or `/50` (Approach); each hop `0.2 + apex·0.25` s; roll `0.5 + rollLen/14` s with ease-out. Replays on day, mode and swing-pill change.
- All shots opacity: 1 up to 6 tracks, 0.55 up to 14, 0.4 above that.
- Zoom: 1–4×, pinch, wheel (ctrl = faster), drag when zoomed, double-tap or double-click resets. A Reset button appears top-right when zoomed.

## 6. Themes
Test every screen in light and dark. Club hexes don't change. Pill tints, oval opacity (0.10 / 0.16), turf opacity and ground fill do. Nothing may rely on white outlines for contrast.

## 7. Check list before merge
- [ ] Screenshots at 390 × 844, light and dark: day = newest, day = All, one and three patterns open, Averages and All shots.
- [ ] Pixel-check the pattern lane markers against §2: r 2.2 / 2.8 / 3.2, no stroke.
- [ ] No element wider than the viewport (`document.documentElement.scrollWidth === 390`).
