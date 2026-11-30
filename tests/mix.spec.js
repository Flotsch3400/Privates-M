const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Aktien: Aufteilung Einzelaktien vs. ETFs mit Kachelgrafik", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const d = accById("depot");
    d.holdings = [
      {id: "a1", type: "stock", symbol: "IE00B4L5Y983", isin: "IE00B4L5Y983", name: "iShares Core MSCI World UCITS ETF", qty: 100, lastPrice: 100},   // 10.000 ETF
      {id: "a2", type: "stock", symbol: "US0378331005", isin: "US0378331005", name: "Apple", qty: 20, lastPrice: 200, ov: {type: "STOCK", id: "1"}},  // 4.000 stock
      {id: "a3", type: "stock", symbol: "DE0007164600", isin: "DE0007164600", name: "SAP", qty: 10, lastPrice: 100},                                    // 1.000 stock
      {id: "a4", type: "stock", symbol: "DE000A0S9GB0", isin: "DE000A0S9GB0", name: "Xetra-Gold", qty: 10, lastPrice: 100, ov: {type: "DERIVATIVE", id: "2"}}]; // 1.000 other
    delete d.manual; save(true);
  });
  await page.goto("./#aktien");
  const mix = page.locator("#cv-mix");
  await expect(mix).toBeVisible();
  const g = mix.locator(".mix-g");
  await expect(g.nth(0)).toContainText("ETFs & Fonds");
  await expect(g.nth(0)).toContainText("62,5 %");
  await expect(g.nth(1)).toContainText("Einzelaktien");
  await expect(g.nth(1)).toContainText("31,3 %");
  await expect(g.nth(2)).toContainText("ETCs & Sonstige");
  // treemap: one tile per position, the biggest one first and largest
  const tiles = mix.locator(".tm");
  await expect(tiles).toHaveCount(4);
  const areas = await tiles.evaluateAll(t => t.map(e => e.offsetWidth * e.offsetHeight));
  expect(areas[0]).toBeGreaterThan(areas[1]);
  await expect(tiles.first()).toHaveAttribute("title", /MSCI World/);
  // tap a tile → the position opens
  await tiles.nth(1).click();
  await expect(page.locator("dialog h2")).toContainText("Position bearbeiten");
  expect(errors).toEqual([]);
});

test("Edelmetalle: eigene Seite mit Aufteilung nach Metall in Unzen und Gramm", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { accById("gold").holdings.push({id: "ag1", type: "metal", symbol: "XAG", name: "Silber", qty: 10, lastPrice: 30}); save(true); });
  await page.goto("./#edelmetalle");
  await expect(page.locator(".hero .eyebrow")).toContainText("Edelmetalle");
  const mix = page.locator("#cv-mix");
  await expect(mix.locator("h2")).toHaveText("Nach Metall");
  await expect(mix.locator(".mix-g").filter({hasText: "Gold"})).toContainText("oz");
  await expect(mix.locator(".mix-g").filter({hasText: "Silber"})).toContainText("311 g");
  await expect(page.locator("#cv-pos-card")).toContainText("Silber");
  // reachable from the menu
  expect(await page.evaluate(() => NAV.some(n => n[0] === "edelmetalle" && !n[6]))).toBe(true);
  expect(errors).toEqual([]);
});

test("Edelmetall-ETCs zählen zu ihrem Metall (Unzen über den Spotpreis)", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    DB.lastQuotes["metal:XAU"] = {priceEur: 2500, at: new Date().toISOString()};
    DB.lastQuotes["metal:XAG"] = {priceEur: 30, at: new Date().toISOString()};
    accById("gold").holdings.push(
      {id: "e1", type: "stock", symbol: "DE000A1E0HR8", isin: "DE000A1E0HR8", name: "Xtrackers Physical Gold EUR", qty: 10, lastPrice: 250},   // 2.500 € ≈ 1 oz
      {id: "e2", type: "stock", symbol: "IE00B4NCWG09", isin: "IE00B4NCWG09", name: "iShares Physical Silver", qty: 30, lastPrice: 30});      // 900 € ≈ 30 oz
    save(true);
  });
  await page.goto("./#edelmetalle");
  const mix = page.locator("#cv-mix");
  await expect(mix.locator(".mix-g").filter({hasText: "Gold"})).toContainText("2 Positionen");
  await expect(mix.locator(".mix-g").filter({hasText: "Gold"})).toContainText("≈");
  await expect(mix.locator(".mix-g").filter({hasText: "Silber"})).toContainText("≈ 30 oz");
  await expect(mix.locator(".mix-g")).toHaveCount(2);   // no "Sonstige" left
  // on the shares page they are ETCs, not ETFs
  expect(await page.evaluate(() => [stockKind({type: "stock", name: "iShares Physical Silver"}), stockKind({type: "stock", name: "iShares Core MSCI World"})])).toEqual(["sonst", "etf"]);
  expect(errors).toEqual([]);
});

test("Kacheln haben die Farbe ihres Logos, die Gruppe steht als kleines Etikett dran", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const d = accById("depot"); delete d.manual;
    d.holdings = [
      {id: "m1", type: "stock", symbol: "US5949181045", isin: "US5949181045", name: "Microsoft", qty: 10, lastPrice: 400, ov: {type: "STOCK", id: "1"}},
      {id: "m2", type: "stock", symbol: "IE00BK5BQT80", isin: "IE00BK5BQT80", name: "Vanguard FTSE All-World UCITS ETF", qty: 30, lastPrice: 120, ov: {type: "FUND", id: "2"}},
      {id: "m3", type: "stock", symbol: "XX0000000001", name: "Unbekannte AG", qty: 10, lastPrice: 50}];
    save(true);
  });
  await page.goto("./#aktien");
  const tiles = page.locator("#cv-mix .tm");
  await expect(tiles).toHaveCount(3);
  const info = await tiles.evaluateAll(t => t.map(e => [e.title.split(" · ")[0], e.style.getPropertyValue("--c"), e.querySelector(".tm-tag")?.textContent || ""]));
  const by = Object.fromEntries(info.map(([n, c, t]) => [n, [c, t]]));
  expect(by["Microsoft"]).toEqual([await page.evaluate(() => BRAND_COLORS["microsoft.com"]), "Aktie"]);
  expect(by["Vanguard FTSE All-World UCITS ETF"]).toEqual([await page.evaluate(() => BRAND_COLORS["vanguard.com"]), "ETF"]);
  expect(by["Unbekannte AG"][0]).toBe("#8B5CF6");   // no logo colour known → colour of its group, no extra tag
  expect(errors).toEqual([]);
});

test("Coin ohne Bild (z. B. WPAY über Binance) bekommt sein Logo von CoinGecko", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.route(/api\.coingecko\.com\/api\/v3\/search\?query=wpay/, r => r.fulfill({json: {coins: [{id: "wpay", symbol: "WPAY", name: "WPAY", large: "https://img.test/wpay.png"}]}}));
  await page.evaluate(async () => { DB.accounts.push({id: "wx-k", name: "Wirex One", provider: "Wirex One", cat: "krypto", archived: false, holdings: [{id: "w1", type: "crypto", symbol: "WPAY", ticker: "WPAY", name: "WPAY", qty: 100}]}); save(true); await fillCoinLogos(); });
  expect(await page.evaluate(() => accById("wx-k").holdings[0].logo)).toBe("https://img.test/wpay.png");
  expect(await page.evaluate(() => [guessDomain("Wirex One"), logoColorOf(accById("wx-k").holdings[0])])).toEqual(["wirexapp.com", "#13C9A5"]);
  expect(errors).toEqual([]);
});

test("Krypto-Kacheln in Coinfarben, Gruppe als Etikett", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const a = accById("boerse"); delete a.manual;
    a.holdings = [{id: "c1", type: "crypto", symbol: "bitcoin", name: "Bitcoin", qty: .1, lastPrice: 80000}, {id: "c2", type: "crypto", symbol: "usd-coin", name: "USDC", qty: 3000, lastPrice: .92},
      {id: "c3", type: "crypto", symbol: "dogecoin", name: "Dogecoin", qty: 5000, lastPrice: .3}];
    save(true);
  });
  await page.goto("./#krypto");
  const tiles = page.locator("#cv-mix .tm");
  await expect(tiles).toHaveCount(3);
  const info = Object.fromEntries(await tiles.evaluateAll(t => t.map(e => [e.title.split(" · ")[0], [e.style.getPropertyValue("--c"), e.querySelector(".tm-tag")?.textContent || ""]])));
  expect(info["Bitcoin"]).toEqual(["#F7931A", ""]);
  expect(info["USDC"]).toEqual(["#2775CA", "Stable"]);
  expect(info["Dogecoin"]).toEqual(["#C2A633", "Alt"]);
  expect(errors).toEqual([]);
});
