const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");

test("Schlichter Look: keine Großbuchstaben, keine Zierverläufe, keine Kästen um Kennzahlen", async ({page, context}) => {
  test.setTimeout(90000);
  await offline(context);
  const errors = await openWithDemo(page, "uebersicht");
  for (const p of ["uebersicht", "konten", "aktien", "krypto", "edelmetalle", "einkommen", "ausgaben", "lieferando", "gutscheine", "gratis", "planung", "sport", "gutes", "freunde", "zuletzt", "verlauf", "daten"]) {
    await page.goto("./#" + p);
    await expect(page.locator("#view h1, #view .hero, #view .card").first()).toBeVisible();
    const bad = await page.evaluate(() => [...document.querySelectorAll("body *")].filter(e => e.checkVisibility()).flatMap(e => {
      const out = [], n = (e.className?.baseVal ?? e.className) || e.tagName;
      if (getComputedStyle(e).textTransform === "uppercase") out.push("groß: " + n);
      if (e.matches("input[type=range]") || e.closest(".coin,.sp-medal,.icmp-over")) return out;
      for (const ps of [null, "::before", "::after"]) if (/gradient\(/.test(getComputedStyle(e, ps).backgroundImage)) out.push("Verlauf: " + n + (ps || ""));
      return out;
    }));
    expect(bad, p).toEqual([]);
    await noOverflow(page);
  }
  await page.goto("./#konten");
  const kpi = page.locator("#k-kpis .kpi").first();
  await expect(kpi).toHaveCSS("box-shadow", "none");
  await expect(kpi).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const gaps = await page.$$eval("#k-list > .plat-card", els => els.slice(1).map((e, i) => Math.round(e.getBoundingClientRect().top - els[i].getBoundingClientRect().bottom)));
  expect(new Set(gaps)).toEqual(new Set([0]));
  expect(errors).toEqual([]);
});

test("Drei Rundungen, ganz rund nur für Tippbares, Status und Balken", async ({page, context}) => {
  test.setTimeout(90000);
  await offline(context);
  const errors = await openWithDemo(page, "uebersicht");
  for (const p of ["uebersicht", "konten", "aktien", "einkommen", "ausgaben", "lieferando", "gutscheine", "gratis", "planung", "sport", "gutes", "freunde", "zuletzt", "verlauf", "daten"]) {
    await page.goto("./#" + p);
    await expect(page.locator("#view h1, #view .hero, #view .card").first()).toBeVisible();
    const odd = await page.evaluate(() => [...document.querySelectorAll("#view *, nav *")].filter(e => e.checkVisibility()).flatMap(e => {
      const r = getComputedStyle(e).borderRadius.split(" ");
      return r.every(x => ["0px", "6px", "10px", "18px", "999px", "50%"].includes(x)) || e.closest(".sp-heat,.icmp-over,.rc") ? [] : [`${e.className?.baseVal ?? e.className}: ${r.join(" ")}`];
    }));
    expect([...new Set(odd)], p).toEqual([]);
  }
  // amounts in the head are coloured text, controls stay round
  await page.goto("./#uebersicht");
  await expect(page.locator("#hero-dl")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("#hero-dl")).toHaveCSS("padding-left", "0px");
  await page.goto("./#sport");
  await expect(page.locator("#sp-goals")).toHaveCSS("border-radius", "999px");
  expect(errors).toEqual([]);
});
