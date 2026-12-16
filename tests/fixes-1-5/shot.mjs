import puppeteer from "puppeteer-core";
import fs from "fs";
const [,, file, theme, out, section, ...taps] = process.argv;
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu", "--force-color-profile=srgb"] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto(`file://${process.cwd()}/dist/${file}.html?theme=${theme}`);
await page.waitForSelector("button");
for (const t of taps) {
  const [kind, label] = t.split(":");
  if (kind === "wait") { await new Promise(r => setTimeout(r, +label)); continue; }
  const h = await page.evaluateHandle((label) => [...document.querySelectorAll("button")].find(b => b.dataset.chip === label) || null, label);
  const el = h.asElement(); if (!el) throw new Error("no button " + label);
  await el.evaluate(e => e.scrollIntoView({ block: "center", inline: "center" }));
  await el.tap(); await new Promise(r => setTimeout(r, 500));
}
await new Promise(r => setTimeout(r, 6000));
const info = await page.evaluate((section) => {
  const sels = { trend: 'svg[aria-label="Average carry per group across the days"], svg[aria-label$="by date"]', flight: 'svg[aria-label^="Average"][aria-label$="down the line"]', table: '[role="button"][aria-label$="pattern"]' };
  let els = [...document.querySelectorAll(sels[section])];
  if (!els.length) return null;
  let top, bot;
  if (section === "trend") { const h2 = [...document.querySelectorAll("h2")].find(h => h.textContent.trim() === "Trend"); top = (h2 || els[0]).getBoundingClientRect().top + scrollY - 8; bot = Math.max(...els.map(e => e.getBoundingClientRect().bottom + scrollY)) + 8; }
  else if (section === "flight") { const e = els[0].closest("div[style*='touch-action'], div[style*='overflow: hidden']") || els[0]; top = e.getBoundingClientRect().top + scrollY - 8; bot = e.getBoundingClientRect().bottom + scrollY + 8; }
  else { const rows = els; top = rows[0].parentElement.getBoundingClientRect().top + scrollY - 40; bot = Math.max(...rows.map(e => e.getBoundingClientRect().bottom + scrollY)) + 8; }
  const fonts = section === "trend" ? els.flatMap(e => { const r = e.getBoundingClientRect(); const vb = e.viewBox.baseVal; return [...e.querySelectorAll("text")].map(t => +(parseFloat(t.getAttribute("font-size")) * r.width / vb.width).toFixed(2)); }) : [];
  const nan = [...document.querySelectorAll("svg polyline, svg circle")].filter(p => /NaN/.test((p.getAttribute("points")||"") + (p.getAttribute("cx")||"") + (p.getAttribute("cy")||""))).length;
  return { top, bot, fonts: fonts.length ? { min: Math.min(...fonts), max: Math.max(...fonts), n: fonts.length } : null, nan, scrollW: document.documentElement.scrollWidth, touch: [...document.querySelectorAll("div")].map(d => d.style.touchAction).filter(Boolean) };
}, section);
if (!info) throw new Error("section not found");
await page.screenshot({ path: out, clip: { x: 0, y: info.top, width: 390, height: info.bot - info.top }, captureBeyondViewport: true });
console.log(JSON.stringify(info));
await browser.close();
