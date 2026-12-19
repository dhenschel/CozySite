// node tools/check-blink.cjs runs without dependencies. Add --art to check
// real master PNGs with sharp, the same dependency used by the importer.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const { detectDuckEyes } = require("./eye-detection.js");

const root = join(__dirname, "..");
const code = readFileSync(join(root, "duck-blink.js"), "utf8");
let images = 0;
const gradient = () => ({ addColorStop() {} });
const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient },
  { get: (target, key) => target[key] ?? (() => {}) });
const { blink, slow, eyes, duration, DEFAULT_BLINK_SECONDS } = runInNewContext(code +
  "\n({ blink: createDuckBlinks(), slow: createDuckBlinks(20), eyes: DUCK_EYES, duration: duckBlinkDuration, DEFAULT_BLINK_SECONDS })", {
  document: { createElement() { images++; return { getContext: () => ctx }; } },
});
const calls = [];
const draw = (...args) => calls.push(args);
for (const phase of [-1, 0, 1, 2, NaN]) blink(draw, eyes.duck, phase, 0, 0, 950, 0);
blink(draw, null, .4, 0, 0, 950, 0);
assert.equal(images, 0);
assert.equal(calls.length, 0);
for (const pair of Object.values(eyes)) {
  for (let i = 1; i < 100; i++) {
    calls.length = 0;
    blink(draw, pair, i / 100, 475, 475, 950, Math.PI / 2, .22);
    if (!calls.length) continue;
    assert.equal(calls.length, 2);
    assert.equal(calls[0][0], calls[1][0]);
    for (const [j, [asset, x, y, w, h, angle, opacity, haze]] of calls.entries()) {
      assert(asset.image.width <= 96);
      assert(Math.abs(x - (950 - pair[j][1] * 950)) < 1e-6);
      assert(Math.abs(y - pair[j][0] * 950) < 1e-6);
      assert(w === h && w > pair[j][2] * 950 && w < pair[j][2] * 1900);
      assert.deepEqual([angle, opacity, haze], [Math.PI / 2, 1, .22]);
    }
  }
}
assert.equal(images, 5);
assert.deepEqual([duration(), duration("double"), duration("wink")], [190, 450, 310]);
function positions(render, style, phase, right = false) {
  calls.length = 0;
  render(draw, eyes.duck, phase, 475, 475, 950, 0, .22, style, right);
  return calls.map(call => Math.round(call[1]));
}
for (const render of [blink, slow]) {
  for (const style of [undefined, "double", "wink"]) {
    assert.deepEqual(positions(render, style, 0), []);
    assert.deepEqual(positions(render, style, 1), []);
  }
  assert.deepEqual(positions(render, "double", .14), [319, 629]);
  assert.deepEqual(positions(render, "double", .45), []);
  assert.deepEqual(positions(render, "double", .72), [319, 629]);
  assert.deepEqual(positions(render, "wink", .5), [319]);
  assert.deepEqual(positions(render, "wink", .5, true), [629]);
}
for (let i = 1; i < 200; i++) slow(draw, eyes.duck, i / 200, 475, 475, 950, 0);

// Drive the real rain scheduler with a synthetic catalogue and controlled
// time. A complete double blink is one event, and a wink alternates only
// between events, never between two frames of the same event.
const script = readFileSync(join(root, "script.js"), "utf8");
const drawBlink = script.match(/function drawBlink\([\s\S]*?\n\}/)[0];
const entry = { eyes: eyes.duck, blinkSeconds: 2, blinkStyle: "wink" };
const rain = {
  DUCK_BY_FAMILY: new Map([["demo", entry]]), duckBlinkDuration: duration, blink, drawLid: draw, DEFAULT_BLINK_SECONDS,
  duckDevicePixelRatio: 1, blinkClock: 0, randomBetween: () => 1, Math: { random: () => .5 },
};
const paint = runInNewContext(drawBlink + "\ndrawBlink", rain);
const duck = { familyKey: "demo", nextBlink: -1, winkRight: false, asset: { image: {} } };
function at(time, size = 950) {
  rain.blinkClock = time;
  calls.length = 0;
  paint(duck, 475, 475, size, 0, 0);
  return calls.map(call => Math.round(call[1]));
}
assert.deepEqual(at(0, 60), []);
assert.equal(duck.nextBlink, -1);
assert.deepEqual(at(0), []);
assert.equal(duck.nextBlink, 1000);
assert.deepEqual(at(1100), [629]);
assert.deepEqual(at(1180), [629]);
assert.deepEqual(at(1310), []);
assert.deepEqual(at(3430), [319]);
assert.deepEqual(at(3620), []);
entry.blinkStyle = "double";
assert.deepEqual(at(5680), [319, 629]);
assert.deepEqual(at(5820), []);
assert.deepEqual(at(5950), [319, 629]);
assert.deepEqual(at(6070), []);
assert.equal(duck.nextBlink, 8070);
// The first blink is staggered, subsequent waits centre on eight seconds.
delete entry.blinkSeconds;
delete entry.blinkStyle;
duck.nextBlink = -1;
assert.deepEqual(at(0), []);
assert.equal(duck.nextBlink, 4000);
assert.deepEqual(at(4100), [319, 629]);
assert.deepEqual(at(4190), []);
assert.equal(duck.nextBlink, 12190);
assert.equal(images, 5 + 20);

function face(xs, tone = 252) {
  const width = 300;
  const data = new Uint8ClampedArray(width * width * 4).fill(tone);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data[i + 3] = 255;
      if (xs.some(cx => (x - cx) ** 2 + (y - 100) ** 2 < 13 ** 2)) data.fill(0, i, i + 3);
    }
  }
  return { width, height: width, data };
}
assert.equal(detectDuckEyes(face([100, 200])).length, 2);
for (const img of [face([]), face([100]), face([100, 150, 200]), face([100, 200], 140), {}]) {
  assert.equal(detectDuckEyes(img), null);
}
console.log("Blinzeln, Doppelblinzeln, Zwinkern, Drehung, gemeinsame Masken und unsichere Motive geprüft.");

async function checkArt() {
  const sharp = require("sharp");
  const families = [...Object.keys(eyes), "real_duck", "glasses_duck", "squint_duck"];
  for (const key of families) {
    const file = join(root, "images/ducks/non_glowing_version", key + ".png");
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const detected = detectDuckEyes({ data, width: info.width, height: info.height });
    assert.deepEqual(detected, eyes[key] ? JSON.parse(JSON.stringify(eyes[key])) : null, key);
  }
  console.log(families.length, "Originalbilder geprüft.");
}
if (process.argv.includes("--art")) checkArt().catch(error => { console.error(error); process.exitCode = 1; });
