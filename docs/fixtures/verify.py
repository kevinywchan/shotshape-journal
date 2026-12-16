"""Recompute every fixture from the raw CSVs and compare with expected.json / chip_groups.json.
Run: python3 docs/fixtures/verify.py   (from /workspace/shotshape). Exit 1 on any mismatch.
Rules implemented here are the ones in DATA-SPEC.md; keep the two in sync."""
import csv, json, os, sys, statistics as st
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = os.path.join(ROOT, "chip58")
HERE = os.path.dirname(os.path.abspath(__file__))
TOL = 0.01
fails = []

def num(v):
    v = (v or "").strip()
    return None if v in ("", "--", "?") else float(v)

def robust_z(xs):
    m = st.median(xs); mad = st.median([abs(x - m) for x in xs]) * 1.4826
    return [abs(x - m) / mad if mad > 0 else 0.0 for x in xs]

def apply_rule(shots):
    """robust z > 3.5 on carry OR total, only when n >= 6. Returns (kept, dropped_rows)."""
    if len(shots) < 6: return shots, []
    zc = robust_z([s["c"] for s in shots]); zt = robust_z([s["t"] for s in shots])
    drop = [s["row"] for s, a, b in zip(shots, zc, zt) if a > 3.5 or b > 3.5]
    return [s for s in shots if s["row"] not in drop], drop

def load_gspro(fn):
    out = []
    for i, r in enumerate(csv.DictReader(open(os.path.join(C, fn))), 1):
        out.append(dict(row=i, club=r["Club"], c=float(r["Carry"]), t=float(r["TotalDistance"]), o=num(r["Offline"])))
    return out

def load_tx(fn):
    out = []
    for r in csv.DictReader(open(os.path.join(C, fn))):
        out.append(dict(row=int(r["shot"]), club=r.get("club"), c=num(r["carry_yd"]), t=num(r["total_yd"]), o=num(r["offline_yd"])))
    return out

def pick(rows, ids): ids = list(ids); return [r for r in rows if r["row"] in ids]

def check(label, got, exp):
    if exp is None: return
    if abs(got - exp) > TOL + 1e-9: fails.append(f"{label}: got {got:.4f}, expected {exp}")

def group_stats(shots):
    kept, drop = apply_rule(shots)
    drawn = [s for s in kept if s["o"] is not None]       # no offline -> excluded from every mean
    c = [s["c"] for s in drawn]; t = [s["t"] for s in drawn]  # t = RECORDED total, never carry+roll
    return dict(dropped=drop, no_offline=[s["row"] for s in kept if s["o"] is None], n_drawn=len(drawn),
                carry=st.mean(c), total=st.mean(t), total_sd=st.stdev(t) if len(t) > 1 else 0.0)

# ---- chip groups (all days) ----
G = json.load(open(os.path.join(HERE, "chip_groups.json")))
for g in G["groups"]:
    rows = load_tx(g["file"]) if g["format"] == "transcribed" else load_gspro(g["file"])
    s = group_stats(pick(rows, g["rows"]))
    lab = f'{g["day"]} {g["club"]} {g["swing"]}'
    if s["dropped"] != g["dropped"]: fails.append(f"{lab}: dropped {s['dropped']} != {g['dropped']}")
    if s["n_drawn"] != g["n_drawn"]: fails.append(f"{lab}: n {s['n_drawn']} != {g['n_drawn']}")
    for k in ("carry", "total", "total_sd"): check(f"{lab} {k}", s[k], g[k])

# ---- headline cases ----
E = json.load(open(os.path.join(HERE, "expected.json")))
for case in E["cases"]:
    if case["id"].startswith("chip_"):
        s = group_stats(pick(load_tx(case["file"].split("/", 1)[1]), case["rows"]))
        check(case["id"] + " carry", s["carry"], case["expected"]["carry"])
        check(case["id"] + " total", s["total"], case["expected"]["total_recorded"])
        check(case["id"] + " total_sd", s["total_sd"], case["expected"]["total_sd"])
        if s["n_drawn"] != case["n_drawn"]: fails.append(f'{case["id"]}: n {s["n_drawn"]} != {case["n_drawn"]}')
    elif case["id"] == "w11_upper_half_carry":
        for d in case["days"]:
            cs = sorted(r["c"] for r in load_gspro(d["file"].split("/", 1)[1]) if r["club"] in ("H3", "FW3"))
            top = cs[len(cs) - len(cs) // 2:]
            if len(cs) != d["n_all"] or len(top) != d["n_top"]: fails.append(f'upper half {d["day"]}: n {len(cs)}/{len(top)}')
            for k, v in (("mean", st.mean(top)), ("sd", st.stdev(top)), ("min", min(top)), ("max", max(top))):
                check(f'upper half {d["day"]} {k}', v, d[k])

# ---- Approach card groups (11w and 8i) ----
W = {"nov20": "session_2026-11-20_weakgrip.csv", "nov22": "session_2026-11-22.csv", "nov24": "session_2026-11-24.csv",
     "nov27": "session_2026-11-27.csv", "dec6": "session_2026-12-06.csv"}
for g in E["w11_card_groups"]:
    if g["day"] == "nov23":
        shots = load_tx("session_2026-11-23_11w_golftec.csv")
    elif g["day"] == "nov26":
        if g.get("club") == "8i":
            shots = pick(load_tx("session_2026-11-26_8i_golftec.csv"), g["rows"])
        else:
            shots = pick(load_tx("session_2026-11-26_11w_golftec.csv"), g["rows"])
    elif g["day"] == "nov30":
        shots = pick(load_tx("session_2026-11-30_8i_golftec.csv"), g["rows"])
    else:
        shots = pick(load_gspro(W[g["day"]]), g["rows"])
        assert all(s["club"] in ("H3", "FW3") for s in shots), g
    kept, drop = apply_rule(shots)
    lab = f'{g.get("club", "11w")} {g["day"]} {g["swing"]}'
    if drop != g["dropped"]: fails.append(f"{lab}: dropped {drop} != {g['dropped']}")
    c = [s["c"] for s in kept]; t = [s["t"] for s in kept]; o = [s["o"] for s in kept]
    if len(kept) != g["n"]: fails.append(f"{lab}: n {len(kept)} != {g['n']}")
    for k, v in (("carry", st.mean(c)), ("carry_sd", st.stdev(c)), ("total", st.mean(t)), ("total_sd", st.stdev(t)),
                 ("offline", st.mean(o)), ("offline_sd", st.stdev(o))):
        check(f"{lab} {k}", v, g[k])
    if sum(x < 0 for x in o) != g["L"] or sum(x > 0 for x in o) != g["R"]: fails.append(f"{lab}: L/R mismatch")

print("FAIL\n  " + "\n  ".join(fails) if fails else "all fixtures pass")
sys.exit(1 if fails else 0)
