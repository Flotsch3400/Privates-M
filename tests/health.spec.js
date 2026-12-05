const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Gesundheitscheck findet Auffälliges und führt mit einem Knopf hin", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    accById("depot").holdings = [{id: "h1", type: "stock", symbol: "AAA", name: "Alpha AG", qty: 5, lastPrice: 10}, {id: "h2", type: "stock", symbol: "AAA", name: "Alpha AG", qty: 2, lastPrice: 10}];
    delete accById("depot").manual;
    DB.giftcards = [{id: "g", shop: "Amazon", kind: "digital", amount: 20, expires: d(5)}];
    DB.income.orders.push({id: "o", date: d(-20), restaurant: "Testpizza", own: 10, fee: 0, serviceRate: 0, discount: .1, participants: [{code: "AA", food: 12}]});
    save(true);
  });
  const titles = await page.evaluate(() => healthIssues().map(x => x.title));
  expect(titles.join(" | ")).toMatch(/doppelte Position/);
  expect(titles.join(" | ")).toMatch(/ohne Einstand/);
  expect(titles.join(" | ")).toMatch(/läuft bald ab/);
  expect(titles.join(" | ")).toMatch(/seit über 2 Wochen offen/);
  expect(titles.join(" | ")).toMatch(/Bankverbindung/);
  // overview shows a chip, the dialog leads to the right page
  await page.goto("./#uebersicht");
  await page.click("#hc-open");
  await page.locator("dialog .hc").filter({hasText: "läuft bald ab"}).locator("[data-hc]").click();
  await expect(page).toHaveURL(/#gutscheine$/);
  // Daten page lists it too
  await page.goto("./#daten");
  await expect(page.locator("#hc-card .hc").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("Gesundheitscheck: alles in Ordnung", async ({page}) => {
  await openWithDemo(page);
  await page.evaluate(() => { DB.accounts.forEach(a => a.holdings = []); DB.giftcards = []; DB.income.orders = []; store.set("last-backup", new Date().toISOString()); DB.snapshots.at(-1).date = todayISO(); save(true); });
  const left = await page.evaluate(() => healthIssues().filter(x => x.sev === "warn").map(x => x.title));
  expect(left).toEqual([]);
});
