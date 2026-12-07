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

test("Einrichtungs-Link hinterlegt die Bankverbindung, ungültiger wird abgelehnt", async ({page}) => {
  const errors = await openWithDemo(page);
  const link = b => "./#bank=" + Buffer.from(JSON.stringify(b)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await page.goto(link({n: "Max Müller", i: "AT61 1904 3002 3457 3202", b: "DEMOATW1XXX"}));   // wrong check digits
  await expect(page.locator(".toast")).toContainText("ungültig");
  expect(await page.evaluate(() => myBank())).toBe(null);
  await page.goto(link({n: "Max Müller", i: "AT61 1904 3002 3457 3201", b: "DEMOATW1XXX"}));
  await expect(page.locator(".toast")).toContainText("Bankverbindung hinterlegt");
  expect(await page.evaluate(() => myBank())).toEqual({name: "Max Müller", iban: "AT611904300234573201", bic: "DEMOATW1XXX"});
  expect(page.url()).toMatch(/#lieferando$/);                       // the details do not stay in the address
  expect(errors).toEqual([]);
});

test("One-Pager pro Bestellung: alle offenen QR-Codes mit Kürzel und Betrag, druckfertig", async ({page}) => {
  await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/qrcode-generator/, r => r.fulfill({body: QRLIB, contentType: "application/javascript"}));
  const errors = await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.bank = {name: "Max Mustermann", iban: "AT611904300234573201", bic: "DEMOATW1XXX"};
    DB.income.orders.push({id: "p1", date: todayISO(), restaurant: "Testpizza", own: 12, fee: 0, serviceRate: 0, discount: .1,
      participants: [{code: "AA", food: 14.5}, {code: "BB", food: 11}, {code: "CC", food: 9, paid: true}, {code: "DD", food: 12.2}]}); save(true);
    window.__printed = 0; window.print = () => { window.__printed++; }; });
  await page.goto("./#lieferando");
  await page.click('#lf-orders [data-texts="p1"]');
  await page.click("#m-print");
  const sheet = page.locator("dialog .ps-sheet");
  await expect(sheet.locator(".ps-card")).toHaveCount(4);
  await expect(sheet.locator(".ps-card svg")).toHaveCount(3);          // CC already paid → no code
  await expect(sheet.locator(".ps-card").nth(0)).toContainText("AA");
  await expect(sheet.locator(".ps-card").nth(0)).toContainText("14,50 €");
  await expect(sheet.locator(".ps-card.paid")).toContainText("bezahlt");
  await expect(sheet).toContainText("Max Mustermann");
  await expect(sheet).toContainText("37,70 €");                        // open total
  await page.click("#ps-print");
  await expect.poll(() => page.evaluate(() => window.__printed)).toBe(1);
  await page.emulateMedia({media: "print"});
  await expect(page.locator("#print-root .ps-card")).toHaveCount(4);
  await expect(page.locator("#print-root")).toBeVisible();
  await expect(page.locator("#view")).toBeHidden();
  expect(errors).toEqual([]);
});

test("Gedruckte QR-Codes haben ihre eigenen Farbverläufe (sichtbar im Druck)", async ({page}) => {
  await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/qrcode-generator/, r => r.fulfill({body: QRLIB, contentType: "application/javascript"}));
  await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.bank = {name: "Max Mustermann", iban: "AT611904300234573201", bic: ""};
    DB.income.orders.push({id: "p2", date: todayISO(), restaurant: "Testpizza", own: 12, fee: 0, serviceRate: 0, discount: .1, participants: [{code: "AA", food: 14.5}]}); save(true); window.print = () => {}; });
  await page.goto("./#lieferando");
  await page.click('#lf-orders [data-texts="p2"]'); await page.click("#m-print"); await page.click("#ps-print");
  const ok = await page.evaluate(() => { const g = document.querySelector("#print-root svg g[fill]"), id = g.getAttribute("fill").match(/#([^)]+)/)[1], def = document.getElementById(id); return !!def && !!def.closest("#print-root"); });
  expect(ok).toBe(true);
  await expect(page.locator("#print-root svg text")).toHaveText("AA");
});

test("Pro Person mit einem Klick: Text + QR-Bild in die Zwischenablage", async ({page, context, browserName}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/qrcode-generator/, r => r.fulfill({body: QRLIB, contentType: "application/javascript"}));
  const errors = await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.bank = {name: "Max Mustermann", iban: "AT611904300234573201", bic: "DEMOATW1XXX"};
    DB.income.orders.push({id: "c1", date: todayISO(), restaurant: "Testpizza", own: 12, fee: 0, serviceRate: 0, discount: .1, participants: [{code: "AA", food: 14.5}, {code: "BB", food: 11}]}); save(true); });
  await page.goto("./#lieferando");
  // per colleague (everything they owe)
  await page.click('[data-copyqrd="AA"]');
  await expect(page.locator(".toast")).toContainText("Text + QR für AA kopiert");
  const clip = await page.evaluate(async () => { const items = await navigator.clipboard.read(); const it = items[0];
    return {types: it.types, text: await (await it.getType("text/plain")).text(), png: (await it.getType("image/png")).size}; });
  expect(clip.types).toEqual(expect.arrayContaining(["text/plain", "image/png"]));
  expect(clip.text).toContain("14,50");
  expect(clip.png).toBeGreaterThan(5000);
  // per order in "Texte"
  await page.click('#lf-orders [data-texts="c1"]');
  await page.click('dialog [data-copyqr="1"]');
  await expect(page.locator(".toast")).toContainText("BB");
  const t2 = await page.evaluate(async () => (await (await (await navigator.clipboard.read())[0].getType("text/plain")).text()));
  expect(t2).toContain("11,00");
  expect(errors).toEqual([]);
});

test("Hinweis „Echtzeitüberweisung“ beim QR-Code und auf dem Ausdruck", async ({page}) => {
  await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/qrcode-generator/, r => r.fulfill({body: QRLIB, contentType: "application/javascript"}));
  await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.bank = {name: "Max Mustermann", iban: "AT611904300234573201", bic: ""};
    DB.income.orders.push({id: "i1", date: todayISO(), restaurant: "Testpizza", own: 12, fee: 0, serviceRate: 0, discount: .1, participants: [{code: "AA", food: 14.5}]}); save(true); window.print = () => {}; });
  await page.goto("./#lieferando");
  await page.click('[data-qrd="AA"]');
  await expect(page.locator("dialog .inst-hint")).toContainText("Echtzeitüberweisung");
  await page.keyboard.press("Escape");
  await page.click('#lf-orders [data-texts="i1"]'); await page.click("#m-print");
  await expect(page.locator("dialog .ps-sheet .inst-hint")).toContainText("Echtzeitüberweisung");
});
