const {test, expect} = require("@playwright/test");
const {openWithDemo, noOverflow, planTab} = require("./helpers");

test("Rechenkern: Ziel = Jahresausgaben ÷ Entnahmerate, Dauer mit Zinseszins", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  const r = await page.evaluate(() => {
    const a = fireCalc({nw: 0, exp: 2000, wr: .04, ret: 0, save: 1000});
    const b = fireCalc({nw: 700000, exp: 2000, wr: .04, ret: 0, save: 0});
    const c = fireCalc({nw: 100000, exp: 2000, wr: .04, ret: .05, save: 1000});
    return {aT: a.target, aM: a.months, bM: b.months, bP: b.passive, bC: b.cover, cM: c.months, cMore: c.moreMonths, cCoast: c.coastMonths};
  });
  expect(r.aT).toBe(600000);
  expect(r.aM).toBe(600);                 // 600.000 € / 1.000 € ohne Rendite
  expect(r.bM).toBe(0);                   // schon frei
  expect(r.bP).toBeCloseTo(2333.33, 1);   // 700.000 × 4 % / 12
  expect(r.bC).toBeGreaterThan(1);
  expect(r.cM).toBeGreaterThan(200); expect(r.cM).toBeLessThan(300);   // Zinseszins verkürzt deutlich
  expect(r.cMore).toBeLessThan(r.cM);
  expect(r.cCoast).toBeGreaterThan(r.cM);
  expect(errors).toEqual([]);
});

test("Ziele & Planung: Freiheits-Rechner reagiert auf Eingaben und speichert sie", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await planTab(page, "freiheit");
  const card = page.locator("#fire");
  await expect(card).toBeVisible();
  await page.fill("#fi-exp", "2.500"); await page.press("#fi-exp", "Enter");
  await expect(page.locator("#fire-target")).toContainText("750.000");
  await page.locator("#fi-wr").fill("3.5");
  await expect(page.locator("#fire-target")).toContainText("857.143");
  await expect(page.locator("#fi-wr-v")).toContainText("3,5");
  await page.fill("#fi-save", "1.500"); await page.press("#fi-save", "Enter");
  await expect(page.locator("#fire-kpis")).toContainText("Passives Einkommen heute");
  await expect(page.locator("#fire-kpis")).toContainText("Frei in");
  await expect(page.locator("#ch-fire svg")).toBeVisible();
  const F = await page.evaluate(() => DB.plan.fire);
  expect(F).toMatchObject({exp: 2500, wr: .035, save: 1500});
  await page.evaluate(() => save(true));
  await page.reload();
  await expect(page.locator("#fire-target")).toContainText("857.143");
  await noOverflow(page);
  expect(errors).toEqual([]);
});
