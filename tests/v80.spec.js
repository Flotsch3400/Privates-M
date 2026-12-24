// Calmer overview (one notice line, folded details), plus button, tiles menu with own tab bar, plan tabs, savings goal.
// Synthetic demo data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow, openNotes, planTab} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));
const phone = ti => test.skip(ti.project.name !== "iphone", "nur am Handy");

test("Übersicht: Vermögen steht oben, Hinweise teilen sich eine Zeile", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { latest().date = addDays(todayISO(), -40); save(true); go(true); });
  expect(await page.locator("#view > *").first().getAttribute("class")).toContain("hero-ov");
  await expect(page.locator(".on-row:visible")).toHaveCount(1);
  await expect(page.locator(".on-row:visible #ov-stale")).toHaveCount(1);
  await openNotes(page);
  expect(await page.locator(".on-row:visible").count()).toBeGreaterThan(1);
  await expect(page.locator("#ov-notes")).not.toContainText("Letzte Bewertung vor");   // not a second time via the health check
  await page.click('.on-more[aria-expanded="true"]');
  await expect(page.locator(".on-row:visible")).toHaveCount(1);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Übersicht am Handy: Details eingeklappt mit Kennzahl, Aufklappen zeichnet und bleibt gemerkt", async ({page}, ti) => {
  phone(ti);
  const errors = await openWithDemo(page);
  await expect(page.locator(".fold-b:visible")).toHaveCount(5);
  await expect(page.locator("#ch-main")).toBeHidden();
  await expect(page.locator('[data-fold="prov"] .fold-s')).toContainText("Anbieter");
  await page.click('[data-fold="dev"] .fold-b');
  await expect(page.locator("#ch-main svg")).toBeVisible();
  const w = await page.evaluate(() => [document.querySelector("#ch-main svg").getBoundingClientRect().width, document.querySelector("#ch-main").clientWidth]);
  expect(Math.abs(w[0] - w[1])).toBeLessThan(2);
  await page.click('#seg-mode [data-v="total"]');                        // buttons in the header do not fold the card
  await expect(page.locator("#ch-main")).toBeVisible();
  await page.reload();
  await expect(page.locator("#ch-main")).toBeVisible();
  await expect(page.locator("#prov")).toBeHidden();
  await page.click('[data-fold="periods"] h2');
  await expect(page.locator("#periods .per-none")).toHaveCount(1);        // missing periods in one line
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Plus-Knopf verschwindet beim Runterscrollen und kommt beim Hochscrollen wieder", async ({page}, ti) => {
  phone(ti);
  await openWithDemo(page);
  await expect(page.locator("#fab")).toBeVisible();
  await page.evaluate(() => scrollTo({top: 500, behavior: "instant"}));
  await expect(page.locator("#fab")).toBeHidden();
  await page.evaluate(() => scrollTo({top: 440, behavior: "instant"}));
  await expect(page.locator("#fab")).toBeVisible();
  await page.evaluate(() => scrollTo({top: 700, behavior: "instant"}));
  await expect(page.locator("#fab")).toBeHidden();
  await page.click('#tabbar a[href="#konten"]');                          // a new page starts with the button
  await expect(page.locator("#fab")).toBeVisible();
});

test("Mehr: Kacheln führen zu jeder Seite, untere Leiste selbst belegen", async ({page}, ti) => {
  phone(ti);
  const errors = await openWithDemo(page);
  const bar = () => page.$$eval("#tabbar a:not(#tab-more)", l => l.map(a => a.getAttribute("href").slice(1)));
  await page.click("#tab-more");
  expect((await page.$$eval(".mnu-tile", l => l.map(a => a.getAttribute("href").slice(1)))).sort()).toEqual(await page.evaluate(() => NAV.filter(n => !n[6]).map(n => n[0]).sort()));
  expect(await page.evaluate(() => { const d = document.querySelector("dialog"); return d.scrollWidth <= d.clientWidth + 1; })).toBe(true);
  await page.click('.mnu-tile[href="#krypto"]');
  await expect(page).toHaveURL(/#krypto$/);
  await page.click("#tab-more"); await page.click("#bar-edit");
  await page.click('[data-slot="2"]'); await page.click('[data-pick="sport"]');
  expect(await bar()).toEqual(["uebersicht", "konten", "einkommen", "sport"]);
  await page.click('[data-slot="0"]'); await page.click('[data-pick="sport"]');   // already there: swap places
  expect(await bar()).toEqual(["uebersicht", "sport", "einkommen", "konten"]);
  await page.click("dialog [data-x]");
  await page.reload();
  await expect(page.locator("#tabbar a")).toHaveCount(5);
  expect(await bar()).toEqual(["uebersicht", "sport", "einkommen", "konten"]);
  await page.evaluate(() => { DB.ui.bar = "quatsch,sport,sport"; renderNav(); });   // broken setting → standard
  expect(await bar()).toEqual(["uebersicht", "konten", "einkommen", "lieferando"]);
  expect(errors).toEqual([]);
});

test("Ziele & Planung: drei Reiter, Verweise öffnen den passenden", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await expect(page.locator("#goals")).toBeVisible(); await expect(page.locator("#miles")).toBeVisible();
  await expect(page.locator("#fire")).toBeHidden(); await expect(page.locator("#budget")).toBeHidden();
  await planTab(page, "freiheit");
  await expect(page.locator("#ch-fire svg")).toBeVisible(); await expect(page.locator("#goals")).toBeHidden();
  await planTab(page, "planung");
  for (const id of ["#tgt", "#budget", "#ch-fc svg", "#cf-kpis"]) await expect(page.locator(id)).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.goto("./#krypto");
  await page.click('a[data-ptab="planung"]');
  await expect(page.locator("#tgt")).toBeVisible();
  await page.goto("./#uebersicht"); await expect(page.locator(".hero-ov")).toBeVisible(); await page.goto("./#planung");
  await expect(page.locator("#goals")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Sparziel: Dauerauftrag, Nebeneinkommen und Einträge zählen, Gehalt und Vermögen nicht", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { const t = todayISO(); DB.income.entries = [{id: "g", type: "gehalt", date: t, amount: 3000, source: "Demo GmbH"}, {id: "z", type: "zinsen", date: t, amount: 40, source: "Demobank"}]; DB.income.orders = []; DB.income.deals = []; save(true); go(true); });
  const nw = await page.evaluate(() => total(latest()) + incAdd());
  await page.click("#ov-save [data-svset]");
  await page.fill("#sg-g", "500"); await page.fill("#sg-a", "200"); await page.fill("#sg-d", "0");
  await page.click('dialog button[type="submit"]');
  await expect(page.locator("#sg-d")).toHaveAttribute("aria-invalid", "true");
  await page.fill("#sg-d", "1");
  await page.click('dialog button[type="submit"]');
  const card = page.locator("#ov-save");
  await expect(card.locator(".sv-ring b")).toHaveText("48 %");
  await expect(card).toContainText("€ 200 Dauerauftrag"); await expect(card).toContainText("€ 40 Nebeneinkommen"); await expect(card).toContainText("noch € 260");
  await card.locator("[data-svadd]").click();
  await page.click('[data-sva="260"]');
  await page.click('dialog button[type="submit"]');
  await expect(page.locator(".celebrate")).toContainText("Sparziel geschafft");
  await expect(card.locator(".sv-ring b")).toHaveText("100 %"); await expect(card).toContainText("Geschafft");
  expect(await page.evaluate(() => total(latest()) + incAdd())).toBe(nw);
  await page.click(".toast-undo");
  await expect(card.locator(".sv-ring b")).toHaveText("48 %");
  // goals page: history and entries; the standing order does not reach back before the goal was set
  await page.evaluate(() => { DB.plan.saves = [{id: "a", date: todayISO(), amount: 60, note: "Tagesgeld"}, {id: "b", date: addMonths(todayISO().slice(0, 7) + "-01", -1), amount: 510, note: ""}]; save(true); });
  await page.goto("./#planung");
  await expect(page.locator("#save-goal .sv-hist > div")).toHaveCount(6);
  await expect(page.locator("#save-goal .sv-hist i.ok")).toHaveCount(1);
  expect(await page.evaluate(() => saveMonth(shiftMonth(todayISO().slice(0, 7), -1)).auto)).toBe(0);
  await page.click('[data-svrm="a"]');
  await expect(page.locator("#save-goal .sv-list")).toHaveCount(0);
  await page.click(".toast-undo");
  await expect(page.locator("#save-goal .sv-list")).toContainText("Tagesgeld");
  await page.evaluate(() => togglePriv());
  expect(await page.locator("#save-goal").innerText()).not.toMatch(/€\s?\d/);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Sparziel: Dauerauftrag zählt erst ab seinem Tag, auch am Monatsende", async ({page}) => {
  await page.clock.setFixedTime(new Date("2027-02-10T10:00:00"));
  await openWithDemo(page);
  const r = await page.evaluate(() => { DB.plan.saveGoal = {goal: 500, auto: 200, day: 31, since: "2027-01", inc: false}; const f = saveMonth("2027-02"); return [f.auto, f.soon, f.day, saveMonth("2027-01").auto]; });
  expect(r).toEqual([0, 200, 28, 200]);
  await page.clock.setFixedTime(new Date("2027-02-28T10:00:00"));
  expect(await page.evaluate(() => saveMonth("2027-02").auto)).toBe(200);
});
