import { open } from "./lib.mjs";
const OUT = "/workspace/shotshape/canvas/fix-pills";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tapText(page, label) {
  const h = (await page.evaluateHandle((l) => [...document.querySelectorAll("button")].find((b) => b.textContent.replace(/✓/g, "").trim() === l || b.dataset.chip === l) || null, label)).asElement();
  await h.evaluate((e) => e.scrollIntoView({ block: "center", inline: "center" }));
  await h.tap(); await sleep(450);
}
async function shot(page, name, h = 844) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(3500); // let the flight animation finish
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 0, y: 0, width: 390, height: h } });
  console.log("saved", name);
}
for (const theme of ["light", "dark"]) {
  // AFTER: chip page
  let { browser, page } = await open("chip_fixed", theme);
  await sleep(500);
  await shot(page, `chip_after_dec8_disabled_${theme}`, 620);         // default load: no-data pills are dashed/faded
  await tapText(page, "Nov 20");
  await shot(page, `chip_after_nov20_all_on_${theme}`, 900);
  await tapText(page, "54°"); await tapText(page, "Long");
  await shot(page, `chip_after_nov20_54_off_long_off_${theme}`, 900);  // filtered: only 58° Short
  await tapText(page, "Nov 22"); await tapText(page, "58°");
  await shot(page, `chip_after_nov22_58_off_${theme}`, 620);           // Pitch row gone with the club pill
  await browser.close();
  // BEFORE: chip page
  ({ browser, page } = await open("chip_orig", theme));
  await sleep(500);
  await shot(page, `chip_before_dec8_${theme}`, 620);
  await tapText(page, "Nov 20"); await tapText(page, "54°"); await tapText(page, "Long");
  await shot(page, `chip_before_nov20_54_off_long_off_${theme}`, 900);  // 54° Pitch / ¾ rows still shown
  await browser.close();
  // AFTER: approach
  ({ browser, page } = await open("appr_fixed", theme));
  await sleep(500);
  await shot(page, `appr_after_dec6_disabled_${theme}`, 620);
  await tapText(page, "Nov 26");
  await shot(page, `appr_after_nov26_all_on_${theme}`, 700);
  await tapText(page, "8i"); await tapText(page, "Full");
  await shot(page, `appr_after_nov26_8i_off_full_off_${theme}`, 700);
  await browser.close();
  // BEFORE: approach (ghost tracks)
  ({ browser, page } = await open("appr_orig", theme));
  await sleep(500);
  await tapText(page, "Nov 26"); await tapText(page, "8i"); await tapText(page, "Full");
  await shot(page, `appr_before_nov26_8i_off_full_off_${theme}`, 700);
  await browser.close();
}
