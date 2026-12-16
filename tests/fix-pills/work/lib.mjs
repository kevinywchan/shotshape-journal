import puppeteer from "puppeteer-core";
export async function open(file, theme = "light") {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu", "--force-color-profile=srgb"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  await page.goto(`file://${process.cwd()}/dist/${file}.html?theme=${theme}`);
  await page.waitForSelector("button");
  return { browser, page };
}
const norm = `(t) => t.replace(/✓/g, "").trim()`;
export async function chipInfo(page) {
  return page.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() !== "Reset").map(b => {
    const cs = getComputedStyle(b);
    const r = b.getBoundingClientRect();
    return { label: b.textContent.replace(/✓/g, "").trim(), check: b.textContent.includes("✓") && cs.visibility !== "hidden", pressed: b.getAttribute("aria-pressed"), disabled: b.getAttribute("aria-disabled") === "true", bg: cs.backgroundColor, border: cs.borderTopColor, borderStyle: cs.borderTopStyle, x: Math.round(r.x), w: Math.round(r.width), y: Math.round(r.y) };
  }));
}
export async function tap(page, label, nth = 0) {
  const handle = await page.evaluateHandle((label, nth) => {
    const bs = [...document.querySelectorAll("button")].filter(b => b.textContent.replace(/✓/g, "").trim() === label);
    return bs[nth] || null;
  }, label, nth);
  const el = handle.asElement();
  if (!el) throw new Error("no chip " + label);
  await el.evaluate(e => e.scrollIntoView({ block: "center", inline: "center" }));
  await el.tap();
  await new Promise(r => setTimeout(r, 400));
}
export async function rowsShown(page) {
  return page.evaluate(() => [...document.querySelectorAll('[role="button"][aria-label]')].map(e => e.getAttribute("aria-label").replace(/^(Expand|Collapse) /, "").replace(/ pattern$/, "")));
}
export async function flightCount(page) {
  return page.evaluate(() => { const svg = document.querySelector('svg[aria-label^="Average"]'); return svg ? svg.querySelectorAll("polyline").length : -1; });
}
export async function trendLabels(page) {
  return page.evaluate(() => { const svgs = [...document.querySelectorAll('svg[role="img"]')].filter(s => /Average carry per group|by date/.test(s.getAttribute("aria-label")||"")); return svgs.flatMap(s => [...s.querySelectorAll("text")].map(t => t.textContent).filter(t => /\d+\.\d$/.test(t) && / /.test(t))); });
}
