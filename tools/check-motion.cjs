// Compare the same duck released at different heights, without a browser.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "..", "script.js"), "utf8");
const weather = readFileSync(join(__dirname, "..", "weather-motion.js"), "utf8");
const scene = {
  state: { size: 82, rotation: 17, rotationVariance: 0, driftVariance: 0 },
  duckCanvasHeight: 900, duckPool: [{}, {}], duckIdCounter: 0,
  duckDepthToggle: { checked: true }, foregroundDucks: new Set(),
  DISTANT_SCALE: .4, FRONT_SCALE: 1.75, DRAG_SCALE: 2,
  performance: { now: () => 1000 },
  document: {}, game: {}, album: {}, root: { classList: { contains: () => false } },
  duckContext: null,
};
// Load top-level function declarations without bootstrapping the page.
runInNewContext(source.match(/^function .*?\n}/gms).join("\n"), scene);
runInNewContext(weather, scene);
const motion = scene.weatherMotion = scene.createWeatherMotion();
const duck = scene.createCanvasDuck();
scene.setDuckDepth(duck, scene.DISTANT_SCALE);
Object.assign(duck, { driftStart: 26, driftMid: -31.2, driftEnd: 22.1 });
const distance = scene.duckCanvasHeight + 1.5 * duck.size;
scene.setDuckPath(duck, 0, 0, distance, 14 / duck.motionScale);

function close(actual, expected) {
  assert(Math.abs(actual - expected) < 1e-8, `${actual} differs from ${expected}`);
}

function release(top) {
  scene.setDuckDragState(duck, true, 1000);
  scene.activeDuckDrag = { duck, pointerId: 1, lastX: 250, lastY: top, currentRotation: 10 };
  scene.releaseDuck(1, true);
  assert(!duck.isDragged && scene.foregroundDucks.has(duck));
  const start = scene.getDuckVisualState(duck, 1000);
  close(start.left, 250);
  close(start.top, top);
  close(start.rotation, 10);
  const { left, top: y, rotation } = scene.getDuckVisualState(duck, 1400);
  close(y - top, .4 * distance / 14 * duck.motionScale);
  return { drift: left - 250, turn: rotation - 10 };
}

const reference = release(0);
assert(reference.drift < 0 && reference.turn > 0);
for (const top of [859, 500, 100, 859, 0]) {
  const sample = release(top);
  close(sample.drift, reference.drift);
  close(sample.turn, reference.turn);
}
console.log("Repeated releases preserve position and motion at all tested heights.");

// Use a normal pool slot already in flight. No random drift or rotation,
// so the only differences between poses can come from the weather.
scene.state.rotation = 0;
const profile = {
  familyKey: "duck", asset: { sourceWidth: 950, sourceHeight: 950, hitMask: null },
  size: 82, logicalSize: 82, duration: 14, driftBase: 0,
};
function spawn() {
  scene.applyDuckMotionProfile(duck, profile);
  scene.setDuckPath(duck, 400, 200, distance, profile.duration, -1.5);
  scene.restartDuckAnimation(duck, 1000);
}
spawn();
const frame = { width: 1280, height: 900, time: 2, gust: .95, wind: 1, storm: 1 };
const still = { ...scene.getDuckVisualState(duck, 1000) };
motion.update(frame);
const swept = { ...scene.getDuckVisualState(duck, 1000) };
assert(swept.left > still.left + swept.size, "Expected the duck to follow a rightward gust");
assert.notEqual(swept.rotation, still.rotation);
const radius = profile.size / 2;
assert(scene.isDuckPointHit(duck, swept.left + radius, swept.top + radius, 1000));
assert(!scene.isDuckPointHit(duck, still.left + radius, still.top + radius, 1000));
assert.deepEqual({ ...scene.getDuckVisualState(duck, 1000) }, swept, "Picking advanced the pose");
duck.animationPausedAt = 1000;
assert(!motion.strike(duck, 2000));
assert.deepEqual({ ...scene.getDuckVisualState(duck, 2000) }, swept);
duck.animationPausedAt = 0;
duck.spawnMode = "super-sign";
assert.deepEqual({ ...scene.getDuckVisualState(duck, 1000) }, still);
assert(!motion.strike(duck, 1000));
duck.spawnMode = "normal";

// A grab is immune to gusts and lightning. Releasing it must not apply the
// current gust twice or cause a jump, even near the bottom of the screen.
Object.assign(duck, { dragLeft: 320, dragTop: 200, currentRotation: 6 });
scene.setDuckDragState(duck, true, 1000);
assert(!motion.strike(duck, 1000));
const held = scene.getDuckVisualState(duck, 1000);
assert.deepEqual([held.left, held.top, held.rotation], [320, 200, 6]);
for (const top of [0, 859, 470]) release(top);
motion.update({ ...frame, time: 2.85 });
assert.notEqual(scene.getDuckVisualState(duck, 1850).left, 250);

// A strike retimes the current fall once. Turning off weather leaves its
// speed intact, but reusing that pool slot must start a fresh normal fall.
spawn();
const contact = { ...scene.getDuckVisualState(duck, 1000) };
assert(motion.strike(duck, 1000));
assert(!motion.strike(duck, 1000));
for (const field of ["left", "top", "rotation"]) {
  close(scene.getDuckVisualState(duck, 1000)[field], contact[field]);
}
motion.update({ ...frame, time: 3.25, wind: 0, storm: 0 });
const calm = scene.getDuckVisualState(duck, 1400);
close(calm.left, still.left);
close(calm.rotation, still.rotation);
close(calm.top - still.top, .4 * distance / profile.duration * 1.65);
spawn();
close(scene.getDuckVisualState(duck, 1400).top - still.top, .4 * distance / profile.duration);
motion.update({ ...frame, time: 4 });
assert(motion.strike(duck, 1400));
console.log("Gusts, picking, dragging, pause, sign protection, lightning and pool reuse passed.");

// Drag distance alone must not trigger a throw. Direction comes from the
// final flick, even when most of the drag was in the opposite direction.
const gesture = [];
for (const [time, y] of [[0, 100], [18, 220], [38, 195], [58, 170]]) {
  scene.sampleDuckPointer(gesture, { timeStamp: time, clientX: 100, clientY: y });
}
assert(scene.duckReleaseVelocity(gesture, 58).y < -1000);
assert.equal(scene.duckReleaseVelocity(gesture, 158), null);
for (const [duration, dx] of [[8, 4], [80, 19]]) {
  const samples = [{ time: 0, x: 0, y: 0 }, { time: duration, x: dx, y: 0 }];
  assert.equal(scene.duckReleaseVelocity(samples, duration), null);
}

scene.duckCanvasWidth = 1280;
function launch(vx, vy, duration = .6) {
  spawn();
  duck.dragLeft = 640 - duck.size / 2;
  duck.dragTop = 320 - duck.displayHeight / 2;
  duck.duration = duration;
  scene.startDuckThrow(duck, { x: vx, y: vy }, 1000);
  const { left, top } = scene.getDuckVisualState(duck, 1000);
  close(left, duck.dragLeft);
  close(top, duck.dragTop);
}
for (const side of [-1, 1]) {
  launch(side * 4000, 0);
  assert(scene.advanceDuckThrow(duck, 1580), "Strong horizontal throw did not exit");
  launch(side * 1700, -3000);
  assert(!scene.advanceDuckThrow(duck, 1450) && duck.visual.top < -duck.size);
  assert(!scene.advanceDuckThrow(duck, 1850) && duck.visual.top > 0, "Recycled a returning duck");
  assert(duck.visual.left > -duck.size && duck.visual.left < scene.duckCanvasWidth);
}
const topAt = time => scene.getDuckVisualState(duck, time).top;
function checkHandoff(time, speed) {
  const pose = { ...scene.getDuckVisualState(duck, time) };
  assert(!scene.advanceDuckThrow(duck, time));
  assert.equal(duck.throwMotion, null);
  const resumed = scene.getDuckVisualState(duck, time);
  for (const field of ["left", "top", "rotation"]) close(resumed[field], pose[field]);
  close(topAt(time + 100) - pose.top, speed * .1);
}

// The path must curve through the apex even while travelling sideways.
// Compare the vertical acceleration on both sides, in CSS pixels/s².
launch(560, -900, 14);
const crest = 1000 + duck.throwMotion.rise * 1000;
const peak = topAt(crest);
const before = 2 * (topAt(crest - 1) - peak) * 1e6;
const after = 2 * (topAt(crest + 1) - peak) * 1e6;
assert(before > 1000 && Math.abs(1 - after / before) < .02);
assert(topAt(crest - 100) - peak > 10 && topAt(crest + 100) - peak > 7);
checkHandoff(1950, distance / 14);

// A vertical toss keeps its existing turn through the crest without
// introducing spin when rotation is disabled.
scene.state.rotation = 17;
launch(0, -900, 14);
const angleAt = time => scene.getDuckVisualState(duck, time).rotation;
assert(Math.abs(angleAt(crest + 100) - angleAt(crest - 100)) > 1);
checkHandoff(1900, distance / 14);
scene.state.rotation = 0;
launch(0, -900, 14);
close(angleAt(1000), angleAt(crest + 100));

// A light flick should settle to the duck's own speed, even when the
// release height is still far below it. Sampling the pose never retires it.
for (const duration of [6, 14, 70]) {
  const speed = distance / duration;
  for (const vy of [-360, -1100]) {
    launch(0, vy, duration);
    const start = topAt(1000);
    const high = topAt(1000 + duck.throwMotion.rise * 1000);
    assert(high < start - 15);
    const falling = topAt(1800);
    assert(falling > high && falling - high < .8 * speed + 40);
    if (vy === -1100) assert(falling < start - 60);
    close(topAt(1900) - falling, speed * .1);
    checkHandoff(1900, speed);
  }

  // At low speeds even a high throw must get back into view promptly.
  launch(0, -3000, duration);
  assert(!scene.advanceDuckThrow(duck, 1600) && duck.visual.top < -duck.size);
  assert(topAt(2900) + duck.displayHeight / 2 > 0);
  close(topAt(3000) - topAt(2900), speed * .1);
  checkHandoff(3000, speed);

  // Downward momentum lasts, then blends continuously to the same pace.
  launch(0, 900, duration);
  close(topAt(1200) - topAt(1000), 180);
  const mid = topAt(1550) - topAt(1450);
  assert(mid > .1 * speed && mid < 90);
  close(topAt(1900) - topAt(1800), speed * .1);
  checkHandoff(1900, speed);
}
launch(0, 3200, 14);
assert(scene.advanceDuckThrow(duck, 1250), "Fast downward throw did not clear the bottom");
spawn();
assert.equal(duck.throwMotion, null);
console.log("Release speed, side exits, rounded apex, rotation, return and late braking passed.");
