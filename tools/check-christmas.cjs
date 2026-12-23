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
  // Only an unlocked visitor can get a natural Christmas event. A fresh
  // profile can still preview one without unlocking the album.
  if (!preview) await page.addInitScript(() => localStorage.setItem("cozysite.ducks.classic", "1"));
  await page.goto(home, { waitUntil: "networkidle" });
  assert.deepEqual(loaded, []);
  if (preview) {
    await page.locator("#panelToggle").click({ clickCount: 8 });
    await page.getByRole("button", { name: "Weihnachten", exact: true }).click();
  } else {
    assert(await page.evaluate(() => {
      const original = Math.random;
      Math.random = () => 0.42;
      try { return startSuperEvent(); } finally { Math.random = original; }
    }));
  }
  await page.waitForSelector("#winterSky");
  assert.equal(await page.evaluate(() => eventPreviewActive), preview);
  const result = await page.evaluate(async () => {
    const { christmasVisits } = await import("./winter.js?v=5");
    const schedule = roll => christmasVisits(CHRISTMAS_DUCKS, () => roll)
      .map(visit => DUCK_BY_FAMILY.get(visit.family).rarity);
    const event = skyEvent;
    const night = nightModeToggle.checked;
    const before = duckPool.map(d => ({ familyKey: d.familyKey, normalFamilyKey: d.normalFamilyKey,
      asset: d.asset, startLeft: d.startLeft, startTop: d.startTop, animationStartedAt: d.animationStartedAt,
      collected: d.collected, preview: d.preview }));
    const ctx = document.querySelector("#winterSky").getContext("2d");
    let drawn = 0;
    const draw = ctx.drawImage;
    ctx.drawImage = function (...args) { drawn++; draw.apply(this, args); };
    const now = performance.now();
    const weather = [];
    let first;
    for (let t = 0; t <= 7250; t += 250) {
      drawn = 0;
      event.update(now + t, false, night, skySettings.skyStyle);
      if (t === 1000) first = event.outfit();
      if ([1000, 3500, 7250].includes(t)) weather.push(drawn);
    }
    ctx.drawImage = draw;
    const same = duckPool.every((d, i) => Object.entries(before[i]).every(([k, v]) => d[k] === v));
    event.pause();
    const paused = event.update(now + 95000, true, night, skySettings.skyStyle);
    // Let just the foremost slot cross the lower boundary. It should
    // enter again in costume without changing its neighbours in flight.
    const d = duckPool.at(-1);
    d.animationStartedAt = now - (d.delay + d.duration + .001) * 1000;
    cancelAnimationFrame(duckRenderLoopFrame);
    drawDuckRainFrame(now);
    const fresh = DUCK_BY_FAMILY.get(d.familyKey).collection === "christmas" && d.startTop < 0;
    d.driftStart = d.driftMid = d.driftEnd = 0;
    setDuckPath(d, (innerWidth - d.size) / 2, (innerHeight - d.displayHeight) / 2, innerHeight, 30);
    restartDuckAnimation(d);
    return { same, paused, first, fresh, buildup: weather[0] > 0 && weather[0] < weather[1]
      && weather[1] < weather[2] && weather[2] > innerWidth * innerHeight / 1000,
      noOverlap: !startSuperEvent(), ice: schedule(1 / 3 - 1e-8), ordinary: schedule(1 / 3) };
  });
  assert.deepEqual(result, { same: true, paused: true, first: null, fresh: true, buildup: true, noOverlap: true,
    ice: ["rare", "epic", "rare", "rare"], ordinary: ["rare", "rare", "rare"] });
  await page.click(".theme-switch");
  await page.click("#pauseToggle");
  await page.waitForFunction(() => isRainPaused() && !duckRenderLoopFrame);
  const target = await page.evaluate(() => {
    for (const duck of [...duckPool].reverse()) {
      const v = duck.visual, x = v.left + v.size / 2, y = v.top + v.displayHeight / 2;
      if (DUCK_BY_FAMILY.get(duck.familyKey).collection === "christmas"
          && findDuckAtPoint(x, y) === duck && document.elementFromPoint(x, y) === duckRain) {
        return { x, y, id: DUCK_BY_FAMILY.get(duck.familyKey).id };
      }
    }
  });
  assert(target, "Expected a visible Christmas duck");
  await page.mouse.click(target.x, target.y);
  assert(await page.evaluate(() => foregroundDucks.size === 1));
  assert.equal(await page.evaluate(id => localStorage.getItem("cozysite.ducks." + id), target.id), preview ? null : "1");
  assert.equal(await page.evaluate(() => localStorage.getItem("cozysite.ducks.classic")), preview ? null : "1");
  await page.click("#pauseToggle");
  if (preview) await page.keyboard.press("Escape");
  const restored = await page.evaluate(preview => {
    const now = performance.now(), event = skyEvent;
    const night = nightModeToggle.checked;
    const inFlight = duckPool.map(d => d.familyKey);
    const chance = () => {
      const original = Math.random;
      try {
        return [0, .99999].map(value => {
          Math.random = () => value;
          return !!event.outfit();
        });
      } finally { Math.random = original; }
    };
    const phases = [];
    // Keep the flight clock fixed while the weather clock advances. The
    // regular render loop owns the final tick, including canvas teardown.
    const update = event.update;
    for (let t = 0; skyEvent && t <= 38000; t += 250) {
      event.update = () => update(now + t, false, night, skySettings.skyStyle);
      cancelAnimationFrame(duckRenderLoopFrame);
      drawDuckRainFrame(now);
      if ([0, 27000, 32000, 36000].includes(t)) phases.push(chance());
    }
    event.update = update;
    const finished = !hasActiveSuperEvent() && !eventPreviewActive && !document.querySelector("#winterSky");
    const retained = duckPool.every((d, i) => d.familyKey === inFlight[i])
      && [...foregroundDucks].some(d => d.preview === preview && DUCK_BY_FAMILY.get(d.familyKey).collection === "christmas");
    return { phases, finished, retained, next: createDuckMotionProfile(90).familyKey };
  }, preview);
  assert.deepEqual(restored, { phases: preview ? [[false, false]]
    : [[true, true], [true, true], [true, false], [false, false]], finished: true, retained: true, next: "duck" });
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await check(browser, false);
    await check(browser, true);
    console.log("Weihnachten, Vorschau, Schneeaufbau, neue Flüge, Pause, Sammeln, Eis-Chance und Rückkehr geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
