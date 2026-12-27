// Expenses: amount + one tap, one-line entry, recurring costs, own Lieferando share, paste/CSV. Synthetic data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Zwei Schritte: Betrag, Kategorie – mit Rückgängig; Vermögen bleibt gleich", async ({page}) => {
  const errors = await openWithDemo(page, "ausgaben"), nw = await page.evaluate(() => total(latest()) + incAdd());
  await page.click("#xp-add"); await expect(page.locator("#x-a")).toBeFocused();
  expect(await page.evaluate(() => [dlg.scrollWidth <= dlg.clientWidth, innerWidth <= screen.width, document.body.textContent.includes("undefined")])).toEqual([true, true, false]);
  await page.fill("#x-a", "12,50"); await page.click('[data-xc="markt"]');
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#xp-list")).toContainText("Supermarkt"); await expect(page.locator("#xp-list")).toContainText("€ 12,50");
  expect(await page.evaluate(() => innerWidth <= screen.width)).toBe(true);
  expect(await page.evaluate(() => total(latest()) + incAdd())).toBe(nw);
  await page.click(".toast-undo"); await expect(page.locator("#xp-list")).toContainText("Noch keine Einträge");
  // category first, then the amount
  await page.click("#xp-add"); await page.click('[data-xc="mobil"]'); await expect(page.locator("#x-a")).toBeFocused();
  await page.keyboard.type("40"); await page.keyboard.press("Enter"); await expect(page.locator("#xp-list")).toContainText("Unterwegs");
  await page.locator("#xp-list .plat-row").click(); await page.fill("#x-a", "45"); await page.click('#xf [type="submit"]'); await expect(page.locator("#xp-list")).toContainText("€ 45,00");
  expect(errors).toEqual([]);
});

test("Eine Zeile reicht: Betrag, Geschäft, Datum werden erkannt", async ({page}) => {
  const errors = await openWithDemo(page, "ausgaben");
  const r = await page.evaluate(() => ["12,50 Billa", "gestern 38 Euro tanken", "12 Euro 50 beim Hofer", "24.12.2025 1.234,56 € IKEA", "Netflix 9.99", "2025-11-03, € 7,20, Café Central", "5. Nov 2025 um 14:30 8,40 € DM", "Nur Text", "7-Eleven 3,20"].map(t => { const p = parseSpend(t); return p && [p.amount, p.note, p.cat, p.date]; }));
  const [t, y] = await page.evaluate(() => [todayISO(), addDays(todayISO(), -1)]);
  expect(r).toEqual([[12.5, "Billa", "markt", t], [38, "Tanken", "mobil", y], [12.5, "Hofer", "markt", t], [1234.56, "IKEA", "wohnen", "2025-12-24"], [9.99, "Netflix", "abos", t], [7.2, "Café Central", "gehen", "2025-11-03"], [8.4, "DM", "drogerie", "2025-11-05"], null, [3.2, "7-Eleven", null, t]]);
  await page.fill("#xp-t", "4,20 Billa"); await expect(page.locator("#xp-h")).toContainText("Supermarkt"); await page.keyboard.press("Enter");
  await page.fill("#xp-t", "4,20 Billa"); await page.keyboard.press("Enter");
  // twice the same → one tap from now on
  await page.locator("[data-xq]").first().click(); await expect(page.locator("#xp-list .plat-row")).toHaveCount(3);
  // an unknown shop asks once and remembers
  await page.fill("#xp-t", "9 Greißler Huber"); await page.keyboard.press("Enter"); await expect(page.locator("#x-a")).toHaveValue("9,00"); await page.click('[data-xc="markt"]');
  expect(await page.evaluate(() => parseSpend("11 greißler huber").cat)).toBe("markt"); expect(await noOverflow(page)).toBe(true); expect(errors).toEqual([]);
});

test("Lieferando: nur mein Anteil zählt; Fixes zählt jeden Monat, neuer Preis ab jetzt", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { const c = todayISO().slice(0, 7); DB.income.orders.push({id: "t1", date: c + "-01", restaurant: "Pizzeria Test", own: 10, fee: 2, serviceRate: 0, participants: [{code: "AA", food: 20, paid: true}], discount: .1});
    DB.spendRec = [{id: "r1", amount: 50, cat: "abos", note: "Handy", day: 1, every: 1, from: shiftMonth(c, -2), to: null}, {id: "r2", amount: 120, cat: "versich", note: "Versicherung", day: 1, every: 12, from: shiftMonth(c, -1), to: null}]; save(true); location.hash = "#ausgaben"; });
  await expect(page.locator("#xp-list")).toContainText("dein Anteil, aus Lieferando"); await expect(page.locator("#xp-list")).toContainText("€ 11,00");
  await expect(page.locator("#xp-kpis")).toContainText("€ 61"); await expect(page.locator("#xp-kpis")).toContainText("€ 60");       // 50 + 11 · fix 50 + 120/12
  expect(await page.evaluate(() => spendItems().filter(x => x.src === "r").map(x => x.amount).sort((a, b) => a - b))).toEqual([50, 50, 50, 120]);
  await page.locator('[data-xr="r1"]').click(); await page.fill("#x-a", "60"); await page.click('#xf [type="submit"]');
  expect(await page.evaluate(() => spendItems().filter(x => x.note === "Handy").map(x => x.amount))).toEqual([60, 50, 50]);
  await page.locator("#xp-recs .plat-row", {hasText: "Handy"}).click(); await page.click("[data-del]");
  expect(await page.evaluate(() => spendItems().filter(x => x.note === "Handy").length)).toBe(2);
  await page.click("#xp-bud"); await page.fill("#xb-v", "500"); await page.click('#xb [type="submit"]'); await expect(page.locator("#xp-kpis")).toContainText("€ 489"); expect(errors).toEqual([]);
});

test("Einfügen: Zeilen und Bank-CSV, Doppeltes und Lieferando bleiben draußen", async ({page}) => {
  const errors = await openWithDemo(page, "ausgaben");
  await page.click("#xp-t"); await page.evaluate(() => { const b = document.querySelector("#xp-imp"); b.click(); });
  const csv = 'Buchungsdatum;Partnername;Verwendungszweck;Betrag;Währung\n03.11.2025;"BILLA DANKT; 1010";Karte;-23,45;EUR\n04.11.2025;Arbeitgeber;Gehalt;2.500,00;EUR\n05.11.2025;Lieferando;Karte;-30,00;EUR\n05.11.2025;Unbekannt GmbH;Karte;-1.005,00;EUR';
  await page.fill("#xi-t", csv); await expect(page.locator(".xi-row")).toHaveCount(3); await expect(page.locator("#xi-s")).toContainText("2 von 3");
  await page.locator(".xi-row", {hasText: "Unbekannt"}).locator("select").selectOption("reisen"); await page.click("#xi-ok");
  expect(await page.evaluate(() => DB.spends.map(x => [x.date, x.amount, x.cat]).sort())).toEqual([["2025-11-03", 23.45, "markt"], ["2025-11-05", 1005, "reisen"]]);
  const again = await page.evaluate(c => [readSpends(c).filter(x => x.on).length, readSpends('"date","type","name","amount"\n"2025-11-07","BUY","ETF","-100.00"\n"2025-11-07","CARD","Spar","-5.10"').map(x => [x.amount, x.on])], csv);
  expect(again).toEqual([0, [[100, false], [5.1, true]]]); expect(errors).toEqual([]);
});

test("Ausgaben von zwei Geräten werden zusammengeführt; Plus-Menü und Suche kennen sie", async ({page}) => {
  const errors = await openWithDemo(page);
  expect(await page.evaluate(() => { const b = JSON.parse(JSON.stringify(DB)), A = JSON.parse(JSON.stringify(b)), B = JSON.parse(JSON.stringify(b)); A.spends.push({id: "1", date: "2026-01-01", amount: 1, cat: "markt", note: ""}); B.spends.push({id: "2", date: "2026-01-02", amount: 2, cat: "markt", note: ""}); const M = mergeStates(b, A, B, "mine"); return [M.data.spends.length, M.conflicts.length]; })).toEqual([2, 0]);
  await page.evaluate(() => quickDialog()); await page.click('[data-qa="ausgabe"]'); await expect(page.locator("#x-a")).toBeFocused();
  if (process.env.SHOT) { const P = `${process.env.SHOT}/x-${test.info().project.name}`; await page.fill("#x-a", "12,50"); await page.waitForTimeout(500); await page.screenshot({path: P + "-1.png"}); await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    await page.evaluate(() => { const t = todayISO(), c = t.slice(0, 7), add = (n, a, k, m) => DB.spends.push({id: "z" + n + a + k, date: addDays(t, -n), amount: a, cat: m, note: k}); [[0, 23.4, "Billa", "markt"], [1, 4.2, "Kaffee", "gehen"], [3, 4.2, "Kaffee", "gehen"], [2, 51.9, "OMV", "mobil"], [5, 38.1, "Billa", "markt"], [8, 64, "Zara", "shopping"], [30, 210, "Billa", "markt"], [62, 330, "Ikea", "wohnen"], [33, 90, "OMV", "mobil"]].forEach(x => add(...x));
      DB.spendRec.push({id: "r1", amount: 12.99, cat: "abos", note: "Netflix", day: 1, every: 1, from: shiftMonth(c, -5), to: null}); DB.income.orders.push({id: "t1", date: addDays(t, -1), restaurant: "Pizzeria Test", own: 10, fee: 2, serviceRate: 0, participants: [{code: "AA", food: 20}], discount: .1}); DB.plan.spendBudget = 600; save(true); location.hash = "#ausgaben"; });
    await page.waitForTimeout(700); await page.screenshot({path: P + "-2.png", fullPage: true}); }
  expect(errors).toEqual([]);
});
