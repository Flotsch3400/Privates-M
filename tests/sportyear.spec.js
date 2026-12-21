// Sport stats by period (this year by default, last year, 12 months, all) and this year vs. last year up to the same day.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));

test("Sport: Auswertung nach Jahr, Vorjahr bis heute, Zeitraum immer sichtbar", async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-06-15T10:00:00"));
  const errors = await openWithDemo(page, "sport");
  await page.evaluate(() => {
    const S = sport(); S.sessions = [];
    const add = (date, type, min, km) => S.sessions.push({id: "t" + uid(), date, type, min, km});
    // 2026 so far: 3 runs à 10 km + 1 gym; 2025 up to 15 June: 2 runs à 10 km; rest of 2025: 4 runs à 10 km; 2024: 10 runs à 20 km
    ["2026-01-10", "2026-03-10", "2026-06-01"].forEach(d => add(d, "run", 60, 10)); add("2026-05-05", "gym", 60, 0);
    ["2025-02-10", "2025-05-10"].forEach(d => add(d, "run", 60, 10)); ["2025-07-10", "2025-09-10", "2025-10-10", "2025-12-10"].forEach(d => add(d, "run", 60, 10));
    for (let i = 1; i <= 10; i++) add(`2024-0${Math.min(9, i)}-${String(i + 10).padStart(2, "0")}`, "run", 120, 20);
    save(true); go(true);
  });
  const bar = page.locator("#sp-per");
  await expect(bar).toContainText("Jahr 2026");
  await expect(bar).toContainText("01.01.2026 – heute");
  await expect(bar).toContainText("30 km gelaufen");
  await expect(page.locator(".sp-pr")).toContainText("10 km");                       // longest run this year, not the 20 km from 2024
  await expect(page.locator(".sp-kinds h2")).toContainText("2026");
  // year comparison
  const yc = page.locator(".sp-yc");
  await expect(yc).toContainText("2026 vs. 2025");
  const run = yc.locator(".sp-yc-row", {hasText: "Laufen"});
  await expect(run).toContainText("30 km");
  await expect(run).toContainText("+50 %");                                          // 30 vs 20 km up to 15 June
  await expect(run).toContainText("2025 bis 15.06.: 20 km");
  await expect(run).toContainText("ganzes 2025: 60 km");
  // switch to last year and all
  await page.click('[data-per="py"]');
  await expect(page.locator("#sp-per")).toContainText("01.01.2025 – 31.12.2025");
  await expect(page.locator("#sp-per")).toContainText("60 km gelaufen");
  await page.click('[data-per="all"]');
  await expect(page.locator("#sp-per")).toContainText("Alles seit Beginn");
  await expect(page.locator("#sp-per")).toContainText(/2024 – heute/);
  await expect(page.locator(".sp-pr")).toContainText("20 km");
  expect(await page.evaluate(() => store.get("sp-per"))).toBe("all");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});
