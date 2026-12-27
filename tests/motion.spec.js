// Small movements: they show what changed, can be turned around halfway, and stay off with reduced motion.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));
const anims = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].flatMap(e => e.getAnimations()).length, sel);
const seed = page => page.evaluate(() => { const t = todayISO(); DB.spends = [[1, 5, "Billa"], [1, 7, "Hofer"], [1, 9, "Spar"]].map(([d, a, n], i) => ({id: "s" + i, date: addDays(t, -40), amount: a, cat: "markt", note: n})); DB.giftcards = [["Zalando", 10, 90], ["Ikea", 50, 200]].map(([shop, amount, d], i) => ({id: "g" + i, shop, amount, kind: "digital", expires: addDays(t, d)})); save(true); });

test("Löschen gleitet hinaus, Rückgängig bringt den Eintrag an dieselbe Stelle", async ({page}) => {
  const errors = await openWithDemo(page); await seed(page);
  await page.evaluate(() => { location.hash = "#ausgaben"; }); await expect(page.locator("#xp-t")).toBeVisible();
  await page.evaluate(() => { spendMonth = monthOf(DB.spends[0].date); go(true); document.querySelector("#xm-prev").click(); if (!document.querySelector("#xp-list .plat-row")) document.querySelector("#xm-prev").click(); });
  const rows = page.locator("#xp-list .plat-row b"); await expect(rows).toHaveText(["Billa", "Hofer", "Spar"]);
  await rows.nth(1).click(); await page.click("[data-del]");
  await expect(page.locator(".mv-ghost")).toHaveCount(0); await expect(rows).toHaveText(["Billa", "Spar"]);
  await page.locator(".toast-undo").click(); await expect(rows).toHaveText(["Billa", "Hofer", "Spar"]);
  await page.waitForTimeout(500);
  // the ghost and the moving rows really exist
  const r = await page.evaluate(async () => { const el = document.querySelector("#xp-list .plat-row"); el.scrollIntoView({block: "center"}); el.click(); document.querySelector("[data-del]").click(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); return [document.querySelectorAll(".mv-ghost").length, [...document.querySelectorAll("#xp-list .plat-row")].filter(e => e.getAnimations().some(a => a.id === "mv")).length]; });
  expect(r).toEqual([1, 2]); expect(errors).toEqual([]);
});

test("Umschalter gleiten, sortierte Karten wandern, Zahlen zählen und enden genau", async ({page}) => {
  const errors = await openWithDemo(page); await seed(page); await page.evaluate(() => { location.hash = "#gutscheine"; }); await expect(page.locator("#gc-s")).toBeVisible(); await page.waitForTimeout(400);
  const r = await page.evaluate(async () => { document.querySelector('#gc-s [data-v="betrag"]').click(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); const a = [document.querySelectorAll("#gc-s .thumb").length, [...document.querySelectorAll(".gc")].filter(e => e.getAnimations().some(a => a.id === "mv")).length]; await new Promise(f => setTimeout(f, 90)); document.querySelector('#gc-s [data-v="ablauf"]').click(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); return [...a, document.querySelectorAll("#gc-s .thumb").length]; });
  expect(r).toEqual([1, 2, 1]); await expect(page.locator(".thumb")).toHaveCount(0);
  await page.evaluate(() => { location.hash = "#ausgaben"; }); await page.waitForTimeout(300);
  await page.fill("#xp-t", "1234 Billa"); await page.keyboard.press("Enter"); await expect(page.locator("#xp-kpis .v").first()).toHaveText("€ 1.234");
  await page.fill("#xp-t", "1000 Billa"); await page.keyboard.press("Enter"); await expect(page.locator("#xp-kpis .v").first()).toHaveText("€ 2.234"); expect(errors).toEqual([]);
});

test("Aufklappen lässt sich mittendrin umkehren", async ({page}) => {
  const errors = await openWithDemo(page, "ausgaben"); await page.evaluate(() => spendImport(() => {})); await page.waitForTimeout(500);
  const r = await page.evaluate(async () => { const d = document.querySelector(".xp-help"), s = d.querySelector("summary"), w = ms => new Promise(f => setTimeout(f, ms)), h = () => d.getBoundingClientRect().height, a = h(); s.click(); await w(90); const mid = h(); s.click(); const turn = h(); await w(450); return [mid > a, Math.abs(turn - mid) < 40, Math.abs(h() - a) < 1.5, d.open]; });
  expect(r).toEqual([true, true, true, false]);
  await page.click(".xp-help summary"); await expect(page.locator(".xp-help")).toHaveAttribute("open", ""); await expect(page.locator(".xp-help li").last()).toBeVisible(); expect(errors).toEqual([]);
});

test("Übersicht: Blöcke lassen sich ziehen, die anderen machen Platz", async ({page}) => {
  const errors = await openWithDemo(page); await page.evaluate(() => ovDialog(document.querySelector("#view"))); await page.waitForTimeout(600);
  const names = () => page.evaluate(() => ovLayout().map(x => x.k)), before = await names();
  await page.evaluate(() => { const rows = [...document.querySelectorAll("#dlg .mv-row")], g = rows[0].querySelector(".grip"), a = rows[0].getBoundingClientRect(), b = rows[2].getBoundingClientRect(), y = a.top + a.height / 2, ev = (t, yy) => g.dispatchEvent(new PointerEvent(t, {pointerId: 1, clientX: 30, clientY: yy, bubbles: true, button: 0})); ev("pointerdown", y); ev("pointermove", b.top + b.height / 2 + 6); window._room = rows[1].style.transform; ev("pointerup", b.top + b.height / 2 + 6); });
  expect(await page.evaluate(() => window._room)).toContain("translateY(-"); expect(await names()).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
  await page.locator("#dlg [data-down]").first().click(); expect((await names())[0]).toBe(before[2]); expect(errors).toEqual([]);
});

test("Vor kommt von rechts, zurück von links; Auge wird durchgestrichen", async ({page}) => {
  const errors = await openWithDemo(page); await page.waitForTimeout(400);
  const from = () => page.evaluate(() => document.querySelector("#view").getAnimations().map(a => a.effect.getKeyframes()[0].transform).at(-1));
  await page.evaluate(() => { location.hash = "#einkommen"; }); await page.waitForFunction(() => route === "einkommen"); expect(await from()).toBe("translateX(35px)");
  await page.evaluate(() => { location.hash = "#uebersicht"; }); await page.waitForFunction(() => route === "uebersicht"); expect(await from()).toBe("translateX(-35px)");
  const p = await page.evaluate(() => PRIV); await page.evaluate(() => togglePriv()); await expect(page.locator(".hero .eye-m")).toHaveClass(p ? /^(?!.*off)/ : /off/); expect(await noOverflow(page)).toBe(true); expect(errors).toEqual([]);
});

test("Weniger Bewegung: nichts gleitet, alles funktioniert", async ({page}) => {
  await page.emulateMedia({reducedMotion: "reduce"}); const errors = await openWithDemo(page); await seed(page); await page.evaluate(() => { location.hash = "#gutscheine"; }); await expect(page.locator("#gc-s")).toBeVisible();
  await page.click('#gc-s [data-v="betrag"]'); await expect(page.locator(".gc").first()).toContainText("Ikea"); expect(await page.locator(".thumb,.mv-ghost,.spot").count()).toBe(0); expect(await anims(page, ".gc")).toBe(0); expect(errors).toEqual([]);
});
