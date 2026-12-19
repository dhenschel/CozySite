// Deterministic stress checks for asynchronous image arrivals and sprite reuse.
// No DOM, network access or optional dependencies are needed.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const code = readFileSync(join(__dirname, "..", "duck-art.js"), "utf8");
const reads = [], pending = [];
let now = 0;
class FakeImage {
  set src(url) {
    if (url.includes("unavailable_duck")) throw Error("Decoder unavailable");
    this.url = url; reads.push(url); pending.push(this);
  }
  async decode() {}
}
const createStore = runInNewContext(code + "\ncreateDuckArtStore", {
  versionedUrl: url => url, performance: { now: () => now }, Image: FakeImage,
  document: { createElement: () => ({ getContext: () => ({drawImage() {}}) }) },
});
const dropped = [];
const store = createStore(() => {}, image => dropped.push(image), (image, level, family, color) => ({image, level, family, color}));
const art = Array.from({length: 1000}, (_, i) => store.create("d" + i + "_duck"));
const half = store.glow(art[0], 1), full = store.glow(art[0], 2);

async function finish(fail = false) {
  const img = pending.shift();
  if (fail) img.onerror();
  else {
    img.naturalWidth = img.naturalHeight = Number(img.url.split("/")[3]) || 950;
    await img.onload();
  }
  await new Promise(resolve => setImmediate(resolve));
}
async function drain() {
  let n = 0;
  while (pending.length) {
    assert(pending.length <= 4 && n++ < 1100);
    await finish();
  }
}
function frame(count, pixels = 450, held) {
  store.begin();
  for (let i = 0; i < count; i++) store.need(art[i], pixels, i === held);
  store.end(now += 16);
}

// Synthetic 96px sheets. One atlas covers 16 families, not the whole catalogue.
async function sheetTests() {
  const keys = Array.from({length:16}, (_,i) => "tile" + i + "_duck");
  const calls = [];
  class Source extends FakeImage {
    set src(url) {
      this.url = url;
      calls.push(url);
      this.naturalHeight = this.naturalWidth = url.includes("/sheets/") ? 384 : Number(url.split("/")[3]);
      queueMicrotask(() => this.onload());
    }
  }
  async function check(n, options = {}) {
    calls.length = 0;
    const context = {
      DUCK_SHEETS:[{key:"f00dcafe1357ab02",families:keys}],
      versionedUrl:url => url, performance:{now:() => now}, Image:Source,
      createImageBitmap:async (img, x, y, w, h, settings) => {
        if (typeof x !== "number") return img;
        if (options.fail && x === 192) throw Error("Crop rejected");
        assert.equal(w,96);
        assert.equal(h,96);
        assert.equal(settings.premultiplyAlpha, "premultiply");
        return {width:w, height:h, index:(y / 96) * 4 + x / 96};
      },
    };
    if (options.legacy) delete context.createImageBitmap;
    const create = runInNewContext(code + "\ncreateDuckArtStore",context);
    const group = create(() => {}, () => {}, () => {});
    const ducks = Array.from({length:256}, (_,i) => group.create(i < n ? keys[i] : "extra" + i + "_duck"));
    group.begin();
    for (const [i, body] of ducks.entries()) group.need(body, 415, options.held && i === 0);
    group.end(now);
    const pending = ducks.map(b => b.loadPromise);
    if (options.cancel) {
      group.begin();
      group.end(now, true);
    }
    await Promise.all(pending);
    assert.equal(group.stats().active + group.stats().queued, 0);
    if (options.cancel) {
      assert.equal(group.stats().loaded, 0, "In-flight requests outlived their paused preview");
      assert(calls.length <= 4);
      return;
    }
    const packed = !options.legacy && n - (options.held ? 1 : 0) >= 12;
    assert.equal(calls.filter(s => s.includes("/sheets/")).length, Number(packed));
    assert.equal(group.stats().loaded, 256);
    for (const [i, body] of ducks.entries()) {
      if (options.held && i === 0) assert.equal(body.size,512);
      else {
        assert.equal(body.size,96);
        if (packed && i < n && (!options.fail || i < 2)) assert.equal(body.image.index,i);
        else assert(body.image.url.endsWith(body.family + ".webp"));
      }
    }
  }
  await check(11);
  await check(12);
  await check(16,{legacy:true});
  await check(16,{cancel:true});
  await check(16,{fail:true});
  await check(16,{held:true});
  await check(12,{held:true});
}

async function run() {
  await sheetTests();
  assert.equal(reads.length, 0);
  frame(1000);
  assert.equal(pending.length, 4);
  assert.equal(store.stats().queued, 996);
  frame(1000, 450, 700);
  await finish();
  assert.match(reads.at(-1), /512\/d700_duck/);
  frame(1, 100);
  await drain();
  assert.equal(reads.length, 6, "Only upgrade the remaining duck after leaving a dense preview");
  assert.match(reads.at(-1), /128\/d0_duck/);
  assert(half.image && full.image && full.image.image === art[0].image);
  const old = full.image;
  store.setColor("#ff55dd");
  assert.equal(full.image, old, "A new colour can reuse cached canvases");
  assert.equal(full.image.color, "#ff55dd");
  assert.equal(half.image.color, full.image.color);
  assert.equal(full.image.image, old.image);
  assert.equal(reads.length, 6);
  frame(1, 370);
  assert.equal(art[0].image.naturalWidth, 128, "Keep drawing while an upgrade loads");
  await finish(true);
  frame(1, 370);
  assert.equal(pending.length, 0);
  assert.equal(art[0].image.naturalWidth, 128);
  now += 35000;
  frame(1, 370);
  await drain();
  assert.equal(art[0].image.naturalWidth, 512);
  assert.equal(full.image.image, art[0].image);
  assert(dropped.includes(old.image));

  frame(1000);
  await drain();
  assert.equal(store.stats().loaded, 1000);
  assert.equal(art.filter(a => a.size === 96).length, 998);
  for (let i = 0; i < 10; i++) { frame(1000); await drain(); }
  assert.equal(art.filter(a => a.size === 96).length, 1000);
  assert.equal(store.stats().bytes, 1000 * 96 * 96 * 4);
  const total = reads.length;
  for (let i = 0; i < 120; i++) frame(1000);
  assert.equal(reads.length, total, "Never evict visible copies to meet a soft budget");
  for (let i = 0; i < 120; i++) {
    store.begin();
    for (const body of art) store.retain(body, now);
    store.end(now += 20);
  }
  assert.equal(store.stats().loaded, 1000, "Offscreen ducks may still drift back into view");
  assert.equal(reads.length, total);
  store.begin();
  store.need(art[0], 95, false);
  store.retain(art[10], now);
  store.end(now, true);
  assert.equal(store.stats().loaded, 2, "Shrinking a paused flock must also release idle motifs");
  assert(art[10].image, "Keep temporarily offscreen motifs");
  await drain();
  store.begin(); store.end(now += 25000);
  assert.equal(store.stats().bytes, 0);
  assert.equal(art[0].image, null);
  assert.equal(full.image, null);

  const first = store.ensure(full);
  const second = store.ensure(half);
  assert.equal(pending.length, 1);
  await finish(true);
  assert.match(reads.at(-1), /non_glowing_version\/d0_duck.png/);
  await finish();
  assert.equal(await first, full);
  assert.equal(await second, half);
  assert.equal(art[0].image.width, 256);
  assert.equal(store.stats().bytes, 256 * 256 * 4);
  assert.equal(full.image.image, half.image.image);
  const missing = store.ensure(art[1]);
  await finish(true);
  await finish(true);
  assert.equal((await missing).image, null);
  frame(2, 200);
  assert.equal(pending.length, 0, "Passive render must not repeatedly request a failed asset");
  const retry = store.ensure(art[1]);
  assert.equal(pending.length, 1, "An explicit retry after a load error should work immediately");
  await finish();
  assert.equal((await retry).image.naturalWidth, 256);
  const unavailable = store.create("unavailable_duck");
  await Promise.all(Array.from({ length: 5 }, () => store.ensure(unavailable)));
  assert.equal(unavailable.image, null);
  assert.equal(store.stats().active + store.stats().queued, 0, "Decoder failure leaked an active slot");
  console.log("1.000 Motive, vier parallele Ladevorgänge, Priorität, Abbruch, Farbwechsel, Fehler und Speicherfreigabe geprüft.");
}
run().catch(error => { console.error(error); process.exitCode = 1; });
