// Device sync via an encrypted GitHub Gist (mocked) – laptop + iPhone.
const {test, expect} = require("@playwright/test");
const {offline, fakeGitHub, openWithDemo} = require("./helpers");

test("zwei Geräte synchronisieren verschlüsselt", async ({browser, baseURL}, info) => {
  test.skip(info.project.name !== "desktop", "nutzt selbst einen Laptop- und einen iPhone-Kontext");
  test.setTimeout(90_000);
  const gh = fakeGitHub();
  const mk = async opts => { const ctx = await browser.newContext({baseURL, serviceWorkers: "block", ...opts}); await offline(ctx, {github: gh.handler}); return ctx.newPage(); };
  const A = await mk({viewport: {width: 1300, height: 900}});
  const errors = await openWithDemo(A, "daten");
  await A.click("#sync-new");
  await A.fill("#s-t", "ghp_testtoken");
  await A.fill("#s-p", "geheim123");
  await A.fill("#s-p2", "geheim123");
  await A.click("#sf button[type=submit]");
  await expect(A.locator("#pc")).toHaveValue(/^TRACKY1:/, {timeout: 15_000});
  const code = await A.inputValue("#pc");
  const stored = gh.gists.g1.content;
  expect(stored).not.toContain("Girokonto");
  expect(stored).not.toContain("77490");
  await A.click("dialog .dlg-f [data-x]");

  const B = await mk({viewport: {width: 440, height: 956}, isMobile: true, hasTouch: true});
  B.on("pageerror", e => errors.push(e.message));
  await B.goto("./#daten");
  await B.click("#sync-join");
  await B.fill("#j-c", code.slice(0, 25) + "\n " + code.slice(25)); // pasted with line break
  await B.fill("#j-p", "falsch!!");
  await B.click("#jf button[type=submit]");
  await expect(B.locator("#j-msg")).not.toBeEmpty({timeout: 15_000});
  await B.fill("#j-p", "geheim123");
  await B.click("#jf button[type=submit]");
  await expect.poll(() => B.evaluate(() => DB.snapshots.length), {timeout: 15_000}).toBe(10);

  await B.evaluate(() => { DB.income.entries.push({id: "x1", type: "gehalt", date: todayISO(), amount: 3250, source: "Demo GmbH"}); save(true); });
  await expect.poll(() => B.evaluate(() => Sync.state.dirty), {timeout: 15_000}).toBe(false);
  await A.evaluate(() => Sync.pull());
  await expect.poll(() => A.evaluate(() => DB.income.entries.some(e => e.id === "x1")), {timeout: 15_000}).toBe(true);

  // price refreshes are quiet and never mark data as changed
  await A.evaluate(() => { Sync.state.dirty = false; save(false, true); });
  await A.waitForTimeout(500);
  expect(await A.evaluate(() => Sync.state.dirty)).toBe(false);
  expect(errors).toEqual([]);
});

test("Sync-Verschlüsselung kommt mit großen Datenmengen klar", async ({page}) => {
  const errors = await openWithDemo(page);
  const ok = await page.evaluate(() => { const u = new Uint8Array(3e6); for (let i = 0; i < u.length; i++) u[i] = (i * 7919) % 256; const back = unb64(b64(u.buffer)); return back.length === u.length && back.every((x, i) => x === u[i]); });
  expect(ok).toBe(true);
  expect(errors).toEqual([]);
});

test("Sync fragt nur bei echten Konflikten – keine zwei gleichen Stände mehr", async ({browser, baseURL}, info) => {
  test.skip(info.project.name !== "desktop", "reine Logik, ein Gerät genügt");
  const gh = fakeGitHub();
  const ctx = await browser.newContext({baseURL, serviceWorkers: "block"}); await offline(ctx, {github: gh.handler});
  const A = await ctx.newPage(), errors = await openWithDemo(A, "daten");
  await A.evaluate(() => Sync.create("ghp_testtoken", "geheim123"));
  const edit = id => A.evaluate(id => { DB.income.entries.push({id, type: "gehalt", date: todayISO(), amount: 100, source: "Test"}); save(true); clearTimeout(Sync.timer); }, id);
  const later = () => new Date(Date.now() + 60000).toISOString();

  // 1) right after an upload GitHub hands back the previous copy (older time) – no question, just upload again
  const old = {...gh.gists.g1};
  await edit("e1"); await A.evaluate(() => Sync.push());
  gh.gists.g1 = {...old};
  await edit("e2"); await A.evaluate(() => Sync.push());
  await expect(A.locator("dialog[open]")).toHaveCount(0);
  expect(await A.evaluate(() => Sync.state.dirty)).toBe(false);
  expect(gh.gists.g1.updated_at > old.updated_at).toBe(true);

  // 2) its own earlier upload comes back with a new time stamp – still nothing new there
  const mine = {...gh.gists.g1};
  await edit("e3");
  gh.gists.g1 = {content: mine.content, updated_at: later()};
  await A.evaluate(() => Sync.pull());
  await expect(A.locator("dialog[open]")).toHaveCount(0);
  expect(await A.evaluate(() => DB.income.entries.some(e => e.id === "e3"))).toBe(true);
  await expect.poll(() => A.evaluate(() => Sync.state.dirty)).toBe(false);

  // 3) only the other device changed something; a save here without real change does not count
  gh.gists.g1 = {content: await A.evaluate(async () => { const d = JSON.parse(JSON.stringify(DB)); d.income.entries.push({id: "r1", type: "gehalt", date: todayISO(), amount: 1, source: "Anderes"}); const c = JSON.parse(await Sync.seal(d)); c.device = "iPhone"; return JSON.stringify(c); }), updated_at: later()};
  await A.evaluate(() => { save(true); clearTimeout(Sync.timer); });
  await A.evaluate(() => Sync.pull());
  await expect(A.locator("dialog[open]")).toHaveCount(0);
  expect(await A.evaluate(() => DB.income.entries.some(e => e.id === "r1"))).toBe(true);

  // 4) both sides really changed – now it asks, with what each side holds and exact times
  gh.gists.g1 = {content: await A.evaluate(async () => { const d = JSON.parse(JSON.stringify(DB)); d.income.entries.push({id: "r2", type: "gehalt", date: todayISO(), amount: 2, source: "Anderes"}); const c = JSON.parse(await Sync.seal(d)); c.device = "iPhone"; return JSON.stringify(c); }), updated_at: new Date(Date.now() + 120000).toISOString()};
  await edit("e4");
  await A.evaluate(() => Sync.pull());
  await expect(A.locator("dialog[open]")).toContainText("Zwei verschiedene Stände");
  await expect(A.locator("dialog[open] .sync-cf")).toContainText("Bewertungen");
  await expect(A.locator("dialog[open] .sync-cf")).toContainText("iPhone");
  await A.click("dialog[open] [data-local]");
  await expect.poll(() => A.evaluate(() => Sync.state.dirty)).toBe(false);
  expect(errors).toEqual([]);
});
