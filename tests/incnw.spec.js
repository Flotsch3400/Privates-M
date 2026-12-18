// Income booked after the last valuation is added to today's net worth (Vermögen + overview), with a switch.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Einkommen seit der letzten Bewertung wird zum Vermögen dazugerechnet", async ({page}) => {
  const errors = await openWithDemo(page, "konten");
  const base = await page.evaluate(() => {
    const L = latest();
    // drop whatever demo income is newer than the valuation, then book two synthetic entries after it
    DB.income.entries = DB.income.entries.filter(e => e.date <= L.date);
    DB.income.orders = DB.income.orders.filter(o => o.date <= L.date);
    DB.income.deals = DB.income.deals.filter(d => !d.sellDate || d.sellDate <= L.date);
    const d = addDays(L.date, 1) > todayISO() ? todayISO() : addDays(L.date, 1);
    DB.income.entries.push({id: "iT1", type: "gehalt", date: d, amount: 2000, source: "Testfirma"}, {id: "iT2", type: "cashback", date: d, amount: 50, source: "Testshop"});
    save(true); go(true);
    return Math.round(DB.accounts.filter(a => !a.archived).reduce((t, a) => t + accNow(a), 0));
  });
  const card = page.locator("#k-inc .inc-since");
  await expect(card).toContainText("Eingerechnet: +€ 2.050 Einkommen seit der Bewertung");
  await expect(card).toContainText("Gehalt € 2.000");
  await expect(card).toContainText("Cashback € 50");
  await expect(page.locator("#k-kpis .kpi").first()).toContainText("inkl. +€ 2.050 Einkommen");
  expect(await page.evaluate(() => Math.round(nwLive()))).toBeGreaterThanOrEqual(base + 2049);
  // switch off → no longer counted
  await page.locator("#is-sw").evaluate(el => el.click());
  await expect(card).toContainText("Nicht eingerechnet");
  await expect(page.locator("#k-kpis .kpi").first()).not.toContainText("Einkommen");
  expect(await page.evaluate(() => DB.income.settings.nwInc)).toBe(false);
  await page.locator("#is-sw").evaluate(el => el.click());
  // overview chip
  await page.goto("./#uebersicht");
  await expect(page.locator("#live-chip .inc-chip")).toContainText("inkl. +€ 2.050 Einkommen");
  await page.goto("./#konten");
  await noOverflow(page);
  expect(errors).toEqual([]);
});
