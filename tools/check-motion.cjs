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
  assert(!scene.advanceDuckThrow(duck, 1800) && duck.visual.top < -duck.size);
  assert(!scene.advanceDuckThrow(duck, 2400), "Recycled a returning duck");
  assert(duck.visual.left > -duck.size && duck.visual.left < scene.duckCanvasWidth);
}
// The same throw must cross its release height at the same speed on the
// way back, regardless of the rain speed or whether the apex was visible.
const gravity = 3.65 * scene.duckCanvasHeight;
const topAt = time => scene.getDuckVisualState(duck, time).top;
for (const speed of [900, 2400]) {
  for (const duration of [.6, 14]) {
    launch(0, -speed, duration);
    const start = topAt(1000);
    const apex = 1000 + 1000 * speed / gravity;
    const crossing = 1000 + 2000 * speed / gravity;
    assert(!scene.advanceDuckThrow(duck, apex));
    const high = topAt(apex);
    assert(topAt(apex - 50) > high && topAt(apex + 50) > high);
    assert(!scene.advanceDuckThrow(duck, crossing));
    close(topAt(crossing), start);
    close((topAt(crossing + 50) - topAt(crossing - 50)) / .1, speed);
    assert(topAt(crossing + 100) - start > start - topAt(crossing - 100));
    assert(!scene.advanceDuckThrow(duck, crossing + 150) && duck.throwMotion);
    assert(scene.advanceDuckThrow(duck, crossing + 500), "Did not exit below the screen");
  }
}
spawn();
assert.equal(duck.throwMotion, null);
console.log("Release speed, reversal, side exits, continuous acceleration and throw reset passed.");
