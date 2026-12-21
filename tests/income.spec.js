// Income entry (salary, cashback) and the savings rate.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");

test.beforeEach(async ({context}) => offline(context));

test("Gehalt schnell erfassen – Arbeitgeber ist fix", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  await page.click('[data-new="gehalt"]');
  await expect(page.locator("#e-emp")).toContainText("Demo GmbH");
  await page.keyboard.type("3.250");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => DB.income.entries.map(e => e.type + ":" + e.source + ":" + e.amount))).toEqual(["gehalt:Demo GmbH:3250"]);
  // second salary is prefilled
  await page.click('[data-new="gehalt"]');
  await expect(page.locator("#e-a")).not.toHaveValue("");
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});

test("Cashback über Chips, mehrere hintereinander", async ({page}) => {
  await openWithDemo(page, "einkommen");
  await page.click('[data-new="cashback"]');
  await page.click('.src-chip[data-src="Demo Cashback"]');
  await page.keyboard.type("4,20");
  await page.click("#e-next");
  await page.click('.src-chip[data-src="Demo Cashback"]');
  await page.keyboard.type("1,15");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => DB.income.entries.map(e => e.amount).sort())).toEqual([1.15, 4.2]);
});

test("Sparquote = Vermögenszuwachs / Einkommen", async ({page}) => {
  await openWithDemo(page);
  await page.evaluate(() => {
    DB.income.entries.push({id: "s9", type: "gehalt", date: "2026-09-15", amount: 3000, source: "Demo GmbH"},
                           {id: "s10", type: "gehalt", date: "2026-10-15", amount: 2800, source: "Demo GmbH"});
    save(true); incMonth = "2026-10";
  });
  await page.goto("./#einkommen");
  // Oktober: 77.490 − 75.530 = 1.960 € Zuwachs bei 2.800 € Einkommen → 70 %
  const card = page.locator("#inc-save");
  await expect(card).toContainText("70");
  await expect(card).toContainText("840"); // rechnerisch ausgegeben
  // Ø über Sep + Okt: (60 + 1.960) / 5.800 = 34,8 %
  await expect(card).toContainText("34,8");
});

test("Einkommen: Vormonatsvergleich je Quelle mit Fortschrittsbalken", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => {
    const M = todayISO().slice(0, 7), P = shiftMonth(M, -1), d = (m, day) => m + "-" + String(day).padStart(2, "0");
    DB.income.entries = DB.income.entries.filter(e => ![M, P].includes(e.date.slice(0, 7)));
    DB.income.orders = DB.income.orders.filter(o => ![M, P].includes(o.date.slice(0, 7)));
    DB.income.deals = DB.income.deals.filter(x => !x.sellDate || ![M, P].includes(x.sellDate.slice(0, 7)));
    DB.income.entries.push(
      {id: "p1", type: "gehalt", date: d(P, 1), amount: 3000, source: "Testfirma"}, {id: "c1", type: "gehalt", date: d(M, 1), amount: 1500, source: "Testfirma"},
      {id: "p2", type: "cashback", date: d(P, 5), amount: 40, source: "Shoop"}, {id: "c2", type: "cashback", date: d(M, 1), amount: 60, source: "Shoop"},
      {id: "p3", type: "zinsen", date: d(P, 28), amount: 25, source: "Tagesgeld"},
      {id: "c3", type: "sonstiges", date: d(M, 1), amount: 10, source: "Flohmarkt"});
    incMonth = M; save(true); go(true);
  });
  const c = page.locator("#inc-cmp");
  await expect(c).toContainText("Vergleich mit");
  // total: 1.570 of 3.065 last month
  await expect(c.locator(".icmp-tot")).toContainText("1.570");
  await expect(c.locator(".icmp-tot")).toContainText("3.065");
  await expect(c.locator(".icmp-tot")).toContainText("51,2 %");
  const row = n => c.locator(".icmp-row", {hasText: n});
  await expect(row("Testfirma")).toContainText("50,0 %");
  await expect(row("Testfirma").locator(".icmp-fill")).toHaveAttribute("style", /width:50\.0%/);
  await expect(row("Shoop")).toContainText("150,0 %");
  await expect(row("Shoop").locator(".icmp-over")).toHaveCount(1);       // more than last month
  await expect(row("Tagesgeld")).toContainText(/noch nichts|kommt ~28\./);   // came on the 28th last month
  await expect(row("Flohmarkt")).toContainText("neu");
  await expect(c.locator(".icmp-pace").first()).toBeAttached();          // the running month shows how far it is
  expect(await noOverflow(page)).toBe(true);
  // a past month: no progress mark
  await page.click("#m-prev");
  await expect(c.locator(".icmp-pace")).toHaveCount(0);
  expect(errors).toEqual([]);
});
