// Compare the same duck released at different heights, without a browser.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "..", "script.js"), "utf8");
const scene = {
  state: { size: 82, rotation: 17, rotationVariance: 0 },
  duckCanvasHeight: 900, duckPool: [{}, {}], duckIdCounter: 0,
  duckDepthToggle: { checked: true }, foregroundDucks: new Set(),
  DISTANT_SCALE: .4, FRONT_SCALE: 1.75, DRAG_SCALE: 2,
  performance: { now: () => 1000 },
  document: {}, game: {}, album: {}, root: { classList: { contains: () => false } },
  duckContext: null,
};
// Load top-level function declarations without bootstrapping the page.
runInNewContext(source.match(/^function .*?\n}/gms).join("\n"), scene);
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
