# DATA-SPEC: shot cards

Rules for turning session CSVs into card numbers. **Never fabricate a number.** If a value isn't in a file, it's absent (`None`), not estimated. Modelled values (bounce, flight shape, finish lateral) are labelled as modelled.
Test harness: `fixtures/verify.py` implements §4–§6 in about 100 lines of Python; port it, don't reinvent it.

## 1. Inputs
### 1a. GSPro machine export (`Carry,TotalDistance,…`)
Columns used: `Club`, `Carry` (yd), `TotalDistance` (yd, **recorded finish**), `Offline` (yd, + = right, − = left), `HLA` (°, launch direction), `VLA` (launch °), `BackSpin` (rpm), `Decent` (descent °, sic), `PeakHeight` (treated as **feet**; the export doesn't state the unit, and yards would be implausible: an 11w at 77 or a 15 yd chip at 7.4), `ClubSpeed` (mph), `SmashFactor`, `BallSpeed`.
Ignore: `rawSpinAxis` (capped at ±6, so curve is read from `Offline`), `DistanceToPin`, `rawCarryGame/LM`, the zeroed club-data columns. No timestamps; **row order is shot order** (row = 1-based data row, header excluded).

### 1b. Transcribed photo CSV (`shot,[club,group,]score,ball_mph,…`)
Hand-transcribed from Shot History photos (GOLFTEC, and Nov 19). Integer-rounded per cell. Columns: `carry_yd`, `roll_yd`, `total_yd` (**recorded**), `offline_yd`, `side_deg`, `height_yd` (→ peak ft = ×3), `descent_deg`, `club_mph`, `smash`, `back_spin`, `uncertain` (free text). Empty, `--` or `?` = missing. `12L`/`12R` → −12 / +12.
Because of per-cell rounding, `total_yd` ≠ `carry_yd + roll_yd` by 1 on some rows (listed in §9). **Use `total_yd`.**

### 1c. Session inventory (`/workspace/shotshape/chip58/`)
| Day | File | Source | Clubs (export label → card) |
|---|---|---|---|
| Nov 19 | `session_2026-11-19.csv`, `_gw50.csv`, `_pw.csv` | transcribed; card note says "sim session" (simulator not named in the files) | 58°, 50°, PW (one file each) |
| Nov 20 | `session_2026-11-20_weakgrip.csv` | GSPro, default range, weak-grip drill, not a baseline | LW→58°, SW→54°, H3→11w (rows 52–65), DR ignored |
| Nov 22 | `session_2026-11-22.csv` | GSPro, default range | LW→58° (1–31), H3→11w (32–53), DR ignored |
| Nov 23 | `session_2026-11-23_54_photo.csv` | transcribed; **source label conflicts, see §9** (card tags it GT) | 54° |
| Nov 23 | `session_2026-11-23_11w_golftec.csv` | GOLFTEC, transcribed | screen says "9 WOOD" → 11w |
| Nov 24 | `session_2026-11-24.csv` (same bytes as `/workspace/shotshape/session_2026-11-24.csv`) | GSPro, default range | LW→58° (1–31), H3→11w (32–45), I6 (46–50) not carded |
| Nov 26 | `session_2026-11-26_8i_golftec.csv` (same data as `/workspace/shotshape/approach/session_2026-11-26_8i.csv`) | GOLFTEC Practice, transcribed from two Shot History photos | screen says "8 IRON" → 8i; shots 1–11 Full, 12–17 Half |
| Nov 26 | `session_2026-11-26_11w_golftec.csv` (same data as `/workspace/shotshape/approach/session_2026-11-26_11w.csv`) | GOLFTEC Practice 11/26/2026 11:27 AM, transcribed from two far Shot History photos (rows 1–12 and 2–14 + AVG) | screen says "9 WOOD" → 11w; 14 shots, one Full group. An earlier write of the approach CSV was a Nov 23 duplicate and was replaced; see the NOTE. |
| Nov 30 | `session_2026-11-30_8i_golftec.csv` (same data as `/workspace/shotshape/approach/session_2026-11-30_8i.csv`) | GOLFTEC Practice 11/30/2026 11:36 AM, transcribed from two Shot History photos (rows 1–13 and 5–17 + AVG) | screen says "8 IRON" → 8i; shots 1–12 Full, 13–17 Half; last five were meant to fly 100 with roll to 120. Not a duplicate of Nov 26 (unique MD5; EXIF DateTimeOriginal 2026-11-30 11:36 America/Edmonton). |

**Club mapping:** `LW`→58°, `SW`→54°, `H3` or `FW3`→11w, GOLFTEC "9 WOOD"→11w, GOLFTEC "8 IRON"→8i, gw50 file→50°, pw file→PW. `DR`, `I6` aren't carded.

## 2. Separation (hard rules)
- One group = one club × one swing × **one day × one source**. Never pool across days, sources or simulators.
- **Never merge GOLFTEC and GSPro.** GOLFTEC reads short against GSPro. GOLFTEC rows get the `GT` tag.
- "All" view = for each club × swing, the group from the **latest day that has it**. It's a picker, not an aggregate.
- Roll is surface-dependent (Nov 19 sim green vs GSPro default range); treat roll and ratio as not comparable across sources.

## 3. Swing groups
Codes: `S` Short, `L` Long, `P` Pitch, `H` ½ (chip) / Half (11w and 8i), `Q` ¾, `F` Full (11w and 8i). Each Approach group also stores `c`: `"11w"` or `"8i"` (club identity). The `club` field on a group is club speed in mph, not identity.
- **Short chip:** hands stop inside the right leg. **Long chip:** hands stop just outside it. **Pitch:** the next, longer swing.
- Splits are explicit row lists, never re-derived at render time:

| Day | Group | Rows | Split basis |
|---|---|---|---|
| Nov 19 | 58° S / L | 9–15 / 1,2,16–25 (rows 3–8 excluded by intent: long attempts, not Short swings) | Kevin's intent (`clubs.json`) |
| Nov 19 | 50° S / L | 1–5 / 6–13 | intent |
| Nov 19 | PW S / L | 1–4 / 6–11 (row 5 excluded by intent) | intent |
| Nov 20 | 58° S / L | 1–10,15,17 / 11–14,16,18–20 | inferred from carry |
| Nov 20 | 54° S / L / P / Q | 21–26,29,31 / 27,28,30,32 / 33–39 / 40–51 | inferred; P = former ½ set (carry ≈33) |
| Nov 20 | 11w H / F | 52–59 / 60–65 | inferred from description |
| Nov 22 | 58° S / L / P | 1–10 / 11–21 / 22–31 | inferred from carry (contiguous blocks) |
| Nov 22 | 11w H / F | 32–40 / 41–53 | inferred from description |
| Nov 23 | 54° S / L / P | 1–10 / 11–19 / 20–30 | Kevin (row 20 stays in P though it carried 19) |
| Nov 23 | 11w F | 1–25 | one group (club–carry corr 0.87, continuum). Re-checked 2026-11-26 against Kevin’s “half ~140–150, ending right”: no clean split (largest interior gap at the 150-yd edge is 6 yd, 152→158; a forced 130–155 window is n=8, carry 143.00 ± 5.83, offline −3.62, L=5 R=2, not right-biased). Stays one Full group. |
| Nov 24 | 58° S / L / P | 1–10 / 11–20 / 21–31 | **shot order** (10/10/10 ladder; 11 pitches) |
| Nov 24 | 11w F | 32–45 | one group |
| Nov 26 | 8i F / H | 1–11 / 12–17 | carry split is clean (Full 133–166, Half 97–116). Kevin first read "first 11–13 probably full"; the carries put the cut after 11. Half target 100–120 carry; mean 105.5 is inside it, shots 14–15 carried 99 and 97. |
| Nov 26 | 11w H / F | 2,3,4,5,6,7,10,12,14 / 1,8,9,11,13 | Kevin: Half = club speed under 84 mph, Full = 84 and up. Half n=9, nothing dropped (max z 1.50). Full n=5, rule skipped. Shots 10 and 12 are thin strikes, kept in Half. |
| Nov 30 | 8i F / H | 1–12 / 13–17 | Kevin: last 5 were meant to fly 100 with roll to 120, same Half/Full split as Nov 26. Full n=12, nothing dropped (max z 2.70). Half n=5, rule skipped. |
| Nov 27 | 58° S / L / P | 1–10 / 11–20 / 21–29 | **shot order** (10/10/9). Long rows 13, 15, 20 carry 15–17 (Short range) but stay in Long. Pitch row 21 (carry 35) dropped by the rule (z 3.63). |
| Nov 27 | 11w H / F | 30,31,32,33,34,38 / 35,36,37,39–44 (file rows) | Kevin's rule: Half = club speed under 84 mph. Rows 34 and 38 are 82.7 and 83.3 mph, row 35 is 84.2. Half n=6, Full n=9, nothing dropped. |
| Dec 2 | 58° S / L / P | 2–10 / 11–20 / 21–30 | shot order + clean carry gaps (S 9–14, L 18–26, P 46–59). Row 1 is a single I8 shot (not on any card). Nothing dropped. |
| Dec 6 | 58° S / L / P | 1–10 / 11–20 / 21–28 | shot order (10/10/8). Long row 16 (carry 12.0, total z 3.63) and Pitch row 28 (low skid, total z 4.99) dropped. |
| Dec 6 | 11w H | 51–60 | all 10 shots under 84 mph, so Half only (no Full). Rows 53 (carry 28.6, z 5.57) and 55 (carry 60.3, z 3.61 / total 4.04) dropped; row 52 (carry 81, offline +25.6) survived and is flagged. |
| Dec 8 | 58° S / L | 1–10 / 11–22 | shot order; no pitches this day (Pitch pill off). Short row 1 (carry 14.7 vs 10.3–12.3) dropped, z 6.46. Row 11 carries 16.2 and stays in Long. |

- **Shot-order splits beat clusters.** On Nov 24, rows 9 and 10 (carry 22.65 / 21.87, total 33.62 / 32.66) look like Longs but stay in Short. They aren't rule outliers (total z 2.02 / 1.72). Note it, don't move them.
- "Excluded by intent" (rows not hit with that swing) is a **split decision made by Kevin**, recorded in config with a reason. It is not an outlier drop.

## 4. Outlier rule (the only drop mechanism)
```
robust_z(x) = |x − median| / (1.4826 · MAD)        MAD = median |x − median|;  if MAD = 0 → z = 0
drop a shot if robust_z(carry) > 3.5 OR robust_z(total) > 3.5
apply only when the group has n ≥ 6 (before drops); one pass, no iteration
```
- Below 6 shots the rule isn't applied: whole-yard data collapses MAD and would flag normal shots.
- **Never hand-drop.** A mishit that survives the rule stays in and is **flagged** in Notes (e.g. Nov 23 11w shots 2, 9, 25; Nov 24 11w rows 32 and 37; Nov 26 8i Full shot 7 offline +24 / carry 133 and Half shot 15 offline −18 survived, z well under 3.5; Nov 26 11w shots 10 and 4 are short/low-spin survivors, z 0.90 and 0.94; Nov 30 8i Full nothing dropped (shot 1 carry 113, z 1.59, stays in); Half n=5 so the rule did not run, and shots 15 and 16 (carry 119 and 92) stay in).
- Record every drop with the row, which field tripped, and its z, and keep `with_dropped` stats available.
- Drops today: Nov 19 50° L row 10, PW L row 9 · Nov 22 11w H row 39 (total z 5.54), F rows 41 (carry z 3.62), 49 (carry z 4.28) · Nov 23 54° S row 1 (5.40), P row 20 (3.60) · Nov 23 11w rows 6 (5.78), 7 (3.84) · Nov 24 58° P row 28 (total z 5.01).

## 5. Drawn shots and means
- **Drawn set** = shots kept after §4 **that have an `Offline` value**. A shot with no offline can't be placed on the pattern, so it's excluded from **every** statistic (carry, total, SD, ovals, ratio), not just the plot. Example: Nov 19 58° Short row 14 → n = 6, not 7.
- Every number on the card (table, open pattern, flight Averages track, ovals, trend) is computed **live from the drawn set**. No second precomputed copy (§9.1).
- `carry = mean(Carry)`, `total = mean(recorded total)`, `roll = total − carry`, `Ratio = 1 : roll/carry` (1 dp).
- SDs are sample SDs (n − 1). Table "±" = SD of total (chip) or of total and of land offline (Approach Off column is land mean ± land SD, so 8i Half and Full can be compared in that column).
- Approach `L/R` = count of land offline < 0 / offline > 0 (0 counts as neither).
- **Offline sign is not flipped without evidence.** DATA-SPEC already uses + = right, − = left. The Nov 26 8i GOLFTEC session on the same machine has side spin and offline the same sign on 12 of 16 nonzero pairs, and Kevin’s feel that those 8i halves were biased right agreed with Half offline +8.67 (L=1 R=4). The Nov 23 11w GOLFTEC session has the same-sign pairing on 19 of 24 (side_deg vs offline 16 of 22). Early shots in that session are mostly negative and later shots mostly positive; that is a mid-session change, not a flipped axis. The real Nov 26 11w GOLFTEC session went left (AVG and mean offline −15, L=11 R=3); signs were left as photographed. Nov 20 GSPro weak-grip 11w still went right under this rule (Half +7.82 L=3 R=5; Full +11.14 L=0 R=6), which fits “needs a really weak grip to go left.”
- Club speed, smash, spin, peak and descent are group means of the same drawn set.

## 6. Finish point
- **Finish distance = recorded total** (`TotalDistance` / `total_yd`), **never carry + roll**.
- Finish lateral (`sl`) is **modelled**: `sl = offline + roll · sin(side)`, where side = `HLA` (GSPro) or `side_deg` (transcribed), falling back to `asin(offline/carry)`. Label it modelled in Notes. Neither source exports a final lateral.

## 7. Ovals
2σ sample-covariance ellipse over the drawn shots:
```
cxx, cyy, cxy = sample covariances (n − 1) of (down, side)
λ1,2 = tr/2 ± sqrt(tr²/4 − det)
a = 2·sqrt(λ1), b = 2·sqrt(λ2), angle = atan2(cxy, λ1 − cyy)   (0° or 90° if cxy ≈ 0)
```
- Land oval: (carry, offline). Finish oval: (total, sl). n < 2 → no oval.

## 8. Modelled flight and bounce (visual only, no numbers come out of this)
- Flight shape: launchlog `trajectory.js` physics port (drag CD 0.22, lift from spin), solved for v0 to hit mean carry, then **height scaled to the measured mean peak**. Downsampled to 36 points.
- Bounce: from the landing speed/descent, restitution normal 0.30, tangential 0.70, up to 2 hops, hop apex < 0.03 yd stops. If the hop distance exceeds the measured roll, the hops are scaled down to fit. The rest of the roll is drawn as an ease-out slide to the recorded finish.
- All shots mode: chip shots carry their own hops. 11w shots reuse the group's hops scaled by shot roll / group roll.
- Reference: `fpv/compose_card_v27.py` lines 17–54 (`fly`, `path_to`, `bounce`).

## 9. Code-vs-spec contradictions found (2026-11-26)
1. **Two data paths.** The table and patterns use drawn-shot means (`patOf(SHOTS)`), but the **flight Averages tracks, the flight ovals and the trend read the precomputed `DATA`**. Today:
   - Nov 19 58° S flight = 10.14 / 16.57 (7 shots, including row 14 with no offline) vs table 10.33 / 16.67.
   - Nov 23 54° L flight finish = 28.11 (carry + roll) vs table 27.78.
   - 11w Nov 23 DATA total 151.04 vs shots 151.09.

   Fix: a single derivation from the drawn shots.
2. **Nov 19 totals use carry + roll.** The canvas `SHOTS` for every Nov 19 group were built as carry + roll, so 58° S is 16.67, not the recorded 16.50 (row 13: 10 + 7 = 17, recorded 16). Same for 50° S (21.40 vs 21.20), 50° L (39.71 vs 39.43), PW S (24.25 vs 24.50) and PW L (44.60 vs 45.00). `fixtures/chip_groups.json` uses recorded totals and carries `canvas_now_total` for comparison.
3. **The Nov 23 54° NOTE says "card totals use mean(carry)+mean(roll)… 28.11"**, which contradicts §6. The table now shows 27.78, but the note text and DATA are stale.
4. **Nov 23 54° source.** The NOTE file and the card Notes say "GSPro Shot History photos" *and* "recorded on GOLFTEC's simulator". The card tags it GT. Kevin to confirm.
5. **`canvas/export.py` builds two synthetic days (`exA`, `exB`) from random noise** (`rng.normal`). They aren't on the live card, but **never port that block**: it fabricates data. `export.py` is also stale (it labels the 54° set ½; the card shows Pitch).
6. **`runner/datasets.json` has a different outlier rule** (modified z on smash and on carry per ball-mph, MAD floors) **and allows manual drops**. That's the older launchlog trajectory runner, not these cards. §4 governs the cards.
7. Pitch/½/¾ rows bypass the club filter in `show()` (PRD open question 3).
8. 11w upper-half carry (fixtures) pools Half and Full and ignores §4. It's an analysis stat, not a card stat.

## 10. Suggested data model (immutable, ADT-shaped)
```
Source   = GSPro | GOLFTEC | Transcribed(sim: Option[String])
Swing    = Short | Long | Pitch | Half | ThreeQuarter | Full
Club     = W58 | W54 | W50 | PW | Wood11
Shot(row: Int, carry: Yd, total: Yd, offline: Option[Yd], side: Option[Deg], peakFt: Option[Ft], clubMph: Option[..], ...)
Session(day: LocalDate, source: Source, file: Path, notes: List[String])
GroupDef(session, club, swing, rows: List[Int], splitBasis: Intent | Inferred | ShotOrder, excludedByIntent: Map[Int, Reason])
Drop(row, field: Carry | Total, z: Double)
GroupStats(def, kept: List[Shot], dropped: List[Drop], drawn: List[Shot], flags: List[(Int, String)])  // all stats derived from drawn
```
Persist the raw shots and the `GroupDef`s; derive everything else. No `null` overloading; `offline` is optional.


## Addendum 2026-12-09: Nov 27, Dec 2, Dec 6, Dec 8 GSPro exports
- Files: `chip58/session_2026-11-27.csv`, `session_2026-12-02.csv`, `session_2026-12-06.csv`, `session_2026-12-08.csv` (full exports; club codes LW = 58°, H3 = 11w, DR = driver, W3 = 3-wood, I8 = 8-iron, confirmed by Kevin). DR, W3 and the single I8 shot are saved in the files only and never put on a card. The Nov 24 export in the same zip is byte-identical to `session_2026-11-24.csv`.
- Packing script: `canvas/pack_gspro.py` (reproduces the Nov 24 chip groups and shots exactly with HI=40; new days use HI=80 so long carries solve without the 40 m/s cap, which leaves older long-carry group paths with a straight final segment).
- Shot totals in the new chip shots are the recorded TotalDistance (older days differ by 0.01 on some rows).
- Shot numbers in canvas notes: chip = file row; Approach = 11w shot number within the day.
