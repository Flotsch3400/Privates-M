// "Zuletzt": how long ago was the hairdresser, the dentist …? Synthetic data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow, openNotes} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Zuletzt: Friseur aus Vorschlag anlegen, wie lang her, Heute gemacht mit Rückgängig, bleibt gespeichert", async ({page}) => {
  const errors = await openWithDemo(page, "zuletzt");
  await page.click('[data-las="Friseur"]');
  await expect(page.locator("#la-n")).toHaveValue("Friseur"); await expect(page.locator("#la-e")).toHaveValue("6");
  await page.fill("#la-d", await page.evaluate(() => addDays(todayISO(), -50)));
  await page.click('dialog button[type="submit"]');
  const c = page.locator(".la");
  await expect(c.locator("b").first()).toHaveText("vor 7 Wochen");
  await expect(c).toContainText("50 Tage"); await expect(c).toContainText("seit 8 Tagen fällig");
  await expect(page.locator('[data-las="Friseur"]')).toHaveCount(0);
  await page.goto("./#uebersicht"); await openNotes(page);
  await expect(page.locator("#ov-notes")).toContainText("Friseur ist wieder fällig");
  await page.goto("./#zuletzt");
  await c.locator("[data-ladone]").click();
  await expect(c.locator("b").first()).toHaveText("heute"); await expect(c).toContainText("Heute gemacht");
  await page.click(".toast-undo");
  await expect(c.locator("b").first()).toHaveText("vor 7 Wochen");
  await c.locator("[data-ladone]").click();
  await page.reload();
  await expect(c.locator("b").first()).toHaveText("heute");
  await c.locator("[data-laopen]").click();
  await expect(page.locator(".la-hist")).toContainText("50 Tage danach");
  await page.locator("[data-larm]").first().click();
  await expect(c.locator("b").first()).toHaveText("vor 7 Wochen");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Zuletzt: eigenes ohne Datum und Erinnerung, falsche Eingaben, bearbeiten, löschen mit Rückgängig", async ({page}) => {
  const errors = await openWithDemo(page, "zuletzt");
  await page.click("#la-new"); await page.click('dialog button[type="submit"]');
  await expect(page.locator("#la-n")).toHaveAttribute("aria-invalid", "true");
  await page.fill("#la-n", "Oma <b>besucht</b>"); await page.fill("#la-e", "1,5"); await page.click('dialog button[type="submit"]');
  await expect(page.locator("#la-e")).toHaveAttribute("aria-invalid", "true");
  await page.fill("#la-e", ""); await page.click('[data-emo="👵"]'); await page.click('dialog button[type="submit"]');
  const c = page.locator(".la");
  await expect(c).toContainText("Oma <b>besucht</b>"); await expect(c).toContainText("noch kein Datum");
  await c.locator("[data-laopen]").click(); await page.fill("#la-n", "Oma besucht"); await page.click('dialog button[type="submit"]');
  await expect(c).toContainText("Oma besucht");
  await c.locator("[data-laopen]").click(); await page.click("#la-x");
  await expect(c).toHaveCount(0);
  await page.click(".toast-undo");
  await expect(c).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("Zuletzt: Zeitangaben, Fälligkeit und Reihenfolge", async ({page}) => {
  await openWithDemo(page);
  const r = await page.evaluate(() => {
    const d = n => [{id: "l" + n, date: addDays(todayISO(), -n)}], X = (name, n, every) => ({id: name, name, icon: "📌", every, log: n == null ? [] : d(n)});
    return {t: [0, 1, 13, 14, 60, 183, 365, 730, 913].map(agoTxt), o: lastSort([X("leer", null, null), X("frei", 400, null), X("ok", 5, {n: 1, u: "y"}), X("fällig", 30, {n: 2, u: "w"}), X("bald", 40, {n: 6, u: "w"})]).map(o => o.x.name + ":" + o.R.st)};
  });
  expect(r.t).toEqual(["heute", "gestern", "vor 13 Tagen", "vor 2 Wochen", "vor 9 Wochen", "vor 6 Monaten", "vor 12 Monaten", "vor 2 Jahren", "vor 2,5 Jahren"]);
  expect(r.o).toEqual(["fällig:over", "bald:soon", "ok:ok", "frei:free", "leer:none"]);
});

test("Zuletzt: Einträge von PC und iPhone werden zusammengeführt", async ({page}) => {
  await openWithDemo(page);
  const r = await page.evaluate(() => {
    const base = JSON.parse(JSON.stringify(DB)); base.lasts = [{id: "a", name: "Friseur", icon: "💇", every: null, log: [{id: "1", date: "2026-01-01"}]}];
    const A = JSON.parse(JSON.stringify(base)), B = JSON.parse(JSON.stringify(base));
    A.lasts[0].log.push({id: "2", date: "2026-02-01"}); B.lasts[0].log.push({id: "3", date: "2026-03-01"}); B.lasts.push({id: "b", name: "Zahnarzt", icon: "🦷", every: null, log: []});
    const M = mergeStates(base, A, B, "mine"); return [M.data.lasts.map(x => x.name), M.data.lasts[0].log.length, M.conflicts.length];
  });
  expect(r).toEqual([["Friseur", "Zahnarzt"], 3, 0]);
});

test("Alle drei Tage: Handtücher mit eigenem Symbol", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { location.hash = "#zuletzt"; });
  await page.locator('[data-las="Duschhandtuch wechseln"]').click();
  await expect(page.locator("#la-e")).toHaveValue("3"); await expect(page.locator("#la-u")).toHaveValue("d");
  await expect(page.locator('[data-emo="duschtuch"][aria-pressed="true"] svg')).toBeVisible();
  await page.fill("#la-d", await page.evaluate(() => addDays(todayISO(), -4))); await page.click('#la-f [type="submit"]');
  const c = page.locator(".la", {hasText: "Duschhandtuch"});
  await expect(c).toContainText("seit 1 Tag fällig · alle 3 Tage"); await expect(c.locator(".la-ic svg")).toBeVisible();
  await c.locator("[data-ladone]").click(); await expect(c).toHaveClass(/ ok/); await expect(c).toContainText("wieder am");
  // any other number of days by hand
  await page.click("#la-new"); await page.fill("#la-n", "Blumen gießen"); await page.fill("#la-e", "10"); await page.selectOption("#la-u", "d"); await page.click('[data-emo="handtuch"]'); await page.click('#la-f [type="submit"]');
  await expect(page.locator(".la", {hasText: "Blumen"})).toContainText("alle 10 Tage");
  expect(await page.evaluate(() => [everyTxt({n: 1, u: "d"}), lastInfo({log: [{date: addDays(todayISO(), -1)}], every: {n: 1, u: "d"}}).left])).toEqual(["jeden Tag", 0]);
  if (process.env.SHOT) { await page.waitForTimeout(3500); await page.screenshot({path: `${process.env.SHOT}/z-${test.info().project.name}.png`, fullPage: true}); await page.locator(".la-main").first().click(); await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT}/z2-${test.info().project.name}.png`}); }
  expect(errors).toEqual([]);
});
