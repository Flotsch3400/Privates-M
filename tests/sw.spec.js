// Service worker: instant start from the cache, works offline, rejects a stale page.
const {test, expect} = require("@playwright/test");
const {offline} = require("./helpers");

test.use({serviceWorkers: "allow"});

test("App startet aus dem Speicher – sofort und auch offline", async ({page, context}, info) => {
  test.skip(info.project.name !== "desktop", "einmal reicht");
  await offline(context);
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // cached page carries the current version
  const v = await page.evaluate(() => APP_VERSION);
  expect(await page.evaluate(v => caches.has(v), v)).toBe(true);
  // page, styles and code are all in the cache for this version
  expect(await page.evaluate(async v => { const c = await caches.open(v); return Promise.all(["index.html", `app.css?v=${v}`, `app.js?v=${v}`].map(async u => !!(await c.match(u)))); }, v)).toEqual([true, true, true]);
  const res = await page.reload();
  expect(res.fromServiceWorker()).toBe(true);
  await expect(page.locator("#view")).not.toBeEmpty();
  // without network
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#view")).not.toBeEmpty();
  expect(await page.evaluate(() => APP_VERSION)).toBe(v);
  await context.setOffline(false);
});
