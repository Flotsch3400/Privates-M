// Phone navigation (v85): shrinking bar, growing menu, swiping, search below, drawer, shortcuts – and the finish rules around it.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo, noOverflow} = require("./helpers");
test.beforeEach(async ({context}) => offline(context));
const phone = () => test.skip(test.info().project.name !== "iphone", "phone only");
/** A real finger: touch events through the browser, start → end in small steps. */
async function swipe(page, x0, y0, x1, y1, steps = 8) {
  await page.evaluate(async ([x0, y0, x1, y1, steps]) => {
    const el = document.elementFromPoint(x0, y0), at = k => new Touch({identifier: 1, target: el, clientX: x0 + (x1 - x0) * k, clientY: y0 + (y1 - y0) * k});
    const fire = (n, t) => el.dispatchEvent(new TouchEvent(n, {bubbles: true, cancelable: true, touches: n === "touchend" ? [] : [t], changedTouches: [t]}));
    fire("touchstart", at(0));
    for (let i = 1; i <= steps; i++) { await new Promise(r => setTimeout(r, 12)); fire("touchmove", at(i / steps)); }
    fire("touchend", at(1));
  }, [x0, y0, x1, y1, steps]);
  await page.waitForTimeout(450);
}
const go = async (page, r) => { await page.evaluate(r => { location.hash = "#" + r; }, r); await expect(page.locator("#view h1, #view .hero").first()).toBeVisible(); await page.waitForTimeout(300); };
const route = page => page.evaluate(() => location.hash.slice(1) || "uebersicht");
const head = page => page.evaluate(() => { const r = document.querySelector("#view h1").getBoundingClientRect(); return r.top + r.height / 2; });

test("Leiste schrumpft beim Runterscrollen und kommt beim Hochscrollen zurück", async ({page}) => {
  phone(); const errors = await openWithDemo(page); await go(page, "daten");
  const w = () => page.locator("#tabbar").evaluate(e => e.getBoundingClientRect()), a = await w();
  await page.evaluate(async () => { for (let y = 0; y <= 700; y += 50) { scrollTo(0, y); await new Promise(r => setTimeout(r, 16)); } }); await page.waitForTimeout(500);
  const b = await w(); expect(b.width).toBeLessThan(a.width - 30); expect(b.height).toBeLessThan(a.height - 8);
  await page.evaluate(async () => { for (let y = 700; y >= 400; y -= 30) { scrollTo(0, y); await new Promise(r => setTimeout(r, 16)); } }); await page.waitForTimeout(500);
  expect((await w()).width).toBeGreaterThan(a.width - 3); expect(errors).toEqual([]);
});

test("Wischen wechselt den Tab, auf Unterseiten geht es zurück", async ({page}) => {
  phone(); const errors = await openWithDemo(page);
  const tabs = await page.$$eval("#tabbar a:not(#tab-more)", A => A.map(a => a.getAttribute("href").slice(1)));
  await go(page, tabs[1]);
  await swipe(page, 330, await head(page), 120, await head(page)); expect(await route(page)).toBe(tabs[2]);
  await swipe(page, 60, await head(page), 300, await head(page)); expect(await route(page)).toBe(tabs[1]);
  await go(page, "daten");
  await swipe(page, 330, await head(page), 100, await head(page)); expect(await route(page)).toBe("daten");
  await swipe(page, 60, await head(page), 300, await head(page)); expect(await route(page)).toBe(tabs[1]);
  // up and down stays scrolling
  await swipe(page, 200, 500, 230, 200); expect(await route(page)).toBe(tabs[1]);
  expect(await page.locator("#view").evaluate(e => e.style.transform)).toBe(""); expect(errors).toEqual([]);
});

test("Logo öffnet die Schublade, die Seite rückt zur Seite", async ({page}) => {
  phone(); const errors = await openWithDemo(page);
  await page.locator(".mobile-top .brand").click(); await expect(page.locator(".side")).toBeInViewport(); await page.waitForTimeout(400);
  expect(await page.locator("main").evaluate(e => e.getBoundingClientRect().left)).toBeGreaterThan(200);
  await noOverflow(page);
  await page.locator('.side .nav a[href="#sport"]').click(); await expect(page.locator("body")).not.toHaveClass(/drawer/); expect(await route(page)).toBe("sport");
  await page.locator(".mobile-top .brand").click(); await page.waitForTimeout(400); await page.mouse.click(370, 400);
  await expect(page.locator("body")).not.toHaveClass(/drawer/); await page.waitForTimeout(400); await expect(page.locator(".side")).toBeHidden(); expect(errors).toEqual([]);
});

test("Tab gedrückt halten zeigt Kurzbefehle, ohne die Seite zu wechseln", async ({page}) => {
  phone(); const errors = await openWithDemo(page), before = await route(page);
  const b = await page.locator("#tabbar a").nth(1).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + 20); await page.mouse.down(); await page.waitForTimeout(520); await page.mouse.up();
  await expect(page.locator("#holdm button").first()).toBeVisible(); expect(await route(page)).toBe(before);
  await page.waitForTimeout(400); await page.locator("#holdm button").first().click(); await expect(page.locator("#holdm")).toHaveCount(0); await expect(page.locator("#dlg, dialog").first()).toBeVisible(); expect(errors).toEqual([]);
});

test("Suche und Menü liegen unten, Symbol zeichnet sich", async ({page}) => {
  phone(); const errors = await openWithDemo(page);
  const h = await page.evaluate(() => innerHeight), s = await page.locator(".tb-search").boundingBox(); expect(s.y).toBeGreaterThan(h - 120);
  await page.locator(".tb-search").click(); await page.waitForTimeout(400);
  const q = await page.locator("#q-in").boundingBox(), res = await page.locator("#q-res").boundingBox(); expect(q.y).toBeGreaterThan(res.y + 100);
  await page.keyboard.press("Escape"); await page.waitForTimeout(400);
  await page.locator("#tabbar a").nth(1).click(); await expect(page.locator("#tabbar a.ic-go")).toHaveCount(1);
  await page.locator("#tab-more").click(); await expect(page.locator("dialog.navmenu .mnu-tile").first()).toBeVisible(); await page.waitForTimeout(500);
  const d = await page.locator("dialog.navmenu").boundingBox(); expect(d.x).toBeGreaterThan(8); expect(h - d.y - d.height).toBeLessThan(30); expect(errors).toEqual([]);
});

test("Einstellungen gruppiert, Datum wie geschrieben, keine Emojis in der Oberfläche", async ({page}) => {
  const errors = await openWithDemo(page);
  await go(page, "daten"); await expect(page.locator(".set-g .set-h")).toHaveText(["App", "Daten sichern", "Inhalte"]);
  expect(await page.evaluate(() => { const y = new Date().getFullYear(); return [fmtDate(`${y}-10-28`), fmtDate(`${y - 1}-01-05`), fmtDay(todayISO()), fmtDay(addDays(todayISO(), -1))]; }))
    .toEqual(["28. Okt", `5. Jän ${new Date().getFullYear() - 1}`, "heute", "gestern"]);
  for (const r of await page.evaluate(() => NAV.map(n => n[0]))) {
    await go(page, r);
    const e = await page.evaluate(() => { const c = document.querySelector("#view").cloneNode(true); c.querySelectorAll(".la-ic,.la-sug,.la-i,.la-e,[data-las],[data-lottie],.lt-fb").forEach(x => x.remove()); return c.textContent.match(/.{0,20}[\u{1F300}-\u{1FAFF}].{0,10}/gu); });
    expect(e, r).toBeNull();
  }
  expect(errors).toEqual([]);
});
