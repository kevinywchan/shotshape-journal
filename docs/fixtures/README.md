# Fixtures
- `expected.json`: the headline cases (Nov 19 58° Short, Nov 23 54° Long, 11w upper-half carry per day) and all Approach card groups (6 11w groups plus Nov 26 8i Half and Full, and Nov 30 8i Half and Full). Each has `expected` (what the written rules give) and, where it differs, `canvas_now` (what the live card shows on 2026-11-26).
- `chip_groups.json`: all 32 chip-card groups recomputed from CSV: rows, drops, no-offline exclusions, n, carry, recorded total, total SD.
- `verify.py`: recomputes everything from `/workspace/shotshape/chip58/*.csv` and asserts to 0.01. Run `python3 docs/fixtures/verify.py` from `/workspace/shotshape`. It passes today against the CSVs, and it has been checked to fail on a wrong value.

Port the checks into the app's test suite. The app passes when its derived numbers equal these fixtures. Where `canvas_now` differs, the canvas is wrong or the rule is still open (see DATA-SPEC §9).

Nov 26 8i GOLFTEC transcription lives at `chip58/session_2026-11-26_8i_golftec.csv` (same bytes as `approach/session_2026-11-26_8i.csv`) so `load_tx` can read it.

The 11w photos first re-uploaded on 2026-11-26 14:31 America/Edmonton were the Nov 23 GOLFTEC session (byte-identical). The real Nov 26 11w session (Practice 11/26/2026 11:27 AM, 14 shots) lives at `chip58/session_2026-11-26_11w_golftec.csv` (same bytes as `approach/session_2026-11-26_11w.csv`) and is two fixture groups: Half (club speed under 84 mph, n=9) and Full (84 mph and up, n=5).

Nov 30 8i GOLFTEC transcription lives at `chip58/session_2026-11-30_8i_golftec.csv` (same bytes as `approach/session_2026-11-30_8i.csv`). Two fixture groups: Full (shots 1–12, n=12, nothing dropped) and Half (shots 13–17, n=5, rule skipped). Photos are unique (MD5 + EXIF DateTimeOriginal 2026-11-30).


Dec 2026 GSPro additions (copied to `chip58/` as `session_2026-11-27.csv`, `session_2026-12-02.csv`, `session_2026-12-06.csv`, `session_2026-12-08.csv`; full exports, DR/W3/I8 rows kept in the files and used nowhere). `chip_groups.json` gained 11 58° (LW) groups (Nov 27 S/L/P, Dec 2 S/L/P, Dec 6 S/L/P, Dec 8 S/L). `expected.json` `w11_card_groups` gained Nov 27 11w Half (n=6) and Full (n=9) and Dec 6 11w Half (n=8 drawn of 10, rows 53 and 55 dropped; no Full). The Nov 24 export is byte-identical (MD5 4934384c…) to `session_2026-11-24.csv`, so it was not re-added.
