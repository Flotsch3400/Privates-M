const {test, expect} = require("@playwright/test");
const {openWithDemo, openNotes} = require("./helpers");

test("Monatsrückblick: Hinweis auf der Übersicht, durchtippen, schließen", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { store.set("recap-seen-y", "9999"); go(true); });                 // in January the yearly one would follow
  const M = await page.evaluate(() => recapDefault());
  expect(M < (await page.evaluate(() => todayISO())).slice(0, 7)).toBe(true);
  const banner = page.locator("#ov-notes [data-recap]");
  await openNotes(page);
  await expect(banner).toBeVisible();
  await banner.click();
  const story = page.locator("#story");
  await expect(story).toBeVisible();
  await expect(story.locator(".st-hero")).toBeVisible();
  const n = await story.locator(".st-prog span").count();
  expect(n).toBeGreaterThanOrEqual(3);
  // next slide: net worth counts up to the value at month end
  await story.locator(".st-nav.next").click();
  const want = await page.evaluate(M => eur(total(recapData(M).s1)), M);
  await expect(story.locator(".st-big")).toHaveText(want, {timeout: 4000});
  // back and forth with the keyboard
  await page.keyboard.press("ArrowLeft");
  await expect(story.locator(".st-hero")).toBeVisible();
  for (let i = 0; i < n - 1; i++) await page.keyboard.press("ArrowRight");
  await expect(story.locator("[data-again]")).toBeVisible();
  await story.locator(".st-slide [data-close]").click();
  await expect(page.locator("#story")).toHaveCount(0);
  // seen → banner gone, button in the header stays
  await page.reload();
  await expect(page.locator(".hero-total")).toBeVisible();
  await expect(page.locator("#ov-notes [data-recap]")).toHaveCount(0);
  await page.click("#ov-recap");
  await expect(page.locator("#story")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#story")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Monatsrückblick: Monat wechseln und Rekord-Folie", async ({page}) => {
  const errors = await openWithDemo(page);
  const ms = await page.evaluate(() => recapMonths());
  await page.evaluate(() => openRecap(recapMonths().at(-1)));
  await page.click(`#story [data-month="${ms.at(-2)}"]`);
  await expect(page.locator(`#story [data-month="${ms.at(-2)}"]`)).toHaveClass(/on/);
  // the demo's latest valuation is an all-time high → a record slide exists
  const hasRecord = await page.evaluate(() => recapSlides(recapData(recapMonths().at(-1))).some(s => s.bg === "gold"));
  expect(hasRecord).toBe(true);
  expect(errors).toEqual([]);
});

test("Rückblick: Jahresrückblick, neue Folien und Bild zum Teilen (ohne Beträge)", async ({page}) => {
  const errors = await openWithDemo(page);
  const Y = await page.evaluate(() => recapYears().at(-1));
  await page.evaluate(Y => openRecap(Y), Y);
  await expect(page.locator("#story .st-hero")).toContainText(Y);
  const kinds = await page.evaluate(() => { const R = recapData(recapMonths().at(-1)); DB.plan.milestones = [100000]; return recapSlides(recapData(recapMonths().at(-1))).map(s => s.bg); });
  expect(kinds).toEqual(expect.arrayContaining(["rank", "goal"]));
  // highlights without amounts contain no euro values
  const hl = await page.evaluate(() => recapHighlights(recapData(recapMonths().at(-1)), false).join(" "));
  expect(hl).not.toMatch(/€/);
  // last slide → share image (downloaded where sharing is not available)
  const n = await page.locator("#story .st-prog span").count();
  for (let i = 0; i < n - 1; i++) await page.keyboard.press("ArrowRight");
  const dl = page.waitForEvent("download");
  await page.click("#story [data-share]");
  const file = await dl;
  expect(file.suggestedFilename()).toBe(`tracky-rueckblick-${Y}.png`);
  expect(errors).toEqual([]);
});

test("Nach dem Speichern einer Bewertung: Rückblick direkt ansehen", async ({page}) => {
  const errors = await openWithDemo(page, "bewertung");
  await page.click('#v-mode [data-v="plat"]');
  await page.click("#v-save");
  await expect(page.locator(".toast-undo")).toHaveText("Ansehen", {timeout: 6000});
  await page.click(".toast-undo");
  await expect(page.locator("#story .st-hero")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Rückblick 2026-Extras: Kassenbon, Geld-Typ, Sammelkarte, Zeitmaschine, Zwilling, Anlage-Alter zum Raten, Buchtitel", async ({page}) => {
  const errors = await openWithDemo(page);
  const kinds = await page.evaluate(() => ({m: recapSlides(recapData(recapMonths().at(-1))).map(s => s.bg), y: recapSlides(recapData(recapYears().at(-1))).map(s => s.bg)}));
  expect(kinds.m).toEqual(expect.arrayContaining(["receipt", "type", "card", "time", "twin"]));
  expect(kinds.y).toEqual(expect.arrayContaining(["receipt", "type", "card", "time", "age", "book"]));
  // the receipt adds up: start + income + rest = end
  const ok = await page.evaluate(() => { const R = recapData(recapMonths().at(-1)); return Math.abs(R.t0 + R.incSum + (R.d - R.incSum) - R.t1) < .01; });
  expect(ok).toBe(true);
  // guess game on the year recap
  await page.evaluate(() => openRecap(recapYears().at(-1)));
  const idx = kinds.y.indexOf("age");
  for (let i = 0; i < idx; i++) await page.keyboard.press("ArrowRight");
  await page.click('#story [data-guess="vorsichtiger"]');
  await expect(page.locator("#story .ag-a")).toBeVisible();
  await expect(page.locator("#story [data-age-txt]")).toContainText("Jahre alt");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#story .bk-c b")).not.toBeEmpty();
  expect(errors).toEqual([]);
});
