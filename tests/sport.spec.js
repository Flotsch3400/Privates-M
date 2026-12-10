// Sport section – synthetic sessions only.
const {test, expect} = require("@playwright/test");
const {openWithDemo, noOverflow} = require("./helpers");

test("Rechenkern: Dauer, Pace, Wochenserie und Abzeichen", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  const r = await page.evaluate(() => {
    const t = todayISO(), ws = weekStart(t);
    sport().goals = {week: 2};
    sport().sessions.push(
      {id: "a", type: "run", date: addDays(ws, -14), km: 10, min: 50},
      {id: "b", type: "gym", date: addDays(ws, -13), min: 60, focus: ["Push"]},
      {id: "c", type: "run", date: addDays(ws, -7), km: 5, min: 30},
      {id: "d", type: "other", date: addDays(ws, -6), min: 60, act: "Yoga", via: "myclubs"});
    const st = spStats(), sk = spStreak(st, 2), b = spBadges(st);
    return {dur: [parseDur("45"), parseDur("45:30"), parseDur("1:05"), parseDur("1:05:30"), parseDur("x")], pace: fmtPace(paceOf({type: "run", km: 10, min: 50})),
      km: st.km, n: st.n, fastest: st.fastest.id, longest: st.longest.id, best5: Math.round(st.best5.time * 10) / 10, sk, k10: b.find(x => x.id === "k10").ok, hm: b.find(x => x.id === "hm").have, monday: weekStart("2026-12-10")};
  });
  expect(r.dur.slice(0, 4)).toEqual([45, 45.5, 65, 65.5]);
  expect(Number.isNaN(r.dur[4])).toBe(true);
  expect(r.pace).toBe("5:00");
  expect(r.km).toBe(15);
  expect(r.n).toBe(4);
  expect(r.fastest).toBe("a");          // 5:00 /km beats 5:30 /km
  expect(r.longest).toBe("a");
  expect(r.best5).toBe(25);             // 5 km at 5:00 /km
  expect(r.sk).toEqual({cur: 2, best: 2});
  expect(r.k10).toBe(true);
  expect(r.hm).toBe(10);
  expect(r.monday).toBe("2026-12-07");
  expect(errors).toEqual([]);
});

test("Sport: Lauf erfassen mit Pace, Wochenziel, Verlauf, Bearbeiten und Entfernen", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await expect(page.locator(".sp-hero")).toContainText("0");
  await expect(page.locator(".sp-hero")).toContainText("Einheiten");
  // run via the hero button
  await page.click('[data-spq="run"]');
  await expect(page.locator('.sp-types [data-t="run"]')).toHaveAttribute("aria-checked", "true");
  await page.fill("#sp-m", "42:30"); await page.fill("#sp-k", "8,5");
  await expect(page.locator("#sp-pace")).toContainText("5:00");
  await page.click('#sp-fe [data-fe="5"]');
  await page.click('#spf button[type="submit"]');
  const s = await page.evaluate(() => sport().sessions[0]);
  expect(s).toMatchObject({type: "run", km: 8.5, min: 42.5, feel: 5, date: await page.evaluate(() => todayISO())});
  await expect(page.locator(".sp-row").first()).toContainText("Lauf · 8,5 km");
  await expect(page.locator(".sp-row").first()).toContainText("5:00 /km");
  await expect(page.locator(".sp-badges")).toContainText("Erster Schritt");
  // gym with focus
  await page.click('[data-spq="gym"]');
  await page.click('#sp-mq [data-m="60"]');
  await page.click('#sp-fo [data-f="Beine"]');
  await page.click('#spf button[type="submit"]');
  // myclubs: activity, checked by default
  await page.click('[data-spq="other"]');
  await expect(page.locator("#sp-my")).toBeChecked();
  await page.fill("#sp-a", "Bouldern"); await page.fill("#sp-m", "90");
  await page.click('#spf button[type="submit"]');
  await expect(page.locator(".sp-row").first()).toContainText("Bouldern");
  await expect(page.locator(".sp-row").first()).toContainText("Myclubs");
  await expect(page.locator(".sp-big")).toContainText("3");
  await expect(page.locator(".sp-gymcard")).toContainText("Beine");
  // validation: a run needs a distance
  await page.click('[data-spq="run"]'); await page.fill("#sp-m", "30");
  await page.click('#spf button[type="submit"]');
  await expect(page.locator("#sp-msg")).toContainText("Distanz");
  await page.keyboard.press("Escape");
  // edit, then remove with undo
  await page.locator(".sp-row", {hasText: "Lauf"}).click();
  await page.fill("#sp-k", "10");
  await page.click('#spf button[type="submit"]');
  await expect(page.locator(".sp-row", {hasText: "Lauf"})).toContainText("10 km");
  await page.locator(".sp-row", {hasText: "Bouldern"}).click();
  await page.click("[data-del]");
  await expect(page.locator(".sp-row", {hasText: "Bouldern"})).toHaveCount(0);
  await page.click(".toast-undo");
  await expect(page.locator(".sp-row", {hasText: "Bouldern"})).toHaveCount(1);
  expect(await page.evaluate(() => sport().sessions.length)).toBe(3);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Sport: Ziele anpassen, Heatmap, Diagramme und Sport-Story", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await page.evaluate(() => {
    const t = todayISO();
    for (let i = 0; i < 40; i++) sport().sessions.push(i % 3 === 0 ? {id: "r" + i, type: "run", date: addDays(t, -i * 3), km: 5 + i % 5, min: (5 + i % 5) * 5.5}
      : i % 3 === 1 ? {id: "g" + i, type: "gym", date: addDays(t, -i * 3), min: 60, focus: ["Pull"]} : {id: "o" + i, type: "other", date: addDays(t, -i * 3), min: 55, act: i % 2 ? "Yoga" : "Boxen", via: "myclubs"});
    save(true); go();
  });
  // calendar: month by default, then 90 days, then the whole year
  await expect(page.locator("#sp-cal .sp-cd.on").first()).toBeVisible();
  const inMonth = await page.evaluate(() => new Set(sport().sessions.filter(s => s.date.startsWith(todayISO().slice(0, 7))).map(s => s.date)).size);
  expect(await page.locator("#sp-cal .sp-cd.on").count()).toBe(inMonth);
  await page.click('#sp-calmode [data-v="90"]');
  expect(await page.locator("#sp-cal .sp-cd.on").count()).toBe(30);
  await page.click('#sp-calmode [data-v="y"]');
  expect(await page.locator(".sp-heat i.on").count()).toBe(40);
  await expect(page.locator(".sp-bar").first()).toBeVisible();
  await expect(page.locator(".sp-pacech")).toBeVisible();
  await expect(page.locator(".sp-pr")).toContainText("Längster Lauf");
  await page.click("#sp-goals");
  await page.fill("#sg-w", "5"); await page.click('#sgf button[type="submit"]');
  await expect(page.locator(".sp-big")).toContainText("/ 5");
  expect(await page.evaluate(() => sport().goals.week)).toBe(5);
  await page.click("#sp-story");
  await expect(page.locator("#story .st-hero")).toContainText("Einheiten");
  await page.click("#story .st-nav.next");
  await expect(page.locator("#story")).toContainText("Stunden");
  await page.click("#story .st-x");
  await expect(page.locator("#story")).toHaveCount(0);
  // quick capture knows about sport
  await page.evaluate(() => quickDialog());
  await page.click('[data-qa="sport"]');
  await expect(page.locator(".sp-types")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Sport: Schwimmen mit Tempo, Gym mit Myclubs und danach Sauna, Sauna zählt nicht als Einheit", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  // swim with distance → pace per 100 m
  await page.click('[data-spq="swim"]');
  await page.fill("#sp-m", "30");
  await page.click('#sp-smq [data-sm="1500"]');
  await expect(page.locator("#sp-spc")).toContainText("2:00");
  await page.click('#spf button[type="submit"]');
  await expect(page.locator(".sp-row").first()).toContainText("Schwimmen · 1,5 km");
  await expect(page.locator(".sp-row").first()).toContainText("2:00 /100 m");
  // gym booked via Myclubs, sauna afterwards in one go
  await page.click('[data-spq="gym"]');
  await page.click('#sp-mq [data-m="60"]');
  await page.check("#sp-my");
  await page.check("#sp-af");
  await page.click('#sp-afr [data-afr="2"]');
  await page.fill("#sp-afm", "40");
  await page.click('#spf button[type="submit"]');
  const ss = await page.evaluate(() => sport().sessions.map(s => ({type: s.type, via: s.via, rounds: s.rounds, min: s.min, date: s.date})));
  expect(ss.map(s => s.type)).toEqual(["swim", "gym", "sauna"]);
  expect(ss[1].via).toBe("myclubs");
  expect(ss[2]).toMatchObject({via: "myclubs", rounds: 2, min: 40, date: ss[1].date});
  await expect(page.locator(".sp-row", {hasText: "Sauna · 2 Gänge"})).toContainText("Myclubs");
  // sauna is recovery and swimming on a gym day is an add-on: 1 unit this week
  await expect(page.locator(".sp-big .num")).toHaveText("1");
  await expect(page.locator(".sp-row", {hasText: "Schwimmen"})).toContainText("Zusatz");
  await expect(page.locator(".sp-row", {hasText: "Sauna · 2"})).toContainText("Erholung");
  await expect(page.locator(".sp-hero")).toContainText("1× Sauna");
  await expect(page.locator(".sp-warm")).toContainText("Nach dem Training");
  await expect(page.locator(".sp-water")).toContainText("1,5 km");
  // a sauna on its own, with rounds
  await page.click('[data-spq="sauna"]');
  await expect(page.locator("#sp-af")).toBeHidden();
  await page.click('#sp-ro [data-ro="4"]'); await page.fill("#sp-m", "90");
  await page.click('#spf button[type="submit"]');
  const st = await page.evaluate(() => { const s = spStats(); return {n: s.n, saunas: s.saunas.length, after: s.saunaAfter, rounds: s.rounds, myclubs: s.myclubs, wk: s.weeks[weekStart(todayISO())]}; });
  expect(st).toMatchObject({n: 1, saunas: 2, after: 2, rounds: 6, myclubs: 2});
  expect(st.wk.n).toBe(1);
  expect(st.wk.sauna).toBe(2);
  await page.click("#sp-story");
  await expect(page.locator("#story")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Sport: Privatmodus blendet in der Sport-Sektion nie Zahlen aus", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await page.evaluate(() => {
    const t = todayISO();
    sport().sessions.push({id: "p1", type: "run", date: t, km: 7.5, min: 40}, {id: "p2", type: "swim", date: t, m: 1200, min: 30});
    PRIV = true; store.set("privacy", true); go();
  });
  await expect(page.locator("body")).toHaveClass(/privacy/);
  const view = page.locator("#view");
  await expect(view).toContainText("7,5");
  await expect(view).not.toContainText("•••");
  const blurred = async () => page.evaluate(() => [...document.querySelectorAll("dialog[open] input")].filter(i => getComputedStyle(i).filter !== "none").map(i => i.id));
  await page.evaluate(() => sportDialog("run"));
  await page.locator("#sp-k").fill("5");
  await page.locator("#sp-m").fill("27:30");
  await page.locator("#sp-d").focus();
  expect(await blurred()).toEqual([]);
  await page.locator("#spf [data-x]").first().click();
  await page.evaluate(() => spGoalDialog());
  await expect(page.locator("#sg-w")).toBeVisible();
  expect(await blurred()).toEqual([]);
  await page.locator("#sgf [data-x]").first().click();
  expect(errors).toEqual([]);
});
