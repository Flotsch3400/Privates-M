const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Täglicher Live-Verlauf: einmal am Tag gemerkt, 30-Tage-Linie im Diagramm", async ({page}) => {
  const errors = await openWithDemo(page);
  await expect.poll(() => page.evaluate(() => Object.keys(DB.daily || {}))).toContain(await page.evaluate(() => todayISO()));
  // few points yet → friendly hint
  await page.evaluate(() => { DB.daily = {}; save(true); });
  await page.click('#seg-range [data-v="30d"]');
  await expect(page.locator("#ch-main")).toContainText("Die Tageslinie startet heute");
  await expect(page.locator('#seg-mode button').first()).toBeDisabled();
  // with history → a line with one point per day
  await page.evaluate(() => { const D = {}; for (let i = 1; i <= 20; i++) D[addDays(todayISO(), -i)] = 70000 + i * 50; DB.daily = D; save(true); go(true); });
  await expect(page.locator("#ch-main svg")).toBeVisible();
  expect(await page.evaluate(() => dailySeries(30).length)).toBeGreaterThanOrEqual(20);
  // the other ranges still work
  await page.click('#seg-range [data-v="all"]');
  await expect(page.locator('#seg-mode button').first()).toBeEnabled();
  expect(errors).toEqual([]);
});
