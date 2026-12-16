# shotshape — launchlog trajectory code on Kevin's wedge data

- `repo/js/` — read-only snapshot of kevinywchan/launchlog (tree 70e1c6d): `trajectory.js`, `shot-trajectory.js`,
  `training-parser.js` + tests. Git blob SHAs match GitHub exactly. `repo/package.json` is NOT from the repo (only lets Node load ESM).
- `runner/run.mjs` — parses each CSV with the app's own `parseShotsFromCSV`, runs `computeTrajectoryData` (what the app draws)
  and `simulateTrajectory` (same physics before rescale, used as a sanity check). No physics of our own.
- `runner/plot.py` — charts + `out/summary.csv` / `out/summary.md`.
- `./run.sh` — re-run all.

## Adding chip shots (no code changes)
1. Put the export on the box, e.g. `/workspace/gspro/gspro_2026-12-02_chips.csv` (any header layout the launchlog parser reads:
   ball speed, launch/VLA, back spin, side spin, carry, offline; peak height optional).
2. Add one entry to `runner/datasets.json` → `groups`: `id`, `title`, `source` (GOLFTEC|GSPro), `date`, `file`, `rows` [first,last],
   `drop` {row: reason}, optional `flag`, optional `measuredPeak` {column, unit}.
3. `./run.sh` → `out/<id>.png` + rows in the summary tables. One file per group; groups are never pooled.

## Down-the-line preview (fpv/)
`fpv/render.py` draws each group from behind the ball (golf-flight App.js camera: 8 m back, 1 m up, 65° fov, level down the line),
with a 9° telephoto inset from the same spot on the landing zone. Tracers = launchlog `app.sideViewPoints` + `app.topDownPoints`.
`./run.sh` renders a still for every group; set `FPV_ANIMATE="gspro_50_full chips_xyz"` for MP4s. Outputs in `fpv/out/`.
