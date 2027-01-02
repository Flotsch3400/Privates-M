// Lieferando group orders: service fee (2,5 %, max. 0,89 €) split across everyone, voucher maths, Teams texts, paid ticks.
const {test, expect} = require("@playwright/test");
const {offline, openWithDemo} = require("./helpers");

test.beforeEach(async ({context}) => offline(context));

test("Servicegebühr und Gutschein werden richtig gerechnet", async ({page}) => {
  await openWithDemo(page);
  const r = await page.evaluate(() => {
    const small = orderCalc({own: 10, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AAA", food: 10}]});
    const big = orderCalc({own: 20, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AAA", food: 20}, {code: "BBB", food: 20}]});
    const voucher = orderCalc({own: 10, serviceRate: .025, serviceCap: .89, discount: .2, voucher: 10, participants: [{code: "AAA", food: 10}]});
    return {small, big, voucher};
  });
  // 20 € Essen → 0,50 € Servicegebühr, 0,25 € pro Person
  expect(r.small.service).toBeCloseTo(0.5);
  expect(r.small.owes[0]).toBeCloseTo(10.25);
  // 60 € Essen → 1,50 € wäre zu viel, gedeckelt auf 0,89 €
  expect(r.big.service).toBeCloseTo(0.89);
  expect(r.big.owes[0]).toBeCloseTo(20 + 0.89 / 3, 2);
  // 10 € Gutschein mit 20 % Rabatt auf 20,50 € Bestellung → 8 € + 10,50 €
  expect(r.voucher.cost).toBeCloseTo(18.5);
  expect(r.voucher.rest).toBeCloseTo(10.5);
});

test("Bestellung erfassen, Teams-Text kopieren, Zahlung abhaken", async ({page, context}, info) => {
  test.skip(info.project.name !== "desktop", "Zwischenablage nur am Desktop geprüft");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openWithDemo(page, "lieferando");
  await page.click("#lf-new");
  await page.fill("#o-r", "Pizzeria Test");
  await page.fill("#o-e", "9,90");
  await page.fill('.p-row[data-i="0"] [data-f="code"]', "abc");
  await page.press('.p-row[data-i="0"] [data-f="code"]', "Enter");
  await page.keyboard.type("12,40");
  await page.keyboard.press("Enter");
  await page.keyboard.type("def");
  await page.keyboard.press("Enter");
  await page.keyboard.type("8,50");
  // Essen 30,80 € → Servicegebühr 0,77 € → je 0,2567 €
  await expect(page.locator(".p-owes").first()).toContainText("12,66");
  await page.click("#of button[type=submit]");
  const texts = await page.locator(".msg-text").allTextContents();
  expect(texts.join(" | ")).toContain("Bitte 12,66 € überweisen (Pizzeria Test)");
  expect(texts.join(" | ")).toContain("Bitte 8,76 € überweisen (Pizzeria Test)");
  await page.click('[data-copy="0"]');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("überweisen");
  await page.check('[data-paid="1"]');
  await page.click("dialog .dlg-f [data-x]");
  const open = await page.evaluate(() => openDebts().map(d => d.code + ":" + d.sum.toFixed(2)));
  expect(open).toEqual(["ABC:12.66"]);
  expect(errors).toEqual([]);
});

test("alte Bestellungen mit Liefergebühr rechnen weiter wie früher", async ({page}) => {
  await openWithDemo(page);
  const c = await page.evaluate(() => orderCalc({total: 50, own: 10, discount: .1, participants: [{code: "ABC"}, {code: "XYZ"}]}));
  expect(c.owes).toEqual([20, 20]);
  expect(c.cost).toBeCloseTo(45);
});

test("Restaurant-Logos: Ketten automatisch, eigenes Bild und Webseite", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const t = todayISO();
    DB.income.orders.push({id: "r1", date: t, restaurant: "Burger King Teststraße", own: 10, serviceRate: .025, serviceCap: .89, discount: .1, participants: []},
                          {id: "r2", date: t, restaurant: "Testnudeln", own: 10, serviceRate: .025, serviceCap: .89, discount: .1, participants: []},
                          {id: "r3", date: t, restaurant: "Pizzeria Test", own: 10, serviceRate: .025, serviceCap: .89, discount: .1, participants: []});
    save(true);
  });
  expect(await page.evaluate(() => /burgerking\.at/.test(restLogo("Burger King Teststraße")))).toBe(true);
  await page.goto("./#lieferando");
  await page.click("#lf-rest");
  await expect(page.locator("dialog h2")).toHaveText("Restaurants & Logos");
  // own picture (a 2×1 PNG, centre-cropped to a square)
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGAEAD/4C/0y3pVYAAAAASUVORK5CYII=", "base64");
  await page.locator('[data-rimg="testnudeln"]').click();
  await page.locator("#r-file").setInputFiles({name: "logo.png", mimeType: "image/png", buffer: png});
  await expect(page.locator('[data-rk="testnudeln"]')).toContainText("eigenes Bild");
  // website
  await page.locator('[data-rweb="pizzeria test"]').click();
  await page.locator(".r-web input").fill("https://www.pizzeria-test.at/menu");
  await page.locator(".r-web button").click();
  await expect(page.locator('[data-rk="pizzeria test"]')).toContainText("pizzeria-test.at");
  const r = await page.evaluate(() => { const s = DB.income.settings.restLogos; return [s.testnudeln.img.startsWith("data:image/jpeg"), s["pizzeria test"].domain]; });
  expect(r).toEqual([true, "pizzeria-test.at"]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#lf-orders")).toContainText("Testnudeln");
  expect(errors).toEqual([]);
});

test("Wischgeste: Bestellung nach links wischen entfernt sie, Rückgängig holt sie zurück", async ({page, context}, info) => {
  test.skip(info.project.name !== "iphone", "Touch nur im iPhone-Profil");
  const errors = await openWithDemo(page);
  await page.evaluate(() => { DB.income.orders.push({id: "sw1", date: todayISO(), restaurant: "Wischpizza", own: 10, serviceRate: .025, serviceCap: .89, discount: .1, participants: []}); save(true); });
  await page.goto("./#lieferando");
  const row = page.locator('#lf-orders [data-o="sw1"]');
  await row.evaluate(e => e.scrollIntoView({block: "center", behavior: "instant"}));   // not under the + button
  await page.waitForTimeout(300);
  const b = await row.boundingBox(), y = b.y + b.height / 2, x = b.x + b.width - 30;
  const cdp = await context.newCDPSession(page);
  const touch = (type, px) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints: type === "touchEnd" ? [] : [{x: px, y}]});
  // a short swipe springs back
  await touch("touchStart", x); await touch("touchMove", x - 40); await touch("touchEnd");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => DB.income.orders.some(o => o.id === "sw1"))).toBe(true);
  // a long swipe removes it
  await touch("touchStart", x); for (const d of [20, 60, 110, 160]) await touch("touchMove", x - d); await touch("touchEnd");
  await expect(page.locator(".toast")).toContainText("Wischpizza");
  expect(await page.evaluate(() => DB.income.orders.some(o => o.id === "sw1"))).toBe(false);
  await page.click(".toast-undo");
  await expect(page.locator('#lf-orders [data-o="sw1"]')).toBeVisible();
  // pull to refresh on the overview
  await page.goto("./#uebersicht"); await page.evaluate(() => scrollTo({top: 0, behavior: "instant"})); await page.waitForTimeout(200);
  const pull = (type, py) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints: type === "touchEnd" ? [] : [{x: 200, y: py}]});
  await pull("touchStart", 300); for (const d of [30, 70, 110, 130]) await pull("touchMove", 300 + d);
  await expect(page.locator(".ptr")).toHaveClass(/armed/);
  await pull("touchEnd");
  expect(errors).toEqual([]);
});

test("Lieferando: orange Akzente, Kopfbereich mit Animation und Story zum Durchtippen", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { const d = todayISO(); DB.income.orders.push(
    {id: "s1", date: d, restaurant: "Testpizza", own: 12, fee: 2, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AA", food: 14}, {code: "BB", food: 11}]},
    {id: "s2", date: d, restaurant: "Testburger", own: 10, fee: 0, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AA", food: 9}]}); save(true); });
  await page.goto("./#lieferando");
  expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--brand").trim().toUpperCase())).toBe("#FF8000");
  await expect(page.locator("#lf-h-n")).toHaveText("2 Bestellungen");
  await expect(page.locator(".lf-hero-a")).toBeVisible();
  await page.click("#lf-story");
  const story = page.locator("#story");
  await expect(story.locator(".st-hero")).toBeVisible();
  const n = await story.locator(".st-prog span").count();
  for (let i = 0; i < n - 1; i++) await page.keyboard.press("ArrowRight");
  await expect(story.locator("[data-lfshare]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#story")).toHaveCount(0);
  // leaving the page brings the green back
  await page.goto("./#uebersicht");
  expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--brand").trim().toUpperCase())).toBe("#10B981");
  expect(errors).toEqual([]);
});

test("Lieferando: Ansicht für Kollegen ohne Gewinn, Gratis-Essen und offene Zahlungen", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { const d = todayISO(); DB.income.orders.push(
    {id: "k1", date: d, restaurant: "Testpizza", own: 12, fee: 2, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AA", food: 14, paid: true}, {code: "BB", food: 11}]}); save(true); });
  await page.goto("./#lieferando");
  await expect(page.locator("#lf-kpis")).toContainText("Gewinn");
  await page.click('#lf-tab [data-v="team"]');
  const view = page.locator("#view");
  await expect(page.locator("#lf-h-n")).toHaveText("1 Bestellung");
  await expect(page.locator("#lf-h-sub")).toContainText("zusammen bestellt");
  const text = await view.innerText();
  for (const w of ["Gewinn", "gratis", "Gratis", "Offene Zahlungen", "Noch offen", "Rabatt", "Texte"]) expect(text, w).not.toContain(w);
  await expect(page.locator("#lf-orders .code.paid")).toHaveCount(0);       // who paid stays private
  await expect(page.locator("#fab")).toBeHidden();
  // orders cannot be opened (the dialog shows the discount)
  await page.click('#lf-orders [data-o="k1"]');
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  // the story has no private slide
  await page.click("#lf-story");
  expect(await page.evaluate(() => [...document.querySelectorAll("#story .st-prog span")].length)).toBe(await page.evaluate(() => lfStorySlides(DB.income.orders, "x", true).S.length));
  expect(await page.evaluate(() => lfStorySlides(DB.income.orders, "x", true).S.some(s => s.bg === "lfp"))).toBe(false);
  await page.keyboard.press("Escape");
  // remembered; back to my view
  await page.reload();
  await expect(page.locator('#lf-tab [data-v="team"]')).toHaveAttribute("aria-pressed", "true");
  await page.click('#lf-tab [data-v="me"]');
  await expect(page.locator("#lf-kpis")).toContainText("Gewinn");
  expect(errors).toEqual([]);
});

test("Lieferando-Story: Monat, Jahr oder Gesamt wählbar", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { const d = todayISO(), y = d.slice(0, 4), prev = String(+y - 1);
    const o = (id, date) => ({id, date, restaurant: "Testpizza", own: 12, fee: 2, serviceRate: .025, serviceCap: .89, discount: .1, participants: [{code: "AA", food: 14}]});
    DB.income.orders = [o("y1", d), ...["03", "06", "09"].filter(m => m !== d.slice(5, 7)).slice(0, 2).map((m, i) => o("y" + (i + 2), `${y}-${m}-15`)), o("p1", prev + "-06-15")]; save(true); });
  await page.goto("./#lieferando");
  await page.click("#lf-story");
  const hero = page.locator("#story .st-hero");
  await expect(hero).toContainText("1 Bestellung");                      // this month
  const y = await page.evaluate(() => todayISO().slice(0, 4));
  await page.click(`#story [data-lfp="${y}"]`);
  await expect(hero).toContainText(y);
  await expect(hero).toContainText("3 Bestellungen");                    // the whole year
  await expect(page.locator(`#story [data-lfp="${y}"]`)).toHaveClass(/on/);
  await page.click('#story [data-lfp="all"]');
  await expect(hero).toContainText("4 Bestellungen");
  await expect(page.locator(`#story [data-lfp="${+y - 1}"]`)).toBeVisible();   // earlier years too
  expect(errors).toEqual([]);
});

test("Lieferando-Story 2026-Extras: Bon, Typ, Sammelkarte, Quiz, Duo, Zeitmaschine, Saga – Kollegen ohne Gewinn", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { const d = todayISO().slice(0, 8);
    const o = (id, day, r, ps) => ({id, date: d + day, restaurant: r, own: 12, fee: 0, serviceRate: .025, serviceCap: .89, discount: .2, participants: ps.map(c => ({code: c, food: 14}))});
    DB.income.orders = [o("a", "01", "Testpizza", ["AA", "BB"]), o("b", "01", "Testpizza", ["AA", "BB", "CC"]), o("c", "01", "Testburger", ["AA", "BB"]), o("d", "01", "Sushi Demo", ["CC"]), o("e", "01", "Testpizza", ["DD"])]; save(true); });
  const mine = await page.evaluate(() => lfStorySlides(DB.income.orders, "Test", false, "all").S.map(s => s.bg));
  expect(mine).toEqual(expect.arrayContaining(["lfr", "lfp2", "lfc", "lfq", "lfd", "lft", "lfb"]));
  const teamHtml = await page.evaluate(() => lfStorySlides(DB.income.orders, "Test", true, "all").S.map(s => s.html).join(" "));
  expect(teamHtml).not.toMatch(/Gewinn|gratis|Gratis/);
  expect(await page.evaluate(() => lfStorySlides(DB.income.orders, "Test", false, "all").S.find(s => s.bg === "lfr").html)).toContain("Dein Gewinn");
  // duo: AA + BB ordered together 3×
  expect(await page.evaluate(() => lfStorySlides(DB.income.orders, "Test", true, "all").S.find(s => s.bg === "lfd").html)).toContain("3×");
  // quiz
  await page.evaluate(() => openLfStory(DB.income.orders, "Gesamt", true, "all"));
  const kinds = await page.evaluate(() => lfStorySlides(DB.income.orders, "Gesamt", true, "all").S.map(s => s.bg));
  for (let i = 0; i < kinds.indexOf("lfq"); i++) await page.keyboard.press("ArrowRight");
  await page.click('#story [data-lfq="Testpizza"]');
  await expect(page.locator("#story .lq-a")).toHaveText("Richtig! 🎯");
  expect(errors).toEqual([]);
});

test("Bezahlt: großer Knopf je Person mit Animation, Rückgängig und einzelne Bestellung", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => {
    const d = todayISO(), z = (code, paid) => ({code, food: 10, paid});
    DB.income.orders = [{id: "k1", date: d, restaurant: "Testpizza", own: 10, fee: 0, participants: [z("AA"), z("BB")]}, {id: "k2", date: d, restaurant: "Testsushi", own: 10, fee: 0, participants: [z("AA")]}];
    save(true); location.hash = "#lieferando";
  });
  const aa = page.locator('[data-debt="AA"]'), bb = page.locator('[data-debt="BB"]');
  await expect(bb.locator(".paybig")).toHaveText("BB hat bezahlt");
  await expect(aa.locator(".paybig")).toHaveText("AA hat alles bezahlt");
  // one single order of two
  await aa.locator("[data-pay]").first().click();
  await expect(aa.locator(".debt-item .pay-ok")).toContainText("AA hat bezahlt");
  await expect(aa.locator(".debt-item")).toHaveCount(1);
  await expect(aa.locator(".paybig")).toHaveText("AA hat bezahlt");
  // person by person, right after each other: both animations run, saved at once
  await aa.locator(".paybig").click(); await bb.locator(".paybig").click();
  await expect(page.locator("#lf-open .pay-ok")).toHaveCount(2);
  expect(await page.evaluate(() => openDebts().length)).toBe(0);
  await expect(page.locator(".celebrate")).toContainText("Alle haben bezahlt");
  await expect(page.locator("#lf-open")).toContainText("Alle haben bezahlt.");
  // undo brings the last one back
  await page.click(".toast-undo");
  await expect(bb).toBeVisible(); await expect(aa).toHaveCount(0);
  expect(await page.evaluate(() => DB.income.orders[0].participants[1].paidAt)).toBeUndefined();
  // texts dialog: the same button as a switch
  await page.evaluate(() => messagesDialog(DB.income.orders[0], () => {}));
  await page.check('[data-paid="1"]');
  await expect(page.locator("dialog .pay-ok")).toContainText("BB hat bezahlt");
  await expect(page.locator("dialog .pay-ok")).toHaveCount(0);
  await expect(page.locator("dialog .paytog .on").nth(1)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});
