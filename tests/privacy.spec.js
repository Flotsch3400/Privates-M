// Privacy mode: one click hides every amount on every page.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo} = require("./helpers");

const ROUTES = ["uebersicht", "aktien", "krypto", "einkommen", "lieferando", "planung", "depot", "verlauf", "konten", "bewertung", "daten"];

test.beforeEach(async ({context}) => offline(context));

test("Beträge ausblenden – keine Euro-Beträge mehr sichtbar", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const t = todayISO();
    DB.income.entries.push({id: "g", type: "gehalt", date: t, amount: 3250, source: "Demo GmbH"});
    DB.income.orders.push({id: "o1", date: t, restaurant: "Pizzeria", own: 9.9, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "ABC", food: 12.4}]});
    DB.income.deals.push({id: "d", item: "Konsole", platform: "willhaben", buyDate: t, buyPrice: 180, sellDate: t, sellPrice: 260, fees: 6.5});
    save(true);
  });
  await page.goto("./#uebersicht");
  await page.reload();
  await expect(page.locator(".hero-total")).toContainText("77.490");
  await page.click(".priv-hero");
  await expect(page.locator(".hero-total")).not.toContainText("77");
  // market prices per unit (column "Kurs", class .px) are public and stay visible
  const leaks = {};
  for (const r of ROUTES) {
    await page.goto("./#" + r);
    await page.waitForTimeout(250);
    const txt = await page.evaluate(() => {
      const px = [...document.querySelectorAll("#view .px")];
      px.forEach(e => e.style.display = "none");
      const t = document.querySelector("#view").innerText;
      px.forEach(e => e.style.display = "");
      return t;
    });
    const m = txt.match(/€\s?\d[\d.,]*|\d[\d.]*,\d{2}\s?€/g);
    if (m) leaks[r] = [...new Set(m)];
  }
  expect(leaks).toEqual({});
  await page.goto("./#uebersicht");
  await page.reload();
  await expect(page.locator(".hero-total")).not.toContainText("77");
  await page.click(".priv-hero");
  await expect(page.locator(".hero-total")).toContainText("77.490");
  expect(errors).toEqual([]);
});

test("Am Handy: nach dem Öffnen und Entsperren sind die Beträge ausgeblendet; am Computer nicht", async ({page}, info) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { localStorage.setItem("priv-on-open", "true"); localStorage.setItem("privacy", "false"); });
  await page.reload();
  const hidden = await page.evaluate(() => PRIV);
  expect(hidden).toBe(info.project.name === "iphone");
  if (info.project.name !== "iphone") return;
  await expect(page.locator(".hero-total")).toContainText("•••");
  // show them, lock and unlock → hidden again
  await page.evaluate(() => togglePriv());
  expect(await page.evaluate(() => PRIV)).toBe(false);
  await page.evaluate(async () => { await Lock.enable("1357", 60, false); Lock.show(); });
  for (const k of ["1", "3", "5", "7"]) await page.click(`.pin-pad [data-k="${k}"]`);
  await expect.poll(() => page.evaluate(() => PRIV)).toBe(true);
  // switch under Daten
  await page.goto("./#daten");
  await page.uncheck("#priv-open");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("priv-on-open")))).toBe(false);
  expect(errors).toEqual([]);
});
