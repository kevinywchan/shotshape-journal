# Review: Chipping & Pitching and Approach shot-journal cards

Review-only analysis of `canvases/chipping.tsx` and `canvases/approach.tsx` against `docs/PRD.md`, `docs/DATA-SPEC.md`, `docs/DESIGN-SPEC.md` and the fixtures. No card code was changed. GSPro club codes: LW = 58°, H3 = 11w, DR = driver, W3 = 3-wood, I8 = 8-iron.

## Test results

- `python3 docs/fixtures/verify.py` → **`all fixtures pass`** (exit 0). Note that verify.py checks the *CSVs* against the fixtures; it does not read the canvas constants (see finding E10).
- Pill harness (`tests/fix-pills/work`): ran on this machine with Node 22 and Chrome at `/usr/bin/google-chrome` (no path changes needed; only `shots.mjs`, the screenshot helper, still has a stale `/workspace/shotshape/...` output path). `chip.fixed.tsx` and `appr.fixed.tsx` are byte-identical to `canvases/chipping.tsx` and `canvases/approach.tsx`, so the harness tested exactly the live sources.
  - `node suite.mjs chip fixed` (light + dark): **11,520 checks, 0 failures** (exit 0)
  - `node suite.mjs appr fixed` (light + dark): **6,564 checks, 0 failures** (exit 0)
- Extra check run for this review: the embedded canvas constants were extracted and compared against `docs/fixtures/chip_groups.json` and `expected.json` (tolerance 0.01). Results are cited in the findings below: chip `DATA` (used by flight + trend) disagrees with the fixtures on 8 values across 6 groups; chip `SHOTS` (used by the table) disagrees on the five Nov 19 totals plus several SDs; the approach card disagrees on exactly one value (Nov 23 11w total, 151.04 vs 151.09, already listed in DATA-SPEC §9.1).

## Priority list (impact ÷ effort)

| # | Finding | Area | Impact | Effort |
|---|---|---|---|---|
| 1 | Trend charts are illegible at 390 px (≈4 px text) | UX | High | Low |
| 2 | Flight + trend still read stale precomputed `DATA`; table reads shots (two data paths, PRD acceptance violated) | Bug | High | Medium |
| 3 | `buildTrack` divides by zero for zero-roll shots → NaN polyline coords on 7 real GOLFTEC shots | Bug | Medium | Trivial |
| 4 | Approach `Off ± SD` — the PRD's headline comparison — is off-screen at 390 px until you scroll 8 columns | UX | High | Low |
| 5 | Cross-day Trend is filtered by the *selected day's* pill availability, hiding whole series | Bug/UX | Medium | Low |
| 6 | Chip pattern lane clips shots beyond `xmax` in All-shots mode (3 real shots) | Bug | Medium | Low |
| 7 | Whole-app re-render at 60 fps during flight animation; tracks rebuilt every frame | Perf | Medium | Medium |
| 8 | Chip table lacks `n` and `Off ± SD`; approach table lacks carry SD | Insight | Medium | Low |
| 9 | 70 % of code duplicated across canvases; 148 KB embedded data per card | Code health | High (maintenance) | High |
| 10 | No test compares the canvas constants to the fixtures (would have caught #2) | Testing | Medium | Low |

Open questions for Kevin (not counted as bugs): PRD §7 Q1 (54° ¾ under the Pitch pill) and Q2 (Nov 19 recorded totals — the canvas currently shows the carry+roll values), plus the DESIGN-SPEC §2 width-1 rule and PRD §7 Q4 "no titles".

---

## (a) Bugs and correctness risks

### A1. Two data paths: flight Averages + trend read stale `DATA`; table + patterns read shots — HIGH
DATA-SPEC §9.1 flagged this on 2026-11-26 and it is still true. The table and pattern lanes derive stats live from the drawn shots (`patOf(shotsFor(...))`, `canvases/chipping.tsx:712`; `patOf(g.shots, g)`, `canvases/approach.tsx:698`), but:
- flight Averages tracks are built from precomputed `g.carry/total/ll/sl` (`canvases/chipping.tsx:596-599`, `canvases/approach.tsx:581-582`),
- flight ovals from precomputed `g.lo/g.so` (`canvases/chipping.tsx:583-584`, `canvases/approach.tsx:567-568`),
- the trend from precomputed `g.carry` / `g.csd` / `g.ll` / `g.osd` (`canvases/chipping.tsx:761`, `canvases/approach.tsx:751`).

Extracting the constants and checking against the fixtures: chip `DATA` is wrong on **Nov 19 58° Short carry 10.14 vs 10.33** (it still includes row 14, which has no Offline — a direct DATA-SPEC §5 violation: "excluded from every statistic"), all five Nov 19 totals (carry+roll instead of recorded), and **Nov 23 54° Long total 28.11 vs 27.78** (carry+roll, §9.3). So the flight lands the Nov 19 58° Short track at a different spot from the one the table reports, and the chip trend plots 10.14 while the table says 10.33. The approach card's only drift is Nov 23 11w total 151.04 vs 151.09. Fix: derive everything (track endpoints, ovals, trend points) from the same drawn-shot set, and keep only visual-model fields (`path`, `hops`, `peak`) precomputed. This is PRD acceptance item 8 ("Every mean, SD, oval and ratio … comes from the same drawn-shot set").

Related: the table rows themselves mix sources — chip `Peak` is `g.peak` (`canvases/chipping.tsx:734`), and approach `Club/Ball/Smash/Launch/Spin/Side rpm/Peak/Desc` are precomputed (`canvases/approach.tsx:725-731`) while `n/Carry/Total/Off` in the same row come from the shots. For Nov 19 58° Short, the row's Peak is a 7-shot mean sitting next to 6-shot stats.

### A2. Divide-by-zero → NaN track coordinates for zero-roll shots — MEDIUM, trivial fix
`buildTrack` computes `len = hypot(sl − ll, total − carry)` then `ux = vx / len` (`canvases/approach.tsx:170-172`, same code `canvases/chipping.tsx:199-201`). GOLFTEC transcriptions are integer-rounded, so a shot can have `total == carry` and `sl == offline`, making `len = 0` and `ux/uz = NaN`. Seven real shots hit this: Nov 23 11w shots 17 and 19 (165/165 and 159/159), Nov 26 11w Half shots 2 and 7, and Full shots 1, 8 and 11 (e.g. 188 carry / 188 total). In All-shots mode their hop/roll points become `NaN,NaN` in the polyline `points` attribute, so the SVG line stops rendering at landing and the moving head dot disappears. Guard `len < 1e-9 → ux = uz = 0` (or skip the hop/roll phase).

### A3. Nov 19 `SHOTS` totals are carry + roll, not recorded totals — pending PRD §7 Q2
The chip table shows 58° Short total 16.67; the recorded-total rule gives 16.50 (`docs/fixtures/chip_groups.json` first group, `expected.json` `chip_nov19_58_short` marked CONFLICT). Same for 50° S (21.40 vs 21.20), 50° L (39.71 vs 39.43), PW S (24.25 vs 24.50), PW L (44.60 vs 45.00) — confirmed by direct comparison of the extracted `SHOTS` constant (`canvases/chipping.tsx:10`). This is PRD §7 Q2, an open question for Kevin; once he confirms, regenerate the Nov 19 shots with recorded `total_yd`.

### A4. Cross-day Trend is filtered through the selected day's availability — MEDIUM
`show = (g) => passes(g, eff)` and `eff = pills ∧ pillsFor(day)` (`canvases/chipping.tsx:826-827,861`, `canvases/approach.tsx:817-818,852`). Select Dec 8 on the chip card (no pitches that day) and every Pitch series vanishes from the all-days trend; select Dec 6 on the approach card and the trend collapses to 11w Half only, even though the chart's x-axis still spans all eight days. The trend is a cross-day view, so filtering it by one day's availability reads as data loss. Suggest filtering the trend by the user's club/swing *intent* (`pills`) only, or giving it all-days availability (`pillsFor("all")`).

### A5. Chip pattern lane clips shots past `xmax` in All-shots mode — MEDIUM
`xmax` comes from the visible groups' *mean* totals (`canvases/chipping.tsx:700`), but in All-shots mode individual shots exceed it and are silently drawn outside the viewBox: Nov 20 54° ¾ shot at total 84.77 vs xmax 80 (also clipped in the All view), Nov 22 58° Pitch shots at 62.2 and 61.87 vs xmax 60. The lateral scale already accounts for every shot (`canvases/chipping.tsx:646-649`); the distance scale should too when `allShots` is on. The approach card is safe only because its xmax is a fixed 225 (`canvases/approach.tsx:684`).

### A6. Table SDs drift up to 0.13 from the fixtures because shots are quantized to 0.1 yd — LOW
Chip `SHOTS` store `c`/`t` at 1 dp, so table SDs computed from them miss the 0.01 acceptance tolerance: Nov 19 PW Long ±2.70 vs fixture 2.35, 58° Long ±2.96 vs 2.83, 50° Short ±3.91 vs 3.83 (display rounds to whole yards, so today this is invisible — but PRD acceptance item 8 says "to 0.01 before rounding"). Store 2 dp or pack the SD alongside.

### A7. State when switching days/pills — mostly correct, two nits
The pill model (user intent ∧ availability, `effPills`, `canvases/chipping.tsx:126-132`) is sound; day switches reset pills per PRD §5, open rows reset via `key={String(day)}` (`canvases/chipping.tsx:949`, `canvases/approach.tsx:935`), and the club filter now applies to Pitch/½/¾ rows (`passes`, `canvases/chipping.tsx:132` — PRD §7 Q3 is fixed in code but still "open" in the PRD). Nits: (1) `ZoomPad` zoom/pan survives day and pill switches, so after zooming into Dec 8 chips and tapping Nov 23 you're panned into an unrelated corner — reset zoom on day change (`canvases/chipping.tsx:389-416`); (2) with every pill off the card shows an empty flight, a header-only table and an empty trend with no "nothing selected" hint (`canvases/chipping.tsx:862-864`).

## (b) UX on a phone at 390 px

### B1. Trend charts are illegible — HIGH, the single biggest phone-UX problem
- Chip `TrendView` draws in a 1280 × 280 viewBox (`canvases/chipping.tsx:749`) rendered at `width 100%`; at 390 px that is a 0.30× scale, so its 14 px labels render at ~4.3 px.
- The approach card is worse: two 600 × 260 panels sit side by side in `Grid columns={2}` (`canvases/approach.tsx:745,938`), ~190 px each — visible in `screenshots/appr_after_nov26_all_on_light.png`, where "Carry"/"Offline" are unreadable specks.

Fix: a mobile-first viewBox (≈390 wide like the pattern lanes), stack the approach panels vertically at narrow widths, and size fonts for the rendered scale. This also touches PRD §7 Q4 (whether panel titles should exist at all).

### B2. The headline comparison is hidden behind horizontal scroll — HIGH
PRD §1 says the card exists to answer "is Full more accurate than Half", and the design puts 8i Half/Full `Off` in one column for that purpose — but at 390 px the visible columns end around `Club` (see `screenshots/appr_after_nov26_all_on_light.png`); `Off` and `L/R` are the 14th and 15th of 15 columns (`canvases/approach.tsx:677,681`), ~500 px off-screen. Either move `Off ± SD` and `L/R` directly after `Total`, or add a one-line per-group summary strip (carry · total · off) above the table so the at-a-glance answer never needs a scroll. There is also no affordance (fade/shadow) hinting that the table scrolls sideways.

### B3. Tap targets and scroll affordances — MEDIUM
Pills are 32 px tall (`CHIP_H`, `canvases/chipping.tsx:279`, `canvases/approach.tsx:267`), below the ~44 px comfortable touch size; with 8 px gaps mis-taps between date pills are easy. Consider 40–44 px height (or extra invisible hit padding). The date row hides its scrollbar by design; an edge fade would hint at more days. Chip table rows are 40 px (`canvases/chipping.tsx:102`) — fine; approach rows 44 px — fine.

### B4. What a golfer wants at a glance — MEDIUM
After a session the first questions are "how far, how tight, how many good ones". Today carry/total are at a glance (good); dispersion needs a row-tap per group (pattern lane) or an 8-column scroll (`Off`). The chip table answers "how far" and "roll ratio" but not "how tight sideways" (see C2). One compact line under the day pills — e.g. "58° S 11±1 · L 22±3 · P 50±5 yd" — would make the cards scannable in a glance on the range.

### B5. Accessibility at the same time — LOW
Stale SVG labels: the approach flight is `aria-label="Average 11 wood flights, down the line"` though it now draws 8i too, and in All-shots mode neither label says "every shot" (`canvases/approach.tsx:558`, `canvases/chipping.tsx:572`). The tables are div grids with `role="button"` rows — keyboard and `aria-expanded` work (good), but there are no table/columnheader semantics, so a screen reader reads bare numbers with no header association. Chevron contrast (`text.tertiary`) is decorative-only — fine since the whole row is the control.

## (c) Data and insight gaps

### C1. GSPro columns the chip card never surfaces — HIGH value for low effort
The chip exports carry `ClubSpeed`, `SmashFactor`, `BackSpin`, `VLA` (launch), `Decent`, `Path`, `FaceToTarget`, `AoA` per shot (`chip58/session_2026-12-08.csv` header), and Kevin's own notes keep reaching for exactly these ("low skid, launch 18°, back spin 1,236 rpm" — Dec 6 note, `canvases/chipping.tsx:963`). A smash or spin column (or a per-shot thin/fat flag derived from smash) would turn "which ones were thin?" from note-reading into a glance. The approach card already shows club/ball/smash/spin; the chip card shows none of them.

### C2. Chip table: no `n`, no lateral dispersion — HIGH value, low effort
The approach table has `n`; the chip table doesn't, so after drops and no-offline exclusions you can't tell a 6-shot mean from a 12-shot mean (`canvases/chipping.tsx:697` header list). There is also no `Off ± SD` column — left/right tightness, which the PRD calls a core question, is only visible by opening each pattern. Both fit: the chip table has 7 columns vs the approach card's 15.

### C3. Approach table: carry SD exists but isn't shown — MEDIUM
`csd` is packed in `DATA` and plotted as trend whiskers, but the table's Carry cell is a bare mean (`canvases/approach.tsx:722`). For gapping, carry spread *is* the number (PRD §7 Q5's pass criterion is a 15 yd carry band). Render Carry as mean ± SD like Total.

### C4. Path / face data for the fade-window question — MEDIUM
The notes hand-compute "path in the −2..+2 fade window: 9 of 17" per session (`canvases/approach.tsx:953-955`), and the transcribed CSVs carry `path_deg`/`ftp_deg` while GSPro has `Path`/`FaceToTarget`. A per-group "path n-in-window" or mean path ± SD column (GSPro + transcribed days only, absent otherwise per the never-fabricate rule) would put the swing-change metric Kevin is actually tracking on the card.

### C5. Cross-session comparison is carry-only — MEDIUM
The chip trend plots mean carry; nothing tracks dispersion over time (total SD, offline SD), roll ratio drift across GSPro days (same surface, so comparable under DATA-SPEC §2), or Half-vs-Full offline convergence — the question the approach card was built for. The approach trend already does mean ± SD; the chip trend could add an SD band, and both could add a small "Δ vs previous same-source session" on each table row in day view.

### C6. Drops and flags are invisible on the card — LOW
DATA-SPEC §4 requires recording every drop, and the packs do, but the card shows drops only as Notes prose. An `n=9 (1 dropped)` sub-label on the row, or a hollow marker for flagged survivors (e.g. Dec 6 11w shot 2, offline +25.6) in the pattern lane, would carry that through. `with_dropped` stats are specced as "kept available" but have no UI anywhere.

### C7. Notes don't follow the selected day — LOW
Both Notes sections render all ~10 paragraphs on every day (`canvases/chipping.tsx:954-967`). Day-keyed notes (show the selected day's paragraph first, rest collapsed) would make the section usable mid-practice.

## (d) Code health

### D1. ~70 % duplication between the canvases — HIGH maintenance cost
486 of ~670 substantive lines are byte-identical across the two files (`Chip`, `ZoomPad`, `RowChevron`, `patOf`/`avg`/`sampSd`/`cov2s`, the projection stack, `buildTrack`, `headAt`, both ellipse helpers, `shadeHex`/`inkOn`, the day-row scroll effect, the App pill plumbing). The pill fix had to be applied as two parallel edit sets (`tests/fix-pills/work/edits/chip/01-05` vs `edits/appr/01-07`) — exactly the failure mode duplication causes. If the canvas host can't import shared modules, generate both files from one template at pack time (`canvas/pack_gspro.py` already exists as the natural home).

### D2. Embedded data is ~148 KB across the two cards — MEDIUM
`chipping.tsx` line 7 (`DATA`, 18 KB) + line 10 (`SHOTS`, 79 KB); `approach.tsx` line 8 (51 KB). Most of it is per-shot flight `path` polylines (36 points, 1 dp) that the packer *derives* from physics anyway (DATA-SPEC §8). Options, best first: (1) solve the flight path at runtime from carry/peak (the port already exists per §8, and it kills the stale-DATA class of bug too); (2) quantize paths to integer deltas (~70 % smaller); (3) at minimum, drop the per-shot paths and reuse the group path scaled, as hops already do (`canvases/approach.tsx:196-201`).

### D3. 60 fps whole-app re-render during the flight animation — MEDIUM
`t` lives in `App` (`canvases/chipping.tsx:823,877-887`; `canvases/approach.tsx:814,870-880`), so every animation frame re-renders the pill rows, the table (including `patOf` per row), both trend charts and the Notes for up to ~8 s after every pill tap. Worse, `FlightView` rebuilds every track every frame (`buildTrack`/`buildShotTrack` inside render, `canvases/chipping.tsx:560-562`), and `maxT` builds the same tracks again (`canvases/chipping.tsx:865-875`). Move `t` into `FlightView`, memoize the built tracks on `[rows, allShots]`, and share them with the `maxT` computation. On a phone this is battery and jank, and it will get worse as days accumulate.

### D4. Dead code and dated structure — LOW
- `canvases/chipping.tsx:139-158`: a module-level camera (`CPOS/CTGT/CFOV/FWD/RIGHT/UP/FOC/proj/g3`) duplicating `CAM_CHIP` + `makeProj`; nothing reaches it (every caller shadows `g3` with `P.g3`).
- `canvases/chipping.tsx:12`: `CLUBS` is unused (the real list is `PILL_CLUBS`, line 117).
- `isGT` hardcodes day lists in both files (`canvases/chipping.tsx:31`, `canvases/approach.tsx:32`); the GT flag belongs on the group/day data, especially with the Nov 23 54° source still disputed (DATA-SPEC §9.4).
- `canvases/approach.tsx:800`: trend end-labels offset by a fixed ±8/12; the chip trend has real collision avoidance (`canvases/chipping.tsx:780-786`) — port it before two series land within 10 px.

### D5. Accessibility structure — LOW
Covered in B5: div-grid tables without table semantics; stale flight `aria-label`s. Positives worth keeping: real `<button>` pills with `aria-pressed`/`aria-disabled`, `data-chip`/`data-state` test hooks, keyboard row toggling with `aria-expanded`, and reserved bold-width labels so toggling never reflows the pill row.

## (e) Spec gaps and contradictions

- **E1. DESIGN-SPEC §3 pill spec is stale** (predates the pill fixes, as README-REVIEW warns): it specs unselected = tinted fill (`${color}1A`/`40`); the code renders unselected as transparent-hollow with a muted outline and disabled as dashed (`canvases/chipping.tsx:302-310,322`). PRD §5's last bullet has the same stale wording. Update both to the implemented three-state model — it is better than the spec (tinted fill read as "selected-ish" — the bug the fix removed).
- **E2. Approach column order contradiction.** DESIGN-SPEC §3 says "… Launch, Side rpm, Spin, Peak …"; the code renders "… Launch, Spin, Side rpm, Peak …" (`canvases/approach.tsx:681,728-729`). PRD §4.5 lists a third, shorter set (no Ball, Launch or Side rpm at all). Pick one; today the PRD describes a table that doesn't exist.
- **E3. Chip table headers lack the units the PRD specifies.** PRD §4.5: "Peak (ft) · Land (yd) · Total (yd …)"; code headers are bare `Peak/Land/Total` (`canvases/chipping.tsx:697`), units living only in a Notes paragraph. On a card whose Peak is in feet while everything else is yards, the header unit matters.
- **E4. DESIGN-SPEC §2 width-1/no-outline rule still unmet**, as §2 itself admits: flight tracers/swatches/trend lines are `LW = 2` (`canvases/chipping.tsx:100`, `canvases/approach.tsx:51`), the flight land marker keeps a `bg.base` (white-in-light) outline (`canvases/chipping.tsx:597-598`), trend dots are r 4. Needs Kevin's call on scope (pattern lane only vs everywhere) — flagged, not silently fixed, per the spec's own instruction.
- **E5. PRD §7 Q3 is answered by the code but open in the PRD**: `passes()` now applies club pills to Pitch/½/¾ (`canvases/chipping.tsx:131-132`); the PRD still describes the old bypass as an open bug. Close it.
- **E6. PRD §4.6 is stale**: "Five day ticks (Nov 20–26)" — both trends now span 8–9 days; the approach x-domain includes days that often have no series points.
- **E7. On-card Notes contradict each other about Nov 23 (chip)**: "GSPro Shot History, 54°…" followed two paragraphs later by "Nov 23 was recorded on GOLFTEC's simulator, not GSPro" (`canvases/chipping.tsx:958-959`) — the DATA-SPEC §9.4 source dispute leaked onto the card verbatim. Pending Kevin, the two paragraphs should at least agree with each other and with the GT tag (`isGT`, `canvases/chipping.tsx:31`).
- **E8. Fixture tolerance vs packed precision**: PRD acceptance demands 0.01 agreement "before rounding for display", but chip `SHOTS` are packed at 0.1 yd, making that unachievable for SDs (A6). Either relax the acceptance to "as displayed" or pack 2 dp.
- **E9. PRD §7 Q1 and Q2 remain open for Kevin** — Q1: Nov 20 54° ¾ sits under the Pitch pill (code maps `Q → P`, `canvases/chipping.tsx:119`, labelled "¾" in the row); Q2: Nov 19 totals (A3). Both behave as "today's behaviour" per the PRD; no change made or recommended until he answers.
- **E10. Nothing tests the canvas against the fixtures.** `verify.py` recomputes CSVs → fixtures; the pill harness checks pill/filter/flight-count behaviour but no numbers. The stale chip `DATA` (A1) sat in a *passing* repo. Add a check that extracts `DATA`/`SHOTS` from the canvases and asserts them against `chip_groups.json`/`expected.json` (the ~60-line script used for this review can seed it), and wire it next to `verify.py`.

---

*Also noted, no action needed: the per-day split tables, outlier drops and L/R counts in the canvases all match DATA-SPEC §3–§5 exactly (verified against the fixtures); the All view correctly picks the latest day per group and never pools; GT tags and never-merge rules are respected; the offline sign convention matches §5. The data layer is in good shape — the issues above are concentrated in the presentation layer and the stale precomputed copies.*
