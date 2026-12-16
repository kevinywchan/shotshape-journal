process.on("unhandledRejection", (e) => { console.error("UNHANDLED", e); process.exit(1); });
import puppeteer from "puppeteer-core";
const C = { chip: { days: ["Nov 19","Nov 20","Nov 22","Nov 23","Nov 24","Nov 27","Dec 2","Dec 6","Dec 8"] }, appr: { days: ["Nov 20","Nov 22","Nov 23","Nov 24","Nov 26","Nov 27","Nov 30","Dec 6"] } };
for (const which of ["chip", "appr"]) for (const variant of ["base", "fixed"]) {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`file://${process.cwd()}/dist/${which}_${variant}.html?theme=light`);
  await page.waitForSelector("button");
  const tap = async (label) => { const h = await page.evaluateHandle((l) => [...document.querySelectorAll("button")].find(b => b.dataset.chip === l) || null, label); const el = h.asElement(); if (!el) throw new Error("no " + l); await el.evaluate(e => e.scrollIntoView({ block: "center", inline: "center" })); await el.tap(); await new Promise(r => setTimeout(r, 300)); };
  const bad = []; let views = 0;
  for (const d of [...C[which].days, "All"]) {
    await tap(d);
    for (const mode of ["Averages", "All shots"]) {
      await tap(mode);
      // let the flight animation finish (clock runs in real time)
      await new Promise(r => setTimeout(r, 4500));
      const n = await page.evaluate(() => { const svg = document.querySelector('svg[aria-label^="Average"][aria-label$="down the line"]'); const els = [...svg.querySelectorAll("polyline, circle, polygon")]; return { bad: els.filter(p => ["points", "cx", "cy"].some(a => /NaN/.test(p.getAttribute(a) || ""))).length, tracks: svg.querySelectorAll("polyline").length }; });
      views++;
      if (n.bad) bad.push(`${d} ${mode}: ${n.bad} NaN elements of ${n.tracks} tracks`);
    }
  }
  console.log(which, variant, `${views} views (every day + All, Averages and All shots)`, bad.length ? "NaN found: " + bad.join("; ") : "no NaN");
  await browser.close();
}
