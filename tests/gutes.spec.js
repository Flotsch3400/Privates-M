// "Gutes": one true, kind fact a day, held against the own numbers. Invented data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Gutes: Karte des Tages öffnen, merken, notieren, bleibt am selben Tag gleich", async ({page}) => {
  const errors = await openWithDemo(page, "gutes");
  await page.click("#gd-open"); await expect(page.locator(".gd.open h2")).toBeVisible(); const t = await page.locator(".gd h2").innerText();
  await page.click("#gd-fav"); await expect(page.locator("#gd-fav")).toHaveAttribute("aria-pressed", "true");
  await page.fill("#gd-n", "Kaffee <b>in der Sonne</b>"); await page.click('#gd-note [type="submit"]'); await page.reload();
  await expect(page.locator(".gd h2")).toHaveText(t); await expect(page.locator("#gd-n")).toHaveValue("Kaffee <b>in der Sonne</b>"); expect(await page.evaluate(() => [DB.good.length, DB.good[0].fav])).toEqual([1, true]);
  await page.click('[data-gt="liebe"]'); const a = await page.locator("dialog .gd-in h2").innerText(); await page.click("#gd-next"); await expect(page.locator("dialog .gd-in h2")).not.toHaveText(a); await page.keyboard.press("Escape");
  expect(await page.evaluate(() => DB.good.length)).toBe(1); expect(await noOverflow(page)).toBe(true); expect(errors).toEqual([]);
});

test("Gutes: Vergleiche nur, wenn sie wirklich für einen sprechen; jede Studie hat eine Quelle", async ({page}) => {
  const errors = await openWithDemo(page, "gutes");
  const keys = (birth, nw) => page.evaluate(([b, n]) => { DB.plan.birth = b; const L = latest(); Object.keys(L.values).forEach((k, i) => L.values[k] = i ? 0 : n); DB.accounts.forEach(a => a.holdings = []); DB.income.entries = []; DB.income.orders = []; DB.income.deals = []; return goodFacts().map(f => f.k); }, [birth, nw]);
  const y = new Date().getFullYear();
  const poor = await keys(`${y - 28}-06-15`, 5000); for (const k of ["nw-age", "nw-all", "invest", "keep"]) expect(poor).not.toContain(k); expect(poor).toContain("marry");
  const rich = await keys(`${y - 28}-06-15`, 60000); expect(rich).toContain("nw-age"); expect(rich).not.toContain("nw-all");
  const older = await keys(`${y - 55}-06-15`, 200000); for (const k of ["nw-age", "marry", "single", "time"]) expect(older).not.toContain(k); expect(older).toContain("nw-all");
  expect(await keys("", 60000)).not.toContain("nw-age");
  expect(await page.evaluate(() => goodFacts().filter(f => (!f.me || f.dots) && !f.src).map(f => f.k))).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(goodFacts()).match(/undefined|NaN|null,"n"/))).toBeNull(); expect(errors).toEqual([]);
});

test("Gutes: 15 Tage ohne Wiederholung, Geburtstag, alte Notiz kommt wieder, Beträge verborgen", async ({page}) => {
  const errors = await openWithDemo(page, "gutes");
  const ks = await page.evaluate(() => { const real = todayISO(), out = []; DB.plan.birth = ""; for (let i = 15; i > 0; i--) { const d = addDays(real, -i), f = goodPick(null, out); out.push(f.k); DB.good.push({id: "g" + d, date: d, k: f.k, big: f.big, t: f.t, s: f.s}); } return out; });
  expect(new Set(ks).size).toBe(15); await page.evaluate(() => { DB.good[0].note = "Langer Spaziergang"; save(true); go(true); });
  expect(await page.evaluate(() => goodFacts().find(f => f.k === "mem").s)).toContain("Langer Spaziergang"); await expect(page.locator(".gd-old")).toHaveCount(7); await page.click("#gd-all"); await expect(page.locator(".gd-old")).toHaveCount(15);
  await page.fill("#gd-b", await page.evaluate(() => addMonths(todayISO(), -336))); await page.click('#gd-birth [type="submit"]'); await page.click("#gd-open"); await expect(page.locator(".gd h2")).toContainText("Geburtstag"); await expect(page.locator(".gd-big")).toHaveText("28");
  expect(await page.evaluate(() => { PRIV = true; const s = goodTxt("Du hast € 12.345 und 13.400 € mehr"); PRIV = false; return s; })).not.toMatch(/\d/); expect(await noOverflow(page)).toBe(true); expect(errors).toEqual([]);
});
