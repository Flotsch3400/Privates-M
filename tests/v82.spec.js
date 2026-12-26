// Buttons that answer: tick, hold, slide, shake, heart, grow, copied, say why, plus menu, switches, glass. Synthetic data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Speichern: fehlt etwas, sagt es der Knopf; danach Kreis mit Haken und nur ein Eintrag", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  const n = await page.evaluate(() => DB.income.entries.length);
  await page.click('[data-new="geschenk"]');
  await expect(page.locator("dialog.grow")).toBeVisible();                                    // opened by a press → grows out of it
  const save = page.locator('dialog button[type="submit"]');
  await save.click();
  await expect(save).toHaveText("Betrag fehlt"); await expect(page.locator("#e-a")).toBeFocused();
  await expect(page.locator("#sr-say")).toHaveText("Betrag fehlt");
  await page.fill("#e-a", "abc"); await expect(page.locator("#e-a")).not.toHaveAttribute("aria-invalid", "true");
  await save.click(); await expect(save).toHaveText("Betrag prüfen");
  await expect(save).toHaveText("Speichern", {timeout: 4000});
  await page.fill("#e-a", "25");
  await page.evaluate(() => { const b = document.querySelector('dialog button[type="submit"]'); b.click(); window.circle = b.classList.contains("circle") && !!b.querySelector(".ck"); b.click(); b.click(); });
  expect(await page.evaluate(() => window.circle)).toBe(true);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await page.evaluate(() => DB.income.entries.length)).toBe(n + 1);
  expect(errors).toEqual([]);
});

test("Endgültig löschen: antippen reicht nicht, halten schon; Tastatur geht auch", async ({page}) => {
  const errors = await openWithDemo(page, "daten");
  await page.evaluate(() => { window.ok = 0; confirmDialog("Weg damit?", "Test", "Endgültig löschen", () => window.ok++); });
  const b = page.locator("[data-ok]"); await page.waitForTimeout(400);
  await b.click(); await expect(b).toContainText("länger halten");
  expect(await page.evaluate(() => [window.ok, dlg.open])).toEqual([0, true]);
  await b.click({delay: 1100});
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await page.evaluate(() => window.ok)).toBe(1);
  await page.evaluate(() => confirmDialog("Weg damit?", "Test", "Endgültig löschen", () => window.ok++));
  await b.focus(); await page.keyboard.press("Enter");
  expect(await page.evaluate(() => window.ok)).toBe(2);
  expect(errors).toEqual([]);
});

test("Schieben: nach Abbrechen des Dialogs läuft die Uhr weiter und der Regler ist wieder da", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await page.evaluate(() => spTimerStart("gym"));
  const go = async () => { const b = await page.locator(".sp-hero .slide").boundingBox(); await page.mouse.move(b.x + 30, b.y + 26); await page.mouse.down(); await page.mouse.move(b.x + b.width - 6, b.y + 26, {steps: 6}); await page.mouse.up(); };
  await page.waitForTimeout(500);
  const box = await page.locator(".sp-hero .slide").boundingBox();                            // half way springs back
  await page.mouse.move(box.x + 30, box.y + 26); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + 26, {steps: 4}); await page.mouse.up();
  expect(await page.evaluate(() => dlg.open)).toBe(false);
  await go(); await expect(page.locator("#spf")).toBeVisible();
  await page.waitForTimeout(700); await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".sp-hero .slide.done")).toHaveCount(0);
  await page.locator(".sp-hero [data-tstop]").focus(); await page.keyboard.press("Enter");
  await expect(page.locator("#spf")).toBeVisible();
  // one tap on ✕ discards once, undo brings it back
  await page.waitForTimeout(700); await page.keyboard.press("Escape"); await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.click(".sp-hero [data-tcancel]"); await page.click(".toast-undo");
  expect(await page.evaluate(() => spTimer()?.type)).toBe("gym");
  expect(errors).toEqual([]);
});

test("Herz: Lieblingsrestaurant steht beim Bestellen vorne", async ({page}) => {
  const errors = await openWithDemo(page, "lieferando");
  await page.evaluate(() => { const o = (id, r, n) => ({id, restaurant: r, date: addDays(todayISO(), -n), own: 10, participants: []}); DB.income.orders = [o("a", "Neu", 1), o("b", "Alt", 60)]; save(true); go(true); restDialog(); });
  await page.click('[data-fav="alt"]');
  await expect(page.locator('[data-fav="alt"]')).toHaveAttribute("aria-pressed", "true");
  expect(await noOverflow(page)).toBe(true);
  await page.evaluate(() => orderDialog(null, () => {})); await page.click("#o-r");
  await expect(page.locator("#o-rlist [role=option]").first()).toContainText("Alt");
  expect(errors).toEqual([]);
});

test("Kopieren: der Knopf wird zum Haken und danach wieder wie vorher, auch bei Doppeltipp", async ({page, context}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openWithDemo(page);
  const r = await page.evaluate(async () => { const b = document.createElement("button"); b.className = "btn"; b.textContent = "Code kopieren"; document.body.append(b); await copyText("x", b); await copyText("x", b); return new Promise(res => { const t = b.textContent.trim(); setTimeout(() => res([t, b.textContent]), 1900); }); });
  expect(r).toEqual(["Kopiert", "Code kopieren"]);
  expect(errors).toEqual([]);
});

test("Plus-Menü: klappt auf, zuletzt Benutztes, schließt mit Escape und bei Tippen daneben", async ({page}, info) => {
  test.skip(info.project.name !== "iphone", "nur am Handy sichtbar");
  const errors = await openWithDemo(page);
  await page.evaluate(() => store.set("used", {geschenk: "2099-01-01"}));
  const fab = page.locator("#fab");
  await fab.click(); await expect(fab).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#pmenu [data-pm]")).toHaveCount(4);
  await expect(page.locator("#pmenu [data-pm]").first()).toHaveText("Geschenk");
  await page.keyboard.press("Escape"); await expect(page.locator(".pmenu")).toHaveCount(0);
  await fab.click(); await page.mouse.click(30, 120); await expect(page.locator(".pmenu")).toHaveCount(0);
  await fab.click(); await page.click('[data-pm="geschenk"]');
  await expect(page.locator("dialog h2")).toHaveText("Geschenk erfassen");
  await expect(page.locator(".pmenu")).toHaveCount(0);
  expect(await page.locator("#tabbar .tb-lens").count()).toBe(1);
  expect(errors).toEqual([]);
});

test("App-Sperre greift sofort, auch während ein Dialog sich gerade verabschiedet", async ({page}) => {
  const errors = await openWithDemo(page, "einkommen");
  await page.evaluate(() => Lock.enable("2468", 0, false));
  await page.click('[data-new="geschenk"]'); await page.fill("#e-a", "10");
  const r = await page.evaluate(() => { document.querySelector('dialog button[type="submit"]').click(); const during = dlg.open; Lock.show(); return [during, dlg.open, Lock.isShown()]; });
  expect(r).toEqual([true, false, true]);
  await page.waitForTimeout(700); expect(await page.evaluate(() => Lock.isShown())).toBe(true);
  expect(errors).toEqual([]);
});
