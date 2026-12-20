// node tools/check-weather.cjs 8186
// Use a disposable Chrome profile for settings, event draws and album photos.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8186) + "/";

function painted(id) {
  const layer = document.getElementById(id);
  if (!layer?.width || !layer.height || !layer.getClientRects().length) return false;
  // Sample a thumbnail. A visible but empty overlay should fail this check.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(layer, 0, 0, 96, 96);
  return ctx.getImageData(0, 0, 96, 96).data.some((n, i) => i % 4 === 3 && n > 0);
}

async function checkControls(page) {
  const open = async () => {
    await page.click("#panelToggle");
    await page.click('[aria-controls="weatherSettings"]');
  };
  const select = mode => page.check('[name="weatherMode"][value="' + mode + '"]');
  const state = () => page.evaluate(() => [
    weather.mode, document.querySelector("[name=weatherMode]:checked").value,
    document.getElementById("weatherIntensity").valueAsNumber,
    document.getElementById("lightningToggle").checked, document.getElementById("lightRaysToggle").checked,
  ]);
  const defaults = ["auto", "auto", 65, true, true];
  assert.deepEqual(await state(), defaults);
  await page.waitForFunction(painted, "weatherSky");
  await open();
  await select("rain");
  await page.press("#weatherIntensity", "End");
  await page.uncheck("#lightningToggle");
  await page.uncheck("#lightRaysToggle");
  await page.waitForFunction(() => weather.frame.rain > .2);
  await page.waitForFunction(painted, "weatherParticles");
  assert(await page.evaluate(() => !!localStorage.getItem("cozysite.weather.v1")));
  await page.reload();
  assert.deepEqual(await state(), ["rain", "rain", 100, false, false]);
  await open();
  await page.waitForFunction(() => weather.frame.rain > .2);
  const pausedAt = await page.evaluate(() => { setRainPaused(true); return weather.frame.time; });
  await select("clear");
  await page.waitForFunction(() => !weather.frame.rain && !weather.frame.wind);
  assert.equal(await page.evaluate(() => weather.frame.time), pausedAt);
  assert.equal(await page.evaluate(painted, "weatherParticles"), false);
  assert.equal(await page.evaluate(painted, "weatherSky"), false);
  await page.evaluate(() => { setNightMode(true); setRainPaused(false); });
  await select("snow");
  await page.waitForFunction(() => weather.frame.snow > .2);
  await page.waitForFunction(painted, "weatherParticles");
  await select("storm");
  await page.waitForFunction(() => weather.frame.storm > .2 && weather.frame.wind > .2);
  await page.click('[type="reset"][form="duckControls"]');
  assert.deepEqual(await state(), defaults);
  await page.reload();
  assert.deepEqual(await state(), defaults);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("cozysite.events."))), []);
}

async function checkVisit(page, type, preview) {
  assert(await page.evaluate(({type, preview}) => {
    if (preview) return startSuperEvent(true, type);
    // Exercise the real random draw without depending on the exact weights.
    let roll = .005;
    while (roll < 1 && drawSuperEvent(false, roll) !== type) roll += .01;
    if (roll >= 1) return false;
    const random = Math.random;
    Math.random = () => roll;
    try { return startSuperEvent(); }
    finally { Math.random = random; }
  }, {type, preview}));
  await page.waitForFunction(() => !skyEvent || !!skyEvent.update);
  assert.equal(await page.evaluate(() => skyEvent?.type), type, "Weather visit failed to start: " + type);
  const result = await page.evaluate(type => {
    // Drive the actual visit clock. A long pause cannot replace active viewing.
    const remember = duckAlbum.rememberEvent;
    const calls = [];
    duckAlbum.rememberEvent = key => { calls.push(key); remember(key); };
    let now = performance.now();
    const tick = (frames, paused) => {
      for (let i = 0; i < frames; i++) skyEvent.update(now += 100, paused);
    };
    try {
      tick(10, false);
      tick(70, true);
      tick(13, false);
      const early = calls.length;
      tick(50, false);
      let steps = 0;
      while (steps < 600 && skyEvent.update(now += 100, false)) steps++;
      return { early, steps, calls, photo: localStorage.getItem("cozysite.events." + type) };
    } finally {
      duckAlbum.rememberEvent = remember;
      stopSkyEvent();
    }
  }, type);
  const duration = { rain: 50, thunder: 50, snow: 60, storm: 42 }[type];
  assert(Math.abs(result.steps + 71 - duration * 10) <= 3, "Only active time should count towards duration");
  delete result.steps;
  assert.deepEqual(result, { early: 0, calls: preview ? [] : [type], photo: preview ? null : "1" });
  await page.waitForFunction(() => !skyEvent && !eventPreviewActive);
}

async function checkPausedExit(page) {
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) panelToggle.click();
  });
  const menu = page.getByRole("dialog", { name: "Lokale Vorschau" });
  await menu.getByRole("button", { name: "Regen", exact: true }).click();
  await page.waitForFunction(() => weather.frame.rain > .03);
  await page.evaluate(() => setRainPaused(true));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !skyEvent && !weather.frame.rain);
  assert.equal(await page.evaluate(painted, "weatherParticles"), false);
  await page.evaluate(() => setRainPaused(false));
}

async function checkPhotos(page) {
  await page.reload();
  await page.click("#albumToggle");
  await page.click("#albumEvents");
  await page.waitForSelector(".turn-layer", { state: "detached" });
  await page.click("#albumNext");
  await page.waitForSelector(".turn-layer", { state: "detached" });
  await page.waitForFunction(() => document.querySelectorAll("#albumGrid button.found").length === 4);
  const pictures = await page.evaluate(async () => Promise.all(
    Array.from(document.querySelectorAll("#albumGrid button.found img"), async image => {
      await image.decode();
      return [new URL(image.src).pathname, image.naturalWidth, image.naturalHeight];
    })));
  assert.deepEqual(pictures, ["rain", "thunder", "snow", "storm"].map(id => ["/images/events/" + id + ".webp", 800, 640]));
  await page.click("#albumClose");
}

async function checkUnavailable(page) {
  // A low-memory device may be unable to allocate an extra canvas.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(...args) {
      return this.id.startsWith("weather") ? null : original.apply(this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await page.waitForFunction(() => weather.mode === "clear");
  await page.waitForFunction(() => weather.frame.time > .2 && duckPool.some(d => d.visual.size > 0));
}

async function checkLightning(page) {
  const peak = () => page.evaluate(() => {
    let now = performance.now(), peak = 0;
    for (let i = 0; i < 120; i++) {
      weather.advance(now += 100, false, false, 320, 220, 0);
      weather.draw(now, []);
      peak = Math.max(peak, weather.frame.flash);
    }
    return peak;
  });
  await page.evaluate(() => document.querySelector('[name="weatherMode"][value="thunder"]').click());
  await page.waitForFunction(() => weather.frame.thunder > .2);
  assert(await peak() > 0);
  await page.evaluate(() => document.getElementById("lightningToggle").click());
  assert.equal(await peak(), 0);
  await page.evaluate(() => document.getElementById("lightningToggle").click());
  // Even explicitly resuming animations must respect reduced-flash protection.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  assert(await page.evaluate(() => reducedMotion.matches && isRainPaused()));
  assert(await page.isChecked("#lightningToggle"));
  await page.evaluate(() => setRainPaused(false));
  await page.waitForFunction(() => weather.frame.thunder > .2);
  assert.equal(await peak(), 0);
  assert.equal(await page.evaluate(painted, "weatherLightning"), false);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: {width: 860, height: 640}, locale: "de-DE", reducedMotion: "no-preference" });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const assets = [];
    page.on("request", r => assets.push(new URL(r.url()).pathname));
    await page.goto(home);
    assert(!assets.some(a => /precipitation|weather-light|winter\.js|images\/events/.test(a)));
    await checkControls(page);
    await checkPausedExit(page);
    await checkVisit(page, "rain", true);
    for (const type of ["rain", "storm", "snow", "thunder"]) await checkVisit(page, type, false);
    assert(!assets.some(a => a.includes("images/events/")));
    await checkPhotos(page);
    await checkLightning(page);
    await checkUnavailable(page);
    assert.deepEqual(errors, []);
    console.log("Wetterwahl, Tag und Nacht, Blitzschutz, Pause, Vorschau und vier Eventfotos geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
