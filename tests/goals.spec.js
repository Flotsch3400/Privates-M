// Vermögensziele: "1 Million mit 40" – set a goal, see whether you are on track, play with the savings rate.
// Synthetic demo data only.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow, planTab} = require("./helpers");

test.beforeEach(async ({context}) => offline(context));

const setRange = (page, sel, v) => page.locator(sel).evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event("input", {bubbles: true})); }, v);

test("Ziel „1 Mio. mit 40“ setzen: Geburtsdatum nötig, Vorschau, Karte mit Status, Prognose und Diagramm", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await expect(page.locator("#goals .goal-empty")).toBeVisible();
  await expect(page.locator("#g-add")).toBeHidden();
  await page.click('#goals [data-gp="1000000"]');
  await expect(page.locator('#g-mode [data-m="age"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#g-prev")).toContainText("Geburtsdatum");
  await page.click("#g-ok");                                                    // no birth date yet
  await expect(page.locator("#g-birth")).toHaveAttribute("aria-invalid", "true");
  await page.fill("#g-birth", "1990-06-15");
  await expect(page.locator("#g-prev")).toContainText("Juni 2030");
  await expect(page.locator("#g-prev")).toContainText("Dafür nötig");
  await page.click("#g-ok");
  await expect(page.locator("dialog")).toBeHidden();
  const card = page.locator("#goals .goal");
  await expect(card).toHaveCount(1);
  await expect(card.locator("h3")).toHaveText("Erste Million");
  await expect(card.locator(".gt-id small")).toContainText("bis Juni 2030 · mit 40");
  await expect(card.locator(".goal-st")).toHaveText(/Auf Kurs|Knapp dran|Hinter Plan/);
  await expect(card.locator(".goal-kpi")).toHaveCount(4);
  await expect(card.locator(".goal-kpi").nth(2)).toContainText("Prognose mit 40");
  await expect(card.locator(".goal-plan")).toContainText("genau im Plan");    // just set: exactly on its own plan
  await expect(card.locator(".goal-ch svg")).toBeVisible();
  await expect(card.locator(".goal-ch .mark text")).toHaveText("Frist · 40");
  await expect(page.locator("#g-add")).toBeVisible();
  const st = await page.evaluate(() => ({g: DB.plan.goals[0], birth: DB.plan.birth}));
  expect(st.birth).toBe("1990-06-15");
  expect(st.g).toMatchObject({name: "Erste Million", amount: 1000000, age: 40, ret: null});
  expect(st.g.start).toBeGreaterThan(0);
  // kept after reload
  await page.reload(); await expect(page.locator("#goals .goal h3")).toHaveText("Erste Million");
  expect(errors).toEqual([]);
});

test("Rechnung: nötige Sparrate, Prognose, Erreichen und Soll-Pfad stimmen", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  const r = await page.evaluate(() => {
    const today = todayISO(), nw = 100000;
    const a = goalCalc({amount: 112000, by: addMonths(today, 12), ret: 0}, nw, {save: 1000, ret: .05});
    const b = goalCalc({amount: 200000, by: addMonths(today, 120), ret: .05}, nw, {save: 0, ret: .05});
    const c = goalCalc({amount: 200000, by: addMonths(today, 120), created: addMonths(today, -24), start: 50000, ret: 0}, nw, {save: 500, ret: 0});
    return {a, b, c, n: mDiff(today, addMonths(today, 120))};
  });
  expect(Math.abs(r.a.required - 1000)).toBeLessThan(15);
  expect(r.a.reach).toBe(12);
  expect(r.a.status).toBe("on");
  // 5 % p. a., no savings: 100.000 grows to ~162.889 in 10 years – needs a monthly rate on top
  expect(Math.abs(r.b.proj - 100000 * Math.pow(1.05, r.n / 12))).toBeLessThan(5);
  expect(r.b.status).toBe("off");
  const i = Math.pow(1.05, 1 / 12) - 1, f = Math.pow(1 + i, r.n);
  expect(Math.abs(r.b.required - (200000 - 100000 * f) * i / (f - 1))).toBeLessThan(10);
  // plan set two years ago at 50.000: linear without return → 50.000 + 2 * 12 * (150.000 / 144) ≈ 75.000
  expect(Math.abs(r.c.soll - 75000)).toBeLessThan(400);
  expect(r.c.delta).toBeGreaterThan(24000);
  expect(errors).toEqual([]);
});

test("Was-wäre-wenn-Regler: Status und Erreichen ändern sich live, „Als Sparrate übernehmen“ speichert", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await page.evaluate(() => { DB.plan.fire = {...(DB.plan.fire || {}), save: 200, ret: .05}; DB.plan.goals = [{id: "gt", name: "Testziel", amount: nwLive() + 60000, by: addMonths(todayISO(), 36), created: todayISO(), start: Math.round(nwLive())}]; save(true); go(true); });
  const card = page.locator('[data-g="gt"]');
  await expect(card.locator(".goal-st")).toHaveText("Hinter Plan");
  await expect(card.locator(".goal-coach")).toContainText("mehr im Monat");
  await expect(card.locator("[data-gsok]")).toBeHidden();
  await expect(card.locator(".gs-need")).toContainText("nötig");
  await setRange(page, '[data-g="gt"] input[type=range]', "2500");
  await expect(card.locator(".goal-st")).toHaveText("Auf Kurs");
  await expect(card.locator("[data-gsh]")).toContainText("früher");
  await expect(card.locator("[data-gsok]")).toBeVisible();
  expect(await page.evaluate(() => DB.plan.fire.save)).toBe(200);         // only a preview so far
  await card.locator("[data-gsok]").click();
  expect(await page.evaluate(() => DB.plan.fire.save)).toBe(2500);
  await expect(page.locator("#fi-save")).toHaveValue(/2\.500/);
  await expect(page.locator('[data-g="gt"] .goal-st')).toHaveText("Auf Kurs");
  // the FIRE savings rate drives the goals too
  await planTab(page, "freiheit");
  await page.fill("#fi-save", "100"); await page.locator("#fi-save").dispatchEvent("change");
  await expect(page.locator('[data-g="gt"] .goal-st')).toHaveText("Hinter Plan");
  expect(errors).toEqual([]);
});

test("Ziel bearbeiten (auf Datum umstellen) und löschen mit Rückgängig", async ({page}) => {
  const errors = await openWithDemo(page, "planung");
  await page.evaluate(() => { DB.plan.birth = "1995-01-01"; DB.plan.goals = [{id: "ge", name: "Alt", amount: 500000, age: 35, created: todayISO(), start: 1}]; save(true); go(true); });
  await page.click('[data-g="ge"] [data-gedit]');
  await expect(page.locator("#g-age")).toHaveValue("35");
  await page.click('#g-mode [data-m="date"]');
  await page.fill("#g-by", "2031-12-31");
  await page.fill("#g-name", "Wohnung");
  await page.click('#g-chips [data-amt="250000"]');
  await expect(page.locator("#g-amt")).toHaveValue("250.000");
  await page.click("#g-ok");
  await expect(page.locator('[data-g="ge"] h3')).toHaveText("Wohnung");
  let g = await page.evaluate(() => DB.plan.goals[0]);
  expect(g).toMatchObject({name: "Wohnung", amount: 250000, by: "2031-12-31"});
  expect(g.age).toBeUndefined();
  await page.click('[data-g="ge"] [data-gedit]');
  await page.click("#g-del");
  await expect(page.locator("#goals .goal-empty")).toBeVisible();
  await page.locator(".toast-undo").click();
  await expect(page.locator('[data-g="ge"] h3')).toHaveText("Wohnung");
  expect(await page.evaluate(() => DB.plan.goals.length)).toBe(1);
  expect(errors).toEqual([]);
});

test("Übersicht: Kachel lädt zum Ziel ein, zeigt dann Fortschritt; Beträge im Privatmodus verborgen; Suche", async ({page}, ti) => {
  const errors = await openWithDemo(page);
  await expect(page.locator("#ov-goal .ovg-cta")).toContainText("Vermögensziel");
  await page.click("#ovg-new");
  await expect(page.locator("#g-amt")).toHaveValue("1.000.000");
  await page.fill("#g-birth", "1993-02-02");
  await page.click("#g-ok");
  await expect(page).toHaveURL(/#planung/);
  await expect(page.locator("#goals .goal")).toHaveCount(1);
  await page.goto("./#uebersicht");
  await expect(page.locator("#ov-goal .ovg-row")).toHaveCount(1);
  await expect(page.locator("#ov-goal .ovg-row")).toContainText("Erste Million");
  await expect(page.locator("#ov-goal .ovg-row")).toContainText("1.000.000");
  await expect(page.locator("#ov-goal .goal-bar .gb-soll")).toHaveCount(1);
  await page.evaluate(() => togglePriv());
  await expect(page.locator("#ov-goal .ovg-row")).not.toContainText("1.000.000");
  await page.goto("./#planung");
  await expect(page.locator("#goals .goal-big")).toContainText("•");
  await expect(page.locator("#goals .goal")).not.toContainText("1.000.000");
  if (ti.project.name === "iphone") expect(await noOverflow(page)).toBe(true);
  // quick search
  if (ti.project.name === "desktop") {
    await page.keyboard.press("Control+k"); await page.keyboard.type("vermögensziel");
    await expect(page.locator(".q-item").first()).toContainText("Vermögensziel setzen");
    await page.keyboard.press("Enter");
    await expect(page.locator("#g-amt")).toBeVisible();
  }
  expect(errors).toEqual([]);
});
