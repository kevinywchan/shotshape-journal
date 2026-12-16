# Shot journal review snapshot (read-only)

This is a read-only snapshot of Kevin's golf shot journal, the **Chipping and Pitching** and **Approach** cards. It is here so a coding agent can review it and suggest improvements. Nothing in this repo is deployed anywhere. Please don't treat edits here as changes to the live cards.

## What's what

| Path | Contents |
|---|---|
| `canvases/chipping.tsx` | Current source of the **Chipping and Pitching** card (canvas b83371f5-53ef-47fc-808f-1ab881cfefde), including the pill fixes. |
| `canvases/approach.tsx` | Current source of the **Approach** card (canvas 35e2bd68-97d1-41a6-95a0-d6ce2e69aad4), including the pill fixes. |
| `docs/PRD.md`, `docs/DATA-SPEC.md`, `docs/DESIGN-SPEC.md` | Product, data and design specs. The handoff docs were written before the pill fixes, so they still describe the old pill behaviour. |
| `docs/fixtures/` | `verify.py`, `expected.json`, `chip_groups.json` and a README. These check the computed numbers against the session CSVs. |
| `chip58/` | Chipping/pitching session CSVs, session notes, `clubs.json`, `analyze.py`. Some approach sessions (11w, 8i) are also copied here with `_golftec` names. |
| `approach/` | Approach session CSVs (Nov 26 11w, Nov 26 8i, Nov 30 8i) and their notes. The OCR crop images (about 247 MB) were left out. |
| `tests/fix-pills/work/` | Test harness from the pill-fix work. `build.sh` bundles a canvas with esbuild and a test stand-in for `grok/canvas` (`grok-canvas.tsx`). `suite.mjs`, `baseline.mjs`, `shots.mjs`, `lib.mjs` and `dbg*.mjs` drive headless Chrome through puppeteer-core. Also included: before/after sources (`*.orig.tsx`, `*.fixed.tsx`) and the edit patches in `edits/`. Some scripts use absolute paths from the original machine (e.g. `/workspace/...`), so adjust them before running. |
| `screenshots/` | Six "after" screenshots from the pill fixes at 390 px, light and dark: chip Nov 20 all on (light/dark), chip Dec 8 disabled (light), approach Nov 26 all on (light/dark), approach Dec 6 disabled (dark). |
| `README.md` | The original shotshape README. It covers the separate launchlog trajectory tooling, not the cards. |

## Tech notes

- The canvases are single-file React pages. They import from `"grok/canvas"` (`Page`, `Section`, `Text`, `useGrokTheme`, ...) and are rendered by the Cursor canvas host.
- They are mobile-first at 390 px portrait and support light and dark themes through `useGrokTheme()`.
- Data is embedded in each canvas as constants (`DATA`, `SHOTS`, `HUE`).
- Pills: date, club (chip card: 58°, 54°, 50°, PW; Approach card: 11w, 8i), mode (Averages / All shots), and swing (Short, Long, Pitch / Half, Full).

## GSPro club codes

| Code | Club |
|---|---|
| LW | 58° |
| H3 | 11w |
| DR | driver |
| W3 | 3-wood |
| I8 | 8-iron |

## Check the data

From the repo root:

```
python3 docs/fixtures/verify.py
```

Expected output: `all fixtures pass`
