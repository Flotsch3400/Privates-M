const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Übersicht: Heute live – größte Gewinner und Verlierer der Live-Positionen", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(async () => {
    await quoteBusy;
    const mk = (id, type, symbol, name, qty) => ({id, type, symbol, name, qty});
    DB.accounts.push(
      {id: "t-a", name: "Broker A", provider: "Broker A", cat: "wertpapiere", archived: false, holdings: [mk("h1", "stock", "AAA", "Alpha AG", 10), mk("h2", "stock", "BBB", "Beta AG", 5), mk("h3", "stock", "CCC", "Gamma AG", 2)]},
      {id: "t-b", name: "Broker B", provider: "Broker B", cat: "wertpapiere", archived: false, holdings: [mk("h4", "stock", "AAA", "Alpha AG", 10)]},
      // typed by hand → not part of the live movers
      {id: "t-m", name: "Hand", provider: "Hand", cat: "wertpapiere", archived: false, manual: true, holdings: [mk("h5", "stock", "DDD", "Delta AG", 100)]});
    const q = (sym, priceEur, change) => QUOTES[hKey({type: "stock", symbol: sym})] = {priceEur, change};
    q("AAA", 110, 0.10);   // 20 × 110 = 2.200 € → +200 € today (both brokers together)
    Object.assign(QUOTES[hKey({type: "stock", symbol: "AAA"})], {currency: "USD", price: 119.5});
    q("BBB", 90, -0.10);   //  5 × 90  =   450 € → −50 €
    q("CCC", 50, 0.02);    //  2 × 50  =   100 € → +1,96 €
    q("DDD", 10, -0.5);
    QUOTES["metal:XAU"] = {...(QUOTES["metal:XAU"] || {priceEur: 3000}), change: 0.01};   // fixed, so the test does not depend on the day's gold price
    quotesAt = new Date(); save(true); paintMovers();
  });
  const card = page.locator("#ov-movers");
  const ups = card.locator(".mv-col").nth(0).locator(".mv-row"), downs = card.locator(".mv-col").nth(1).locator(".mv-row");
  await expect(ups.first()).toContainText("Alpha AG");
  await expect(ups.first()).toContainText("Broker A, Broker B");
  await expect(ups.first()).toContainText("+€ 200,00");
  // the live price of one unit is shown too (with the original currency)
  await expect(ups.first().locator(".mv-px")).toHaveText("110,00 € (119,50 $)");
  await expect(downs.first().locator(".mv-px")).toHaveText("90,00 €");
  await expect(card.locator(".mv-col").nth(0)).toContainText("Gamma AG");
  await expect(downs.first()).toContainText("Beta AG");
  await expect(downs.first()).toContainText("−€ 50,00");
  await expect(card).not.toContainText("Delta AG");
  await expect(card.locator("[data-mv-tot]")).toContainText("€");
  // part of the customisable overview
  expect(await page.$eval("#ov-movers", el => el.dataset.ov)).toBe("movers");
  expect(errors).toEqual([]);
});
