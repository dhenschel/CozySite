// Check the production sky logic without a browser, image decoder or GPU.
// A recording canvas distinguishes real draw calls from an unchanged frame.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "..", "clouds.js"), "utf8");
const brushes = readFileSync(join(__dirname, "..", "images", "wind.webp"));
assert.equal(brushes.toString("ascii", 12, 16), "VP8X");
const naturalWidth = brushes.readUIntLE(24, 3) + 1;
const naturalHeight = brushes.readUIntLE(27, 3) + 1;
assert.equal(naturalWidth, 224);
assert.equal(naturalHeight, 480);

let draws = 0, transforms = 0, frames = 0, plays = 0, pauses = 0, rates = 0;
const noop = () => {};
const images = [];
function element() {
  const node = {
    children: [],
    append(child) { this.children.push(child); },
    style: { setProperty: noop, set transform(value) { transforms++; } },
    animate: () => ({
      play() { plays++; }, pause() { pauses++; }, updatePlaybackRate() { rates++; },
    }),
  };
  const ctx = new Proxy({
    canvas: node,
    drawImage(image, ...args) {
      assert(image);
      assert(args.every(Number.isFinite));
      draws++;
    },
    stroke() { draws++; },
    fill() { draws++; },
    createRadialGradient: () => ({ addColorStop: noop }),
  }, { get: (target, key) => target[key] ?? noop });
  node.getContext = () => ctx;
  return node;
}

const scene = {
  document: { createElement: element },
  window: { devicePixelRatio: 2 },
  Image: class { constructor() { images.push(this); } },
  Path2D: class {},
  requestDuckFrame() { frames++; },
  versionedUrl: path => path,
  DESKTOP_LAYOUT_BREAKPOINT: 800,
  randomBetween: (a, b) => (a + b) / 2,
};
runInNewContext(source, scene);

const layer = element();
const wind = scene.createWindField(layer);
wind.configure("off", 8, "cotton");
assert.equal(images.length, 0);
assert.equal(draws, 0);
let t = 0;
const tick = (paused = true, night = false, speed = 100) =>
  wind.update(t += 16, 1920, 1080, paused, night, speed);
for (const style of ["plain", "comic", "curl", "fog"]) {
  const before = draws;
  wind.configure("fresh", 8, style);
  tick();
  assert(draws > before);
  assert(layer.children.every(c => c.width < 760 && c.height < 275));
  const still = [draws, transforms];
  tick();
  tick(false, false, 0);
  assert.deepEqual([draws, transforms], still);
  tick(false);
  assert(draws > still[0]);
}
assert.equal(images.length, 0);

wind.configure("soft", 8, "cotton");
tick();
const atlas = images.pop();
assert.equal(atlas.src, "images/wind.webp");
Object.assign(atlas, { naturalWidth, naturalHeight });
atlas.onload();
assert.equal(frames, 1);
const before = draws;
tick();
assert.equal(draws - before, 24 * 8);
assert(layer.children.every(c => c.width <= 520 && c.height <= 240));
tick();
assert.equal(draws - before, 24 * 8);
tick(true, true);
assert.equal(draws - before, 48 * 8);
wind.configure("fresh", 2, "breeze");
tick();
assert(layer.children.slice(2).every(c => c.hidden && c.width * c.height === 1));
assert(layer.children[0].width > 520);
wind.configure("off", 8, "fibers");
assert(layer.children.every(c => c.hidden && c.width * c.height === 1));
wind.configure("soft", 8, "fibers");
tick();
assert(layer.children.every(c => !c.hidden && c.width > 1));
assert.equal(images.length, 0);

// Under pressure the software path paints soft gusts in the rain buffer.
// A paused buffer still needs them after a clear. Restoring detail or
// selecting fine vector lines must restore their independent surfaces.
const canvasWind = element().getContext("2d");
const merge = () => wind.update(t += 16, 390, 844, true, true, 100, canvasWind, .75);
const originalDraws = draws;
merge();
assert(layer.children.every(c => c.hidden && c.width * c.height === 1));
const afterMerge = draws;
assert(afterMerge > originalDraws);
merge();
assert.equal(draws - afterMerge, afterMerge - originalDraws);
tick();
assert(layer.children.every(c => !c.hidden && c.width > 1));
wind.configure("fresh", 2, "plain");
merge();
assert(layer.children.slice(0, 2).every(c => !c.hidden && c.width > 1));

// An unavailable atlas must still animate and must wake a paused display.
const offline = scene.createWindField(element());
offline.configure("soft", 1, "fibers");
images.pop().onerror();
const checkpoint = draws;
offline.update(1, 390, 844, true, true, 0);
assert.equal(draws - checkpoint, 24);
assert.equal(frames, 2);

const cirrus = scene.createCirrusField(element());
cirrus(55, 20, false);
cirrus(80, 20, false);
assert.deepEqual([plays, pauses, rates], [8, 8, 8]);
cirrus(80, 50, false);
assert.deepEqual([plays, pauses, rates], [8, 8, 16]);
cirrus(80, 50, true);
cirrus(0, 50, true);
assert.equal(pauses, 16);

const released = new Set();
const clouds = scene.createCloudField(image => released.add(image));
const cotton = images.pop();
assert.equal(cotton.onload, scene.requestDuckFrame);
assert.equal(cotton.onerror, scene.requestDuckFrame);
const settings = {
  skyStyle: "plain", cloudSpeed: 0, cloudCount: 6, cloudSize: 300,
  cloudSizeVariance: 85, cloudShapeVariance: 100,
};
const sky = (count, night = false) => clouds.update(t += 16, 1366, 768, count, night, false, settings);
const still = sky(1000);
const first = { ...still[0] };
assert.equal(still.length, 24);
assert.deepEqual({ ...sky(1000)[0] }, first);
assert(sky(3).every(slice => slice.before === 1 || slice.before === 2));
settings.cloudSize /= 2;
assert.equal(sky(3)[0].width, first.width / 2);
assert.equal(released.size, 0);
assert.notEqual(sky(3, true)[0].asset, first.asset);
assert.equal(released.size, 7);
assert(released.has(first.asset.image));
settings.skyStyle = "comic";
settings.cloudCount = 3;
const fewer = sky(3);
assert.equal(fewer.length, 12);
assert(still.filter(slice => !fewer.includes(slice)).every(slice => !slice.asset));
assert.equal(released.size, 14);
settings.cloudSpeed = 100;
const x = sky(3)[0].x;
assert.notEqual(sky(3)[0].x, x);
// Disable shape changes to isolate storm travel from the moving cloud edges.
settings.cloudShapeVariance = 0;
const drift = (factor, paused = false) => clouds.update(t += 16, 1366, 768, 3, false, paused, settings, factor)[0].x;
const start = drift(1);
const normal = drift(1);
const storm = drift(3);
assert(normal > start && Math.abs(storm - normal - 3 * (normal - start)) < 1e-8);
assert.equal(drift(3, true), storm);
assert.equal(drift(3), storm);
settings.cloudSpeed = 0;
assert.equal(drift(3), storm);
settings.cloudShapeVariance = 100;
settings.skyStyle = "cotton";
assert.equal(sky(3).length, 0);
cotton.complete = true;
cotton.onerror();
assert.equal(sky(3).length, 12);

released.clear();
const stars = scene.createStarField(image => released.add(image));
Object.assign(settings, { starCount: 20, starSize: 5, starSizeVariance: 35 });
function sample(paused) {
  const result = [];
  stars(t += 16, 390, 844, paused, (_, ...args) => result.push(args), settings);
  return result;
}
const night = sample(true);
assert.equal(night.length, 20);
assert.deepEqual(sample(true), night);
assert.deepEqual(sample(false), night);
assert.notDeepEqual(sample(false), night);
assert.equal(released.size, 0);
settings.skyStyle = "plain";
sample(true);
assert.equal(released.size, 2);

// Two identical banks. Only one encounters a gust. Every lobe must keep
// the same natural growth, height and position relative to its neighbours.
runInNewContext("Math.random = () => .27", scene);
const calm = scene.createCloudField(), windy = scene.createCloudField();
for (const atlas of images.splice(-2)) Object.assign(atlas, { complete: true, naturalWidth: 1024 });
const banks = { ...settings, skyStyle: "cotton", cloudCount: 4, cloudSpeed: 100 };
let previousLead = 0;
for (const factor of [1, 1.5, 2.4, 3.2, 3.2, 2, 1, 1]) {
  const a = calm.update(t += 100, 1366, 768, 30, false, false, banks);
  const b = windy.update(t, 1366, 768, 30, false, false, banks, factor);
  assert.equal(b.length, 16);
  let lead;
  for (let i = 0; i < b.length; i++) {
    assert.equal(b[i].y, a[i].y);
    assert.equal(b[i].width, a[i].width);
    assert.equal(b[i].height, a[i].height);
    if (i % 4 === 0) lead = b[i].x - a[i].x;
    assert(Math.abs(b[i].x - a[i].x - lead) < 1e-8);
  }
  // When the gust subsides, the bank keeps its lead instead of snapping back.
  if (factor > 1) assert(lead > previousLead);
  else assert(Math.abs(lead - previousLead) < 1e-8);
  previousLead = lead;
}

// Force all banks to wrap into the narrowest possible new shape. A front
// bank must not shrink to the size of a distant one or change depth slots.
const depthScale = i => .4 + 1.35 * (i / 14) ** 1.35;
const layered = scene.createCloudField(null, depthScale);
Object.assign(images.pop(), { complete: true, naturalWidth: 1024 });
const highSky = { ...banks, cloudCount: 16, cloudSize: 300, cloudSizeVariance: 85 };
const frame = (factor, size = 108, paused = false) =>
  layered.update(t += 100, 1880, 920, 15, false, paused, highSky, factor, size);
runInNewContext("Math.random = () => 0", scene);
scene.randomBetween = min => min;
const slots = frame(1).map(p => p.before);
const wrapped = frame(1300);
assert.deepEqual(wrapped.map(p => p.before), slots);
assert(wrapped.every((p, i) => !i || p.before >= wrapped[i - 1].before));
const near = wrapped.filter(p => p.cloudDepth === .84);
assert.equal(near.length, 4);
assert(near[3].width > 700, "A nearby bank shrank to a distant wisp on re-entry");
assert(near.every(p => p.before <= 11 && p.before > 7), "Large foreground ducks should clear the bank");
assert(wrapped.some((p, i) => i % 4 && p.before !== wrapped[i - 1].before));
assert(frame(0, 420, true).every(p => p.before === 0), "Oversized ducks disappeared behind small clouds");
assert.deepEqual(frame(0, 108, true).map(p => p.before), slots);
highSky.cloudSize = 40;
assert(frame(0, 108, true).every(p => p.before === 0));

console.log("Sky checks passed (depth, motion, pauses, style changes, fallback and wind buffers).");

// Optional test of the actual baked volume. No pixel comparisons run on the site.
if (process.argv.includes("--art")) {
  const { cottonRows } = require("../clouds.js");
  const atlas = join(__dirname, "..", "images", "clouds.webp");
  require("sharp")(atlas).ensureAlpha().raw().toBuffer({ resolveWithObject: true }).then(({ data, info }) => {
    assert.equal(info.height, Object.values(cottonRows).reduce((a,b) => a+b));
    assert.equal(info.width, 1024);
    const levels = new Set();
    for (let y = 0; y < info.height; y++) {
      for (let x = 0, p = y * 4096 + 3; x < 512; x++, p += 4) {
        assert.equal(data[p], data[p+2048], "Night mode must not change clickability");
        if (x === 0 || x === 511) assert.equal(data[p], 0);
        levels.add(data[p]);
      }
    }
    assert.equal(levels.size, 52);
    assert(levels.has(0) && levels.has(255));
    console.log("Tag und Nacht haben dieselben 52 Transparenzstufen und freie Außenkanten.");
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
