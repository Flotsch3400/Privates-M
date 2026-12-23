// Overview: stale valuation notice, key-figure tiles; page art on the category pages.
const {test, expect} = require("@playwright/test");
const {openWithDemo, offline, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Übersicht: Hinweis bei veralteter Bewertung, Später blendet ihn aus", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { latest().date = addDays(todayISO(), -40); save(true); go(true); });
  const bn = page.locator("#ov-stale");
  await expect(bn).toContainText("Letzte Bewertung ist 40 Tage alt");
  await expect(page.locator("#hero-eb .hero-stale")).toHaveCount(0);   // said once, not three times
  await expect(page.locator("#ov-month")).toContainText("vor 40 Tagen");
  await expect(page.locator("#ov-month .kpi-due")).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
  await require("./helpers").openNotes(page);
  await page.click("#stale-later");
  await expect(bn).toHaveCount(0);
  await page.evaluate(() => go(true));
  await expect(page.locator("#ov-stale")).toHaveCount(0);           // snoozed for three days
  await expect(page.locator("#hero-eb .hero-stale")).toBeVisible();   // the hero still says it
  // a fresh valuation: nothing to warn about
  await page.evaluate(() => { latest().date = todayISO(); save(true); go(true); });
  await expect(page.locator("#ov-stale")).toHaveCount(0);
  await expect(page.locator("#hero-eb .hero-stale")).toHaveCount(0);
  await expect(page.locator("#ov-month .kpi-due")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Übersicht: Kennzahlen mit Animation und Mini-Diagramm", async ({page}) => {
  const errors = await openWithDemo(page);
  const k = page.locator("#ov-kpis .kx");
  await expect(k).toHaveCount(4);
  await expect(k.nth(0)).toContainText("Seit letztem Stichtag");
  await expect(k.nth(0).locator("[data-lottie]")).toHaveCount(1);
  await expect(k.nth(0).locator(".lt-fb .ic")).toHaveCount(1);       // icon stays while offline
  await expect(k.nth(0).locator("svg.kx-sp path")).toHaveCount(2);
  await expect(k.nth(3).locator("svg.kx-sp rect").first()).toBeAttached();
  expect(errors).toEqual([]);
});

test("Seitenköpfe: Aktien, Krypto, Edelmetalle und Einkommen mit eigenem Bild", async ({page}) => {
  const errors = await openWithDemo(page);
  for (const [h, anim] of [["aktien", "hdstocks"], ["krypto", "hdcrypto"], ["edelmetalle", "hdgold"], ["einkommen", "hdincome"]]) {
    await page.goto("./#" + h);
    await expect(page.locator(`.cat-art[data-lottie="${anim}"]`)).toHaveCount(1);
    await expect(page.locator(".cat-art .lt-fb")).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
  }
  expect(errors).toEqual([]);
});
