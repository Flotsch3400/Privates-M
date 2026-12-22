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

test("Sync führt beide Geräte selbst zusammen und fragt nur, wenn der gemeinsame Stand fehlt", async ({browser, baseURL}, info) => {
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

  // 4) both sides really changed – joined without a question
  const other = (fn, ms, extra = {}) => A.evaluate(async ([src, extra]) => { const d = JSON.parse(JSON.stringify(DB)); (0, eval)("(" + src + ")")(d); const c = JSON.parse(await Sync.seal(d)); return JSON.stringify({...c, device: "Windows-PC", ...extra}); }, [fn.toString(), extra]).then(content => { gh.gists.g1 = {content, updated_at: new Date(Date.now() + ms).toISOString()}; });
  await expect.poll(() => A.evaluate(() => !!Sync.state.baseId)).toBe(true);
  await other(d => { d.income.entries.push({id: "r2", type: "gehalt", date: "2026-01-02", amount: 2, source: "Anderes"}); }, 120000);
  await edit("e4");
  await A.evaluate(() => Sync.pull());
  await expect(A.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(() => A.evaluate(() => Sync.state.dirty)).toBe(false);
  expect(await A.evaluate(() => ["r2", "e4"].every(id => DB.income.entries.some(e => e.id === id)))).toBe(true);
  // … and the joined state was uploaded
  expect(await A.evaluate(async () => { const {file} = await Sync.readGist(Sync.state.gistId); const d = await Sync.open(file); return ["r2", "e4"].every(id => d.income.entries.some(e => e.id === id)); })).toBe(true);

  // 5) not while a dialog is open: the other state waits until it is closed
  await other(d => { d.income.entries.push({id: "r5", type: "gehalt", date: "2026-01-05", amount: 5, source: "Anderes"}); }, 180000);
  await A.evaluate(() => { entryDialog("cashback", null, () => {}); return Sync.pull(); });
  expect(await A.evaluate(() => dlg.open && !DB.income.entries.some(e => e.id === "r5"))).toBe(true);
  await A.evaluate(() => dlg.close());
  await expect.poll(() => A.evaluate(() => DB.income.entries.some(e => e.id === "r5")), {timeout: 12_000}).toBe(true);

  // 6) the last common state is missing: it asks, and marks the newer side
  await other(d => { d.income.entries.push({id: "r3", type: "gehalt", date: "2026-01-03", amount: 3, source: "Anderes"}); }, 240000, {changedAt: "2026-01-03T08:00:00.000Z"});
  await A.evaluate(() => { Sync.state.baseId = null; }); await edit("e6");
  await A.evaluate(() => Sync.pull());
  await expect(A.locator("dialog[open] .sync-st.new")).toContainText("Dieses Gerät");
  await expect(A.locator("dialog[open] .sync-st.new")).toContainText("Neuer");
  await expect(A.locator("dialog[open] .sync-st:not(.new)")).toContainText("Windows-PC");
  await expect(A.locator("dialog[open] [data-local]")).toContainText("(neuer)");
  await A.click("dialog[open] [data-merge]");
  await expect.poll(() => A.evaluate(() => Sync.state.dirty)).toBe(false);
  expect(await A.evaluate(() => ["r3", "e6"].every(id => DB.income.entries.some(e => e.id === id)))).toBe(true);

  // 7) the same field changed on both: the newer one counts, and it can be looked up
  await other(d => { d.income.entries.find(e => e.id === "e6").amount = 111; }, 300000, {changedAt: "2026-01-03T08:00:00.000Z"});
  await A.evaluate(() => { DB.income.entries.find(e => e.id === "e6").amount = 222; save(true); clearTimeout(Sync.timer); });
  await A.evaluate(() => Sync.pull());
  expect(await A.evaluate(() => DB.income.entries.find(e => e.id === "e6").amount)).toBe(222);
  await A.locator(".toast button", {hasText: "Ansehen"}).click();
  await expect(A.locator("dialog[open] .sync-cf")).toContainText("Betrag");
  await expect(A.locator("dialog[open] .sync-cf s")).toHaveText("111");
  expect(errors).toEqual([]);
});

test("Zusammenführen: Löschen, Ändern, Doppeltes und gemeinsame Listen", async ({page}) => {
  const errors = await openWithDemo(page);
  const r = await page.evaluate(() => {
    const E = (id, amount, date = "2026-01-01") => ({id, type: "zinsen", date, amount, source: "Bank", note: ""});
    const base = {income: {entries: [E("a", 1), E("b", 2), E("c", 3), E("d", 4)]}, snapshots: [{id: "s1", date: "2026-01-01", values: {x: 10, y: 20}, detail: {}}], sport: {sessions: []}, plan: {tags: ["t1", "t2"]}, daily: {"2026-01-01": {t: 1, c: {}}}};
    const c = o => JSON.parse(JSON.stringify(o)), me = c(base), th = c(base);
    me.income.entries = me.income.entries.filter(e => e.id !== "a"); th.income.entries = th.income.entries.filter(e => e.id !== "b");      // each deletes one
    me.income.entries.find(e => e.id === "c").amount = 33; th.income.entries.find(e => e.id === "c").note = "neu";                            // different fields
    me.income.entries = me.income.entries.filter(e => e.id !== "d"); th.income.entries.find(e => e.id === "d").amount = 44;                    // deleted here, changed there
    me.income.entries.push(E("n1", 9, "2026-02-01")); th.income.entries.push(E("n2", 9, "2026-02-01"));                                       // the same booking twice
    me.income.entries.push(E("m1", 7, "2026-02-02"), E("m2", 7, "2026-02-02"));                                                               // two on one device: both stay
    me.snapshots[0].values.x = 11; th.snapshots[0].values.y = 21;
    me.snapshots.push({id: "s2", date: "2026-02-01", values: {x: 5}, detail: {}}); th.snapshots.push({id: "s3", date: "2026-02-01", values: {y: 6}, detail: {}});
    me.sport.sessions.push({id: "p1", src: "hk:1", min: 30}); th.sport.sessions.push({id: "p2", src: "hk:1", min: 30});
    me.plan.tags = ["t2", "t3"]; th.plan.tags = ["t1", "t2", "t4"];
    me.daily["2026-01-01"].t = 2; th.daily["2026-01-01"].t = 3;
    const M = mergeStates(base, me, th, "theirs"), d = M.data, by = id => d.income.entries.find(e => e.id === id);
    return {ids: d.income.entries.map(e => e.id).sort().join(), c: by("c"), d: by("d").amount, doubles: M.doubles, conflicts: M.conflicts.length, snaps: d.snapshots.map(s => s.values), sport: d.sport.sessions.length, tags: d.plan.tags.sort().join(), daily: d.daily["2026-01-01"].t, inputsUntouched: me.income.entries.length};
  });
  expect(r.ids).toBe("c,d,m1,m2,n1");
  expect(r.c).toMatchObject({amount: 33, note: "neu"});
  expect(r.d).toBe(44);
  expect(r.doubles).toBe(2);
  expect(r.conflicts).toBe(0);
  expect(r.snaps).toEqual([{x: 11, y: 21}, {x: 5, y: 6}]);
  expect(r.sport).toBe(1);
  expect(r.tags).toBe("t2,t3,t4");
  expect(r.daily).toBe(3);
  expect(errors).toEqual([]);
});
