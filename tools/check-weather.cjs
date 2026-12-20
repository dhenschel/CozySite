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
    document.getElementById("lightRaysToggle").checked,
  ]);
  const defaults = ["auto", "auto", 65, false];
  assert.deepEqual(await state(), defaults);
  assert.equal(await page.evaluate(painted, "weatherSky"), false);
  await open();
  await select("rain");
  await page.press("#weatherIntensity", "End");
  await page.check("#lightRaysToggle");
  await page.waitForFunction(() => weather.frame.rain > .2);
  await page.waitForFunction(painted, "weatherParticles");
  assert(await page.evaluate(() => !!localStorage.getItem("cozysite.weather.v1")));
  await page.reload();
  assert.deepEqual(await state(), ["rain", "rain", 100, true]);
  await open();
  await page.uncheck("#lightRaysToggle");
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

// Sample the rendered sky separately from the animated flock and rain.
// Three weather states can overlap briefly after rapid clicks.
function checkOptics() {
  const width = 640, height = 360;
  const frame = { width, height, time: 0, quality: 2, night: false, showRays: true };
  const mask = createCloudMask();
  const canvas = document.createElement("canvas");
  const render = createWeatherSky(canvas, mask);
  const ctx = canvas.getContext("2d");
  const amounts = { rain: 0, thunder: 0, storm: 0, snow: 0 };
  function beam(clouds, y = .6) {
    render(frame, clouds, amounts, true);
    const row = ctx.getImageData(0, Math.floor(canvas.height * y), canvas.width, 1).data;
    let mass = 0, moment = 0;
    for (let x = 0; x < canvas.width; x++) {
      const alpha = row[x * 4 + 3];
      moment += x * alpha;
      mass += alpha;
    }
    return { mass, center: mass ? moment / mass * width / canvas.width : 0 };
  }
  const bank = document.createElement("canvas");
  bank.width = 100;
  bank.height = 40;
  bank.getContext("2d").fillRect(0, 0, 100, 40);
  const cloud = (x, y = 80) => ({ asset: { image: bank }, x, y, width: 140, height: 45 });
  const gap = [cloud(185), cloud(357)];
  const empty = beam([]).mass + beam([cloud(320)]).mass + beam(gap, .1).mass;
  const closed = beam([...gap, cloud(270)]).mass + beam([...gap, cloud(234, 150)]).mass;
  const left = beam(gap);
  const right = beam([cloud(325), cloud(497)]);
  // Project the same sky onto a tiny opaque background, independent of
  // the implementation's backing size and alpha.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 2;
  const probe = tile.getContext("2d", { willReadFrequently: true });
  let maxStep = 0, last, changes = 0;
  for (let i = 0; i <= 60; i++) {
    frame.time = i / 60;
    amounts.thunder = .65 * Math.exp(-2.4 * frame.time);
    amounts.snow = .65 - amounts.thunder;
    render(frame, [], amounts, false);
    probe.fillStyle = "#73bfe2";
    probe.fillRect(0, 0, 2, 2);
    probe.drawImage(canvas, 0, 0, 2, 2);
    const value = probe.getImageData(0, 0, 1, 1).data[0];
    if (i && value !== last) {
      changes++;
      maxStep = Math.max(maxStep, Math.abs(value - last));
    }
    last = value;
  }
  return { maxStep, changes, left, right, empty, closed };
}

async function checkCloudStrike(page) {
  const result = await page.evaluate(async () => {
    const { createLightning } = await import("./weather-light.js?v=3");
    const canvas = document.createElement("canvas");
    const light = createLightning(canvas, createCloudMask());
    const frame = { width: 640, height: 360, style: "cotton", night: false, time: 0,
      paused: false, quality: 2, thunder: 1, bolts: true };
    // Only the left of the sprite contains actual cloud. Its centre is air.
    const image = document.createElement("canvas");
    image.width = 400;
    image.height = 100;
    image.getContext("2d").fillRect(40, 10, 112, 80);
    const cloud = { asset: { image }, width: 400, height: 100, x: 320, y: 80, before: 3, cloudDepth: .6 };
    const transparent = document.createElement("canvas");
    const clouds = [{ ...cloud, cloudDepth: .08 }, cloud,
      { ...cloud, asset: { image: transparent }, cloudDepth: .82 }];
    const random = Math.random;
    Math.random = () => .65;
    try {
      const advance = time => {
        frame.time = time;
        return light.draw(frame, clouds, 1000 * time);
      };
      advance(0);
      advance(2.5);
      const early = advance(2.535);
      const firstCore = frame.source.opacity;
      const peak = advance(2.61);
      const { image: glow, first, last, opacity, h: nearHeight } = frame.source;
      const rgba = glow.getContext("2d").getImageData(0, 0, glow.width, glow.height).data;
      let index = 3;
      for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > rgba[index]) index = i;
      const x = ((index >> 2) % glow.width) * 640 / glow.width;
      const y = Math.floor((index >> 2) / glow.width) * 360 / glow.height;
      frame.bolts = false;
      const tail = advance(2.72);
      const end = advance(3.5);
      const bright = rgba.filter((value, i) => i % 4 === 3 && value >= 55).length;
      clouds.splice(1);
      frame.bolts = true;
      advance(4);
      advance(6.5);
      advance(6.61);
      return { x, y, early, firstCore, peak, opacity, tail, end,
        correctBank: first === cloud && last === cloud && frame.source.first === clouds[0],
        brightFraction: bright / (glow.width * glow.height * (112 * 80) / (640 * 360)),
        nearHeight, farHeight: frame.source.h, farOpacity: frame.source.opacity };
    } finally { Math.random = random; }
  });
  assert(result.x >= 160 && result.x <= 272 && result.y >= 40 && result.y <= 120, "Missing cloud anchor");
  assert(result.correctBank, "Wrong bank behind transparent padding at the same duck index");
  assert(result.brightFraction > .55, "Only a small point of the source lit up");
  assert(result.nearHeight > 1.65 * result.farHeight && result.opacity > result.farOpacity,
    "The same shape should throw a longer, brighter bolt when nearby");
  assert(result.early > 0 && result.firstCore === 0 && result.opacity > .9);
  assert(result.peak > result.tail && result.tail > 0 && !result.end, "Abrupt lightning cutoff");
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
  // Even explicitly resuming animations must respect reduced-flash protection.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  assert(await page.evaluate(() => reducedMotion.matches && isRainPaused()));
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
    const optics = await page.evaluate(checkOptics);
    assert.equal(optics.empty + optics.closed, 0, "Shaft without an open gap");
    assert(optics.left.mass > 0 && optics.right.mass > 0 && optics.left.center < 260 &&
      optics.right.center - optics.left.center > 120, "Light must travel with the cloud gap");
    assert(optics.changes > 30 && optics.maxStep <= 6, "Visible steps in the sky during weather changes");
    assert.equal(await page.locator("#lightningToggle").count(), 0);
    await checkControls(page);
    await checkPausedExit(page);
    await checkVisit(page, "rain", true);
    for (const type of ["rain", "storm", "snow", "thunder"]) await checkVisit(page, type, false);
    assert(!assets.some(a => a.includes("images/events/")));
    await checkPhotos(page);
    await checkCloudStrike(page);
    await checkLightning(page);
    await checkUnavailable(page);
    assert.deepEqual(errors, []);
    console.log("Wetterwahl, Tag und Nacht, Blitzschutz, Pause, Vorschau und vier Eventfotos geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
