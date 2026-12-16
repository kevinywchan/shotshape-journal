// Evidence run against the ORIGINAL chip page: club-pill off -> rows vs the PRD rule (club AND swing).
import fs from "fs";
import { open, tap, rowsShown, chipInfo } from "./lib.mjs";
const src = fs.readFileSync("chip.orig.tsx", "utf8");
const DATA = JSON.parse(src.match(/const DATA: Record<DayKey, Grp\[\]> = (\{.*\});\n/)[1]);
const names = { S: "Short", L: "Long", H: "½", Q: "¾", P: "Pitch" };
const days = { nov19: "Nov 19", nov20: "Nov 20", nov22: "Nov 22", nov23: "Nov 23", nov24: "Nov 24", nov27: "Nov 27", dec2: "Dec 2", dec6: "Dec 6", dec8: "Dec 8" };
const { browser, page } = await open("chip_orig", "light");
let bad = 0, total = 0;
for (const [d, lab] of Object.entries(days)) {
  await tap(page, lab);
  // after a day change the swing pills reset to day data; club pills stay on. Turn each present club off alone.
  for (const club of [...new Set(DATA[d].map(g => g.c))]) {
    await tap(page, club);
    const shown = (await rowsShown(page)).sort();
    const want = DATA[d].filter(g => g.c !== club && !(["S","L","H","Q","P"].includes(g.s) && false)).map(g => `${g.c} ${names[g.s]}`).sort();
    total++;
    if (JSON.stringify(shown) !== JSON.stringify(want)) { bad++; console.log(`${lab}: ${club} off -> shows [${shown.join(", ")}]  expected [${want.join(", ")}]`); }
    await tap(page, club);
  }
}
console.log(`ORIGINAL: ${bad} of ${total} single-club-off checks show the wrong rows`);
await browser.close();
