// Sport, second round: what counts as a unit, fast capture, stopwatch, calendar, strength log, money, overview card, Apple Health import.
// Synthetic data only.
const zlib = require("zlib");
const {test, expect} = require("@playwright/test");
const slide = async (page, sel) => { await page.waitForTimeout(600); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + 30, b.y + 26); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + 26, {steps: 4}); await page.mouse.move(b.x + b.width - 6, b.y + 26, {steps: 4}); await page.mouse.up(); };
const {openWithDemo, noOverflow} = require("./helpers");

test("Zählregel: Sauna nie, unter 30 min nie, Schwimmen nur ohne anderes Training – Schwelle einstellbar", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  const r = await page.evaluate(() => {
    const d = "2026-11-02", e = "2026-11-03", f = "2026-11-04";
    const L = [
      {id: "a", type: "gym", date: d, min: 60}, {id: "b", type: "swim", date: d, min: 40, m: 1500}, {id: "c", type: "sauna", date: d, min: 45},
      {id: "d", type: "swim", date: e, min: 45, m: 2000}, {id: "d2", type: "swim", date: e, min: 30, m: 1000},
      {id: "x", type: "run", date: f, min: 20, km: 4}, {id: "y", type: "other", date: f, min: 25, act: "Yoga"}];
    const u = spUnits(L, 30), ids = L.filter(s => u.has(s)).map(s => s.id);
    const why = L.map(s => spWhyNot(s, u, 30));
    const u20 = spUnits(L, 20), ids20 = L.filter(s => u20.has(s)).map(s => s.id);
    sport().sessions.push(...L); const st = spStats();
    return {ids, why, ids20, n: st.n, km: st.km, min: st.min};
  });
  expect(r.ids).toEqual(["a", "d"]);                       // gym counts, swim after gym does not, the longer swim on a swim-only day counts once
  expect(r.why).toEqual(["", "Zusatz", "Erholung", "", "Zusatz", "unter 30 min", "unter 30 min"]);
  expect(r.ids20).toEqual(["a", "d", "x", "y"]);           // threshold lowered → short sessions count
  expect(r.n).toBe(2);
  expect(r.km).toBe(4);                                    // kilometres and minutes still count
  expect(r.min).toBe(60 + 40 + 45 + 30 + 20 + 25);
  // the threshold lives in the goals dialog
  await page.evaluate(() => go());
  await page.click("#sp-goals");
  await page.fill("#sg-u", "20"); await page.click('#sgf button[type="submit"]');
  expect(await page.evaluate(() => spGoals().unitMin)).toBe(20);
  expect(await page.evaluate(() => spStats().n)).toBe(4);
  // the dialog says so while typing
  await page.click('[data-spq="run"]'); await page.fill("#sp-m", "15");
  await expect(page.locator("#sp-mh")).toContainText("Unter 20 min");
  expect(errors).toEqual([]);
});

test("Schnell erfassen: Tag mit einem Tipp, Favoriten speichern sofort, Nochmal, Rückgängig", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  const t = await page.evaluate(() => todayISO()), y = await page.evaluate(() => addDays(todayISO(), -1)), y3 = await page.evaluate(() => addDays(todayISO(), -10));
  // in the dialog: yesterday is one tap
  await page.click('[data-spq="gym"]');
  await page.click(`.sp-dstrip [data-day="${y}"]`);
  await expect(page.locator(`.sp-dstrip [data-day="${y}"]`)).toHaveAttribute("aria-checked", "true");
  await page.click('#sp-mq [data-m="60"]'); await page.click('#sp-fo [data-f="Push"]'); await page.check("#sp-my");
  await page.click('#spf button[type="submit"]');
  expect(await page.evaluate(() => sport().sessions.map(s => s.date))).toEqual([y]);
  // other dates: the calendar button sets any day
  await page.click('[data-spq="run"]');
  await page.locator("#sp-d").fill(y3); await page.locator("#sp-d").dispatchEvent("change");
  await expect(page.locator(".sp-dpick")).toHaveClass(/on/);
  await page.fill("#sp-m", "50"); await page.fill("#sp-k", "10");
  await page.click('#spf button[type="submit"]');
  expect(await page.evaluate(() => sport().sessions.at(-1).date)).toBe(y3);
  // favourites appear; "Gestern" chosen in the hero → one tap saves for yesterday
  await expect(page.locator(".sp-hero .sp-tpl")).toHaveCount(2);
  await page.click('.sp-for [data-pd="1"]');
  await expect(page.locator('.sp-for [data-pd="1"]')).toHaveAttribute("aria-checked", "true");
  await page.locator(".sp-hero .sp-tpl", {hasText: "Push"}).click();
  let ss = await page.evaluate(() => sport().sessions.map(s => [s.type, s.date, s.via, (s.focus || []).join()]));
  expect(ss.at(-1)).toEqual(["gym", y, "myclubs", "Push"]);
  await expect(page.locator(".toast")).toContainText("Gestern gespeichert");
  await page.click(".toast-undo");
  expect(await page.evaluate(() => sport().sessions.length)).toBe(2);
  // quick buttons write to the chosen day too
  await page.click('[data-spq="sauna"]');
  await expect(page.locator(`.sp-dstrip [data-day="${y}"]`)).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  // repeat a session today straight from the history
  await page.click('.sp-for [data-pd="0"]');
  await page.locator(".sp-row", {hasText: "Lauf"}).locator("[data-rep]").click();
  ss = await page.evaluate(() => sport().sessions.filter(s => s.type === "run").map(s => [s.date, s.km, s.min]));
  expect(ss).toEqual([[y3, 10, 50], [t, 10, 50]]);
  // and from the edit dialog
  await page.locator(".sp-row", {hasText: "Gym"}).first().click();
  await page.click("[data-again]");
  expect(await page.evaluate(() => sport().sessions.filter(s => s.type === "gym" && s.date === todayISO()).length)).toBe(1);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Stoppuhr: starten, läuft weiter nach Neuladen, Fertig trägt die Dauer ein", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await page.click("#sp-timer");
  await page.click('[data-tst="gym"]');
  await expect(page.locator(".sp-hero .sp-live")).toContainText("Gym läuft");
  await expect(page.locator(".sp-hero [data-tick]")).toHaveText(/^0:00:0\d$/);
  // 47 minutes later (and the app was closed in between)
  await page.evaluate(() => { const t = spTimer(); t.start -= 47 * 60000; store.set("sp-timer", t); });
  await page.reload();
  await expect(page.locator(".sp-hero [data-tick]")).toHaveText(/^0:47:/);
  // also on the overview
  await page.goto("./#uebersicht");
  await expect(page.locator("#ov-sport .sp-live")).toBeVisible();
  await page.goto("./#sport");
  await page.click(".sp-hero [data-tstop]");                                                  // a tap alone does nothing, it has to be slid
  expect(await page.evaluate(() => dlg.open)).toBe(false);
  await slide(page, ".sp-hero .slide");
  await expect(page.locator('.sp-types [data-t="gym"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#sp-m")).toHaveValue("47");
  await page.click('#spf button[type="submit"]');
  expect(await page.evaluate(() => [sport().sessions[0].min, spTimer()])).toEqual([47, null]);
  await expect(page.locator(".sp-hero .sp-live")).toHaveCount(0);
  // cancel with undo
  await page.click("#sp-timer"); await page.click('[data-tst="run"]');
  await page.click(".sp-hero [data-tcancel]");
  expect(await page.evaluate(() => spTimer())).toBe(null);
  await page.click(".toast-undo");
  expect(await page.evaluate(() => spTimer()?.type)).toBe("run");
  expect(errors).toEqual([]);
});

test("Kalender: Monat mit Symbolen, Tag antippen zeigt Einheiten und trägt für diesen Tag ein; Verlauf nach Monaten mit Filter", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  const day = await page.evaluate(() => { const M = todayISO().slice(0, 7), d = M + "-01";
    sport().sessions.push({id: "a", type: "run", date: d, km: 6, min: 33}, {id: "b", type: "sauna", date: d, min: 40},
      {id: "c", type: "gym", date: addDays(todayISO(), -40), min: 60, via: "myclubs"}, {id: "e", type: "swim", date: addDays(todayISO(), -70), min: 40, m: 1500});
    save(true); go(); return d; });
  const cell = page.locator(`#sp-cal .sp-cd[data-day="${day}"]`);
  await expect(cell).toHaveClass(/on/);
  await expect(cell.locator(".dots i")).toHaveCount(1);             // sauna as a dot next to the run
  await cell.click();
  await expect(page.locator(".sp-daysheet")).toContainText("Lauf · 6 km");
  await expect(page.locator(".sp-daysheet")).toContainText("Sauna");
  await page.click('.sp-daysheet [data-dq="gym"]');
  await expect(page.locator(`.sp-dstrip [data-day="${day}"], .sp-dpick.on`).first()).toBeVisible();
  expect(await page.locator("#sp-d").inputValue()).toBe(day);
  await page.keyboard.press("Escape");
  // previous month
  await page.click('#sp-cal [data-calm="-1"]');
  await expect(page.locator("#sp-cal .sp-calnav b")).not.toHaveText(await page.evaluate(() => monthLabel(todayISO().slice(0, 7))));
  // history: grouped by month with sums, filter chips
  await expect(page.locator(".sp-mh").first()).toContainText("Einheit");
  await page.click('#sp-filter [data-flt="myclubs"]');
  await expect(page.locator("#sp-list .sp-row")).toHaveCount(1);
  await page.click('#sp-filter [data-flt="all"]');
  await expect(page.locator("#sp-list .sp-row")).toHaveCount(4);
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Gym-Logbuch: Übungen mit Sätzen, beim nächsten Mal vorausgefüllt, Kraft-Rekord und Verlauf", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await page.click('[data-spq="gym"]');
  await page.click('#sp-mq [data-m="60"]'); await page.click('#sp-fo [data-f="Push"]');
  await page.locator("#sp-exq button", {hasText: "Bankdrücken"}).first().click();
  const sets = page.locator('.sp-exb[data-ei="0"] .sp-set');
  await expect(sets).toHaveCount(3);
  for (let i = 0; i < 3; i++) { await sets.nth(i).locator("[data-r]").fill("8"); await sets.nth(i).locator("[data-w]").fill("70"); }
  await page.click('.sp-exb[data-ei="0"] [data-sadd]');
  await expect(sets).toHaveCount(4);
  await expect(sets.nth(3).locator("[data-w]")).toHaveValue("70");    // a new set copies the last one
  await sets.nth(3).locator("[data-sdel]").click();
  await page.locator("#sp-exq button", {hasText: "Andere Übung"}).click();
  await page.locator('.sp-exb[data-ei="1"] [data-en]').fill("Dips");
  await page.locator('.sp-exb[data-ei="1"] .sp-set [data-r]').first().fill("12");
  await page.click('#spf button[type="submit"]');
  const s1 = await page.evaluate(() => sport().sessions[0].ex);
  expect(s1).toEqual([{n: "Bankdrücken", sets: [{r: 8, w: 70}, {r: 8, w: 70}, {r: 8, w: 70}]}, {n: "Dips", sets: [{r: 12, w: 0}]}]);
  await expect(page.locator(".sp-liftcard")).toContainText("Bankdrücken");
  // next time: one tap copies the whole workout, then one heavier set → strength record
  await page.evaluate(() => { sport().sessions[0].date = addDays(todayISO(), -3); save(true); go(); });
  await page.click('[data-spq="gym"]');
  await page.click('#sp-mq [data-m="60"]'); await page.click('#sp-fo [data-f="Push"]');
  await page.click("#sp-exlast");
  await expect(page.locator('.sp-exb[data-ei="0"] .sp-exprev')).toContainText("3×8 · 70 kg");
  await page.locator('.sp-exb[data-ei="0"] .sp-set').nth(0).locator("[data-w]").fill("75");
  await page.click('#spf button[type="submit"]');
  await expect(page.locator(".celebrate").first()).toContainText("Kraft-Rekord", {timeout: 5000});
  const L = await page.evaluate(() => spLifts().map(l => ({n: l.n, sessions: l.cnt, best: Math.round(l.pr.best.v * 10) / 10, bw: l.bw})));
  expect(L.find(l => l.n === "Bankdrücken")).toMatchObject({sessions: 2, best: 95, bw: false});   // 75 kg × 8 → ≈ 95 kg
  expect(L.find(l => l.n === "Dips")).toMatchObject({bw: true});
  await page.evaluate(() => go());
  await expect(page.locator(".sp-liftcard .sp-pacech")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Kosten pro Besuch, Laufschuhe, Wettkampf mit Prognose, Monats-Challenge", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  await page.evaluate(() => { const t = todayISO(), M = t.slice(0, 7);
    sport().sessions.push({id: "m1", type: "other", date: M + "-01", min: 60, act: "Yoga", via: "myclubs"}, {id: "m2", type: "gym", date: t, min: 60, via: "myclubs"}, {id: "m3", type: "sauna", date: t, min: 40, via: "myclubs"},
      {id: "r1", type: "run", date: addDays(t, -10), km: 10, min: 50}, {id: "r2", type: "run", date: addDays(t, -2), km: 5, min: 26});
    save(true); go(); });
  // subscription: 69 € per month, single entry 15 € → 3 visit days (gym + sauna same day = 1)
  await page.click("[data-subadd]");
  await page.fill("#sb-p", "69"); await page.fill("#sb-s", "15");
  await page.click('#sbf button[type="submit"]');
  const c = await page.evaluate(() => subCost(sport().subs[0]));
  const visits = await page.evaluate(() => new Set(sport().sessions.filter(s => s.via === "myclubs" && s.date.startsWith(todayISO().slice(0, 7))).map(s => s.date)).size);
  expect(c.vis).toBe(visits);
  expect(c.even).toBe(5);
  await expect(page.locator(".sp-abo")).toContainText((69 / visits).toLocaleString("de-DE", {minimumFractionDigits: 2, maximumFractionDigits: 2}));
  await expect(page.locator(".sp-abo")).toContainText("lohnt sich ab 5 Besuchen");
  // shoe: existing runs can be assigned, new runs default to it
  await page.click("[data-shoeadd]");
  await page.fill("#sh-n", "Testschuh"); await page.fill("#sh-p", "150"); await page.fill("#sh-d", await page.evaluate(() => addDays(todayISO(), -30)));
  await page.dispatchEvent("#sh-d", "change"); await page.check("#sh-a");
  await page.click('#shf button[type="submit"]');
  await expect(page.locator(".sp-shoe")).toContainText("15 / 700 km");
  await expect(page.locator(".sp-shoe")).toContainText("10,00 € pro km");
  await page.click('[data-spq="run"]');
  await expect(page.locator("#sp-sh [aria-pressed=true]")).toContainText("Testschuh");
  await page.keyboard.press("Escape");
  // race with goal → needed pace and prediction (Riegel from the 5 km in 26 min)
  await page.click("[data-raceadd]");
  await page.fill("#rc-n", "Stadtlauf"); await page.click('#rc-q [data-km="10"]'); await page.fill("#rc-g", "52:00");
  await expect(page.locator("#rc-h")).toContainText("5:12 /km");
  await page.click('#rcf button[type="submit"]');
  const pred = await page.evaluate(() => fmtClock(spPredict(10).t));
  expect(pred).toBe("50:00");                                         // the 10 km in 50:00 beats 26 min × 2^1.06
  await expect(page.locator(".sp-race")).toContainText("Prognose 50:00");
  await expect(page.locator(".sp-race")).toContainText("auf Kurs");
  // challenge: a suggestion is one tap
  const pre = page.locator("#sp-chpre button").first();
  await expect(pre).toBeVisible();
  await pre.click();
  expect(await page.evaluate(() => sport().challenges.length)).toBe(1);
  await expect(page.locator(".sp-ch")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Übersicht: Sport-Karte mit Wochenring, Einheit direkt erfassen", async ({page}) => {
  const errors = await openWithDemo(page);
  await expect(page.locator("#ov-sport")).toContainText("Sport");
  await expect(page.locator("#ov-sport")).toContainText("Noch 4 Einheiten diese Woche");
  await page.click("#ov-sport [data-ovsp]");
  await page.click('.sp-types [data-t="run"]'); await page.fill("#sp-m", "40"); await page.fill("#sp-k", "8");
  await page.click('#spf button[type="submit"]');
  await expect(page.locator("#ov-sport")).toContainText("Noch 3 Einheiten");
  await expect(page.locator("#ov-sport")).toContainText("8 km gelaufen");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

/** A minimal ZIP (one deflated file) – the same structure as the Health export. */
function zipOf(name, text) {
  const data = Buffer.from(text, "utf8"), comp = zlib.deflateRawSync(data), nm = Buffer.from(name), crc = crc32(data);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nm.length, 28);
  const local = Buffer.concat([lh, nm, comp]), central = Buffer.concat([cd, nm]);
  const eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(1, 8); eo.writeUInt16LE(1, 10); eo.writeUInt32LE(central.length, 12); eo.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, eo]);
}
function crc32(buf) { let c, crc = 0xFFFFFFFF; for (const b of buf) { c = (crc ^ b) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; }

test("Apple Health: export.zip wird gelesen, Doppelte übersprungen, Auswahl übernommen, Rückgängig", async ({page}) => {
  const errors = await openWithDemo(page, "sport");
  const filler = "<Record type=\"HKQuantityTypeIdentifierStepCount\" value=\"12\" startDate=\"2026-11-01 08:00:00 +0100\"/>\n".repeat(3000);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<HealthData locale="de_AT">\n${filler}
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="42.5" durationUnit="min" sourceName="Watch" startDate="2026-11-03 07:12:00 +0100" endDate="2026-11-03 07:54:30 +0100">
  <MetadataEntry key="HKIndoorWorkout" value="0"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" startDate="2026-11-03 07:12:00 +0100" sum="8.47" unit="km"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeSwimming" duration="35" durationUnit="min" totalDistance="1500" totalDistanceUnit="m" startDate="2026-11-05 18:00:00 +0100" endDate="2026-11-05 18:35:00 +0100"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="3600" durationUnit="s" startDate="2026-11-06 17:30:00 +0100" endDate="2026-11-06 18:30:00 +0100"></Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="30" durationUnit="min" startDate="2026-11-07 12:00:00 +0100" endDate="2026-11-07 12:30:00 +0100"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="75" durationUnit="min" startDate="2026-11-09 15:00:00 +0100" endDate="2026-11-09 16:15:00 +0100"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeYoga" duration="50" durationUnit="min" startDate="2026-11-08 09:00:00 +0100" endDate="2026-11-08 09:50:00 +0100"/>
${filler}</HealthData>`;
  // the gym session already exists in Tracky
  await page.evaluate(() => { sport().sessions.push({id: "g", type: "gym", date: "2026-11-06", min: 62}); save(true); go(); });
  await page.setInputFiles("#sp-hkf", {name: "export.zip", mimeType: "application/zip", buffer: zipOf("apple_health_export/export.xml", xml)});
  await expect(page.locator("#hk-b")).toContainText("6 Workouts", {timeout: 10000});
  await expect(page.locator("#hk-b")).toContainText("1 davon sind schon in Tracky");
  // a stroll under an hour is not a workout; a long walk is
  await expect(page.locator("#hk-b")).toContainText("1 Spaziergang unter einer Stunde ist kein Workout und bleibt draußen");
  await expect(page.locator('#hk-b label', {hasText: "Spazieren"}).locator("input")).toBeChecked();
  await expect(page.locator("#hk-n")).toHaveText("4 werden übernommen");
  await page.click("#hk-go");
  const ss = await page.evaluate(() => sport().sessions.filter(s => s.src).map(s => ({type: s.type, date: s.date, min: s.min, km: s.km, m: s.m, act: s.act})).sort((a, b) => a.date.localeCompare(b.date)));
  expect(ss).toEqual([{type: "run", date: "2026-11-03", min: 42.5, km: 8.47}, {type: "swim", date: "2026-11-05", min: 35, m: 1500}, {type: "other", date: "2026-11-08", min: 50, act: "Yoga"}, {type: "other", date: "2026-11-09", min: 75, act: "Spazieren"}]);
  // importing the same file again finds nothing new
  await page.setInputFiles("#sp-hkf", {name: "export.zip", mimeType: "application/zip", buffer: zipOf("apple_health_export/export.xml", xml)});
  await expect(page.locator("#hk-b")).toContainText("5 davon sind schon in Tracky", {timeout: 10000});
  await expect(page.locator("#hk-b")).toContainText("1 Spaziergang unter einer Stunde");
  await page.keyboard.press("Escape");
  // a plain export.xml works too; undo removes the batch
  await page.evaluate(() => { sport().sessions = sport().sessions.filter(s => !s.src); save(true); go(); });
  await page.setInputFiles("#sp-hkf", {name: "export.xml", mimeType: "text/xml", buffer: Buffer.from(xml)});
  await expect(page.locator("#hk-n")).toHaveText("4 werden übernommen", {timeout: 10000});
  await page.click("#hk-go");
  expect(await page.evaluate(() => sport().sessions.filter(s => s.src).length)).toBe(4);
  await page.click(".toast-undo");
  expect(await page.evaluate(() => sport().sessions.filter(s => s.src).length)).toBe(0);
  expect(errors).toEqual([]);
});
