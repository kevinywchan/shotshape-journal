process.on("unhandledRejection", (e) => { console.error("UNHANDLED", e); process.exit(1); });
import puppeteer from "puppeteer-core";
const file = process.argv[2];
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(`file://${process.cwd()}/dist/${file}.html?theme=light`);
await page.waitForSelector("button");
const cdp = await page.target().createCDPSession();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function swipe(x, y, dy = 200) {
  await page.touchscreen.touchStart(x, y);
  for (let i = 1; i <= 12; i++) { await page.touchscreen.touchMove(x, y - (dy * i) / 12); await sleep(16); }
  await page.touchscreen.touchEnd();
  await sleep(1200);
}
const fl = () => page.evaluate(() => { const s = document.querySelector('svg[aria-label^="Average"][aria-label$="down the line"]'); const r = s.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, touch: s.parentElement.parentElement.style.touchAction, transform: s.parentElement.style.transform }; });
const sy = () => page.evaluate(() => scrollY);
await page.evaluate(() => scrollTo(0, 0)); await sleep(200);
let f = await fl();
await swipe(6, 650); const edge = await sy();
await page.evaluate(() => scrollTo(0, 0)); await sleep(200);
f = await fl();
await swipe(f.x, f.y); const onFlight = await sy();
// pinch
await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
f = await fl();
const cx = f.x, cy = f.y;
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx - 20, y: cy }, { x: cx + 20, y: cy }] });
for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx - 20 - i * 8, y: cy }, { x: cx + 20 + i * 8, y: cy }] }); await sleep(16); }
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await sleep(500);
const z = await fl();
const before = await sy();
await swipe(cx, cy);
const afterDrag = await fl();
console.log(JSON.stringify({ file, touchAt1x: f.touch, scrollSwipeEdge: edge, scrollSwipeOnFlightAt1x: onFlight, pinchTransform: z.transform, touchAfterPinch: z.touch, scrollSwipeWhenZoomed: (await sy()) - before, transformAfterDragWhenZoomed: afterDrag.transform }));
await browser.close();
