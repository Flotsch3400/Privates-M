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
  await page.click('[data-swap="geschenk"]');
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
  expect(await btns()).toEqual(["zinsen", "cashback", "order", "monat", "gehalt", "dividende", "deal", "geschenk", "sonstiges"]);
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
  expect(new Set(g.flat()).size).toBe(g.flat().length); expect(g.flat()).toHaveLength(19);
  await page.click('[data-qa="umbuchung"]');
  await page.evaluate(() => { const u = store.get("used", {}); u.position = u.geschenk = "2020-01-01"; store.set("used", u); quickDialog(); });
  await expect(page.locator("dialog [data-qa]").first()).toHaveAttribute("data-qa", "umbuchung");
  expect(errors).toEqual([]);
});

test("Dividende: Aktien aus dem Depot stehen zur Wahl, zählt zum Einkommen, wird nicht jeden Monat erwartet", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => { DB.income.entries = []; DB.income.orders = []; DB.income.deals = []; const a = DB.accounts.find(x => x.cat === "wertpapiere"); a.holdings = [{id: "h1", type: "stock", name: "Muster AG", symbol: "MUS", qty: 1}]; save(true); go(true); });
  await page.click('[data-new="dividende"]'); await expect(page.locator("dialog h2")).toHaveText("Dividende erfassen");
  await page.click('.src-chip[data-src="Muster AG"]'); await page.fill("#e-a", "12,34"); await page.click('dialog button[type="submit"]');
  await expect(page.locator("#inc-types")).toContainText("Dividende"); await expect(page.locator("#inc-kpis")).toContainText("€ 12");
  expect(await page.evaluate(() => [DB.income.entries[0].type, DB.income.entries[0].source, DB.income.entries[0].amount])).toEqual(["dividende", "Muster AG", 12.34]);
  expect(await noOverflow(page)).toBe(true);
  if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({path: `${process.env.SHOT}/dv-${test.info().project.name}-1.png`}); await page.click('[data-new="dividende"]'); await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT}/dv-${test.info().project.name}-2.png`}); await page.keyboard.press("Escape"); }
  expect(await page.evaluate(() => { const T = todayISO().slice(0, 7); DB.income.entries = [1, 2].map(k => ({id: "d" + k, type: "dividende", date: shiftMonth(T, -k) + "-05", amount: 5, source: "Muster AG"})); return incDue().length; })).toBe(0);
  // booked as interest so far → one tap moves it
  await page.evaluate(() => { DB.income.entries = [{id: "x", type: "zinsen", date: todayISO(), amount: 20, source: "Muster AG"}]; save(true); entryDialog("zinsen", DB.income.entries[0], () => go(true)); });
  await page.click('[data-swap="dividende"]'); expect(await page.evaluate(() => DB.income.entries[0].type)).toBe("dividende");
  expect(errors).toEqual([]);
});
