"""Kevin chip sessions, multi-club. Reads clubs.json (one entry per club: csv, loft, explicit shot groups) and writes
stats_<session>.json = {session, clubs: {id: {label, loft, levels: {group: stats}, dropped, consistency, cross_check}}}.
Outlier rule (per group with n >= MIN_N_FOR_DROP, unless listed in no_drop): robust z = |x - median| / (1.4826 * MAD) > 3.5 on carry OR total -> dropped.
(Below 6 shots the MAD of whole-yard data collapses to ~0.5 yd and the rule would flag ordinary shots, so it is not applied.)
Each group also carries `with_dropped` stats (all shots) so a drop is never hidden.
2-means clustering on ball speed + carry + club speed is printed only as a cross-check.  Usage: ../.venv/bin/python analyze.py [clubs.json]"""
import sys, os, csv, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "clubs.json")))
NUM = ["ball_mph", "launch_deg", "back_spin", "side_spin", "side_deg", "offline_yd", "carry_yd", "roll_yd", "total_yd",
       "flight_s", "descent_deg", "height_yd", "club_mph", "smash", "path_deg", "ftp_deg"]
STAT_KEYS = ["carry_yd", "roll_yd", "total_yd", "launch_deg", "back_spin", "side_spin", "ball_mph", "club_mph", "smash", "descent_deg", "offline_yd", "side_deg", "flight_s", "path_deg"]
def f(v):
    v = (v or "").strip()
    if v in ("", "--", "?"): return np.nan
    s = v.upper()
    if s.endswith("L"): return -float(s[:-1])
    if s.endswith("R"): return float(s[:-1])
    return float(v)
MIN_N_FOR_DROP = 6
def fm(d, f="{:.1f}"): return "—" if d is None else f.format(d)
def ms(v): v = v[np.isfinite(v)]; return dict(n=int(len(v)), mean=float(v.mean()) if len(v) else None, sd=float(v.std(ddof=1)) if len(v) > 1 else None)
def robust_z(v):
    m = np.nanmedian(v); mad = np.nanmedian(np.abs(v - m)) * 1.4826
    return np.abs(v - m) / mad if mad > 0 else np.zeros_like(v)
def load(fn):
    rows = []
    for r in csv.DictReader(open(fn)):
        d = {k: f(r.get(k)) for k in NUM}; d["shot"] = int(r["shot"]); d["uncertain"] = r.get("uncertain", ""); rows.append(d)
    rows.sort(key=lambda d: d["shot"]); return np.array([d["shot"] for d in rows]), {k: np.array([d[k] for d in rows]) for k in NUM}, {d["shot"]: d["uncertain"] for d in rows if d["uncertain"]}
def stats(A, keep, shots):
    start = A["carry_yd"] * np.tan(np.radians(A["side_deg"])); curve = A["offline_yd"] - start
    S = {k: ms(A[k][keep]) for k in STAT_KEYS}
    S["peak_ft"] = ms(A["height_yd"][keep] * 3); S["roll_per_carry"] = ms((A["roll_yd"] / A["carry_yd"])[keep])
    S["start_yd"] = ms(start[keep]); S["curve_yd"] = ms(curve[keep]); S["shots"] = [int(s) for s in shots[keep]]
    S["ratio_of_means"] = S["roll_yd"]["mean"] / S["carry_yd"]["mean"]
    S["pts"] = [dict(shot=int(s), carry=float(c), roll=float(r), offline=float(o), side=float(sd)) for s, c, r, o, sd in
                zip(shots[keep], A["carry_yd"][keep], A["roll_yd"][keep], A["offline_yd"][keep], A["side_deg"][keep])]
    return S
OUT = dict(session=CFG["session"], clubs={})
for C in CFG["clubs"]:
    shots, A, unc = load(os.path.join(HERE, C["csv"]))
    print(f"\n===== {C['label']} ({C['csv']}) =====")
    bad = [int(s) for s, c, r, t in zip(shots, A["carry_yd"], A["roll_yd"], A["total_yd"]) if np.isfinite([c, r, t]).all() and abs(c + r - t) > 1.0]
    r1 = [int(s) for s, c, r, t in zip(shots, A["carry_yd"], A["roll_yd"], A["total_yd"]) if np.isfinite([c, r, t]).all() and 0 < abs(c + r - t) <= 1.0]
    print("carry+roll vs total off >1 yd:", bad or "none", "| off by 1 (whole-yard rounding):", r1 or "none", "| uncertain:", unc or "none")
    # cross-check clustering
    feat = [k for k in ("ball_mph", "carry_yd", "club_mph") if np.isfinite(A[k]).sum() >= len(shots) - 2]
    X = np.stack([A[k] for k in feat], 1); ok = np.isfinite(X).all(1); Z = (X[ok] - X[ok].mean(0)) / X[ok].std(0)
    c = np.array([Z[Z[:, 0].argmin()], Z[Z[:, 0].argmax()]])
    for _ in range(100):
        lab = np.argmin(((Z[:, None, :] - c[None]) ** 2).sum(2), 1); c = np.array([Z[lab == k].mean(0) if (lab == k).any() else c[k] for k in (0, 1)])
    cl = {int(s): int(l) + 1 for s, l in zip(shots[ok], lab)}
    print("CROSS-CHECK 2-means (1 = low, 2 = high):", cl)
    club = dict(label=C["label"], loft=C["loft"], csv=C["csv"], consistency_fail=bad, rounding_1yd=r1, uncertain=unc, cross_check=cl, levels={}, dropped={}, robust_z={})
    for g, members in C["groups"].items():
        idx = np.isin(shots, members)
        zc, zt = np.full(len(shots), np.nan), np.full(len(shots), np.nan)
        zc[idx] = robust_z(A["carry_yd"][idx]); zt[idx] = robust_z(A["total_yd"][idx])
        drop = [] if (g in C.get("no_drop", []) or idx.sum() < MIN_N_FOR_DROP) else [int(s) for s in shots[idx & ((zc > 3.5) | (zt > 3.5))]]
        club["robust_z"][g] = {int(s): [round(float(a), 2), round(float(b), 2)] for s, a, b in zip(shots[idx], zc[idx], zt[idx])}
        keep = idx & ~np.isin(shots, drop)
        S = stats(A, keep, shots); S["name"] = C["names"][g]
        if drop: S["with_dropped"] = {k: v for k, v in stats(A, idx, shots).items() if k != "pts"}
        club["levels"][g] = S; club["dropped"][g] = drop
        q = lambda k, f="{:.1f}": f"{fm(S[k]['mean'], f)}±{fm(S[k]['sd'], f)}"
        print(f"{g:7s} n {len(S['shots']):2d} dropped {drop or '-'}  carry {q('carry_yd')}  roll {q('roll_yd')}  total {q('total_yd')}  1:{S['ratio_of_means']:.2f}  "
              f"launch {q('launch_deg')}  spin {q('back_spin', '{:.0f}')}  ball {q('ball_mph')}  club {q('club_mph')}  peak {q('peak_ft')}ft  desc {q('descent_deg')}  "
              f"off {q('offline_yd', '{:.2f}')}  start {q('start_yd', '{:.2f}')}  curve {q('curve_yd', '{:.2f}')}")
        if drop:
            W = S["with_dropped"]; print(f"        incl. dropped: carry {fm(W['carry_yd']['mean'])}±{fm(W['carry_yd']['sd'])} roll {fm(W['roll_yd']['mean'])}±{fm(W['roll_yd']['sd'])} total {fm(W['total_yd']['mean'])}±{fm(W['total_yd']['sd'])} 1:{W['ratio_of_means']:.2f} launch {fm(W['launch_deg']['mean'])} spin {fm(W['back_spin']['mean'],'{:.0f}')} ball {fm(W['ball_mph']['mean'])} peak {fm(W['peak_ft']['mean'])} desc {fm(W['descent_deg']['mean'])}; robust z (carry, total): " +
                  ", ".join(f"#{s} {club['robust_z'][g][s]}" for s in drop))
    OUT["clubs"][C["id"]] = club
fn = os.path.join(HERE, f"stats_{CFG['session']}.json"); json.dump(OUT, open(fn, "w"), indent=1); print("\n->", fn)
