// Premium feel: Trade-Republic style hero chart, native tab navigation, no hidden animations piling up.
// Synthetic demo data only.
const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Hero: Zeitraum wählen, mit Finger/Maus über das Diagramm ziehen zeigt den Wert des Tages, loslassen springt zurück", async ({page}, ti) => {
  const errors = await openWithDemo(page);
  await page.waitForTimeout(800);                                                     // the one-time count-up has finished
  const total = (await page.locator("#hero-total").textContent()).trim();
  await expect(page.locator("#hero-chart svg")).toBeVisible();
  await expect(page.locator('#hero-rng button[aria-pressed="true"]')).toHaveText("1J");
  await expect(page.locator("#hero-dt")).toHaveText("1 Jahr");
  await expect(page.locator("#hero-dl")).toContainText("%");
  const b = await page.locator("#hero-chart").boundingBox();
  const x = b.x + b.width * .3, y = b.y + b.height / 2;
  if (ti.project.name === "iphone") await page.locator("#hero-chart").dispatchEvent("pointerdown", {pointerType: "touch", pointerId: 7, clientX: x, clientY: y, isPrimary: true});
  else await page.mouse.move(x, y);
  await expect(page.locator("#hero-chart")).toHaveClass(/scrub/);
  await expect(page.locator(".hc-date")).not.toHaveText("");
  await expect(page.locator("#hero-dt")).toContainText("bis ");
  expect((await page.locator("#hero-total").textContent()).trim()).not.toBe(total);   // an earlier, smaller value
  if (ti.project.name === "iphone") await page.locator("#hero-chart").dispatchEvent("pointerup", {pointerType: "touch", pointerId: 7, clientX: x, clientY: y});
  else await page.mouse.move(b.x + b.width / 2, b.y - 60);
  await expect(page.locator("#hero-chart")).not.toHaveClass(/scrub/);
  expect((await page.locator("#hero-total").textContent()).trim()).toBe(total);
  // range switch is remembered
  await page.click('#hero-rng button[data-v="all"]');
  await expect(page.locator("#hero-dt")).toHaveText("seit Beginn");
  await page.reload(); await expect(page.locator(".hero-total")).toBeVisible();
  await expect(page.locator('#hero-rng button[aria-pressed="true"]')).toHaveText("Max");
  // privacy: the big number stays hidden while scrubbing
  await page.evaluate(() => togglePriv());
  if (ti.project.name !== "iphone") { await page.mouse.move(x, y); await expect(page.locator("#hero-chart")).toHaveClass(/scrub/); await expect(page.locator("#hero-total")).toContainText("•"); await expect(page.locator("#hero-dl")).toBeVisible(); }
  expect(errors).toEqual([]);
});

test("Tabs: neuer Tab startet oben, Zurück-Tab merkt sich die Stelle, aktiven Tab antippen scrollt nach oben; Kopfzeile zeigt Titel", async ({page}, ti) => {
  test.skip(ti.project.name !== "iphone");
  const errors = await openWithDemo(page);
  await expect(page.locator("#live-chip")).toContainText("Heute live");             // prices arriving later would move the page (the browser keeps the content in place)
  await page.evaluate(() => scrollTo({top: 900, behavior: "instant"}));
  await expect(page.locator("body")).toHaveClass(/mt-show/);
  await expect(page.locator("#mt-title")).toContainText("€");                       // overview: net worth in the bar
  await page.click('#tabbar a[href="#einkommen"]');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => scrollTo({top: 400, behavior: "instant"}));
  await expect(page.locator("#mt-title")).toHaveText("Einkommen");
  await page.click('#tabbar a[href="#uebersicht"]');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(900);
  await page.click('#tabbar a[href="#uebersicht"]');                                 // tap the active tab → top
  await expect.poll(() => page.evaluate(() => scrollY), {timeout: 3000}).toBe(0);
  // a link inside a page (not the tab bar) always opens the new page at the top
  await page.evaluate(() => scrollTo({top: 600, behavior: "instant"}));
  await page.evaluate(() => { location.hash = "#planung"; });
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test("Animationen: nur sichtbare laufen, verlassene Seiten hinterlassen keine laufenden Animationen", async ({page}, ti) => {
  test.skip(ti.project.name !== "iphone");
  const errors = await openWithDemo(page);
  for (let i = 0; i < 3; i++) for (const r of ["sport", "konten", "lieferando", "uebersicht"]) { await page.evaluate(r => { location.hash = r; }, r); await page.waitForTimeout(200); }
  const st = await page.evaluate(() => window.lottie ? {loops: LOOPS.size, playingHidden: lottie.getRegisteredAnimations().filter(a => !a.isPaused && !a.wrapper?.isConnected).length} : {loops: 0, playingHidden: 0});
  expect(st.loops).toBeLessThanOrEqual(2);
  expect(st.playingHidden).toBe(0);
  expect(errors).toEqual([]);
});
