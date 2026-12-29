const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Gutscheine-Tab: anlegen, Code verborgen, einblenden, verborgen kopieren, Ablauf", async ({page, context}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openWithDemo(page, "gutscheine");
  await page.click("#gc-add");
  await page.fill("#g-s", "Amazon");
  await page.fill("#g-a", "50");
  await page.fill("#g-c", "AMZN-SECRET-123");
  const soon = await page.evaluate(() => addMonths(todayISO(), 0).slice(0, 8) + "28");
  await page.evaluate(() => { document.querySelector("#g-x").value = addDays(todayISO(), 10); });
  await page.click('#gf button[type="submit"]');
  await page.click("#gc-add");
  await page.fill("#g-s", "IKEA"); await page.click('#g-k [data-v="physisch"]'); await page.fill("#g-a", "25"); await page.fill("#g-c", "IKEA-999"); await page.fill("#g-p", "4711");
  await page.click('#gf button[type="submit"]');
  await page.evaluate(() => { DB.income.vouchers = [{id: "lv", label: "LF-CODE", start: 13, discount: .1}]; save(true); go(true); });
  // all codes hidden
  const txt = await page.locator("#view").innerText();
  for (const c of ["AMZN-SECRET-123", "IKEA-999", "4711", "LF-CODE"]) expect(txt).not.toContain(c);
  await expect(page.locator("#gc-kpis")).toContainText("88,00");                        // 50 + 25 + 13
  await expect(page.locator("#gc-kpis")).toContainText("1 in den nächsten 30 Tagen");
  // first card = expires first (Amazon), with a warning chip
  const first = page.locator(".gc").first();
  await expect(first).toContainText("Amazon");
  await expect(first.locator(".xp.soon")).toContainText("noch 10 Tage");
  // copy while hidden
  await first.locator("[data-cp]").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("AMZN-SECRET-123");
  await expect(first.locator(".gc-code")).toHaveText("AMZN••••-123");
  await expect(page.locator("dialog[open]")).toHaveCount(0);                              // card did not open
  // reveal, hide again
  await first.locator("[data-reveal]").click();
  await expect(first.locator(".gc-code")).toHaveText("AMZN-SECRET-123");
  await first.locator("[data-reveal]").click();
  await expect(first.locator(".gc-code")).toHaveText("AMZN••••-123");
  // filters
  await page.click('#gc-f [data-v="physisch"]');
  await expect(page.locator(".gc")).toHaveCount(1);
  await expect(page.locator(".gc")).toContainText("IKEA");
  await page.click('#gc-f [data-v="lieferando"]');
  await expect(page.locator(".gc")).toContainText("Lieferando");
  expect(errors).toEqual([]);
});

test("Abgelaufene und eingelöste Gutscheine wandern nach unten; abgelaufene Lieferando-Gutscheine werden nicht mehr empfohlen", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    DB.giftcards = [{id: "x", shop: "Thalia", kind: "digital", amount: 20, expires: "2020-01-01", code: "OLD"}, {id: "y", shop: "dm", kind: "physisch", amount: 0, redeemed: true}];
    DB.income.vouchers = [{id: "old", label: "", start: 15, discount: .1, expires: "2020-01-01"}, {id: "ok", label: "", start: 40, discount: .1}]; save(true); });
  expect(await page.evaluate(() => rankVouchers(15).map(r => r.v.id))).toEqual(["ok"]);
  await page.goto("./#gutscheine");
  await expect(page.locator("#gc-kpis")).toContainText("2 abgelaufen mit Restwert");
  await page.click(".v-more summary");
  await expect(page.locator("details .gc")).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("Gutschein-Logos: ganze Wörter statt Wortteile (On Running ist nicht ING)", async ({page}) => {
  const errors = await openWithDemo(page);
  const r = await page.evaluate(() => ["On Running", "On", "JYSK", "Jysk Gutschein", "Donauzentrum", "Westfield Donau Zentrum", "Interspar", "Sparkasse", "Müller", "ING", "Raiffeisenbank", "Revolut-Konto"].map(n => giftDomain({shop: n})));
  expect(r).toEqual(["on.com", "on.com", "jysk.at", "jysk.at", "donauzentrum.at", "donauzentrum.at", "spar.at", "sparkasse.at", "mueller.at", "ing.de", "raiffeisen.at", "revolut.com"]);
  expect(errors).toEqual([]);
});
