// v76: salary timing in the month comparison, one-tap recurring income, and the Gratis tab.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Vormonatsvergleich: Gehalt am Monatsende zählt am 10. noch nicht als fehlend", async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-12-10T10:00:00"));
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => {
    const keep = e => !["2026-12", "2026-11"].includes(e.date.slice(0, 7));
    DB.income.entries = DB.income.entries.filter(keep); DB.income.orders = DB.income.orders.filter(keep);
    DB.income.deals = DB.income.deals.filter(x => !x.sellDate || keep({date: x.sellDate}));
    DB.income.entries.push(
      {id: "p1", type: "gehalt", date: "2026-11-28", amount: 3000, source: "Testfirma"},
      {id: "p2", type: "cashback", date: "2026-11-05", amount: 40, source: "Shoop"}, {id: "c2", type: "cashback", date: "2026-12-04", amount: 50, source: "Shoop"});
    incMonth = "2026-12"; save(true); go(true);
  });
  const c = page.locator("#inc-cmp");
  await expect(c).toContainText("Strich = Stand im November am 10.");
  const sal = c.locator(".icmp-row", {hasText: "Testfirma"});
  await expect(sal).toContainText("kommt ~28.");
  await expect(sal.locator(".icmp-pace")).toHaveAttribute("style", /left:0\.0%/);   // last month nothing had come by the 10th
  // total: by the 10th of November only 40 € had arrived, now 50 € → on track; forecast adds the salary
  await expect(c.locator(".icmp-tot .icmp-fill")).toHaveClass(/ok/);
  await expect(c.locator(".icmp-tot .hint")).toContainText("Im Plan");
  await expect(c.locator(".icmp-tot .hint")).toContainText("Testfirma (~28.)");
  await expect(c.locator(".icmp-tot .hint")).toContainText("€ 3.050");
  expect(errors).toEqual([]);
});

test("Schnell buchen: wiederkehrendes Einkommen mit einem Tipp, auch über den Plus-Knopf", async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-12-10T10:00:00"));
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => {
    DB.income.entries = DB.income.entries.filter(e => e.date < "2026-10-01");
    DB.income.entries.push({id: "z1", type: "zinsen", date: "2026-11-30", amount: 12.34, source: "Testbank"},
      {id: "s1", type: "gehalt", date: "2026-11-28", amount: 2500, source: "Testfirma"},
      {id: "k1", type: "cashback", date: "2026-11-03", amount: 5, source: "Einmalshop"});   // only once → not offered
    incMonth = "2026-12"; save(true); go(true);
  });
  const due = page.locator("#inc-due");
  await expect(due.locator(".qd-row")).toHaveCount(2);
  await expect(due).toContainText("Testbank");
  await expect(due).not.toContainText("Einmalshop");
  await due.locator(".qd-row", {hasText: "Testbank"}).locator("[data-qd-add]").click();
  await expect(page.locator(".toast")).toContainText("Zinsen von Testbank gebucht");
  expect(await page.evaluate(() => DB.income.entries.filter(e => e.source === "Testbank" && e.date === "2026-12-10" && e.amount === 12.34).length)).toBe(1);
  await expect(due.locator(".qd-row")).toHaveCount(1);
  await page.click(".toast-undo");
  await expect(due.locator(".qd-row")).toHaveCount(2);
  // edit with another amount: dialog comes prefilled
  await due.locator(".qd-row", {hasText: "Testfirma"}).locator("[data-qd-edit]").click();
  await expect(page.locator("#e-a")).toHaveValue("2.500,00");
  await page.fill("#e-a", "2600"); await page.click('#ef button[type="submit"]');
  await expect(due.locator(".qd-row")).toHaveCount(1);
  // via the + quick dialog
  await page.evaluate(() => quickDialog());
  await expect(page.locator("#qa-due .qd-row")).toHaveCount(1);
  await page.locator("#qa-due [data-qd-add]").click();
  await expect(page.locator("#qa-due")).toBeHidden();
  await expect(page.locator('[data-qa="sonstiges"]')).toBeVisible();
  await expect(page.locator('[data-qa="gratis"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("Gratis-Tab: eintragen, ein Tipp nochmal, Überblick nach Shop – zählt nicht zum Vermögen", async ({page}) => {
  const errors = await openWithDemo(page, "gratis");
  const nw = await page.evaluate(() => total(latest()) + incAdd());
  await expect(page.locator("#fr-list")).toContainText("Noch nichts Gratis");
  await page.click("#fr-add");
  await page.click('[data-fs="Starbucks"]');
  await page.fill("#f-i", "Kaffee");
  await page.fill("#f-v", "4,50");
  await page.click("#f-next");                                    // save & next
  await page.fill("#f-s", "McDonald's"); await page.fill("#f-i", "Burger"); await page.fill("#f-v", "6");
  await page.click('#ff button[type="submit"]');
  await expect(page.locator("#fr-list .fr-row")).toHaveCount(2);
  await expect(page.locator("#fr-kpis")).toContainText("€ 11");
  // one tap again
  await page.locator(".fr-chip", {hasText: "Kaffee"}).click();
  await expect(page.locator(".toast")).toContainText("Gratis eingetragen · Starbucks – Kaffee");
  await expect(page.locator("#fr-list .fr-row")).toHaveCount(3);
  await expect(page.locator("#fr-shops .fr-shop").first()).toContainText("Starbucks");
  await expect(page.locator("#fr-shops .fr-shop").first()).toContainText("2 ×");
  // prefill: choosing the shop takes the last item and value
  await page.click("#fr-add"); await page.click('[data-fs="Starbucks"]');
  await expect(page.locator("#f-i")).toHaveValue("Kaffee"); await expect(page.locator("#f-v")).toHaveValue("4,50");
  await page.click("[data-x]");
  expect(await page.evaluate(() => total(latest()) + incAdd())).toBe(nw);   // not in net worth
  expect(await page.evaluate(() => incomeItems().some(x => /Starbucks/.test(x.source)))).toBe(false);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});
