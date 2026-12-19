// Exercise the real WebGL cache with a recording driver. No GPU or npm packages
// required. Counts transfers and verifies painter's order, not device frame rates.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "..", "rain-renderer.js"), "utf8");
const noop = () => {};
let staged, active, instances;
let uploads = 0, mipmaps = 0, batches = 0, failures = 0, deleted = 0;
const banks = [];
const bound = [], samplerUnits = [];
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
  bindTexture(target, texture) { bound[active] = texture; },
  deleteTexture(texture) {
    const unit = banks.findIndex(bank => bank?.texture === texture);
    assert(unit >= 0);
    banks[unit] = null;
    deleted++;
  },
  getUniformLocation: (program, name) => name,
  uniform1i(name, unit) { samplerUnits[Number(name.slice("sprites".length))] = unit; },
  activeTexture(id) { active = id - this.TEXTURE0; },
  texStorage3D(target, levels, format, width, height, count) {
    assert(!banks[active], "Texture array allocated twice");
    assert.equal(levels, 1 + Math.floor(Math.log2(width)));
    assert(count <= 256);
    banks[active] = { texture: bound[active], side: width, slots: Array(count) };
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
    batches++;
    // Resolve the texture slot only when a batch is submitted. An eviction
    // that overwrites queued instances will therefore corrupt this sequence.
    for (let i = 0; i < count; i++) {
      let layer = instances[9 * i + 5];
      for (const bank of banks) {
        if (layer < bank.slots.length) {
          assert.equal(bound[samplerUnits[banks.indexOf(bank)]], bank.texture);
          painted.push(bank.slots[layer]);
          break;
        }
        layer -= bank.slots.length;
      }
    }
  },
}, { get: (target, key) => target[key] ?? noop });
const canvas = { width: 1600, height: 900, getContext: () => gl, addEventListener: noop, removeEventListener: noop };
const create = runInNewContext(source + "\ncreateRainRenderer", {
  document: { createElement: () => ({ getContext: () => staging }) },
});
let renderer = create(canvas, () => failures++);
assert(renderer);

function frame(images, enlarged, imageSize, priority) {
  painted.length = 0;
  uploads = mipmaps = batches = 0;
  renderer.begin(1600, 900, [0, 0, 0]);
  for (const image of images) {
    const size = imageSize ? imageSize(image) : String(image).startsWith("cloud") || image === enlarged ? 410 : 92;
    renderer.draw({ image }, 50, 50, size, size, 0, 1, 0, image === priority);
  }
  renderer.end();
  assert.equal(failures, 0);
  assert.deepEqual(painted, images);
}

renderer.prepare({ image: "primer" });
renderer.prepare({ image: "primer" });
assert.equal(uploads, 1);
assert.equal(mipmaps, 0);
frame(["primer"]);
assert.equal(uploads, 0);
assert.equal(mipmaps, 1);
renderer.prepare({ image: "late" });
assert.equal(uploads, 0);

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
  assert.equal(banks.length, variants <= 12 ? 2 : 3);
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

// A one-motif change at the front must not evict other visible motifs.
const nextSet = Array.from({ length: 32 }, (_, i) => "swap" + i);
frame(nextSet);
frame(["different", ...nextSet.slice(0, -1)]);
assert.equal(uploads, 1);
assert.equal(banks.length, 3); // Retain spare capacity until idle.

// Each 96px array should appear only when a distinct image requires it.
// The active set includes 1,000 different ducks as well as seven cloud
// textures and two stars. Repeat the test in reverse painter's order.
const all = Array.from({ length: 1000 }, (_, i) => "differentDuck" + i);
for (const [motifs, arrays] of [[33, 3], [288, 3], [289, 4], [300, 4], [544, 4], [545, 5], [800, 5], [801, 6], [1000, 6]]) {
  const scene = all.slice(0, motifs);
  if (motifs === 1000) {
    for (let i = 0; i < 80; i++) scene.splice(10 * i, 0, "cloud" + i % 7);
    for (let i = 0; i < 200; i++) scene.unshift("star" + i % 2);
  }
  frame(scene);
  assert.equal(banks.length, arrays);
  assert.equal(batches, 1);
  assert(mipmaps <= arrays);
  frame(scene.reverse());
  assert.equal(uploads, 0);
  assert.equal(mipmaps, 0);
  assert.equal(batches, 1);
}
console.log("1.000 verschiedene Enten mit Wolken und Sternen in einem Zeichenaufruf ohne erneute Übertragungen.");

// The same textures serve every browser glow, including the offset shaker.
// Even 1,000 different colours/strength changes must not stage new pixels.
for (const level of [0, 1, 2, 4, 3]) {
  painted.length = 0;
  uploads = mipmaps = batches = 0;
  renderer.begin(1600, 900, [54, 80, 135], [12 * level, 130, 255]);
  for (const body of all) {
    const image = level ? { body, light: level } : body;
    renderer.draw({image}, 45, 50, 80, 80, .1);
  }
  renderer.end();
  assert.deepEqual(painted, all);
  for (let i = 0; i < all.length; i++) assert.equal(instances[9 * i + 8], level);
  assert.equal(uploads + mipmaps, 0);
  assert.equal(batches, 1);
}
renderer.release(all[10]);
frame(all);
assert.equal(uploads, 1, "Only the replaced body should be uploaded again");
frame(all);
assert.equal(uploads, 0);

// A custom sprite can need several sizes within a single frame. Paint it
// exactly once at final resolution, and again only on actual promotion.
const sizes = [];
const glow = { paintSprite(ctx, side) { sizes.push(side); ctx.drawImage(this); } };
const sample = Array.from({ length: 300 }, (_, i) => "sample" + i);
frame(sample);
sample.push(glow, glow);
frame(sample);
assert.deepEqual(sizes, [96]);
frame(sample, undefined, image => image === glow ? 175 : 64);
assert(banks[1].slots.includes(glow));
assert.deepEqual(sizes, [96, 256]);
frame(sample, glow);
assert(banks[0].slots.includes(glow));
assert.deepEqual(sizes, [96, 256, 512]);
frame(sample.reverse(), glow);
assert.equal(uploads, 0);
assert.deepEqual(sizes, [96, 256, 512]);

// More large and medium requests than high resolution slots must not cause
// uploads every frame. Reversing names does not change size requirements.
const sizeByName = name => [62, 160, 330][Number(name.slice("differentDuck".length)) % 3];
frame(all, undefined, sizeByName);
frame(all, undefined, sizeByName); // previous large sprites get a grace frame
for (let i = 0; i < 4; i++) {
  frame(all.reverse(), undefined, sizeByName);
  assert.equal(uploads, 0);
  assert.equal(mipmaps, 0);
}
assert(banks[0].slots.every(image => sizeByName(image) > 256));
assert(banks[1].slots.every(image => sizeByName(image) > 96));
const held = banks[2].slots[0];
frame(all, undefined, sizeByName, held);
assert(banks[0].slots.includes(held));
frame(all, undefined, sizeByName, held);
assert.equal(uploads, 0);

// Exceed the layer budget and instance capacity, then replace the entire
// working set. All queued draws must be submitted before overwriting a slot.
frame(Array.from({ length: 1400 }, (_, i) => "overflow" + i));
assert.equal(batches, 2);
frame(Array.from({ length: 3400 }, (_, i) => "shared" + i % 32));
assert.equal(batches, 2);
const next = Array.from({ length: 80 }, (_, i) => "new" + i);
frame(next);
frame(next);
assert.equal(uploads, 0);
assert.deepEqual(banks.map(bank => [bank.side, bank.slots.length]), [[512, 8], [256, 24], ...Array(4).fill([96, 256])]);

// Keep only images in the final array. It must not be dropped too soon,
// or require rebuilding all eight visible textures at once when trimming.
const tail = banks[5].slots.slice(-8);
assert(tail.every(Boolean));
for (let i = 0; i < 60; i++) frame(tail);
assert.equal(deleted, 0);
let moved = 0;
for (let i = 0; i < 180; i++) {
  frame(tail);
  assert(uploads <= 2);
  moved += uploads;
}
assert.equal(moved, 8);
assert.equal(deleted, 5);
assert.deepEqual(bound.slice(1), Array(5).fill(null));
assert.deepEqual(samplerUnits, Array(6).fill(0));
frame(all);
frame(all);
assert.equal(uploads, 0);
assert.deepEqual(samplerUnits, [0, 1, 2, 3, 4, 5]);
renderer.dispose();
assert.equal(deleted, 11);
renderer = create(canvas, () => failures++);
const steady = Array.from({length: 16}, (_, i) => "body" + i);
for (let i = 0; i < 36; i++) {
  frame([...steady, "lid" + i % 5]);
  if (i >= 5) assert.equal(uploads + mipmaps, 0, "Recurring lid should use an existing free slot");
}
assert.equal(banks.filter(Boolean).length, 2);
renderer.dispose();
console.log("Reihenfolge, Vergrößerung, Verdrängung und Speicherfreigabe geprüft.");

// Simulate a driver still compiling on the first frame and a driver that
// never completes. Neither may block the page with a synchronous link query.
const extension = {COMPLETION_STATUS_KHR: 999};
gl.getExtension = name => name === "KHR_parallel_shader_compile" ? extension : {};
let linked = 0, finished = false, now = 0;
gl.getProgramParameter = (program, flag) => {
  if (flag === extension.COMPLETION_STATUS_KHR) return finished;
  linked++;
  return true;
};
const deferred = runInNewContext(source + "\ncreateRainRenderer", {
  document: { createElement: () => ({ getContext: () => staging }) },
  performance: { now: () => now },
});
renderer = deferred(canvas, () => failures++, true);
assert(renderer && !renderer.ready());
assert.equal(linked, 0);
finished = true;
assert(renderer.ready() && renderer.ready());
assert.equal(linked, 1);
frame(["after-compile"]);
renderer.dispose();
finished = false;
renderer = deferred(canvas, () => failures++, true);
now += 2100;
assert(!renderer.ready() && !renderer.ready());
assert.equal(linked, 1);
assert.equal(failures, 1, "Driver timeout should switch to 2D once");
console.log("Asynchroner Grafikstart und Rückfall auf Canvas 2D bei Zeitüberschreitung geprüft.");
