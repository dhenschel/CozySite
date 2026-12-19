// Exercise the real WebGL cache with a recording driver. No GPU or npm packages
// required. Counts transfers and verifies painter's order, not device frame rates.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "..", "rain-renderer.js"), "utf8");
const noop = () => {};
let staged, active, instances;
let uploads = 0, mipmaps = 0, failures = 0, deleted = 0;
const banks = [];
const painted = [];
const staging = {
  clearRect: noop,
  drawImage(image) { staged = image; },
  getImageData() { return staged; },
};
const gl = new Proxy({
  NO_ERROR: 0, TEXTURE0: 100,
  getExtension: () => ({}),
  getParameter: () => "Mock AMD",
  getProgramParameter: () => true,
  getError: () => 0,
  createTexture: () => ({}),
  deleteTexture() { deleted++; },
  activeTexture(id) { active = id - this.TEXTURE0; },
  texStorage3D(target, levels, format, width, height, count) {
    assert(!banks[active], "Texture array allocated twice");
    banks[active] = { side: width, slots: Array(count) };
  },
  texSubImage3D(target, level, x, y, z, width, height, depth, format, type, image) {
    const bank = banks[active];
    assert.equal(width, bank.side);
    assert.equal(height, bank.side);
    assert(z >= 0 && z < bank.slots.length);
    bank.slots[z] = image;
    uploads++;
  },
  generateMipmap() { mipmaps++; },
  bufferSubData(target, offset, data) { instances = data; },
  drawArraysInstanced(mode, start, vertices, count) {
    // Resolve the texture slot only when a batch is submitted. An eviction
    // that overwrites queued instances will therefore corrupt this sequence.
    for (let i = 0; i < count; i++) {
      const layer = instances[8 * i + 5];
      painted.push(layer < 16 ? banks[0].slots[layer] : banks[1].slots[layer - 16]);
    }
  },
}, { get: (target, key) => target[key] ?? noop });
const canvas = { width: 1600, height: 900, getContext: () => gl, addEventListener: noop, removeEventListener: noop };
const create = runInNewContext(source + "\ncreateRainRenderer", {
  document: { createElement: () => ({ getContext: () => staging }) },
});
const renderer = create(canvas, () => failures++);
assert(renderer);

function frame(images, enlarged) {
  painted.length = 0;
  uploads = mipmaps = 0;
  renderer.begin(1600, 900, [0, 0, 0]);
  for (const image of images) {
    const size = image.startsWith("cloud") || image === enlarged ? 410 : 92;
    renderer.draw({ image }, 50, 50, size, size, 0);
  }
  renderer.end();
  assert.equal(failures, 0);
  assert.deepEqual(painted, images);
}

for (const variants of [6, 12, 30, 60]) {
  const scene = Array.from({ length: 200 }, (_, i) => "star" + i % 2);
  for (let i = 0; i < 1000; i++) {
    if (i % 50 === 0) {
      for (let part = 0; part < 4; part++) scene.push("cloud" + (i + part) % 7);
    }
    scene.push(i % 2 ? "base" : "duck" + (i / 2) % variants);
  }
  assert.equal(new Set(scene).size, variants + 10);
  frame(scene);
  assert.equal(banks.length, variants === 6 ? 1 : 2);
  frame(scene);
  assert.equal(uploads, 0);
  assert.equal(mipmaps, 0);
  console.log(variants, "Sondermotive, 1.000 Enten bei Nacht – keine erneuten Übertragungen im zweiten Bild");
}

const small = banks[1].slots.find(image => image.startsWith("duck"));
const full = banks[0].slots.slice();
frame([...full, small], small);
assert(banks[0].slots.includes(small), "Enlarged duck did not regain a 512px layer");
assert.equal(uploads, 2);
frame([...full, small], small);
assert.equal(uploads, 0);

// Exceed both arrays, then replace the entire working set. No slot growth.
frame(Array.from({ length: 300 }, (_, i) => "overflow" + i));
const next = Array.from({ length: 80 }, (_, i) => "new" + i);
frame(next);
frame(next);
assert.equal(uploads, 0);
assert.deepEqual(banks.map(bank => [bank.side, bank.slots.length]), [[512, 16], [256, 64]]);
renderer.dispose();
assert.equal(deleted, 2);
console.log("Reihenfolge, Vergrößerung, Verdrängung und Speicherfreigabe geprüft.");
