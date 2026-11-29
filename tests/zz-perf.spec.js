const {test} = require("@playwright/test");
const {openWithDemo} = require("./helpers");
test("perf", async ({page}) => {
  test.setTimeout(120000);
  await openWithDemo(page);
  await page.evaluate(() => {
    // big synthetic data: 12 platforms, 70 positions, 40 monthly valuations, 300 orders
    const cats = ["wertpapiere", "krypto", "edelmetalle", "konten"];
    for (let p = 0; p < 12; p++) for (const c of cats) {
      const id = `p${p}-${c}`, hs = c === "konten" ? [] : Array.from({length: 2}, (_, i) => ({id: `${id}-${i}`, type: c === "wertpapiere" ? "stock" : c === "krypto" ? "crypto" : "metal", symbol: c === "edelmetalle" ? "XAU" : `S${p}${i}`, name: `Pos ${p}-${i}`, qty: 3, lastPrice: 100}));
      DB.accounts.push({id, name: `Plattform ${p}`, provider: `Plattform ${p}`, cat: c, holdings: hs, archived: false});
    }
    const base = DB.snapshots[0];
    for (let m = 0; m < 40; m++) { const d = new Date(2023, m, 28).toISOString().slice(0, 10); const values = {}; DB.accounts.forEach((a, i) => values[a.id] = 1000 + i * 10 + m * 30); DB.snapshots.push({id: "s" + m, date: d, values, detail: {}}); }
    for (let i = 0; i < 300; i++) DB.income.orders.push({id: "o" + i, date: new Date(2024, 0, 1 + i * 2).toISOString().slice(0, 10), restaurant: "R" + (i % 9), own: 12, fee: 2, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AA", food: 14}, {code: "BB", food: 11}]});
    save(true);
  });
  const routes = ["uebersicht", "konten", "aktien", "krypto", "einkommen", "lieferando", "planung", "bewertung", "verlauf", "daten"];
  for (const r of routes) {
    const ms = await page.evaluate(async r => { location.hash = "#" + r; await new Promise(res => setTimeout(res, 50)); const t = []; for (let k = 0; k < 3; k++) { const t0 = performance.now(); go(true); t.push(performance.now() - t0); } return Math.min(...t); }, r);
    console.log(r.padEnd(12), ms.toFixed(1), "ms");
  }
  const t = await page.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 20; i++) { platforms(); } const a = performance.now() - t0; const t1 = performance.now(); for (let i = 0; i < 20; i++) DB.accounts.forEach(accNow); return [a / 20, (performance.now() - t1) / 20]; });
  console.log("platforms()", t[0].toFixed(2), "accNow all", t[1].toFixed(2));
  await page.reload(); 
  const boot = await page.evaluate(() => performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd);
  console.log("boot DCL", boot.toFixed(0), "ms; html KB", (await page.evaluate(() => document.documentElement.outerHTML.length / 1024)).toFixed(0));
});
