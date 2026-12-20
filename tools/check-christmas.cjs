// Isolated profiles. Fast-forward only the weather clock, never a user's collection.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8178) + "/";

async function check(browser, preview) {
  const page = await browser.newPage({ locale: "de-DE", reducedMotion: "no-preference",
    viewport: preview ? { width: 390, height: 844 } : { width: 1280, height: 720 } });
  page.setDefaultTimeout(7500);
  const errors = [], loaded = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => { if (/winter\.js|xmas_/.test(r.url())) loaded.push(r.url()); });
  await page.goto(home, { waitUntil: "networkidle" });
  assert.deepEqual(loaded, []);
  if (preview) {
    await page.locator("#panelToggle").click({ clickCount: 8 });
    await page.getByRole("button", { name: "Weihnachten", exact: true }).click();
  } else {
    assert(await page.evaluate(() => {
      const original = Math.random;
      Math.random = () => (SUPER_EVENT_TYPES.indexOf("christmas") + .5) / SUPER_EVENT_TYPES.length;
      try { return startSuperEvent(); } finally { Math.random = original; }
    }));
  }
  await page.waitForSelector("#winterSky");
  assert.equal(await page.evaluate(() => eventPreviewActive), preview);
  const result = await page.evaluate(async () => {
    const { christmasVisits } = await import("./winter.js?v=1");
    const schedule = roll => christmasVisits(CHRISTMAS_DUCKS, () => roll)
      .map(visit => DUCK_BY_FAMILY.get(visit.family).rarity);
    const event = christmasEvent;
    const night = nightModeToggle.checked;
    const before = duckPool.map(d => [d.startLeft, d.startTop, d.animationStartedAt]);
    const now = performance.now();
    for (let t = 0; t <= 5750; t += 250) event.update(now + t, false, night, skySettings.skyStyle);
    const same = duckPool.every((d, i) => d.startLeft === before[i][0] && d.startTop === before[i][1]
      && d.animationStartedAt === before[i][2]);
    event.pause();
    const paused = event.update(now + 90000, true, night, skySettings.skyStyle);
    return { same, paused, snow: document.querySelector("#winterSky").style.opacity,
      outfits: duckPool.every(d => DUCK_BY_FAMILY.get(d.familyKey).collection === "christmas" && !d.costumeChange),
      noOverlap: !startSuperEvent(), ice: schedule(1 / 3 - 1e-8), ordinary: schedule(1 / 3) };
  });
  assert.deepEqual(result, { same: true, paused: true, snow: "1", outfits: true, noOverlap: true,
    ice: ["rare", "epic", "rare", "rare"], ordinary: ["rare", "rare", "rare"] });
  await page.click(".theme-switch");
  await page.click("#pauseToggle");
  await page.waitForFunction(() => isRainPaused() && !duckRenderLoopFrame);
  const target = await page.evaluate(() => {
    for (const duck of [...duckPool].reverse()) {
      const v = duck.visual, x = v.left + v.size / 2, y = v.top + v.displayHeight / 2;
      if (findDuckAtPoint(x, y) === duck && document.elementFromPoint(x, y) === duckRain) {
        return { x, y, id: DUCK_BY_FAMILY.get(duck.familyKey).id };
      }
    }
  });
  assert(target, "Expected a visible Christmas duck");
  await page.mouse.click(target.x, target.y);
  assert(await page.evaluate(() => foregroundDucks.size === 1));
  assert.equal(await page.evaluate(id => localStorage.getItem("cozysite.ducks." + id), target.id), preview ? null : "1");
  await page.click("#pauseToggle");
  if (preview) await page.keyboard.press("Escape");
  const restored = await page.evaluate(preview => {
    const now = performance.now();
    for (let i = 0; i < 270 && christmasEvent; i++) {
      cancelAnimationFrame(duckRenderLoopFrame);
      drawDuckRainFrame(now + i * 250);
    }
    return !hasActiveSuperEvent() && !eventPreviewActive && !document.querySelector("#winterSky")
      && duckPool.every(d => !d.costumeChange && (foregroundDucks.has(d) || d.familyKey === "duck"))
      && [...foregroundDucks].every(d => d.preview === preview && DUCK_BY_FAMILY.get(d.familyKey).collection === "christmas");
  }, preview);
  assert(restored);
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await check(browser, false);
    await check(browser, true);
    console.log("Weihnachten, Vorschau, Verwandlung, Pause, Sammeln, Eis-Chance und Rückkehr geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
