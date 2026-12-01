// Payment QR codes (EPC) per colleague – synthetic bank data only.
const {test, expect} = require("@playwright/test");
const path = require("path"), fs = require("fs");
const {openWithDemo} = require("./helpers");
const QRLIB = fs.readFileSync(path.join(__dirname, "fixtures/qrcode-generator-1.4.4.min.js"), "utf8");
const BANK = "Demo Bank AG\n\nName:\nMax Mustermann\n\nIBAN:\nAT61 1904 3002 3457 3201\n\nBIC:\nDEMOATW1XXX";

test("Bankdaten einfügen, QR-Code pro Kollege mit Betrag und Zweck", async ({page}) => {
  await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/qrcode-generator/, r => r.fulfill({body: QRLIB, contentType: "application/javascript"}));
  const errors = await openWithDemo(page);
  expect(await page.evaluate(() => [ibanOk("AT61 1904 3002 3457 3201"), ibanOk("AT61 1904 3002 3457 3202")])).toEqual([true, false]);
  await page.evaluate(() => { const d = todayISO(); DB.income.orders.push(
    {id: "q1", date: d, restaurant: "Testpizza", own: 12, fee: 0, serviceRate: 0, discount: .1, participants: [{code: "AA", food: 14.5}, {code: "BB", food: 11}]},
    {id: "q2", date: d, restaurant: "Testburger", own: 10, fee: 0, serviceRate: 0, discount: .1, participants: [{code: "AA", food: 9.25}]}); save(true); });
  await page.goto("./#lieferando");
  // first time: asks for the bank details, pasted as they come from the bank
  await page.click('[data-qrd="AA"]');
  await page.fill("#bk-paste", BANK);
  await expect(page.locator("#bk-n")).toHaveValue("Max Mustermann");
  await expect(page.locator("#bk-i")).toHaveValue("AT61 1904 3002 3457 3201");
  await expect(page.locator("#bk-b")).toHaveValue("DEMOATW1XXX");
  await expect(page.locator("#bk-msg")).toContainText("geprüft");
  await page.click('#bk button[type="submit"]');
  // then the code for everything AA owes
  await expect(page.locator("#qr-box svg")).toBeVisible();
  await expect(page.locator(".qr-amt")).toHaveText("€ 23,75");
  const payload = await page.evaluate(() => epcPayload(myBank(), 23.75, debtPurpose(openDebts().find(d => d.code === "AA").items)));
  expect(payload.split("\n").slice(0, 8)).toEqual(["BCD", "002", "1", "SCT", "DEMOATW1XXX", "Max Mustermann", "AT611904300234573201", "EUR23.75"]);
  expect(payload).toContain("Lieferando Test");
  // per order in "Texte"
  await page.click("dialog [data-x]");
  await page.click('#lf-orders [data-texts="q1"]');
  await page.click('dialog [data-qr="1"]');
  await expect(page.locator(".qr-amt")).toHaveText("€ 11,00");
  expect(errors).toEqual([]);
});
