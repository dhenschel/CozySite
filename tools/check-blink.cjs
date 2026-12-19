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
const { blink, slow, eyes } = runInNewContext(code + "\n({ blink: createDuckBlinks(), slow: createDuckBlinks(20), eyes: DUCK_EYES })", {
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
for (let i = 1; i < 200; i++) slow(draw, eyes.duck, i / 200, 475, 475, 950, 0);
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
console.log("Blinzeln, Drehung, fünf gemeinsame Masken und unsichere Motive geprüft.");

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
