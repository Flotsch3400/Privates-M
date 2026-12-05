const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Wiederherstellungspunkte: täglich und vor Bewertungen; Zurückholen und wieder rückgängig", async ({page}) => {
  const errors = await openWithDemo(page);
  await expect.poll(() => page.evaluate(async () => (await RP.list()).map(x => x.reason))).toContain("Tägliche Sicherung");
  const n0 = await page.evaluate(() => { DB.income.settings.touched = 1; save(true); return DB.snapshots.length; });
  // a new valuation creates a point first
  await page.goto("./#bewertung");
  await page.click('#v-mode [data-v="plat"]');
  await page.click("#v-save");
  await expect.poll(() => page.evaluate(() => DB.snapshots.length)).toBe(n0 + 1);
  await expect(page.locator(".toast-undo")).toHaveText("▶ Ansehen", {timeout: 6000});   // the recap hint comes 1.8 s later – let it pass first
  await expect.poll(() => page.evaluate(async () => (await RP.list()).map(x => x.reason))).toContain("Vor einer neuen Bewertung");
  // back to the point → the new valuation is gone
  await page.goto("./#daten");
  const row = page.locator("#rp-list .plat-row").filter({hasText: "Vor einer neuen Bewertung"});
  await row.locator("[data-rp]").click();
  await page.click("#rp-go");
  await expect.poll(() => page.evaluate(() => DB.snapshots.length)).toBe(n0);
  await expect(page.locator(".toast")).toContainText("zurückgeholt");
  // and undo (the state before restoring was saved too)
  await page.click(".toast-undo");
  await expect.poll(() => page.evaluate(() => DB.snapshots.length)).toBe(n0 + 1);
  expect(errors).toEqual([]);
});

test("Wiederherstellungspunkte: höchstens 20, gleiche Stände werden nicht doppelt gesichert", async ({page}) => {
  await openWithDemo(page);
  const r = await page.evaluate(async () => {
    await RP.save("A"); await RP.save("B");                    // same data → one point
    const same = (await RP.list()).filter(x => ["A", "B"].includes(x.reason)).length;
    for (let i = 0; i < 25; i++) { DB.income.settings.x = i; await RP.save("Lauf " + i); }
    return {same, total: (await RP.list()).length};
  });
  expect(r).toEqual({same: 1, total: 20});
});
