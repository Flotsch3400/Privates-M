// Income type "Geschenk" and "recently used first" when entering things. Synthetic data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Geschenk: ohne Quelle möglich, zählt zum Einkommen, wird nächsten Monat nicht erwartet, lässt sich verschieben", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => { DB.income.entries = []; DB.income.orders = []; DB.income.deals = []; save(true); go(true); });
  await page.click('[data-new="geschenk"]');
  await expect(page.locator("dialog")).toContainText("Von wem?");
  await page.fill("#e-a", "50"); await page.click('dialog button[type="submit"]');
  await expect(page.locator("#inc-kpis")).toContainText("€ 50");
  await expect(page.locator("#inc-types")).toContainText("Geschenk");
  expect(await noOverflow(page)).toBe(true);
  // a gift of last month is not "still missing"
  const due = await page.evaluate(() => { const T = todayISO().slice(0, 7), d = k => shiftMonth(T, -k) + "-05"; DB.income.entries = [1, 2].flatMap(k => [{id: "g" + k, type: "geschenk", date: d(k), amount: 50, source: "Oma"}, {id: "s" + k, type: "sonstiges", date: d(k), amount: 5, source: "Flohmarkt"}]); save(true); go(true); return incDue().map(x => x.type); });
  expect(due).toEqual(["sonstiges"]);
  // an older "Sonstiges" entry can become a gift
  await page.evaluate(() => { DB.income.entries = [{id: "x", type: "sonstiges", date: todayISO(), amount: 20, source: ""}]; save(true); entryDialog("sonstiges", DB.income.entries[0], () => go(true)); });
  await page.click("#e-swap");
  expect(await page.evaluate(() => DB.income.entries[0].type)).toBe("geschenk");
  await page.click(".toast-undo");
  expect(await page.evaluate(() => DB.income.entries[0].type)).toBe("sonstiges");
  expect(errors).toEqual([]);
});

test("Einkommen erfassen: zuletzt Genutztes vorne – Knöpfe, Quellen und Restaurants", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => { const d = n => addDays(todayISO(), -n); store.set("used", {}); DB.income.orders = []; DB.income.deals = [];
    DB.income.settings.sources = {cashback: ["Nie"], zinsen: [], sonstiges: [], geschenk: []};
    DB.income.entries = [...[30, 31, 32].map(n => ({id: "a" + n, type: "cashback", date: d(n), amount: 1, source: "Oft"})), {id: "b", type: "cashback", date: d(3), amount: 1, source: "Neulich"}, {id: "c", type: "zinsen", date: d(1), amount: 1, source: "Demobank"}, {id: "f", type: "sonstiges", date: addDays(todayISO(), 9), amount: 1, source: ""}]; save(true); go(true); });
  const btns = () => page.$$eval(".head .quick .btn", l => l.map(b => b.dataset.use));
  expect(await btns()).toEqual(["zinsen", "cashback", "order", "monat", "gehalt", "deal", "geschenk", "sonstiges"]);
  await page.click('[data-new="cashback"]');
  expect(await page.$$eval(".src-chip", l => l.map(b => b.dataset.src))).toEqual(["Neulich", "Oft", "Nie"]);
  await page.keyboard.press("Escape");
  await page.click('[data-new="geschenk"]'); await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".head .quick .btn.primary")).toHaveText(/Geschenk/);
  expect((await btns()).slice(0, 3)).toEqual(["geschenk", "cashback", "zinsen"]);
  expect(errors).toEqual([]);
});

test("Plus-Menü: die vier zuletzt benutzten oben, der Rest in fester Reihenfolge", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { store.set("used", {position: "2099-01-02T00:00:00Z", geschenk: "2099-01-01T00:00:00Z"}); quickDialog(); });
  const g = await page.$$eval("dialog .qa-grid", l => l.map(x => [...x.querySelectorAll("[data-qa]")].map(b => b.dataset.qa)));
  expect(g).toHaveLength(2); expect(g[0].length).toBeLessThanOrEqual(4);
  expect(g[0].slice(0, 2)).toEqual(["position", "geschenk"]);
  expect(new Set(g.flat()).size).toBe(g.flat().length); expect(g.flat()).toHaveLength(17);
  await page.click('[data-qa="umbuchung"]');
  await page.evaluate(() => { const u = store.get("used", {}); u.position = u.geschenk = "2020-01-01"; store.set("used", u); quickDialog(); });
  await expect(page.locator("dialog [data-qa]").first()).toHaveAttribute("data-qa", "umbuchung");
  expect(errors).toEqual([]);
});
