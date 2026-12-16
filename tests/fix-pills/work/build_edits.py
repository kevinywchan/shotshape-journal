import json, os, re, sys
page = sys.argv[1]            # chip | appr
src = open(f"{page}.orig.tsx").read()
newchip = open("newchip.txt").read()
edits = []   # (old, new)

def between(a, b, incl_start=True, incl_end=False):
    i = src.index(a); assert src.count(a) == 1, a
    j = src.index(b, i) ; 
    return src[i:j + (len(b) if incl_end else 0)]

# 1. Chip component
old = between("function Chip(", "\nconst ZMIN = 1;")
edits.append((old, newchip.rstrip("\n") + "\n"))

if page == "chip":
    helper_anchor = 'function key(g: Grp): string { return g.c + " " + swingName(g.s); }'
    helpers = helper_anchor + '''

// Pill model. A pill is on only if the user left it on AND the selected day (or All) has data for it.
type SwCat = "S" | "L" | "P";
type Pills = { clubs: Record<string, boolean>; swings: Record<SwCat, boolean> };
const PILL_CLUBS = ["58°", "54°", "50°", "PW"];
const PILL_SWINGS: { cat: SwCat; label: string }[] = [{ cat: "S", label: "Short" }, { cat: "L", label: "Long" }, { cat: "P", label: "Pitch" }];
function swingCat(s: string): SwCat { return s === "S" ? "S" : s === "L" ? "L" : "P"; }
function rowsOf(day: ViewKey): Grp[] { return day === "all" ? ALL_ROWS : DATA[day]; }
function pillsFor(day: ViewKey): Pills {
  const src = rowsOf(day);
  const clubs: Record<string, boolean> = {};
  for (const c of PILL_CLUBS) clubs[c] = src.some((g) => g.c === c);
  return { clubs, swings: { S: src.some((g) => swingCat(g.s) === "S"), L: src.some((g) => swingCat(g.s) === "L"), P: src.some((g) => swingCat(g.s) === "P") } };
}
function effPills(p: Pills, a: Pills): Pills {
  const clubs: Record<string, boolean> = {};
  for (const c of PILL_CLUBS) clubs[c] = !!p.clubs[c] && !!a.clubs[c];
  return { clubs, swings: { S: p.swings.S && a.swings.S, L: p.swings.L && a.swings.L, P: p.swings.P && a.swings.P } };
}
// The one filter: a group is shown only when its club pill AND its swing pill are on (Pitch, ½ and ¾ included).
function passes(g: Grp, p: Pills): boolean { return !!p.clubs[g.c] && !!p.swings[swingCat(g.s)]; }'''
    assert src.count(helper_anchor) == 1
    edits.append((helper_anchor, helpers))

    old = between('  const [day, setDay] = useState<ViewKey>("dec8");', "  useEffect(() => {\n    let raf = 0;")
    new = '''  const [day, setDay] = useState<ViewKey>("dec8");
  const [pills, setPills] = useState<Pills>(() => pillsFor("dec8"));
  const [flight, setFlight] = useState<FlightMode>("avg");
  const [run, setRun] = useState(0);
  const allShots = flight === "all";
  const [t, setT] = useState(0);
  const dayRowRef = useRef<HTMLDivElement | null>(null);

  const avail = useMemo(() => pillsFor(day), [day]);
  const eff = useMemo(() => effPills(pills, avail), [pills, avail]);

  const selectDay = (d: ViewKey) => {
    if (d === day) return;
    setDay(d);
    setPills(pillsFor(d));
  };
  const toggleClub = (c: string) => {
    if (!avail.clubs[c]) return;
    setPills((p) => ({ ...p, clubs: { ...p.clubs, [c]: !p.clubs[c] } }));
    setRun((n) => n + 1);
  };
  const toggleSwing = (s: SwCat) => {
    if (!avail.swings[s]) return;
    setPills((p) => ({ ...p, swings: { ...p.swings, [s]: !p.swings[s] } }));
    setRun((n) => n + 1);
  };

  useEffect(() => {
    const row = dayRowRef.current;
    if (!row) return;
    const el = row.querySelector('[aria-pressed="true"]') as HTMLElement | null;
    if (!el) return;
    const rowRect = row.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const left = elRect.left - rowRect.left + row.scrollLeft;
    const right = left + el.offsetWidth;
    const viewLeft = row.scrollLeft;
    const viewRight = viewLeft + row.clientWidth;
    const pad = 8;
    if (left < viewLeft + pad) row.scrollTo({ left: Math.max(0, left - pad), behavior: "smooth" });
    else if (right > viewRight - pad) row.scrollTo({ left: right - row.clientWidth + pad, behavior: "smooth" });
  }, [day]);

  const show = (g: Grp): boolean => passes(g, eff);
  const rows = useMemo(() => {
    return rowsOf(day).filter((g) => passes(g, eff)).sort((a, b) => a.total - b.total);
  }, [day, eff]);
  const maxT = useMemo(() => {
    const vis = rowsOf(day).filter((g) => passes(g, eff));
    if (vis.length === 0) return 0;
    const extras = allShots ? vis.flatMap((g) => shotsFor(g, day)) : [];
    const P = makeProj(camFor(vis, extras));
    if (allShots) {
      if (extras.length === 0) return 0;
      return Math.max(...extras.map((sh) => buildShotTrack(sh, P).end));
    }
    return Math.max(...vis.map((g) => buildTrack(g, P).end));
  }, [day, eff, allShots]);

'''
    edits.append((old, new))

    old = between('<Chip label="58°"', '\n            </div>\n\n          </div>')
    new = '''{PILL_CLUBS.map((c) => (
                <Chip key={c} label={c} color={HUE[c][0]} selected={eff.clubs[c]} disabled={!avail.clubs[c]} onClick={() => toggleClub(c)} />
              ))}'''
    edits.append((old, new))
    old = between('<Chip label="Short"', '          </div>\n        </div>\n      </Section>\n      <Section>\n        <PatternTable')
    new = '''{PILL_SWINGS.map((o) => (
              <Chip key={o.cat} label={o.label} selected={eff.swings[o.cat]} disabled={!avail.swings[o.cat]} replay onClick={() => toggleSwing(o.cat)} />
            ))}
'''
    edits.append((old, new))
else:
    anchor = 'function swingName(s: string): string { return s === "H" ? "Half" : "Full"; }'
    helpers = anchor + '''

// Pill model. A pill is on only if the user left it on AND the selected day (or All) has data for it.
type SwCat = "H" | "F";
type Pills = { clubs: Record<string, boolean>; swings: Record<SwCat, boolean> };
const PILL_CLUBS = ["11w", "8i"];
const PILL_SWINGS: { cat: SwCat; label: string }[] = [{ cat: "H", label: "Half" }, { cat: "F", label: "Full" }];
function swingCat(s: string): SwCat { return s === "H" ? "H" : "F"; }
function rowsOf(day: ViewKey): Grp[] { return day === "all" ? ALL_ROWS : DATA[day]; }
function pillsFor(day: ViewKey): Pills {
  const src = rowsOf(day);
  const clubs: Record<string, boolean> = {};
  for (const c of PILL_CLUBS) clubs[c] = src.some((g) => g.c === c);
  return { clubs, swings: { H: src.some((g) => swingCat(g.s) === "H"), F: src.some((g) => swingCat(g.s) === "F") } };
}
function effPills(p: Pills, a: Pills): Pills {
  const clubs: Record<string, boolean> = {};
  for (const c of PILL_CLUBS) clubs[c] = !!p.clubs[c] && !!a.clubs[c];
  return { clubs, swings: { H: p.swings.H && a.swings.H, F: p.swings.F && a.swings.F } };
}
// The one filter: a group is shown only when its club pill AND its swing pill are on.
function passes(g: Grp, p: Pills): boolean { return !!p.clubs[g.c] && !!p.swings[swingCat(g.s)]; }'''
    assert src.count(anchor) == 1
    edits.append((anchor, helpers))

    old = between('  const [day, setDay] = useState<ViewKey>("dec6");', "  useEffect(() => {\n    let raf = 0;")
    new = '''  const [day, setDay] = useState<ViewKey>("dec6");
  const [pills, setPills] = useState<Pills>(() => pillsFor("dec6"));
  const [flight, setFlight] = useState<FlightMode>("avg");
  const [run, setRun] = useState(0);
  const allShots = flight === "all";
  const [t, setT] = useState(0);
  const dayRowRef = useRef<HTMLDivElement | null>(null);

  const avail = useMemo(() => pillsFor(day), [day]);
  const eff = useMemo(() => effPills(pills, avail), [pills, avail]);

  const selectDay = (d: ViewKey) => {
    if (d === day) return;
    setDay(d);
    setPills(pillsFor(d));
  };
  const toggleClub = (c: string) => {
    if (!avail.clubs[c]) return;
    setPills((p) => ({ ...p, clubs: { ...p.clubs, [c]: !p.clubs[c] } }));
    setRun((n) => n + 1);
  };
  const toggleSwing = (s: SwCat) => {
    if (!avail.swings[s]) return;
    setPills((p) => ({ ...p, swings: { ...p.swings, [s]: !p.swings[s] } }));
    setRun((n) => n + 1);
  };

  useEffect(() => {
    const row = dayRowRef.current;
    if (!row) return;
    const el = row.querySelector('[aria-pressed="true"]') as HTMLElement | null;
    if (!el) return;
    const rowRect = row.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const left = elRect.left - rowRect.left + row.scrollLeft;
    const right = left + el.offsetWidth;
    const viewLeft = row.scrollLeft;
    const viewRight = viewLeft + row.clientWidth;
    const pad = 8;
    if (left < viewLeft + pad) row.scrollTo({ left: Math.max(0, left - pad), behavior: "smooth" });
    else if (right > viewRight - pad) row.scrollTo({ left: right - row.clientWidth + pad, behavior: "smooth" });
  }, [day]);

  const show = (g: Grp): boolean => passes(g, eff);
  const rows = useMemo(() => {
    const clubOrd = (c: string) => CLUBS.indexOf(c as (typeof CLUBS)[number]);
    const swingOrd = (s: string) => (isHalf(s) ? 0 : 1);
    return rowsOf(day).filter((g) => passes(g, eff)).sort((a, b) => clubOrd(a.c) - clubOrd(b.c) || swingOrd(a.s) - swingOrd(b.s) || a.total - b.total);
  }, [day, eff]);
  const maxT = useMemo(() => {
    const vis = rowsOf(day).filter((g) => passes(g, eff));
    if (vis.length === 0) return 0;
    const P = makeProj(CAM);
    if (allShots) {
      const trs = vis.flatMap((g) => g.shots.map((sh) => buildShotTrack(g, sh, P)));
      if (trs.length === 0) return 0;
      return Math.max(...trs.map((tr) => tr.end));
    }
    return Math.max(...vis.map((g) => buildTrack(g, P).end));
  }, [day, eff, allShots]);

'''
    edits.append((old, new))
    old = between('<Chip label="11w"', '          </div>\n        </div>\n      </Section>\n      <Section>\n        <div style={{ display: "flex", flexDirection: "column", alignItems: "center"')
    new = '''{PILL_CLUBS.map((c) => (
              <Chip key={c} label={c} color={HUE[c][0]} selected={eff.clubs[c]} disabled={!avail.clubs[c]} onClick={() => toggleClub(c)} />
            ))}
'''
    edits.append((old, new))
    old = between('<Chip label="Half"', '          </div>\n        </div>\n      </Section>\n      <Section heading="Stats">')
    new = '''{PILL_SWINGS.map((o) => (
              <Chip key={o.cat} label={o.label} selected={eff.swings[o.cat]} disabled={!avail.swings[o.cat]} replay onClick={() => toggleSwing(o.cat)} />
            ))}
'''
    edits.append((old, new))

if page == "appr":
    # duplicate React keys across clubs (H-0 for both 11w and 8i) left ghost tracks/ovals in the flight after a toggle
    edits.append(('<g key={"ov" + g.s}>', '<g key={"ov" + groupKey(g)}>'))
    edits.append(('<g key={g.s + "-" + i}>', '<g key={groupKey(g) + "-" + i}>'))

out = src
os.makedirs(f"edits/{page}", exist_ok=True)
for n, (o, nw) in enumerate(edits, 1):
    assert out.count(o) == 1, (n, o[:80])
    out = out.replace(o, nw)
    open(f"edits/{page}/{n:02d}.old.txt", "w").write(o)
    open(f"edits/{page}/{n:02d}.new.txt", "w").write(nw)
open(f"{page}.fixed.tsx", "w").write(out)
print(page, len(edits), "edits ->", f"{page}.fixed.tsx")
