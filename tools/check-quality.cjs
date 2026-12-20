// Deterministic cadence test. No browser timing or actual GPU is involved.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const source = readFileSync(join(__dirname, "..", "script.js"), "utf8");
const ctx = {
  window: { devicePixelRatio: 2 }, duckPool: {length: 400},
  rainRenderer: {}, state: {size: 70, sizeVariance: 14}, getGlowLevel: () => 1,
  cloudToggle: {checked: true}, resizeRainSurface: false, cacheRotations: false,
  qualityLimit: 2, sampleStart: 0, lastRainFrame: 0, stableWindows: 0,
  lastRecovery: -Infinity, retryQualityAfter: 0, sampleFrames: 0, sampleDuration: 0,
  resizeDuckCanvas() { ctx.duckDevicePixelRatio = ctx.rainResolution(390, 844); },
};
runInNewContext(["rainResolution", "measureRainCadence"].map(name =>
  source.match(new RegExp("^function " + name + ".*?\\n}", "ms"))[0]).join("\n"), ctx);
ctx.resizeDuckCanvas();
let time = 100;
function frames(n, delay) {
  while (n--) ctx.measureRainCadence(time += delay);
}
frames(62, 16.7);
frames(1, 200);
frames(62, 16.7);
assert.equal(ctx.qualityLimit, 2, "Ignore a single slow upload");
frames(55, 33.3);
const reduced = ctx.qualityLimit;
assert(reduced < 2);
frames(230, 16.67);
assert.equal(ctx.qualityLimit, reduced, "Short bursts must not raise quality");
frames(320, 16.67);
assert.equal(ctx.qualityLimit, reduced + .25, "Recover a quarter step after sustained headroom");
frames(64, 33.3);
const backedOff = ctx.qualityLimit;
assert(backedOff < reduced + .25);
frames(1400, 16.67);
assert.equal(ctx.qualityLimit, backedOff, "Back off after a failed recovery");
frames(4800, 16.67); // Up to six 0.25 steps, eight seconds apart, after the cooldown.
assert.equal(ctx.qualityLimit, 2);
ctx.rainRenderer = null;
ctx.sampleStart = 0;
ctx.resizeDuckCanvas();
assert.equal(ctx.duckDevicePixelRatio, 1, "Start a dense software flock at CSS resolution");
for (let i = 0; i < 65; i++) ctx.measureRainCadence(time += 20, true);
assert.equal(ctx.duckDevicePixelRatio, .75, "Respond to sustained misses during dense weather");
frames(200, 45);
assert.equal(ctx.duckDevicePixelRatio, .5);
assert(ctx.cacheRotations);
frames(1000, 16.67);
assert.equal(ctx.duckDevicePixelRatio, .5, "Do not switch off the fast rotation cache on a stressed device");
ctx.duckPool.length = 15;
ctx.cloudToggle.checked = false;
ctx.cacheRotations = false;
ctx.qualityLimit = 2;
ctx.resizeDuckCanvas();
frames(60, 33.3);
assert.equal(ctx.qualityLimit, 2, "Small clear scenes keep their native resolution");
for (let i = 0; i < 80; i++) ctx.measureRainCadence(time += 33.3, true);
assert(ctx.qualityLimit < 2, "Precipitation can scale back even with clouds switched off");
frames(4800, 16.67);
assert.equal(ctx.qualityLimit, 2, "Recover after the weather clears");
console.log("Burst, sustained overload, recovery, failed probe and software fallback checked.");
