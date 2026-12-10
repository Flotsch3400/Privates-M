// App lock with Face ID (on the web: via a passkey; here a simulated platform authenticator) and PIN fallback.
const {test, expect} = require("@playwright/test");
const {offline} = require("./helpers");

async function setup(page, context) {
  await offline(context);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const {authenticatorId} = await cdp.send("WebAuthn.addVirtualAuthenticator", {options: {protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true}});
  const locked = () => page.evaluate(() => !document.getElementById("lock").hidden);
  // away from the app for a few seconds (time is shifted, the test does not wait)
  const background = () => page.evaluate(async () => {
    const c = Lock.cfg; c.after = 0; Lock.cfg = c; Lock.unlockedAt = 0;
    Object.defineProperty(document, "visibilityState", {configurable: true, get: () => "hidden"});
    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise(r => setTimeout(r, 30));
    const now = Date.now, t0 = now(); Date.now = () => now() + 6000;
    Object.defineProperty(document, "visibilityState", {configurable: true, get: () => "visible"});
    document.dispatchEvent(new Event("visibilitychange"));
    Date.now = now;
  });
  return {errors, cdp, authenticatorId, locked, background};
}

test("App-Sperre mit Face ID: startet von selbst, PIN als Ersatz, Ausschalten", async ({page, context}, info) => {
  test.skip(info.project.name !== "iphone", "läuft im iPhone-Profil");
  const {errors, cdp, authenticatorId, locked, background} = await setup(page, context);

  await page.goto("./#daten");
  await page.click("#lock-on");
  await page.click('#l-mode [data-v="bio"]');            // PIN is the default now – Face ID on purpose
  await expect(page.locator("#l-info")).toContainText("Passkey");
  await page.fill("#lp1", "12"); await page.fill("#lp2", "12");
  await page.click("#lf button[type=submit]");
  await expect(page.locator("#l-msg")).not.toBeEmpty();
  await page.fill("#lp1", "2468"); await page.fill("#lp2", "2468");
  await page.click("#lf button[type=submit]");
  await expect.poll(() => page.evaluate(() => !!Lock.cfg?.credId)).toBe(true);

  // opening the app starts Face ID by itself
  await page.reload();
  await expect.poll(locked).toBe(false);

  // manual lock: no automatic prompt, button works
  await page.evaluate(() => Lock.show());
  expect(await locked()).toBe(true);
  await page.click("#lock-bio");
  await expect.poll(locked).toBe(false);

  // wrong / right PIN
  await page.evaluate(() => Lock.show());
  await page.click("#lock-usepin");
  await page.fill("#lock-pin", "0000"); await page.press("#lock-pin", "Enter");
  await expect(page.locator("#lock-msg")).not.toBeEmpty();
  expect(await locked()).toBe(true);
  await page.fill("#lock-pin", "2468"); await page.press("#lock-pin", "Enter");
  await expect.poll(locked).toBe(false);

  // Face ID fails → app stays locked without error message from the automatic attempt, PIN works
  await cdp.send("WebAuthn.setUserVerified", {authenticatorId, isUserVerified: false});
  await background();
  await page.waitForTimeout(500);
  expect(await locked()).toBe(true);
  await page.click("#lock-bio");
  await expect(page.locator("#lock-msg")).not.toBeEmpty();
  await page.click("#lock-usepin");
  await page.fill("#lock-pin", "2468"); await page.press("#lock-pin", "Enter");
  await expect.poll(locked).toBe(false);

  // switch to PIN only
  await page.evaluate(() => { const c = Lock.cfg; c.after = 300; Lock.cfg = c; });
  await page.goto("./#daten");
  await page.click("#lock-pinonly");
  await expect.poll(() => page.evaluate(() => Lock.cfg.credId)).toBe(null);
  await expect(page.locator("#lock-addbio")).toBeVisible();

  await page.click("#lock-off");
  await page.fill("#lo-p", "2468");
  await page.click("#lo button[type=submit]");
  await expect.poll(() => page.evaluate(() => !Lock.on())).toBe(true);
  expect(errors).toEqual([]);
});

test("App-Sperre nur mit PIN – ohne Passkey", async ({page, context}, info) => {
  test.skip(info.project.name !== "iphone", "läuft im iPhone-Profil");
  const {errors, locked} = await setup(page, context);
  await page.goto("./#daten");
  await page.click("#lock-on");
  await page.click('#l-mode [data-v="pin"]');
  await expect(page.locator("#l-info")).toContainText("Kein Passkey");
  await page.fill("#lp1", "1357"); await page.fill("#lp2", "1357");
  await page.click("#lf button[type=submit]");
  await expect.poll(() => page.evaluate(() => Lock.on() && Lock.cfg.credId === null)).toBe(true);
  await page.reload();
  expect(await locked()).toBe(true);
  await expect(page.locator("#lock-bio")).toBeHidden();
  await expect(page.locator(".pin-pad")).toBeVisible();   // keypad instead of the system keyboard
  for (const k of ["1", "3", "5", "7"]) await page.click(`.pin-pad [data-k="${k}"]`);
  await expect.poll(locked).toBe(false);
  expect(errors).toEqual([]);
});

test("Face ID-Abfrage selbst sperrt nicht erneut (keine Endlosschleife)", async ({page, context}, info) => {
  test.skip(info.project.name !== "iphone", "läuft im iPhone-Profil");
  const {errors, locked} = await setup(page, context);
  await page.goto("./#daten");
  await page.click("#lock-on");
  await page.click('#l-mode [data-v="bio"]');
  await page.fill("#lp1", "2468"); await page.fill("#lp2", "2468");
  await page.click("#lf button[type=submit]");
  await expect.poll(() => page.evaluate(() => !!Lock.cfg?.credId)).toBe(true);
  // the passkey sheet sends the page to the background while the check runs, and right after unlocking
  const r = await page.evaluate(async () => {
    const c = Lock.cfg; c.after = 0; Lock.cfg = c;
    const vis = v => { Object.defineProperty(document, "visibilityState", {configurable: true, get: () => v}); document.dispatchEvent(new Event("visibilitychange")); };
    const now = Date.now;
    Lock.busy = true; vis("hidden"); Date.now = () => now() + 8000; vis("visible"); Date.now = now; Lock.busy = false;
    const duringCheck = !document.getElementById("lock").hidden;
    Lock.unlockedAt = Date.now(); vis("hidden"); Date.now = () => now() + 8000; vis("visible"); Date.now = now;
    return {duringCheck, afterUnlock: !document.getElementById("lock").hidden};
  });
  expect(r).toEqual({duringCheck: false, afterUnlock: false});
  expect(await locked()).toBe(false);
  expect(errors).toEqual([]);
});

test("4-stellige PIN: Ziffernblock, entsperrt ohne OK; PIN ändern", async ({page, context}, info) => {
  const {errors, locked} = await setup(page, context);
  await page.goto("./#daten");
  await page.click("#lock-on");
  if (await page.locator('#l-mode [data-v="pin"]').count()) await page.click('#l-mode [data-v="pin"]');
  await page.fill("#lp1", "1357"); await page.fill("#lp2", "1357");
  await page.click("#lf button[type=submit]");
  await expect.poll(() => page.evaluate(() => Lock.cfg?.pinLen)).toBe(4);
  await page.evaluate(() => Lock.show());
  await expect(page.locator(".pin-pad")).toBeVisible();
  await expect(page.locator(".pin-ok")).toBeHidden();
  for (const k of ["1", "3", "5", "9"]) await page.click(`.pin-pad [data-k="${k}"]`);          // wrong
  await expect(page.locator("#lock-msg")).toHaveText("Falsche PIN.");
  expect(await locked()).toBe(true);
  for (const k of ["1", "3", "5", "7"]) await page.click(`.pin-pad [data-k="${k}"]`);          // right → unlocks by itself
  await expect.poll(locked).toBe(false);
  // change the PIN
  await page.click("#lock-chpin");
  await page.fill("#cp0", "1357"); await page.fill("#cp1", "8642"); await page.fill("#cp2", "8642");
  await page.click("#cp button[type=submit]");
  await expect(page.locator(".toast")).toContainText("PIN geändert");
  await page.evaluate(() => Lock.show());
  if (info.project.name === "desktop") { await expect(page.locator("#lock-pin")).toBeFocused(); await page.keyboard.type("8642"); }   // keyboard works too
  else for (const k of ["8", "6", "4", "2"]) await page.click(`.pin-pad [data-k="${k}"]`);
  await expect.poll(locked).toBe(false);
  expect(errors).toEqual([]);
});

test("Bestehende Face-ID-Sperre wird einmalig auf „nur PIN“ umgestellt; PIN-Länge wird gelernt", async ({page, context}) => {
  const {errors, locked} = await setup(page, context);
  await page.goto("./#daten");
  // a lock from before: passkey + 4-digit PIN, length unknown, migration not done yet
  await page.evaluate(async () => { const salt = b64(crypto.getRandomValues(new Uint8Array(16))); localStorage.setItem("tracky-lock", JSON.stringify({credId: "AAAA", salt, pinHash: await Lock.pinHash("2468", salt), after: 60})); localStorage.removeItem("lock-pinonly-v1"); });
  await page.reload();
  expect(await page.evaluate(() => Lock.cfg.credId)).toBe(null);           // no passkey sheet any more
  await expect(page.locator("#lock-bio")).toBeHidden();
  await expect(page.locator(".pin-pad")).toBeVisible();
  for (const k of ["2", "4", "6", "8"]) await page.click(`.pin-pad [data-k="${k}"]`);
  await page.click(".pin-ok");                                               // length not known yet → OK once
  await expect.poll(locked).toBe(false);
  expect(await page.evaluate(() => Lock.cfg.pinLen)).toBe(4);               // next time: unlocks after the 4th digit
  expect(errors).toEqual([]);
});

test("Nur PIN: beim Öffnen und Zurückkehren erscheint nie eine Anmelde-/Passkey-Abfrage", async ({page, context}, info) => {
  test.skip(info.project.name !== "iphone", "läuft im iPhone-Profil");
  const {errors, locked, background} = await setup(page, context);
  await page.addInitScript(() => {
    window.__credCalls = 0;
    const get = navigator.credentials.get.bind(navigator.credentials);
    navigator.credentials.get = (...a) => { window.__credCalls++; return get(...a); };
  });
  await page.goto("./#daten");
  await page.evaluate(async () => { const salt = b64(crypto.getRandomValues(new Uint8Array(16))); localStorage.setItem("tracky-lock", JSON.stringify({credId: null, salt, pinHash: await Lock.pinHash("1357", salt), pinLen: 4, after: 60})); localStorage.setItem("lock-pinonly-v1", "true"); });
  await page.reload();
  expect(await locked()).toBe(true);
  await expect(page.locator(".pin-pad")).toBeVisible();
  for (const k of ["1", "3", "5", "7"]) await page.click(`.pin-pad [data-k="${k}"]`);
  await expect.poll(locked).toBe(false);
  await background();
  expect(await locked()).toBe(true);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__credCalls)).toBe(0);
  expect(errors).toEqual([]);
});
