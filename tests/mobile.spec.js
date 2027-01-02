// Phone layout: tables fit the screen without sideways scrolling, long lists start short, touch targets are big enough.
// Synthetic demo data only.
const {test, expect} = require("@playwright/test");
const {openWithDemo, noOverflow, planTab} = require("./helpers");

const fits = (page, sel) => page.locator(sel).evaluate(t => { const w = t.closest(".tbl-wrap"); return w.scrollWidth <= w.clientWidth + 1; });

test("Handy: Tabellen passen ohne seitliches Scrollen, Details wandern in die Zeile", async ({page}, ti) => {
  test.skip(ti.project.name !== "iphone");
  const errors = await openWithDemo(page);
  await expect(page.locator("#periods")).toBeHidden();              // detail cards start folded on the phone
  await page.click('[data-fold="periods"] .fold-b');
  await expect(page.locator("#periods tbody tr").first()).toBeVisible();
  expect(await fits(page, "#periods")).toBe(true);
  // date and percentage are still there – under the label and under the change
  await expect(page.locator("#periods tbody tr").first().locator("small.show-sm").first()).toBeVisible();
  await expect(page.locator("#periods th", {hasText: "Stichtag"})).toBeHidden();
  await page.goto("./#aktien");
  await expect(page.locator("#cv-accs tr[data-acc]").first()).toBeVisible();
  expect(await fits(page, "#cv-accs")).toBe(true);
  await page.goto("./#planung"); await planTab(page, "planung");
  await expect(page.locator("#tgt tbody tr").first()).toBeVisible();
  expect(await fits(page, "#tgt")).toBe(true);
  await expect(page.locator('#tgt input[data-t]').first()).toBeVisible();   // the target input stays usable
  for (const r of ["uebersicht", "bewertung", "depot", "einkommen", "ausgaben", "lieferando", "gutscheine", "gratis", "sport", "gutes", "freunde", "zuletzt", "konten", "planung", "daten"]) {
    await page.goto("./#" + r); await page.waitForTimeout(150);
    expect(await noOverflow(page), r).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("Handy: Abzeichen starten kurz und klappen auf; Monat erfassen stapelt das Datum", async ({page}, ti) => {
  test.skip(ti.project.name !== "iphone");
  const errors = await openWithDemo(page, "sport");
  const vis = () => page.locator("#sp-badges .sp-badge:visible").count();
  const all = await page.locator("#sp-badges .sp-badge").count();
  expect(all).toBeGreaterThan(20);
  expect(await vis()).toBeLessThanOrEqual(6);
  await page.click("#sp-bmore");
  expect(await vis()).toBe(all);
  await expect(page.locator("#sp-bmore")).toHaveText("Weniger zeigen");
  await page.goto("./#einkommen");
  await page.click("#inc-month"); await page.waitForTimeout(500);                       // the dialog has grown to its full size
  const box = await page.locator("#m-d").boundingBox(), dlgBox = await page.locator("dialog[open]").boundingBox();
  expect(box.width).toBeGreaterThan(dlgBox.width * .7);   // full width, not squeezed next to the text
  expect(errors).toEqual([]);
});

test("Desktop: Tabellen zeigen weiter alle Spalten, Abzeichen alle sichtbar", async ({page}, ti) => {
  test.skip(ti.project.name !== "desktop");
  await openWithDemo(page);
  await expect(page.locator("#periods th", {hasText: "Stichtag"})).toBeVisible();
  await expect(page.locator("#periods small.show-sm").first()).toBeHidden();
  await page.goto("./#sport");
  const all = await page.locator("#sp-badges .sp-badge").count();
  expect(await page.locator("#sp-badges .sp-badge:visible").count()).toBe(all);
  await expect(page.locator("#sp-bmore")).toBeHidden();
});
