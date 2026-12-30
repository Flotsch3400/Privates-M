// "Freunde": who did I meet, how often, one box per day. Invented names only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));
const seed = page => page.evaluate(() => { const t = todayISO(), d = n => addDays(t, -n);
  DB.meets = [["a", 3, ["Bernd"], "Kaffee"], ["b", 10, ["Bernd", "Anna"], "Essen"], ["b2", 10, ["Bernd"], ""], ["c", 40, ["Anna", "Cem Test", "Dora"], ""], ["e", 60, ["Bernd"], "Kino"], ["p", -5, ["Dora"], "Fortgehen"]].map(([id, n, who, what]) => ({id, date: d(n), who, what, note: ""})); store.set("fd-per", "all"); save(true); go(true); });

test("Freunde: erstes Treffen anlegen, ein Tipp für heute, Rückgängig, bleibt gespeichert", async ({page}) => {
  const errors = await openWithDemo(page, "freunde"), M = () => page.evaluate(() => DB.meets.map(m => m.who));
  await page.click("#fd-new"); await page.click('#mt [type="submit"]'); await expect(page.locator("#mt-n")).toHaveAttribute("aria-invalid", "true");
  await page.fill("#mt-n", "Bernd, anna und <b>Cem</b>"); await page.press("#mt-n", "Enter"); await expect(page.locator('#mt-p [aria-pressed="true"]')).toHaveCount(3);
  await page.click('[data-mtd="-1"]'); await page.click('[data-mtw="Essen"]'); await page.click('#mt [type="submit"]');
  expect(await M()).toEqual([["Bernd", "anna", "<b>Cem</b>"]]); await expect(page.locator(".head p")).toContainText("gestern");
  await page.click('[data-fdq="Bernd"]'); await page.click('[data-fdq="anna"]'); expect(await M()).toHaveLength(2); expect((await M())[1]).toEqual(["Bernd", "anna"]);      // two taps, one meeting
  await expect(page.locator('[data-fdq="anna"]')).toHaveAttribute("aria-pressed", "true"); await page.locator(".toast-undo").last().click(); expect((await M())[1]).toEqual(["Bernd"]);
  await page.click("#fd-new"); await page.fill("#mt-n", "ANNA"); await page.click('#mt [type="submit"]'); expect((await M())[2]).toEqual(["anna"]);                        // known spelling
  await page.reload(); await expect(page.locator("#fd-list .fd-row")).toHaveCount(3); expect(await noOverflow(page)).toBe(true); expect(errors).toEqual([]);
});

test("Freunde: Kalender mit Kasten pro Tag, Rangliste zählt Tage, umbenennen, planen, löschen", async ({page}) => {
  const errors = await openWithDemo(page, "freunde"); await seed(page);
  const rank = () => page.$$eval("#fd-rank .fd-row", l => l.map(r => [r.dataset.friend, r.lastElementChild.textContent])), day = n => page.evaluate(k => addDays(todayISO(), k), n);
  expect(await rank()).toEqual([["Bernd", "3×"], ["Anna", "2×"], ["Cem Test", "1×"], ["Dora", "1×"]]);
  await page.click('#fd-mode [data-v="90"]'); await expect(page.locator(".fd-cd.on")).toHaveCount(4); await expect(page.locator(`[data-day="${await day(-10)}"] .x2`)).toHaveText("+1"); expect(await noOverflow(page)).toBe(true);
  await page.click(`[data-day="${await day(-20)}"]`); await expect(page.locator("#mt-d")).toHaveValue(await day(-20)); await page.click('#mt-p >> text=Anna'); await page.click('#mt [type="submit"]'); await expect(page.locator(".fd-cd.on")).toHaveCount(5);
  await page.click(`[data-day="${await day(-10)}"]`); await expect(page.locator("dialog .fd-row")).toHaveCount(2); await page.keyboard.press("Escape");
  await page.click('#fd-mode [data-v="y"]'); await expect(page.locator(".sp-heat i.on")).toHaveCount(5); await page.click('#fd-mode [data-v="m"]');
  const plan = await day(5), cur = await page.evaluate(() => todayISO().slice(0, 7)); if (plan.slice(0, 7) !== cur) await page.click('[data-calm="1"]'); await expect(page.locator(`[data-day="${plan}"]`)).toHaveClass(/plan/);
  // rename into an existing friend joins both, undo separates them again
  await page.click('[data-friend="Cem Test"]'); await page.fill("#fd-n", "anna"); await page.click('#fd [type="submit"]'); expect((await rank()).map(x => x[0])).toEqual(["Bernd", "Anna", "Dora"]);
  await page.locator(".toast-undo").last().click(); expect(await rank()).toHaveLength(4);
  await page.click('[data-friend="Dora"]'); await expect(page.locator("dialog")).toContainText("geplant am"); await page.locator("dialog .fd-row").first().click(); await page.click("#mt-x"); expect(await page.evaluate(() => DB.meets.some(m => m.id === "p"))).toBe(false);
  await page.locator(".toast-undo").last().click(); expect(await page.evaluate(() => DB.meets.some(m => m.id === "p"))).toBe(true); expect(errors).toEqual([]);
});

test("Freunde: Sync führt Treffen von beiden Geräten zusammen", async ({page}) => {
  await openWithDemo(page, "freunde");
  expect(await page.evaluate(() => { const base = JSON.parse(JSON.stringify(DB)); base.meets = [{id: "1", date: "2026-01-01", who: ["Bernd"], what: "", note: ""}]; const A = JSON.parse(JSON.stringify(base)), B = JSON.parse(JSON.stringify(base));
    A.meets.push({id: "2", date: "2026-01-02", who: ["Anna"], what: "", note: ""}); B.meets.push({id: "3", date: "2026-01-03", who: ["Cem"], what: "", note: ""}); B.meets[0].who = ["Bernd", "Dora"]; const M = mergeStates(base, A, B, "mine"); return [M.data.meets.map(m => m.id).sort(), M.data.meets.find(m => m.id === "1").who, M.conflicts.length]; })).toEqual([["1", "2", "3"], ["Bernd", "Dora"], 0]);
});
