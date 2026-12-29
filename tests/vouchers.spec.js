const {test, expect} = require("@playwright/test");
const {openWithDemo} = require("./helpers");

test("Empfehlung: genau passend, sonst lieber klein und fast alles als groß anschneiden", async ({page}) => {
  await openWithDemo(page);
  const best = (vals, B) => page.evaluate(([vals, B]) => { DB.income.vouchers = vals.map((x, i) => ({id: "t" + i, label: "", start: x, discount: .1})); return rankVouchers(B)[0]?.v.start ?? null; }, [vals, B]);
  expect(await best([50, 14, 13], 15)).toBe(14);      // 14 covers almost all – don't cut the 50
  expect(await best([50, 14, 13], 14)).toBe(14);      // exact
  expect(await best([50, 14, 13], 13.2)).toBe(13);
  expect(await best([5, 16], 15)).toBe(16);           // 5 would leave 10 € to pay
  expect(await best([50, 25], 22)).toBe(25);          // covers all, 3 € left
  expect(await best([50, 40], 15)).toBe(40);          // both too big → the smaller one
  expect(await best([], 15)).toBe(null);
  // only one voucher per order: never more than the order
  const r = await page.evaluate(() => { DB.income.vouchers = [{id: "a", start: 50, discount: .1}]; return rankVouchers(15)[0]; });
  expect([r.covered, r.remaining, r.uncovered]).toEqual([15, 35, 0]);
});

test("Gutscheine anlegen – einzeln (nur Restguthaben) und mehrere auf einmal", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.goto("./#lieferando");
  await page.click("#lf-vouchers [data-vadd]");
  await page.fill("#v-a", "13,20");
  await page.click("#v-next");                          // save & next
  await expect(page.locator("#v-msg")).toContainText("1 gespeichert");
  await page.click(".v-more summary");
  await page.fill("#v-bulk", "Geburtstag 25\n50 20%\nkein Betrag");
  await expect(page.locator("#v-prev")).toContainText("2 Gutscheine · zusammen 75,00 €");
  await page.click('#vf button[type="submit"]');
  const V = await page.evaluate(() => DB.income.vouchers.map(v => [v.label, v.start, v.discount]));
  expect(V).toEqual([["", 13.2, .1], ["Geburtstag", 25, .1], ["", 50, .2]]);
  await expect(page.locator("#lf-vouchers .v-sum")).toContainText("88,20");
  await expect(page.locator("#lf-vouchers .v-chip[data-v]")).toHaveCount(3);
  // quick check without an order
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.fill("#v-try", "24");
  await expect(page.locator("#v-tryres")).toContainText("Gutschein 25,00");
  expect(errors).toEqual([]);
});

test("Bestellung: empfohlener Gutschein wird vorgeschlagen, abgebucht, bei Änderung/Löschen zurückgebucht", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.serviceRate = 0; DB.income.vouchers = [{id: "g50", label: "Groß", start: 50, discount: .1}, {id: "g14", label: "Klein", start: 14, discount: .15}]; save(true); });
  await page.goto("./#lieferando");
  await page.click("#lf-new");
  await page.fill("#o-r", "Testpizza");
  await page.fill("#o-e", "7");
  await page.locator('.p-row [data-f="code"]').first().fill("AA");
  await page.locator('.p-row [data-f="food"]').first().fill("8");            // total 15 €
  const pick = page.locator("#o-vp");
  await expect(pick).toContainText("Gutschein 14,00");
  await expect(pick).toContainText("Empfehlung");
  await expect(pick).toContainText("nicht anschneiden");
  await expect(page.locator("#o-v")).toHaveValue("14,00");
  await expect(page.locator("#o-p")).toHaveValue("15");
  await page.click('#of button[type="submit"]');
  await expect(page.locator("#vq")).toBeVisible(); await expect(page.locator("#vq-a")).toHaveValue("14,00"); await page.click('#vq [type="submit"]');
  await expect(page.locator(".toast")).toContainText("Gutschein 14,00");
  const st = () => page.evaluate(() => DB.income.vouchers.map(v => [v.id, vBal(v)]));
  expect(await st()).toEqual([["g50", 50], ["g14", 0]]);
  // edit: switch to the big one → the small one gets its money back
  await page.keyboard.press("Escape");
  const id = await page.evaluate(() => DB.income.orders.at(-1).id);
  await page.click(`#lf-orders [data-o="${id}"]`);
  await expect(page.locator('#o-vp .v-opt.on')).toContainText("14,00");
  await page.click('#o-vp [data-vsel="g50"]');
  await expect(page.locator("#o-v")).toHaveValue("15,00");
  await page.click('#of button[type="submit"]'); await page.click('#vq [type="submit"]');
  expect(await st()).toEqual([["g50", 35], ["g14", 14]]);
  // delete the order → refund
  await page.keyboard.press("Escape");
  await page.click(`#lf-orders [data-o="${id}"]`);
  await page.click("dialog [data-del]");
  expect(await st()).toEqual([["g50", 50], ["g14", 14]]);
  expect(errors).toEqual([]);
});

test("Gutscheine sind in der Kollegen-Ansicht nicht zu sehen", async ({page}) => {
  await openWithDemo(page);
  await page.evaluate(() => { DB.income.vouchers = [{id: "a", start: 20, discount: .1}]; save(true); store.set("lf-tab", "team"); });
  await page.goto("./#lieferando");
  await expect(page.locator("#lf-vouchers-card")).toHaveCount(0);
});

test("Gutscheincode mit einem Klick kopieren; Gutscheine nach Restguthaben absteigend", async ({page, context}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.serviceRate = 0; DB.income.vouchers = [{id: "a", label: "KLEIN-14", start: 14, discount: .1}, {id: "b", label: "GROSS-50", start: 50, discount: .1}, {id: "c", label: "", start: 25, discount: .1}]; save(true); });
  await page.goto("./#lieferando");
  const chips = page.locator("#lf-vouchers .v-chip[data-v]");
  expect(await chips.evaluateAll(cs => cs.map(c => c.dataset.v))).toEqual(["b", "c", "a"]);   // 50 → 25 → 14
  await expect(chips.nth(1).locator("[data-vcopy]")).toHaveCount(0);                            // no code → nothing to copy
  // copy on the card – does not open the voucher
  await chips.nth(0).locator("[data-vcopy]").click();
  await expect(page.locator(".toast")).toContainText("Code kopiert");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("GROSS-50");
  // copy right in the order dialog, next to the recommendation
  await page.click("#lf-new");
  await page.fill("#o-e", "7"); await page.locator('.p-row [data-f="code"]').first().fill("AA"); await page.locator('.p-row [data-f="food"]').first().fill("8");
  await page.click("#o-vp [data-vcopy]");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("KLEIN-14");
  await expect(page.locator("dialog[open] #of")).toBeVisible();                                 // order stays open
  expect(errors).toEqual([]);
});

test("Codes sind nirgends im Klartext zu sehen, bis man sie einblendet", async ({page}) => {
  await openWithDemo(page);
  await page.evaluate(() => { DB.income.settings.serviceRate = 0; DB.income.vouchers = [{id: "a", label: "GEHEIM-LF-14", start: 14, discount: .1}]; save(true); });
  await page.goto("./#lieferando");
  expect(await page.locator("#view").innerText()).not.toContain("GEHEIM-LF-14");
  await page.click("#lf-new"); await page.fill("#o-e", "7"); await page.locator('.p-row [data-f="code"]').first().fill("AA"); await page.locator('.p-row [data-f="food"]').first().fill("8");
  expect(await page.locator("dialog").innerText()).not.toContain("GEHEIM-LF-14");
});

const LONG = "ABCD-1234-EFGH-5678-IJKL-9012-MNOP-3456";
const order = async (page, own) => { await page.click("#lf-new"); await page.fill("#o-r", "Testpizza"); await page.fill("#o-e", own); await page.click('#of button[type="submit"]'); };

test("Nach dem Bestellen wird gefragt: Betrag anpassen, ablehnen und später abbuchen", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(L => { DB.income.settings.serviceRate = 0; DB.income.vouchers = [{id: "a", label: L, start: 50, discount: .1}, {id: "b", label: "", start: 30, discount: .2}]; save(true); }, LONG);
  await page.goto("./#lieferando"); const bal = () => page.evaluate(() => DB.income.vouchers.map(v => vBal(v)));
  await order(page, "20"); await expect(page.locator("#vq-a")).toHaveValue("20,00"); expect(await bal()).toEqual([50, 30]);          // nothing taken yet
  if (process.env.SHOT) { await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT}/v-${test.info().project.name}-1.png`}); }
  await page.fill("#vq-a", "99"); await expect(page.locator("#vq-h")).toContainText("nur"); await page.click('#vq [type="submit"]'); await expect(page.locator("#vq")).toBeVisible();
  await page.fill("#vq-a", "12,5"); await expect(page.locator("#vq-h")).toContainText("17,50"); await page.click('#vq [type="submit"]'); await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await bal()).toEqual([50, 17.5]); expect(await page.evaluate(() => [DB.income.orders.length, DB.income.orders[0].voucher, DB.income.orders[0].discount])).toEqual([1, 12.5, .2]);
  // not yet → saved without booking, the notice still offers it
  await order(page, "10"); await page.click("#vq-no"); expect(await bal()).toEqual([50, 17.5]); expect(await page.evaluate(() => DB.income.orders.length)).toBe(2);
  await page.locator(".toast button").click(); await page.click('[data-vq="a"]'); await page.click('#vq [type="submit"]'); expect(await bal()).toEqual([40, 17.5]); await expect(page.locator("dialog[open]")).toHaveCount(0);
  // closing the question loses nothing either
  await order(page, "5"); await expect(page.locator("#vq")).toBeVisible(); await page.keyboard.press("Escape"); await expect(page.locator(".toast")).toContainText("nicht abgebucht"); expect(await page.evaluate(() => DB.income.orders.length)).toBe(3); expect(await bal()).toEqual([40, 17.5]);
  // "ohne" → no question
  await page.waitForTimeout(400); await page.click("#lf-new"); await page.fill("#o-e", "5"); await page.click('#o-vp [data-vsel=""]'); await page.click('#of button[type="submit"]'); await expect(page.locator("dialog[open]")).toHaveCount(0); expect(await bal()).toEqual([40, 17.5]);
  expect(errors).toEqual([]);
});

test("Gutscheincode: Anfang und Ende immer sichtbar, geöffnet in voller Länge", async ({page}) => {
  const errors = await openWithDemo(page);
  await page.evaluate(L => { DB.income.vouchers = [{id: "a", label: L, start: 50, discount: .1}]; DB.giftcards = [{id: "g", shop: "Ikea", kind: "digital", amount: 20, code: L, pin: "4711"}]; save(true); location.hash = "#gutscheine"; }, LONG);
  expect(await page.evaluate(() => ["", "AB", "ABCD", "ABCDEFGH", "ABCDEFGHIJKL"].map(maskCode))).toEqual(["", "••••", "A••••D", "AB••••GH", "ABCD••••IJKL"]);
  const codes = page.locator(".gc-code"); await expect(codes.first()).toHaveText("ABCD••••3456"); expect(await page.locator("#view").innerText()).not.toContain("1234-EFGH"); expect(await page.locator("#view").innerText()).not.toContain("4711");
  const whole = sel => page.evaluate(s => { const e = document.querySelector(s); return e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 3; }, sel);
  await page.locator('[data-reveal="gc:g"]').click(); await expect(page.locator('[data-sec="gc:g"]')).toHaveText(LONG); expect(await whole('[data-sec="gc:g"]')).toBe(true);
  if (process.env.SHOT) { await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT}/v-${test.info().project.name}-2.png`}); }
  await page.locator('[data-gc="lf:a"] .gc-amt').click(); await expect(page.locator("#ve-l")).toHaveValue(LONG); expect(await whole("#ve-l")).toBe(true);
  if (process.env.SHOT) { await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT}/v-${test.info().project.name}-3.png`}); }
  await page.click('#ve [type="submit"]'); expect(await page.evaluate(() => DB.income.vouchers[0].label)).toBe(LONG); await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.locator('[data-gc="gc:g"] .gc-amt').click(); await expect(page.locator("#g-c")).toHaveValue(LONG); expect(await whole("#g-c")).toBe(true); await page.keyboard.press("Escape");
  await page.evaluate(() => { location.hash = "#lieferando"; }); await expect(page.locator("#lf-vouchers .v-chip").first()).toContainText("ABCD••••3456"); expect(errors).toEqual([]);
});
