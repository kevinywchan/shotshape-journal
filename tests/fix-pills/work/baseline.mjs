import { open, chipInfo, tap, rowsShown } from "./lib.mjs";
const { browser, page } = await open("chip_orig", "light");
const wait = (ms) => new Promise(r => setTimeout(r, ms));
console.log("== ORIGINAL chip page");
// 1. day with a single club: unavailable club pills look/act enabled
let c = await chipInfo(page);
console.log("Dec 8 pills:", c.filter(x => ["58°","54°","50°","PW","Short","Long","Pitch"].includes(x.label)).map(x => `${x.label}:${x.pressed}`).join(" "));
const before = await rowsShown(page);
await tap(page, "54°");
c = await chipInfo(page);
console.log("tap 54° on Dec 8 -> pressed", c.find(x=>x.label==="54°").pressed, "rows unchanged:", JSON.stringify(before) === JSON.stringify(await rowsShown(page)));
await tap(page, "54°");
// 2. Pitch ignores club pills
await tap(page, "Nov 22");
console.log("Nov 22 rows:", (await rowsShown(page)).join(" | "));
await tap(page, "58°");
c = await chipInfo(page);
console.log("58° off ->", c.find(x=>x.label==="58°").pressed, "rows:", (await rowsShown(page)).join(" | "));
// 3. layout shift on toggle
await tap(page, "58°");
await tap(page, "Nov 20");
const pre = (await chipInfo(page)).filter(x => ["Averages","All shots","Short","Long","Pitch"].includes(x.label)).map(x=>`${x.label}@${x.x}/${x.w}`);
await tap(page, "Short");
const post = (await chipInfo(page)).filter(x => ["Averages","All shots","Short","Long","Pitch"].includes(x.label)).map(x=>`${x.label}@${x.x}/${x.w}`);
console.log("swing row before", pre.join(" "));
console.log("after tapping Short ", post.join(" "));
// 4. day change resets swing pills
await tap(page, "Short"); // back on
await tap(page, "Long"); // long off
await tap(page, "Nov 19");
c = await chipInfo(page);
console.log("after Long off, switch day -> Long:", c.find(x=>x.label==="Long").pressed);
await browser.close();
