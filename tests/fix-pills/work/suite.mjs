import fs from "fs";
import { open } from "./lib.mjs";

const [,, which, variant = "fixed", themeArg] = process.argv;   // which: chip|appr
const themes = themeArg ? [themeArg] : ["light", "dark"];
const srcFile = `${which}.orig.tsx`;
const src = fs.readFileSync(srcFile, "utf8");
const DATA = JSON.parse(src.match(/const DATA: Record<DayKey, Grp\[\]> = (\{.*\});\n/)[1]);
const SHOTS = which === "chip" ? new Function("return " + src.match(/const SHOTS: Record<DayKey, Record<string, Shot\[\]>> = (\{.*\});\n/)[1])() : null;

const CFG = which === "chip" ? {
  clubs: ["58°", "54°", "50°", "PW"],
  swings: ["Short", "Long", "Pitch"],
  swingOf: (s) => (s === "S" ? "Short" : s === "L" ? "Long" : "Pitch"),
  nameOf: (s) => ({ S: "Short", L: "Long", H: "½", Q: "¾", P: "Pitch" })[s],
  days: { all: "All", dec8: "Dec 8", dec6: "Dec 6", dec2: "Dec 2", nov27: "Nov 27", nov24: "Nov 24", nov23: "Nov 23", nov22: "Nov 22", nov20: "Nov 20", nov19: "Nov 19" },
  dayOrder: ["nov19", "nov20", "nov22", "nov23", "nov24", "nov27", "dec2", "dec6", "dec8"],
  initialDay: "dec8",
  shotCount: (g, day, srcDay) => (SHOTS[srcDay][g.c + " " + g.s] || []).length,
} : {
  clubs: ["11w", "8i"],
  swings: ["Half", "Full"],
  swingOf: (s) => (s === "H" ? "Half" : "Full"),
  nameOf: (s) => (s === "H" ? "Half" : "Full"),
  days: { all: "All", dec6: "Dec 6", nov30: "Nov 30", nov27: "Nov 27", nov26: "Nov 26", nov24: "Nov 24", nov23: "Nov 23", nov22: "Nov 22", nov20: "Nov 20" },
  dayOrder: ["nov20", "nov22", "nov23", "nov24", "nov26", "nov27", "nov30", "dec6"],
  initialDay: "dec6",
  shotCount: (g) => g.shots.length,
};
// ALL view: most recent day that has each club×swing group
function groupsOf(day) {
  if (day !== "all") return DATA[day].map((g) => ({ ...g, srcDay: day }));
  const out = [], seen = {};
  for (let i = CFG.dayOrder.length - 1; i >= 0; i--) for (const g of DATA[CFG.dayOrder[i]]) { const k = g.c + " " + g.s; if (seen[k]) continue; seen[k] = 1; out.push({ ...g, srcDay: CFG.dayOrder[i] }); }
  return out;
}
const hasData = (day) => { const gs = groupsOf(day); return { clubs: Object.fromEntries(CFG.clubs.map((c) => [c, gs.some((g) => g.c === c)])), swings: Object.fromEntries(CFG.swings.map((s) => [s, gs.some((g) => CFG.swingOf(g.s) === s)])) }; };
// oracle (independent of the page's own code)
function expectedRows(day, on) {
  return groupsOf(day).filter((g) => on.clubs[g.c] && on.swings[CFG.swingOf(g.s)]);
}
const rowLabel = (g) => `${g.c} ${CFG.nameOf(g.s)}`;
function expectedTrend(on) {
  const s = new Set();
  for (const d of CFG.dayOrder) for (const g of DATA[d]) if (on.clubs[g.c] && on.swings[CFG.swingOf(g.s)]) s.add(rowLabel(g));
  return s;
}

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("  FAIL:", msg); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function chips(page) {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll("button[data-chip]")].map((b) => {
    const cs = getComputedStyle(b);
    const check = [...b.querySelectorAll('span[aria-hidden="true"]')].some((s) => s.textContent.trim() === "✓");
    const r = b.getBoundingClientRect();
    return [b.dataset.chip, { state: b.dataset.state, check, pressed: b.getAttribute("aria-pressed"), ariaDis: b.getAttribute("aria-disabled"), bg: cs.backgroundColor, bstyle: cs.borderTopStyle, x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, scale: cs.transform }];
  })));
}
async function snapshot(page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="button"][aria-label]')].map((e) => e.getAttribute("aria-label").replace(/^(Expand|Collapse) /, "").replace(/ pattern$/, ""));
    const fsvg = document.querySelector('svg[aria-label^="Average"]');
    const poly = fsvg ? fsvg.querySelectorAll("polyline").length : -1;
    const pg = fsvg ? fsvg.querySelectorAll("polygon").length : -1;
    const trend = new Set();
    document.querySelectorAll('svg[role="img"]').forEach((s) => { if (/Average carry per group|by date/.test(s.getAttribute("aria-label") || "")) s.querySelectorAll("text").forEach((t) => { const m = t.textContent.match(/^(.+) -?[\d.]+$/); if (m && /(Short|Long|Pitch|¾|½|Half|Full)$/.test(m[1])) trend.add(m[1]); }); });
    return { rows, poly, pg, trend: [...trend] };
  });
}
async function tap(page, label) {
  const h = (await page.evaluateHandle((l) => document.querySelector(`button[data-chip="${l}"]`), label)).asElement();
  if (!h) throw new Error("no chip " + label);
  await h.evaluate((e) => e.scrollIntoView({ block: "center", inline: "center" }));
  await h.tap();
  await sleep(450);
}
const eqSet = (a, b) => a.length === b.length && [...a].every((x) => b.includes(x));

function checkChipSemantics(c, ctx) {
  for (const [label, v] of Object.entries(c)) {
    const filled = v.bg !== "rgba(0, 0, 0, 0)" && v.bg !== "transparent";
    if (v.state === "on") ok(v.check && v.pressed === "true" && filled && v.bstyle === "solid", `${ctx}: ${label} on but check=${v.check} pressed=${v.pressed} filled=${filled}`);
    else if (v.state === "off") ok(!v.check && v.pressed === "false" && !filled && v.bstyle === "solid", `${ctx}: ${label} off but check=${v.check} pressed=${v.pressed} filled=${filled}`);
    else if (v.state === "disabled") ok(!v.check && v.ariaDis === "true" && !filled && v.bstyle === "dashed", `${ctx}: ${label} disabled but check=${v.check} filled=${filled} style=${v.bstyle}`);
    else ok(false, `${ctx}: ${label} unknown state ${v.state}`);
  }
}

function modelOn(day, userOn) { // effective on = user on AND has data
  const h = hasData(day);
  return { clubs: Object.fromEntries(CFG.clubs.map((c) => [c, userOn.clubs[c] && h.clubs[c]])), swings: Object.fromEntries(CFG.swings.map((s) => [s, userOn.swings[s] && h.swings[s]])) };
}

async function verifyView(page, day, userOn, ctx) {
  const c = await chips(page);
  checkChipSemantics(c, ctx);
  const h = hasData(day), on = modelOn(day, userOn);
  for (const k of CFG.clubs) { const want = !h.clubs[k] ? "disabled" : on.clubs[k] ? "on" : "off"; ok(c[k].state === want, `${ctx}: club ${k} state ${c[k].state} want ${want}`); }
  for (const k of CFG.swings) { const want = !h.swings[k] ? "disabled" : on.swings[k] ? "on" : "off"; ok(c[k].state === want, `${ctx}: swing ${k} state ${c[k].state} want ${want}`); }
  const snap = await snapshot(page);
  const exp = expectedRows(day, on);
  ok(eqSet(snap.rows.slice().sort(), exp.map(rowLabel).sort()), `${ctx}: rows [${snap.rows.join(", ")}] want [${exp.map(rowLabel).join(", ")}]`);
  ok(snap.poly === exp.length, `${ctx}: flight tracks ${snap.poly} want ${exp.length}`);
  ok(snap.pg === 2 + 2 * exp.length, `${ctx}: flight polygons ${snap.pg} want ${2 + 2 * exp.length}`);
  const et = [...expectedTrend(on)];
  ok(eqSet(snap.trend, et), `${ctx}: trend [${snap.trend.join(", ")}] want [${et.join(", ")}]`);
  return { c, snap };
}

for (const theme of themes) {
  console.log(`\n=== ${which} / ${variant} / ${theme}`);
  const { browser, page } = await open(`${which}_${variant}`, theme);
  await sleep(500);
  const fresh = (day) => { const h = hasData(day); return { clubs: { ...h.clubs }, swings: { ...h.swings } }; };

  // 1. every day: initial pills == data availability; every enabled pill toggles off and back on, filters exactly
  let userOn = fresh(CFG.initialDay), day = CFG.initialDay;
  await verifyView(page, day, userOn, `initial ${day}`);
  for (const d of Object.keys(CFG.days)) {
    if (d !== day) await tap(page, CFG.days[d]);
    day = d; userOn = fresh(d);
    await verifyView(page, d, userOn, `day ${d}`);
    const h = hasData(d);
    for (const [kind, labels] of [["clubs", CFG.clubs], ["swings", CFG.swings]]) for (const lab of labels) {
      const before = await chips(page); const beforeSnap = await snapshot(page);
      if (!h[kind][lab]) { // disabled: tap must do nothing
        await tap(page, lab);
        const after = await chips(page); const afterSnap = await snapshot(page);
        ok(JSON.stringify(Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v.state]))) === JSON.stringify(Object.fromEntries(Object.entries(before).map(([k, v]) => [k, v.state]))), `day ${d}: tapping disabled ${lab} changed pill states`);
        ok(JSON.stringify(afterSnap.rows) === JSON.stringify(beforeSnap.rows), `day ${d}: tapping disabled ${lab} changed rows`);
        continue;
      }
      userOn[kind][lab] = false;
      await tap(page, lab);
      const v = await verifyView(page, d, userOn, `day ${d} ${lab} off`);
      ok(v.c[lab].state === "off", `day ${d}: ${lab} did not flip off`);
      // layout must not move when toggling
      for (const k of Object.keys(before)) ok(Math.abs(v.c[k].x - before[k].x) < 0.6 && Math.abs(v.c[k].y - before[k].y) < 0.6 && Math.abs(v.c[k].w - before[k].w) < 0.6, `day ${d}: tapping ${lab} moved chip ${k} (${before[k].x},${before[k].y},${before[k].w} -> ${v.c[k].x},${v.c[k].y},${v.c[k].w})`);
      userOn[kind][lab] = true;
      await tap(page, lab);
      const v2 = await verifyView(page, d, userOn, `day ${d} ${lab} back on`);
      ok(v2.c[lab].state === "on", `day ${d}: ${lab} did not flip back on`);
    }
  }

  // 2. random tap storm across days and pills against the model
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const dayKeys = Object.keys(CFG.days);
  await tap(page, CFG.days[CFG.initialDay]); day = CFG.initialDay;
  if (day !== CFG.initialDay) { }
  userOn = fresh(day);
  const allPills = [...CFG.clubs.map((l) => ["clubs", l]), ...CFG.swings.map((l) => ["swings", l])];
  for (let i = 0; i < 60; i++) {
    if (rnd() < 0.15) { const d = dayKeys[Math.floor(rnd() * dayKeys.length)]; if (d !== day) { await tap(page, CFG.days[d]); day = d; userOn = fresh(d); } else { await tap(page, CFG.days[d]); /* no-op on same day */ } }
    else { const [kind, lab] = allPills[Math.floor(rnd() * allPills.length)]; const h = hasData(day); await tap(page, lab); if (h[kind][lab]) userOn[kind][lab] = !userOn[kind][lab]; }
    await verifyView(page, day, userOn, `storm#${i} day=${day}`);
  }

  // 3. All shots mode: flight tracks == exact shot count of visible groups
  await tap(page, CFG.days.all); day = "all"; userOn = fresh("all");
  await tap(page, "All shots");
  { const on = modelOn(day, userOn); let want = 0; for (const g of expectedRows(day, on)) want += CFG.shotCount(g, day, g.srcDay);
    let snap = await snapshot(page); ok(snap.poly === want, `all shots (All, everything on): tracks ${snap.poly} want ${want}`);
    const lab = CFG.clubs[0]; await tap(page, lab); userOn.clubs[lab] = false;
    const on2 = modelOn(day, userOn); want = 0; for (const g of expectedRows(day, on2)) want += CFG.shotCount(g, day, g.srcDay);
    snap = await snapshot(page); ok(snap.poly === want, `all shots (${lab} off): tracks ${snap.poly} want ${want}`);
    await tap(page, lab); await tap(page, "Averages"); }

  // 4. Highlight/check never disagree while pressed or during replay flash
  await tap(page, CFG.days[CFG.initialDay]); 
  await tap(page, CFG.days.all);
  for (const lab of [CFG.swings[0], CFG.clubs[0]]) {
    for (const wantState of ["on", "off"]) {
      const el = (await page.evaluateHandle((l) => document.querySelector(`button[data-chip="${l}"]`), lab)).asElement();
      await el.evaluate((e) => e.scrollIntoView({ block: "center" }));
      const box = await el.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await sleep(60);
      let c = await chips(page); checkChipSemantics({ [lab]: c[lab] }, `pressed ${lab}(${wantState})`);
      ok(c[lab].state === wantState, `pressed ${lab}: state ${c[lab].state} want ${wantState} (press must not change state)`);
      await page.mouse.up();
      await sleep(160);
      c = await chips(page); checkChipSemantics({ [lab]: c[lab] }, `flash ${lab}`);   // within 220ms flash window, after toggle
      await sleep(400);
    }
  }
  await browser.close();
}
console.log(`\n${which}/${variant}: ${checks} checks, ${fails} failures`);
process.exit(fails ? 1 : 0);
