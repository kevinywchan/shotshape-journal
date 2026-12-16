# PRD: Golf shot cards (Chipping & Pitching, Approach)

Owner: Kevin Chan · Researcher: Robin · Implementer: Zoro · Status: handoff draft, 2026-11-26
Companion docs: `DATA-SPEC.md` (numbers), `DESIGN-SPEC.md` (look), `fixtures/` (tests).

## 1. Why
- **Approach card** (was the 11w card). Focus is approach shots: the 11 wood and, from Nov 26, the 8 iron. It answers: how far each club × swing (Half / Full) carries and finishes, how tight the pattern is, and whether Full is more accurate than Half. 8i Full vs Half Offline is kept easy to compare: those two rows sit next to each other, Off in the same column as land mean ± 1 SD.
- **Chipping & Pitching card.** Reads his 58°, 54°, 50° and PW groups (Short chip, Long chip, Pitch, plus legacy ½/¾) per session, so he can see carry, finish, roll ratio and dispersion per swing length.

## 2. User and device
- One user: Kevin, on a **portrait iPhone at 390 px CSS width first**. Desktop is secondary.
- **No horizontal page scroll at 390 px**, ever. The only sideways-scrolling element is the date-pill row.
- Light and dark themes both supported.

## 3. Current source of truth
| Card | Live canvas | Notes |
|---|---|---|
| Chipping and Pitching | https://cursor.com/canvas/store-86b1b971-935a-4b52-b15b-d9c5949047cc/b83371f5-53ef-47fc-808f-1ab881cfefde | Data inlined as `DATA` (per-group precomputed) and `SHOTS` (per-shot) |
| Approach | https://cursor.com/canvas/store-86b1b971-935a-4b52-b15b-d9c5949047cc/35e2bd68-97d1-41a6-95a0-d6ce2e69aad4 | Title **Approach**. Data inlined as `DATA` with `c` = `"11w"` \| `"8i"`, shots nested in each group. Published 2026-11-26. |

The canvas code (read 2026-11-26) is the behaviour reference. PNGs in `/workspace/shotshape/canvas/check_*` are **composed previews, not live captures**, and several are older than the code (e.g. chevrons drawn in a circle, white marker outlines). Don't build from the PNGs.

## 4. Screen, top to bottom
1. **Date pills.** One row, `nowrap`, scrolls sideways with the scrollbar hidden. Order: **All**, then days newest → oldest (chip: Dec 8, Dec 6, Dec 2, Nov 27, 24, 23, 22, 20, 19; Approach: Dec 6, Nov 30, 27, 26, 24, 23, 22, 20). Default selection is the newest day (chip: Dec 8; Approach: Dec 6). When the selection changes, the row auto-scrolls so the selected pill is fully visible (8 px pad).
2. **Club pills.** Chip: **58°, 54°, 50°, PW**, in that order ("58 first, PW last"). Approach: **11w, 8i**, in that order. Multi-select toggles. On a day that only has one club, that club starts on and the other starts off. Dec 6 has only 11w (Half), so 11w starts on and 8i off; Nov 30 has only 8i, so 8i starts on and 11w starts off. Nov 26 has both 11w and 8i, so both start on. All turns every club that has a row on.
3. **Flight view.** Animated down-the-line 3D flight of the visible groups: flight, modelled bounce hops, roll, then land and finish markers. Pinch/wheel zoom 1–4×, drag to pan when zoomed, double-tap resets, a Reset button shows when zoomed.
4. **Mode + swing pills, one shared row** under the flight: `Averages | All shots`, then the swing pills (chip: Short, Long, Pitch; Approach: Half, Full). **Tapping any pill on this row replays the flight** (restarts the animation and flashes the pill for 220 ms). Club-pill taps also replay.
5. **Table.** One row per visible group. It is also the legend: each row has a line swatch in the group's colour and dash. Chip columns: chevron · Club · Swing · Peak (ft) · Land (yd) · Total (yd, mean and ±1 SD stacked) · Ratio (1:roll/carry). Approach columns: chevron · Swing (club + name, e.g. "8i Half") · n · Carry · Total ±SD · Club (mph) · Smash · Spin · Peak (ft) · Desc (°) · Off ±SD · L/R. Approach rows are sorted by club (11w, then 8i), then Half, then Full, then total, so 8i Half and 8i Full sit in adjacent rows with Off (land mean ± 1 SD) in the same column. Chip rows stay sorted by total, ascending. In **All**, the source date shows under the swing name, with " GT" appended for GOLFTEC rows.
6. **Trend.** Chip: one chart of mean carry per group across days. Approach: two panels, Carry and Offline, each mean ±1 SD per day, one series per club × swing (labels like "8i Half 105.5"). Five day ticks (Nov 20–26).
7. **Notes.** Plain text per session: source, splits, drops, flagged mishits.

## 5. Interactions
- **Day = All:** builds the club × swing matrix from the **most recent day that has each group**. Never pools shots across days. All club and swing pills are switched on when they have data.
- **Day = a date:** swing pills reset to on/off depending on whether that day has the swing.
- **Averages:** the flight draws one averaged track per group. The 2σ land oval is filled, the 2σ finish oval is an outline. In open patterns, **Averages draws only the two ovals, the mean land and finish dots, and the line joining them**.
- **All shots:** the flight draws every kept shot (opacity drops to 0.55 above 6 lines and 0.4 above 14). Open patterns add every kept shot: a land dot, a finish dot, and a faint line between them.
- **Pattern rows.** Tap (or Enter/Space) on a table row to expand or collapse that group's top-down pattern inline, directly under the row.
  - Rows start collapsed. Several can be open at once. Open state resets when the day changes (the table is keyed by day).
  - Each pattern is a horizontal lane: distance runs left → right from the tee, and right of the target line is drawn **downward**.
  - Each lane is 150 units tall (8 top, 120 plot, 22 axis). **Each open lane has its own lateral scale**, but all lanes share one distance axis so open rows line up.
  - Chevron: small muted arrow, no circle. It points right when closed and rotates 90° when open. The row gets a subtle background while open.
- Pill states must read at a glance: selected = filled with the club colour (or ink colour) plus a ✓ and bold label; unselected = tinted fill and coloured border; pressed = scale 0.96 and a darker fill.

## 6. Out of scope (this handoff)
- New data sources, uploads or a parser UI. Data stays precomputed per session from CSVs (see DATA-SPEC).
- Merging GOLFTEC and GSPro, or any cross-day pooling.
- Clubs other than 58°/54°/50°/PW on the chip card and 11w / 8i on the Approach card (Nov 24 6-iron rows are summarised only).
- Sending anything to the crew or posting anywhere.

## 7. Open questions (need Kevin)
1. **Nov 20 54° ¾ group** (rows 40–51, carry 63.8): keep it under the Pitch pill (today's behaviour, labelled "¾"), or give it its own pill? Unresolved.
2. **Nov 19 totals:** apply the recorded-total rule to Nov 19 too? That moves 58° Short from 16.67 to 16.50 (see DATA-SPEC §9).
3. **Club pills vs Pitch rows:** in the code today, Pitch/½/¾ rows ignore the club pills, so turning 58° off still shows the 58° Pitch row. Bug or intended?
4. **"No titles":** the page title, the section headings (Stats, Trend, Notes) and the 11w trend-panel titles ("Carry", "Offline") are still present. Does the rule mean the chart area only, or the whole card?
5. **Planned 11w swing-ladder test (30/30/30):** a future session file. Agree on the split (shot order, like Nov 24 chips) and whether the card needs a third 11w swing pill before it arrives. The proposed pass criterion for "replaces gapping" is a 15 yd carry band per swing length. It isn't locked yet.
6. **Upper-half 11w carry stat** (fixtures): show it on the card? It pools Half and Full and skips the outlier rule, so it would need its own label.

## 8. Acceptance criteria
- [ ] At 390 px, light and dark: no horizontal page scroll. The date row scrolls and nothing else does. The table fits, including All with date tags.
- [ ] Date pills: All first, then newest → oldest. The newest day is selected on load. The selected pill auto-scrolls into view.
- [ ] Club pills in the order 58°, 54°, 50°, PW on the chip card, and 11w, 8i on the Approach card.
- [ ] Averages/All shots and the swing pills sit on one row. Every tap on that row restarts the flight animation.
- [ ] No legend element anywhere. The table swatches are the legend.
- [ ] Tapping a row toggles its pattern. Rows start collapsed, several can be open, and keyboard Enter/Space works with `aria-expanded`.
- [ ] Open lanes share the distance ticks (chip: 10 yd steps, or 20 above 50 yd; minimum range 50; Approach: fixed 0–225, ticks every 25, labels every 50, covering the 95–185 yd 8i/11w window) and each has its own lateral scale.
- [ ] Averages mode shows only ovals, means and the mean connector. All shots mode adds every kept shot.
- [ ] **Every mean, SD, oval and ratio, in the table, the pattern, the flight Averages and the trend, comes from the same drawn-shot set.** `python3 docs/fixtures/verify.py` passes, and the card's numbers match `fixtures/expected.json` and `fixtures/chip_groups.json` to 0.01 before rounding for display.
- [ ] GOLFTEC rows carry a GT tag in All and are never merged with GSPro.
- [ ] Marker sizes, line widths and colours match DESIGN-SPEC.
