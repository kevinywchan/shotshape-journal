process.on("unhandledRejection", (e) => { console.error("UNHANDLED", e); process.exit(1); });
// Flight check: renders the real FlightView (Averages) for every day + All, reads the landing (chip only) and finish
// marker positions it draws, and compares them with markers computed from the TABLE's stats (oracle from drawn shots).
import fs from "fs";
import { execSync } from "child_process";
import puppeteer from "puppeteer-core";
const ROOT = "/workspace/shotshape-journal-review";
const W = "/workspace/shotshape-fixes/work";
process.chdir(W);
const which = process.argv[2], variant = process.argv[3];
const srcPath = variant === "before" ? `${ROOT}/backup-2026-12-16/${which === "chip" ? "chipping" : "approach"}.tsx` : `${W}/${which}.fixed.tsx`;
const out = `${which}_${variant}_fv`;
fs.copyFileSync(srcPath, `_app_${out}.tsx`);
const extra = which === "chip"
  ? "\nexport { DATA as __DATA, SHOTS as __SHOTS, FlightView as __FlightView, buildTrack as __buildTrack, camFor as __camFor, makeProj as __makeProj, groundEllipse as __groundEllipse, patOf as __patOf };\n"
  : "\nexport { DATA as __DATA, FlightView as __FlightView, buildTrack as __buildTrack, makeProj as __makeProj, CAM as __CAM, groundEllipse as __groundEllipse, patOf as __patOf };\n";
fs.appendFileSync(`_app_${out}.tsx`, extra);
fs.writeFileSync(`_entry_${out}.tsx`, `import * as ReactDOMClient from "react-dom/client";\nimport * as ReactDOMServer from "react-dom/server";\nimport App, * as X from "./_app_${out}.tsx";\n(globalThis as any).__THEME = "light";\n(globalThis as any).__X = X;\n(globalThis as any).__rds = ReactDOMServer;\nReactDOMClient.createRoot(document.getElementById("root")!).render(<App />);\n`);
execSync(`npx esbuild _entry_${out}.tsx --bundle --outfile=dist/${out}.js --alias:grok/canvas=./grok-canvas.tsx --jsx=automatic --target=es2020 --log-level=warning`);
fs.writeFileSync(`dist/${out}.html`, `<!doctype html><html><body><div id="root"></div><script src="${out}.js"></script></body></html>`);
console.log("built", out);
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
await page.goto(`file://${W}/dist/${out}.html`);
await page.waitForSelector("button");
const res = await page.evaluate((which) => {
  const X = window.__X;
  const days = which === "chip" ? ["nov19","nov20","nov22","nov23","nov24","nov27","dec2","dec6","dec8"] : ["nov20","nov22","nov23","nov24","nov26","nov27","nov30","dec6"];
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const shotsOf = (g, day) => {
    if (which === "appr") return g.shots;
    const d = g.src ?? (day === "all" ? undefined : day);
    return d ? (X.__SHOTS[d][g.c + " " + g.s] || []) : [];
  };
  const rowsOf = (day) => {
    if (day !== "all") return X.__DATA[day];
    const o = [], seen = {};
    for (let i = days.length - 1; i >= 0; i--) for (const g of X.__DATA[days[i]]) { const k = g.c + " " + g.s; if (seen[k]) continue; seen[k] = 1; o.push({ ...g, src: days[i] }); }
    return o;
  };
  const out = [];
  for (const day of [...days, "all"]) {
    const rows = rowsOf(day);
    const host = document.createElement("div");
    host.innerHTML = window.__rds.renderToStaticMarkup(window.__rds && X.__FlightView(which === "chip" ? { rows, t: 1e6, day, allShots: false } : { rows, t: 1e6, allShots: false }));
    const circles = [...host.querySelectorAll("circle")].map((c) => ({ cx: +c.getAttribute("cx"), cy: +c.getAttribute("cy"), r: +c.getAttribute("r"), fill: c.getAttribute("fill"), dash: c.getAttribute("stroke-dasharray") || "" }));
    const finish = circles.filter((c) => c.r === 5.5 && c.fill !== "none" && c.cx !== undefined && !isNaN(c.cx));
    const land = which === "chip" ? circles.filter((c) => c.r === 4.5) : [];
    const nanCount = [...host.querySelectorAll("polyline,circle")].filter((p) => /NaN/.test((p.getAttribute("points") || "") + (p.getAttribute("cx") || ""))).length;
    // Oracle projection: same camera the flight uses, fed the table's drawn-shot means.
    const oracle = rows.map((g) => {
      const sh = shotsOf(g, day);
      const t = sh.length ? { carry: avg(sh.map((s) => s.c)), total: avg(sh.map((s) => s.t)), ll: avg(sh.map((s) => s.o)), sl: avg(sh.map((s) => s.sl)) } : { carry: g.carry, total: g.total, ll: g.ll, sl: g.sl };
      return { g, t };
    });
    let P;
    if (which === "chip") {
      // camera depends on pitch totals; use drawn totals for pitch camera choice (same rule as component)
      const drawnRows = oracle.map(({ g, t }) => ({ ...g, total: t.total }));
      P = X.__makeProj(X.__camFor(drawnRows, []));
    } else P = X.__makeProj(X.__CAM);
    const exp = oracle.map(({ g, t }) => {
      const tr = X.__buildTrack({ ...g, carry: t.carry, total: t.total, ll: t.ll, sl: t.sl }, P);
      return { key: g.c + " " + g.s, sp: tr.sp, lp: tr.lp || null, t };
    });
    // stale projection (what precomputed DATA gives) for reporting before/after
    const stale = oracle.map(({ g }) => { const tr = X.__buildTrack(g, P); return { key: g.c + " " + g.s, sp: tr.sp, lp: tr.lp || null }; });
    const match = (pts, target) => pts.some((c) => Math.hypot(c.cx - target[0], c.cy - target[1]) < 0.08);
    const polys = [...host.querySelectorAll("polygon")].map((p) => p.getAttribute("points"));
    for (let i = 0; i < exp.length; i++) {
      const g = rows[i];
      const pt = X.__patOf(shotsOf(g, day), g);
      const landOval = X.__groundEllipse(pt.carry, pt.ll, pt.lo[0], pt.lo[1], pt.lo[2], P);
      const finOval = X.__groundEllipse(pt.total, pt.sl, pt.so[0], pt.so[1], pt.so[2], P);
      exp[i].ovalOK = polys.includes(landOval) && polys.includes(finOval);
      const e = exp[i];
      out.push({ ovalOK: e.ovalOK, day, key: e.key, finishOK: match(finish, e.sp), landOK: which === "chip" ? match(land, e.lp) : null, finishMatchesStaleData: match(finish, stale[i].sp), table: { carry: +e.t.carry.toFixed(2), total: +e.t.total.toFixed(2) }, data: { carry: rows[i].carry, total: rows[i].total }, nanCount });
    }
  }
  return out;
}, which);
await browser.close();
const fails = res.filter((r) => !r.finishOK || r.landOK === false || !r.ovalOK);
const summary = { which, variant, groups: res.length, finishAgree: res.filter((r) => r.finishOK).length, landAgree: which === "chip" ? res.filter((r) => r.landOK).length : null, fails: fails.map((f) => `${f.day} ${f.key} table ${f.table.carry}/${f.table.total} DATA ${f.data.carry}/${f.data.total}`), ovalsAgree: res.filter((r) => r.ovalOK).length, nan: res.reduce((a, r) => a + r.nanCount, 0) };
fs.writeFileSync(`/workspace/shotshape-fixes/checks/flight_${which}_${variant}.json`, JSON.stringify({ summary, res }, null, 1));
console.log(JSON.stringify(summary, null, 1));
