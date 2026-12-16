# Review: Chipping & Pitching and Approach shot-journal cards

Review-only analysis of `canvases/chipping.tsx` and `canvases/approach.tsx` against `docs/PRD.md`, `docs/DATA-SPEC.md`, `docs/DESIGN-SPEC.md`, the session CSVs, and the fixtures. No card code was changed. Swing/technique coaching is out of scope here.

## Test results

| Check | Result |
|---|---|
| `python3 docs/fixtures/verify.py` | `all fixtures pass` (exit 0) |
| Pill harness, chip card (`node suite.mjs chip fixed`, light + dark) | **11,520 checks, 0 failures** |
| Pill harness, approach card (`node suite.mjs appr fixed`, light + dark) | **6,564 checks, 0 failures** |

Harness notes: `tests/fix-pills/work/chip.fixed.tsx` and `appr.fixed.tsx` are byte-identical to `canvases/chipping.tsx` and `canvases/approach.tsx`, so the suite ran against the live source (built with `build.sh chip.fixed.tsx chip_fixed` / `build.sh appr.fixed.tsx appr_fixed` after `npm install`). No path adjustments were needed for `build.sh`, `suite.mjs` or `lib.mjs` (relative paths; `/usr/bin/google-chrome` exists here). `baseline.mjs` / `dbg*.mjs` keep absolute paths from the original machine and were not needed.

I also ran an independent data cross-check (recomputing group stats from the embedded shots and comparing against the embedded precomputed `DATA` and against `docs/fixtures/chip_groups.json`); its findings are folded into A1–A3 below.

---

## Ranked findings (impact vs effort)

### Priority 1 — bugs and correctness (a)

**A1. The two data paths of DATA-SPEC §9.1 are still live; 9 groups disagree on screen.**
The table and open patterns compute live from the embedded shots (`patOf`, `canvases/chipping.tsx:92`, `canvases/approach.tsx:95`), but the flight Averages tracks and ovals read the precomputed `DATA` (`canvases/chipping.tsx:583–584, 560–562`; `canvases/approach.tsx:547–549, 566–568`), and both trends read `DATA` too (`canvases/chipping.tsx:760`; `canvases/approach.tsx:750–751`). Recomputing from the embedded shots shows the divergence is real today:

- chip card, 8 groups differ: Nov 19 58° S flight/trend carry 10.14 / total 16.57 vs table 10.33 / 16.67; Nov 23 54° L flight finish 28.11 vs table 27.78; all six Nov 19 groups carry a stale SD (e.g. 58° L 2.83 vs 2.96); Nov 20 54° ¾ total off by 0.02.
- approach card, 1 group differs: Nov 23 11w F total 151.04 vs 151.09.

This violates PRD §8 ("every mean, SD, oval and ratio … comes from the same drawn-shot set"). Fix: one derivation from the drawn shots (compute group stats, ovals and trend values from `SHOTS`/`g.shots` at module init) and delete the per-group stat fields from `DATA`. Overlaps with D2. **Impact: high (numbers on screen disagree with each other). Effort: medium.**

**A2. Nov 19 card totals still use carry + roll; the card fails its own acceptance criterion against the fixtures.**
The embedded Nov 19 `SHOTS` have `t = carry + roll` instead of the recorded total (DATA-SPEC §9.2). Cross-checking the table numbers against `docs/fixtures/chip_groups.json` shows 6 Nov 19 groups out of tolerance, e.g. 58° Short total 16.67 vs fixture 16.50 (±0.52 vs 0.55), 50° Long 39.71 vs 39.43, PW Long 44.60 vs 45.00. PRD §8 requires the card to match `chip_groups.json` to 0.01; it currently doesn't for Nov 19. PRD §7 Q2 is the open question — but the fixtures and the acceptance criterion already encode "recorded totals", so either regenerate the Nov 19 shots or get Q2 formally answered and change the fixtures. **Impact: high (acceptance criterion failing). Effort: low once Q2 is decided.**

**A3. NaN track coordinates for zero-roll shots on the Approach card (All shots mode).**
`buildTrack` divides by the roll length: `ux = vx / len` (`canvases/approach.tsx:172`; same formula `canvases/chipping.tsx:201`). Seven approach shots have carry == total and offline == finish lateral, so `len == 0` → `ux`/`uz` are NaN and every hop and roll point of the track is NaN (verified by simulation): Nov 23 11w F shots 17 and 19, Nov 26 11w H shots 1 and 6, Nov 26 11w F shots 1, 2 and 5. Selecting Nov 23 or Nov 26 with All shots produces polylines whose later points are `NaN`, so those shots' roll segments and head markers render broken/missing. No chip shot currently triggers it, but the chip card shares the formula. Fix: guard `len === 0` (skip hops/roll; land == finish). **Impact: medium (visible glitch on 2 days). Effort: trivial.**

**A4. Trend lines join GSPro and GOLFTEC sessions as if comparable, with no GT marking.**
DATA-SPEC §2: never merge GOLFTEC and GSPro; GT rows get a tag; roll/ratio not comparable across sources. The tables honour this, but both trends draw one continuous line per club × swing across all days regardless of source (`canvases/chipping.tsx:787–810`; `canvases/approach.tsx:779–801`): e.g. 54° series connect Nov 20 GSPro to Nov 23 GOLFTEC; 8i/11w series connect GSPro and GOLFTEC days. The spec doesn't explicitly address the trend, but the drawn line implies exactly the comparison the spec forbids. Suggest: break the line at source changes or mark GT days (hollow dot / "GT" tick), and say so in Notes. **Impact: medium (misleading read). Effort: low.**

**A5. `verify.py` skips the §5 drawn-set rule for Approach groups.**
The chip section excludes shots with no offline from every statistic (`docs/fixtures/verify.py:46`), but the approach section computes carry/total/offline over `kept` without that filter and would crash (`st.mean` over a `None`) if a GOLFTEC row ever lacked `offline_yd` (`docs/fixtures/verify.py:94–102`). It passes today only because every approach row has an offline. Latent harness bug + a DATA-SPEC §5 vs harness mismatch. **Impact: low today, medium for future sessions. Effort: trivial.**

**A6. Smaller correctness notes.**
- Approach flight `aria-label` is stale: "Average 11 wood flights, down the line" though 8i is drawn too (`canvases/approach.tsx:558`); also both labels still say "Average…" in All shots mode (`canvases/chipping.tsx:572`).
- Approach table column order deviates from DESIGN-SPEC §3: code renders Launch · Spin · Side rpm (`canvases/approach.tsx:681`), spec says Launch · Side rpm · Spin. Pick one, fix the other.
- Day/pill state transitions verified clean: day switch resets pills to that day's availability and remounts the table so open patterns collapse (`canvases/chipping.tsx:949`, `canvases/approach.tsx:935` via `key={String(day)}`); the 16,000+ harness checks above exercised exactly this and found nothing. Zoom state intentionally survives day switches; worth a deliberate decision whether it should reset.

### Priority 2 — phone UX at 390 px (b)

**B1. The Trend charts are illegible at 390 px.**
The chip trend is one SVG with a 1280-unit viewBox (`canvases/chipping.tsx:749`) rendered at ~358 CSS px, so its 14 px axis and series labels (`canvases/chipping.tsx:792, 795, 808–809`) render at ~3.9 px — confirmed by `screenshots/chip_after_nov20_all_on_light.png`, where the trend text is unreadable. The approach card is worse: two 600-unit panels side by side in `Grid columns={2}` (`canvases/approach.tsx:938, 745`), ~175 px each, so 12–14 px text renders at ~4 px. Fix: stack the approach panels vertically at narrow widths, and either shrink the trend viewBox (e.g. 390–420 units wide) or scale fonts by viewBox/width so labels land at ≥11 CSS px. **Impact: high (a whole section is decorative on the target device). Effort: low–medium.**

**B2. The flight view swallows page scrolling.**
`ZoomPad` sets `touchAction: "none"` unconditionally (`canvases/chipping.tsx:509`; `canvases/approach.tsx:497`). The flight sits near the top of the card at ~390×207 px; a thumb swipe that starts on it pans/zooms nothing (zoom is 1×) and the page doesn't scroll. Use `touchAction: view.z > 1 ? "none" : "pan-y"` so vertical swipes scroll the page until the user actually pinches. **Impact: high (everyday scroll friction). Effort: trivial.**

**B3. No at-a-glance summary; the headline numbers live below an animation.**
Opening the card shows pills + a ~4–6 s flight animation; the numbers a golfer wants first (per group: carry/total ± SD, n) need a scroll to the table, and every pill tap replays the animation before the eye settles (`canvases/chipping.tsx:938–947`). Suggest a compact summary strip above the flight (one line per visible group: "58° Short 10→17 ±1, n 10"), or make the table the first section on mobile. Related: honour `prefers-reduced-motion` by jumping to the finished frame. **Impact: high for the "review a session at a glance" goal. Effort: medium.**

**B4. The chip table hides group size and lateral bias.**
Chip columns are chevron · Club · Swing · Peak · Land · Total · Ratio (`canvases/chipping.tsx:697`); unlike the approach card there is no `n` and nothing lateral (no Off/L-R), although every GSPro chip shot has `Offline`. You can't tell a 6-shot group from a 12-shot group, or a leftward drift, without opening the pattern. `n` fits as a narrow column (or stacked under Swing); offline mean ± SD could live in the expanded lane header instead of a column if width is tight. **Impact: medium–high. Effort: low.**

**B5. Smaller 390 px notes.**
- Pills are 32 px tall (`canvases/chipping.tsx:279`), under the ~44 px comfortable tap size; the 8 px gaps mostly compensate, but bumping to 36–40 px tall costs little.
- Approach trend labels can collide: only a fixed ±8/12 px nudge separates them (`canvases/approach.tsx:800`), while the chip trend has real collision avoidance (`canvases/chipping.tsx:784`). Port the chip logic over.
- In-table date tags in All are 10 px (`canvases/chipping.tsx:732`) — small but acceptable; fine to leave.

### Priority 3 — data and insight gaps (c)

**C1. The GOLFTEC CSVs carry per-shot `score`, `path_deg`, `ftp_deg` and `flight_s` that no card surfaces.**
See `approach/session_2026-11-26_8i.csv` header. The Notes already hand-quote "path in the −2 to +2 fade window: 9 of 17" (Nov 30) — that number is computed offline and pasted as text. Surfacing a per-group "in-window x/n" count (and/or mean path ± SD) as a table column or lane annotation would put the data he's actually tracking on the card, without coaching. GOLFTEC `score` (65, 74, …) is a free quality metric per shot — mean/best score per group is one more column or a Notes line. **Impact: medium–high. Effort: low (data already transcribed).**

**C2. The trend is filtered by the currently selected day's pills, hiding history.**
`show` uses the live effective pills (`canvases/chipping.tsx:861`; `canvases/approach.tsx:750`), and the default day is the newest. On Dec 8 (chip default) only 58° S/L exist, so the trend shows just those two series and silently drops all 54°/50°/PW history; on Nov 30 (approach) the 11w series vanish. A golfer asking "how is my 54° trending" has to know to tap All first. Options: drive the trend from club pills only (ignore the day), or add a "all groups" toggle on the trend. The specs don't define this interaction — worth adding to the PRD when decided. **Impact: medium. Effort: low.**

**C3. Dropped shots are invisible except as Notes prose.**
DATA-SPEC §4 requires every drop recorded with row/field/z, and `with_dropped` stats kept, but the card shows kept shots only. Ghosting dropped shots in the open pattern (hollow grey marker + row number) in All-shots mode would show *why* a group's numbers look the way they do, at near-zero reading cost. **Impact: medium. Effort: medium (the dropped shots aren't in the embedded data today — needs regeneration).**

**C4. No session-over-session deltas, and chip trend is carry-only.**
The approach trend has Carry and Offline ±1 SD panels; the chip trend is mean carry only — no SD whiskers, no Total or Ratio view, nothing about dispersion trending tighter or looser. Even simpler: a small delta in the table against the previous session of the same group ("22 ±2, prev 21 ±3"). Staleness is also hidden: in All, the 50°/PW rows are from Nov 19 and only a tiny date tag says so; an "N days ago" hint would help plan practice. **Impact: medium. Effort: medium.**

### Priority 4 — code health (d)

**D1. ~75 % of the component code is duplicated between the two canvases, and it has already drifted.**
716 of the chip card's 960 non-data lines are byte-identical to lines in the approach card (`Chip`, `ZoomPad`, `patOf`/`cov2s`, the projection and track builders, `RowChevron`, `Swatch`, the day-row autoscroll, the RAF loop). The pill fix had to be applied twice; drift is visible (trend label collision logic exists only in the chip card, `hopsForShot` only in approach, `markStroke` land marker only in chip). Since canvases must stay single-file, generate both from one template + per-card config (there is precedent in the repo: `tests/fix-pills/work/build_edits.py` and `chip58`'s pack scripts), or at least keep a shared source of truth and a diff check. **Impact: high for maintenance. Effort: medium.**

**D2. The embedded data dwarfs the code and bakes in the second data path.**
`chipping.tsx` is 143 KB, of which 97 KB is two lines (line 7 `DATA` 18 KB, line 10 `SHOTS` 79 KB); `approach.tsx` line 8 `DATA` is 52 KB. Most of the bulk is precomputed 36-point flight paths (`p`/`path`) and hop arrays per shot *and* per group. DATA-SPEC §8's flight model is deterministic from (carry, peak, spin); computing paths at module init would cut the files by well over half, and deriving group stats from shots at init (A1) removes the duplicated per-group stat fields entirely. Smaller files also load and publish faster on the canvas host. **Impact: medium–high. Effort: medium (port the §8 solver into the canvas, verify against current paths).**

**D3. The animation re-renders the whole page and rebuilds every track ~60 times a second.**
`setT` lives in `App`, so every RAF tick re-renders the full tree — table (with `patOf` per row), trend, notes — for the entire 4–6 s animation (`canvases/chipping.tsx:877–887`; `canvases/approach.tsx:870–880`). Inside `FlightView`, `makeProj` + `buildTrack`/`buildShotTrack` run on every render for every track (`canvases/chipping.tsx:554–562`; `canvases/approach.tsx:547–549`) — in All-shots/All-days that is ~30+ tracks × ~70 points rebuilt per frame; `maxT` builds them all once more (`canvases/chipping.tsx:865–875`; `canvases/approach.tsx:857–867`). Memoize tracks on `[rows, allShots, day]`, move `t` into a child that only re-renders the SVG, or reveal the polylines with CSS `stroke-dashoffset` animation and drop per-frame state entirely. **Impact: medium–high on a phone (jank + battery). Effort: medium.**

**D4. Accessibility gaps.**
- No `prefers-reduced-motion` handling; the flight always animates and replays on every pill tap.
- Stale/incomplete SVG labels (A6); charts expose no values to AT (the table mostly covers it — fine if the table stays the canonical surface).
- The tables are div grids: rows have `role="button"`, `aria-expanded` and keyboard handlers (good — `canvases/chipping.tsx:716–721`), but there are no `table`/`row`/`columnheader` semantics, so a screen reader can't associate a cell with its header. Consider `role="table"` etc. on the grid divs.
- Disabled pills drop `aria-pressed` entirely (`canvases/chipping.tsx:319`): state becomes invisible to AT; keep `aria-pressed` and add `aria-disabled` (already present).
- Colour pairs (58° red vs 54° teal etc.) are supplemented by dash patterns — good; keep that rule when adding series.

**D5. DESIGN-SPEC §2's "not yet compliant" list is still not compliant.**
`LW = 2` tracers/swatches/trend lines (`canvases/chipping.tsx:100`; `canvases/approach.tsx:51`), flight land marker r 4.5 with a 1.2 px `markStroke` (= white in light theme, `canvases/chipping.tsx:597`), finish marker r 5.5 with a 2 px stroke (`canvases/chipping.tsx:598`; `canvases/approach.tsx:582`), trend dots r 4 (`canvases/chipping.tsx:808`; `canvases/approach.tsx:799`). The spec explicitly asks to bring these to width 1 / no outline **or get Kevin's call** — still pending; the pattern lanes themselves comply.

### Priority 5 — spec gaps and contradictions (e)

(PRD §7 Q1 — the Nov 20 54° ¾ group under the Pitch pill — and Q2 — Nov 19 recorded totals — are Kevin's open questions; both are reflected above as A2 and the `swingCat` mapping at `canvases/chipping.tsx:119`, not treated as bugs.)

- **E1. The pill specs predate the pill fixes.** DESIGN-SPEC §3 says unselected = tinted fill (`${color}1A`/`40`) + coloured border; the code's unselected pill is transparent with a muted outline, and *disabled* (dashed outline, non-interactive) is a third state the specs don't have (`canvases/chipping.tsx:299–312`). PRD §4.2 "on a day that only has one club, that club starts on and the other starts off" is now "the other is disabled". The README acknowledges the docs are stale — fold the fixed semantics (on / off / disabled, layout-stable check reservation) back into DESIGN-SPEC/PRD so the next port doesn't resurrect the old behaviour.
- **E2. PRD §7 Q3 is answered in code but open in the specs.** Pitch/½/¾ rows now respect the club filter (`canvases/chipping.tsx:131–132`); PRD §7.3 and DATA-SPEC §9.7 still describe the old bypass. Mark it resolved.
- **E3. PRD §4.5 vs DESIGN-SPEC §3 approach column sets disagree.** PRD omits Ball (mph), Launch and Side rpm, which DESIGN-SPEC and the code include; and the code's Spin/Side-rpm order matches neither spec exactly (A6). Reconcile the three.
- **E4. PRD §4.6 "Five day ticks (Nov 20–26)"** is stale: both trends now span 8–9 days (`canvases/chipping.tsx:29`, `canvases/approach.tsx:29`).
- **E5. PRD §7 Q4 ("no titles") is still unresolved in code:** page titles, Stats/Trend/Notes headings and the approach panel titles "Carry"/"Offline" all render (`canvases/approach.tsx:771, 933–942`; `canvases/chipping.tsx:949–952`).
- **E6. DATA-SPEC's header overclaims the harness.** It says `verify.py` "implements §4–§6", but the approach section skips the §5 offline/drawn-set rule (A5). Either fix the harness or scope the claim.
- **E7. DESIGN-SPEC §4 lane height ambiguity** (150 viewBox units ≈ 135–140 CSS px at 390) is still flagged "ask Kevin" and still undecided; the code renders proportional height.
- **E8. PRD §8 acceptance checklist is currently unverifiable as written** for the Nov 19 rows (A2) and the §9.1 single-derivation item (A1) — i.e. two checklist boxes cannot be ticked today.

---

## Top 10 improvements, priority order

1. **Single data derivation from the drawn shots (A1)** — 9 groups show different numbers in flight/trend vs table today; this is the spec's own #1 contradiction.
2. **Make the Trend sections readable at 390 px (B1)** — an entire section renders ~4 px text on the target device (screenshot-confirmed).
3. **Guard zero-length roll in `buildTrack` (A3)** — seven real shots produce NaN track geometry on Nov 23/26 All-shots; one-line fix.
4. **Let the page scroll over the flight view when unzoomed (B2)** — `touchAction:"none"` traps every swipe that starts on the hero element; one-line fix.
5. **Stop rebuilding tracks and re-rendering the page per animation frame (D3)** — memoize tracks and isolate `t`; the biggest phone-feel win per line changed.
6. **Resolve Nov 19 recorded totals (A2 / PRD §7 Q2)** — the card currently fails its acceptance criterion against the fixtures; decision needed, then a small data regen.
7. **Break or mark GOLFTEC days in the trends (A4)** — the connected line implies the exact GSPro↔GOLFTEC comparison DATA-SPEC forbids.
8. **Add `n` (and lateral info) to the chip table (B4)** — group size and bias are invisible without opening patterns; the approach card already proves the pattern.
9. **Surface GOLFTEC `score` and path-in-window on the approach card (C1)** — already-transcribed data that the Notes quote as prose; cheap new insight.
10. **Generate both canvases from one template (D1)** — 716/960 duplicated lines and visible drift; every future fix currently costs double.

Also recommended but below the cut: at-a-glance summary strip (B3), trend-vs-day-pill decoupling (C2), ghosting dropped shots (C3), shrinking the embedded data via runtime flight solving (D2), the spec refresh batch (E1–E8), and the `verify.py` approach-section fix (A5).
