const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Täglicher Live-Verlauf: einmal am Tag gemerkt, 30-Tage-Linie im Diagramm", async ({page}) => {
  const errors = await openWithDemo(page);
  await expect.poll(() => page.evaluate(() => Object.keys(DB.daily || {}))).toContain(await page.evaluate(() => todayISO()));
  // few points yet → friendly hint
  await page.evaluate(() => { DB.daily = {}; save(true); });
  if (await page.locator('[data-fold=\"dev\"]:not(.open) .fold-b:visible').count()) await page.click('[data-fold=\"dev\"] .fold-b');
  await page.click('#seg-range [data-v="30d"]');
  await expect(page.locator("#ch-main")).toContainText("Die Tageslinie startet heute");
  // with history → a line with one point per day
  await page.evaluate(() => { const D = {}; for (let i = 1; i <= 20; i++) D[addDays(todayISO(), -i)] = 70000 + i * 50; DB.daily = D; save(true); go(true); });
  await expect(page.locator("#ch-main svg")).toBeVisible();
  expect(await page.evaluate(() => dailySeries(30).length)).toBeGreaterThanOrEqual(20);
  // the other ranges use the daily points too, also by category
  await page.click('#seg-range [data-v="all"]');
  await page.click('#seg-mode [data-v="cats"]');
  await expect(page.locator("#legend")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Tägliche Historie rückwirkend aus Kursverläufen (Krypto) und Bewertungen (händische Konten)", async ({page}) => {
  // Bitcoin history: 100.000 € flat, 120.000 € in the last 10 days
  await page.route(/api\.coingecko\.com\/api\/v3\/coins\/bitcoin\/market_chart/, r => { const now = Date.now(), prices = [];
    for (let i = 400; i >= 0; i--) prices.push([now - i * 864e5, i <= 10 ? 120000 : 100000]); r.fulfill({json: {prices}}); });
  const errors = await openWithDemo(page);
  const r = await page.evaluate(async () => {
    const a = accById("boerse"); delete a.manual; a.holdings = [{id: "b1", type: "crypto", symbol: "bitcoin", name: "Bitcoin", qty: .05, src: "cg"}];
    DB.daily = {}; localStorage.removeItem("tracky-hist");
    const n = await backfillDaily();
    const first = DB.snapshots[0].date, L = latest(), d5 = addDays(todayISO(), -5), dl = addDays(L.date, 1);
    const manualOn = id => { const s = snapAtOrBefore(d5); return s.values[id] || 0; };
    return {n, firstDay: Object.keys(DB.daily).sort()[0], first, est: DB.daily[d5]?.e, btc5: DB.daily[d5]?.c?.krypto, giro5: DB.daily[d5]?.c?.liquiditaet, giroSnap: DB.accounts.filter(x => x.cat === "liquiditaet").reduce((t, x) => t + manualOn(x.id), 0)};
  });
  expect(r.n).toBeGreaterThan(30);
  expect(r.firstDay).toBe(r.first);                 // starts at the first valuation
  expect(r.est).toBe(1);                            // marked as computed
  expect(r.btc5).toBeCloseTo(6000, 0);              // 0,05 BTC × 120.000 €
  expect(r.giro5).toBeCloseTo(r.giroSnap, 2);       // typed accounts: value of the last valuation
  // the chart shows one point per day now
  await page.evaluate(() => go(true));
  if (await page.locator('[data-fold=\"dev\"]:not(.open) .fold-b:visible').count()) await page.click('[data-fold=\"dev\"] .fold-b');
  await page.click('#seg-range [data-v="12"]');
  expect(await page.evaluate(() => dailySeries(365).length)).toBeGreaterThan(30);
  expect(errors).toEqual([]);
});

test("Ohne Kursverlauf: Lücken werden zwischen bekannten Kursen der Bewertungen gefüllt", async ({page}) => {
  const errors = await openWithDemo(page);
  const v = await page.evaluate(() => {
    const known = {"2026-01-01": 100, "2026-01-11": 200};
    return [priceOn(null, known, "2026-01-06"), priceOn(null, known, "2025-12-01"), priceOn(null, known, "2026-02-01"), priceOn({"2026-01-09": 150}, known, "2026-01-10")];
  });
  expect(v).toEqual([150, 100, 200, 150]);           // straight line · before → first · after → last · weekend → last trading day
  expect(errors).toEqual([]);
});
