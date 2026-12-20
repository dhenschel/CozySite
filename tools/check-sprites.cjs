// Exercise the real Canvas 2D cache with counted draws instead of allocating
// thousands of pixel buffers. This is a cache test, not a frame-rate benchmark.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "..", "script.js"), "utf8");
let paints = 0;
const body = {};
function glow() {
  return {
    sourceWidth: 1229, sourceHeight: 1229,
    image: { body, paintSprite(context, width) {
      assert.equal(context.canvas.width, width);
      paints++;
    } },
  };
}
const scene = {
  duckPool: [], duckDevicePixelRatio: 1, rainRenderer: null,
  nightModeToggle: { checked: false }, DAY_HAZE: [1, 2, 3], NIGHT_HAZE: [4, 5, 6],
  document: { createElement: () => ({
    getContext() {
      return {
        canvas: this,
        drawImage(image) {
          if (image !== body) {
            assert.equal(image.width, 2);
            assert.equal(image.height, 128);
            assert.equal(this.globalCompositeOperation, "source-atop");
          }
        },
        fillRect() { this.canvas.tint = this.fillStyle; },
        createLinearGradient() { return { addColorStop() {} }; },
        clearRect() {},
      };
    },
  }) },
};
runInNewContext(source.match(/^function getDuckDisplayHeight.*?\n}/ms)[0] + "\n" +
  source.slice(source.indexOf("const duckSpriteBudget"), source.indexOf("function createCanvasDuck")) +
  "\nthis.bytes = () => duckSpriteBytes; this.limit = () => duckSpriteLimit;" +
  "\nthis.angle = duck => rotations.get(duck).angle;" +
  "\nthis.angles = () => rotationBytes; this.enable = () => {cacheRotations = true};", scene);

const cloud = { image: body, sourceWidth: 512, sourceHeight: 224 };
const overcast = scene.getDuckSprite(cloud, 460, -.1, 512);
assert.equal(overcast.width, 512);
const used = scene.bytes();
for (let step = 1; step <= 17; step++) {
  assert.equal(scene.getDuckSprite(cloud, 460, -step / 24, 512), overcast);
  assert.equal(scene.bytes(), used);
}

const asset = glow();
assert.equal(scene.getDuckSprite(asset, 900).width, 1024);
assert.equal(scene.getDuckSprite(asset, 1500).width, 1229);
const day = scene.getDuckSprite(asset, 100, .22);
scene.nightModeToggle.checked = true;
assert.notEqual(scene.getDuckSprite(asset, 100, .22).tint, day.tint);
assert.equal(scene.getDuckSprite({ image: body, sourceWidth: 950 }, 128).width, 128);
const small = { naturalWidth: 128 };
assert.equal(scene.getDuckSprite({ image: small, sourceWidth: 950 }, 100), small);
assert.equal(scene.getDuckSprite({ image: small, sourceWidth: 950 }, 220), small);

function frame() {
  scene.advanceDuckSpriteFrame();
  for (const duck of scene.duckPool) {
    scene.getDuckSprite(duck.asset, 250, duck.haze, scene.limit());
  }
}
// One thousand ducks sharing one drawing should keep full detail.
scene.duckPool = Array.from({ length: 1000 }, (_, i) => ({ asset, haze: (i % 5) * .11 }));
frame();
assert.equal(scene.limit(), 1229);
const previous = paints;
frame();
assert.equal(paints, previous);

// Change all motifs between flocks. Old copies may expire, live ones must
// survive even with extra large, high-priority sprites over the budget.
for (let i = 0; i < 4; i++) {
  scene.duckPool = Array.from({ length: 1000 }, () => ({ asset: glow(), haze: .33 }));
  frame();
  const warm = paints;
  frame();
  assert.equal(paints, warm);
  assert(scene.bytes() <= 32 * 1024 * 1024);
}
const large = Array.from({ length: 6 }, glow);
for (const item of large) scene.getDuckSprite(item, 1229);
const warm = paints;
for (let i = 0; i < 3; i++) {
  frame();
  for (const item of large) scene.getDuckSprite(item, 1229);
}
assert.equal(paints, warm);
frame();
frame();
assert(scene.bytes() <= 32 * 1024 * 1024);
// The slowest software path builds only a few rotated images per frame.
// Tiny angle changes reuse the pixels. A new picture or larger turn cannot.
let turns = 0;
const noop = () => {};
scene.document.createElement = () => ({
  getContext() { return {canvas: this, resetTransform: noop, clearRect: noop, setTransform: noop, drawImage() { turns++; }}; },
});
scene.duckContext = {
  resetTransform: noop,
  drawImage(canvas, x, y) { assert(canvas.width > 0 && Number.isInteger(x) && Number.isInteger(y)); },
};
scene.duckDevicePixelRatio = .5;
scene.enable();
scene.advanceDuckSpriteFrame();
const rotate = (duck, angle = 0) => scene.drawCachedRotation(duck, duck.asset.image, 13.2, 45.7, 100, angle);
const first = scene.duckPool[0];
assert(rotate(first));
assert(rotate(first, .005));
assert.equal(turns, 1);
assert(rotate(first, .01));
assert.equal(turns, 2);
first.asset = glow();
assert(rotate(first, .01));
assert.equal(turns, 3);
assert(!rotate(first, .35));
assert(!rotate(first, 0));
assert.equal(turns, 3);
// The prepared angle can lead by a fraction of a pixel. Every sample
// must be within the same bound, including the instant rotation reverses.
for (const light of [0, 1, 2]) {
  const duck = { asset:glow() };
  duck.asset.image.light = light;
  const start = turns;
  for (let i = 0; i <= 400; i++) {
    const angle = .001 * (i < 200 ? i : 400 - i);
    assert(rotate(duck, angle));
    const radius = light ? 56 : 100 * Math.SQRT1_2;
    assert(Math.abs(angle - scene.angle(duck)) * radius < .5);
  }
  assert(turns - start < 38, "Slow rotations should reuse both sides of the cached angle");
}
for (let i = 0; i < 16; i++) {
  scene.advanceDuckSpriteFrame();
  const successful = scene.duckPool.filter(duck => rotate(duck));
  assert(successful.length <= 1 + (i + 1) * 48);
  assert(scene.angles() <= 20 * 1024 * 1024);
}
assert(scene.angles() > 19 * 1024 * 1024);
scene.duckDevicePixelRatio = 1;
scene.advanceDuckSpriteFrame();
assert.equal(scene.angles(), 0);
scene.document.createElement = () => ({ getContext: () => null });
assert.equal(scene.getDuckSprite(glow(), 256), body);
console.log("Canvas 2D cache reuses live sprites, prunes stale copies and handles generated glow.");
