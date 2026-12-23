// Holding periods: deposit bonuses ("hold 5.000 € for 90 days") and locked tokens, with progress bars.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow, openNotes} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Haltefristen: Bonus eintragen, Fortschritt, Warnung bei zu wenig Guthaben, abhaken bucht Einkommen", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await page.click("#locks [data-lknew]");
  await page.click('#lk-k [data-k="bonus"]');
  await page.fill("#lk-n", "Testbank Einzahlungsbonus");
  await page.fill("#lk-amt", "5000");
  await page.fill("#lk-bon", "200");
  await page.fill("#lk-s", await page.evaluate(() => addDays(todayISO(), -30)));
  await page.click('[data-dd="90"]');
  await expect(page.locator("#lk-prev")).toContainText("90 Tage");
  await expect(page.locator("#lk-prev")).toContainText("noch 60 Tage");
  await expect(page.locator("#lk-prev")).toContainText("16,2 % p. a.");      // 200 / 5000 * 365 / 90
  await page.click("#lk-ok");
  const row = page.locator("#locks .lk-row").first();
  await expect(row).toContainText("Testbank Einzahlungsbonus");
  await expect(row).toContainText("noch 60 Tage");
  await expect(row).toContainText("Tag 30 von 90 · 33 %");
  await expect(row).toContainText("+€ 200 Bonus");
  await expect(row.locator(".lk-bar > span")).toHaveAttribute("style", /width:33\.3%/);
  await expect(page.locator("#locks .lk-sum")).toContainText("€ 5.000");
  // linked to an account with too little money on it → warning
  await page.evaluate(() => { const a = DB.accounts.find(x => !x.archived && (latest().values[x.id] || 0) > 0 && latest().values[x.id] < 5000); lockList()[0].acc = a.id; save(true); go(true); });
  await expect(page.locator("#locks .lk-warn")).toContainText("für den Bonus müssen € 5.000 drauf bleiben");
  // on the overview
  await page.goto("./#uebersicht");
  await expect(page.locator("#ov-locks")).toContainText("Testbank Einzahlungsbonus");
  // period over → tick off, the bonus goes into the income (undo takes it back)
  await page.evaluate(() => { const x = lockList()[0]; x.start = addDays(todayISO(), -91); x.end = addDays(todayISO(), -1); save(true); go(true); });
  await expect(page.locator("#ov-locks .lk-row")).toContainText("Frist vorbei");
  await openNotes(page);
  await expect(page.locator("#hc-open")).toBeVisible();
  await page.click("#ov-locks [data-lkdone]");
  await expect(page.locator(".toast")).toContainText("€ 200 als Einkommen gebucht");
  expect(await page.evaluate(() => DB.income.entries.filter(e => e.note === "Bonus: Testbank Einzahlungsbonus" && e.amount === 200).length)).toBe(1);
  await expect(page.locator("#ov-locks")).toBeEmpty();
  await page.click(".toast-undo");
  expect(await page.evaluate(() => [lockList()[0].done, DB.income.entries.some(e => e.note === "Bonus: Testbank Einzahlungsbonus")])).toEqual([undefined, false]);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Haltefristen: gesperrte Token mit Position verknüpft, bearbeiten und löschen", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await page.click("#locks [data-lknew]");
  await page.click('#lk-k [data-k="lock"]');
  await expect(page.locator("#lk-amt")).toBeHidden();
  const hid = await page.evaluate(() => allHoldings().find(({h}) => h.type === "crypto")?.h.id);
  if (hid) await page.selectOption("#lk-hold", hid);
  await page.fill("#lk-n", "Test-Token gesperrt");
  await page.fill("#lk-qty", "1200"); await page.fill("#lk-sym", "TST");
  await page.fill("#lk-d", "182");
  await page.click("#lk-ok");
  const row = page.locator("#locks .lk-row", {hasText: "Test-Token gesperrt"});
  await expect(row).toContainText("1.200 TST");
  await expect(row).toContainText("noch 182 Tage");
  await row.click();
  await page.fill("#lk-d", "30"); await page.click("#lk-ok");
  await expect(row).toContainText("noch 30 Tage");
  await row.click(); await page.click("#lk-del");
  await expect(page.locator("#locks .lk-row")).toHaveCount(0);
  await page.click(".toast-undo");
  await expect(page.locator("#locks .lk-row")).toHaveCount(1);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});
