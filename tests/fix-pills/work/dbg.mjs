import { open } from "./lib.mjs";
const { browser, page } = await open("appr_orig", "light");
await new Promise(r=>setTimeout(r,500));
console.log(await page.evaluate(() => [...document.querySelectorAll("svg")].map(s => `${s.getAttribute("aria-label")} poly=${s.querySelectorAll("polyline").length} pg=${s.querySelectorAll("polygon").length}`)));
console.log(await page.evaluate(() => document.querySelector('svg[aria-label^="Average"]').outerHTML.match(/<polyline[^>]*>/g).slice(0,3)));
await browser.close();
