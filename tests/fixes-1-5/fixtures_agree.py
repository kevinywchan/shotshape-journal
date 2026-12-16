# Table (drawn-shot) stats vs fixtures, and trend labels rendered before/after vs the table.
import json, re, statistics as st
ROOT = "/workspace/shotshape-journal-review"
W = "/workspace/shotshape-fixes/work"
def const(src, name):
    m = re.search(r"const " + name + r": [^=]+ = (\{.*\});\n", src)
    return json.loads(m.group(1))
avg = lambda xs: sum(xs) / len(xs) if xs else 0
sd = lambda xs: st.stdev(xs) if len(xs) > 1 else 0
TOL = 0.0100001
chipfx = {(g["day"], g["club"], g["swing"]): g for g in json.load(open(f"{ROOT}/docs/fixtures/chip_groups.json"))["groups"]}
apprfx = json.load(open(f"{ROOT}/docs/fixtures/expected.json"))["w11_card_groups"]
SW = {"S": "Short", "L": "Long", "H": "½", "Q": "¾", "P": "Pitch"}
raw = json.load(open(f"{W}/agree_raw.json"))
report = {}
for which, f in [("chip", "chipping"), ("appr", "approach")]:
    src = open(f"{W}/{which}.fixed.tsx").read()
    DATA = json.load(open(f"/workspace/shotshape-fixes/calc/{which}_after.json"))["DATA"]
    SHOTS = json.load(open(f"/workspace/shotshape-fixes/calc/{which}_after.json"))["SHOTS"] if which == "chip" else None
    rows = []
    for d, gs in DATA.items():
        for g in gs:
            shots = SHOTS[d].get(g["c"] + " " + g["s"], []) if which == "chip" else g["shots"]
            t = dict(n=len(shots), carry=avg([s["c"] for s in shots]), total=avg([s["t"] for s in shots]), tsd=sd([s["t"] for s in shots]),
                     csd=sd([s["c"] for s in shots]), ll=avg([s["o"] for s in shots]), osd=sd([s["o"] for s in shots]))
            fx = None
            if which == "chip":
                fx = chipfx.get((d, g["c"], SW[g["s"]]))
                exp = None if fx is None else dict(n=fx["n_drawn"], carry=fx["carry"], total=fx["total"], tsd=fx["total_sd"])
            else:
                m = [x for x in apprfx if x["day"] == d and x.get("club", "11w") == g["c"] and x["swing"] == ("Half" if g["s"] == "H" else "Full")]
                fx = m[0] if m else None
                exp = None if fx is None else dict(n=fx["n"], carry=fx["carry"], total=fx["total"], tsd=fx["total_sd"], csd=fx["carry_sd"], ll=fx["offline"], osd=fx["offline_sd"])
            diffs = {} if exp is None else {k: (round(t[k], 3), v) for k, v in exp.items() if abs(t[k] - v) > TOL}
            rows.append(dict(day=d, group=g["c"] + " " + g["s"], fixture=exp is not None, table={k: round(v, 3) for k, v in t.items()}, fixtureDiffs=diffs))
    report[which] = rows
    n_fx = sum(r["fixture"] for r in rows)
    bad = [r for r in rows if r["fixtureDiffs"]]
    print(f"{which}: {len(rows)} groups, {n_fx} with fixtures, {n_fx - len(bad)} match fixtures within 0.01, {len(bad)} differ")
    for r in bad:
        print("   ", r["day"], r["group"], r["fixtureDiffs"])
json.dump(report, open("fixtures_agree.json", "w"), indent=1, ensure_ascii=False)

# Trend labels (rendered DOM) vs table stats, before/after
for which in ["chip", "appr"]:
    rows = report[which]
    for variant in ["before", "after"]:
        labels = [x for t in raw[f"{which}_{variant}"]["trend"] for x in t["texts"]]
        panels = raw[f"{which}_{variant}"]["trend"]
        print(which, variant, "trend panels:", [(p["label"], [x for x in p["texts"] if re.search(r"\d\.\d$", x) and " " in x]) for p in panels])
