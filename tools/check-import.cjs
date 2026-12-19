// Exercise a local import in a new scratch project, never the main catalogue.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const sharp = require("sharp");
const { addDuck, openSource, readInput } = require("./ducks.cjs");
const source = require("./duck-source.js");
const root = path.join(__dirname, "..");

async function test(scratch) {
  const local = file => path.join(scratch, file);
  const template = path.join(root, "images/ducks/non_glowing_version/duck.png");
  const original = await fs.readFile(template);
  for (const name of ["catalog.js", "index.html"]) await fs.copyFile(path.join(root, name), local(name));
  const read = async () => runInNewContext(await fs.readFile(local("catalog.js"), "utf8") + "\nDUCK_CATALOG");
  const before = await read();
  const options = { de: "Tänzerin $& <3", en: "Dancer", es: "Bailarina", fr: "Danseuse",
    family: "tanzprobe_duck", id: "tanz-probe", rarity: "rare" };
  const draft = await addDuck(template, options, scratch);
  assert.deepEqual((await fs.readdir(scratch)).sort(), ["catalog.js", "index.html"]);
  assert.equal(draft.entry.eyes.length, 2);
  assert(!Object.hasOwn(draft.entry, "blinkStyle"));
  assert.equal((await readInput(template, { ...options, "blink-style": "double" })).entry.blinkStyle, "double");
  await assert.rejects(readInput(template, { ...options, "blink-style": "wink", still: true }), /beide Augen/);
  assert.equal(draft.files.length, 1 + source.tiers.length);
  const pack = local("test.cozyduck");
  const entry = { ...draft.entry, blinkSeconds: 4.5, blinkStyle: "wink" };
  for (const blinkStyle of [null, 1, false, "normal", "Wink", "wink ", ["wink"], {}]) {
    assert.throws(() => source.validate({ ...entry, blinkStyle }), /Augenanimation/);
  }
  await fs.writeFile(pack, JSON.stringify({format: source.format, entry: { ...entry, blinkStyle: "bad" }, png: "AAAA"}));
  await assert.rejects(addDuck(pack, {write: true}, scratch), /Augenanimation/);
  await fs.writeFile(pack, JSON.stringify({format: source.format, entry, png: draft.files[0].data.toString("base64")}));
  const lock = local(".duck-import.lock");
  await fs.writeFile(lock, "parallel");
  await assert.rejects(addDuck(pack, {write: true}, scratch), /läuft bereits/);
  assert.equal(await fs.readFile(lock, "utf8"), "parallel");
  await fs.unlink(lock);
  const reserved = local("catalog.js.duck-import");
  await fs.writeFile(reserved, "occupied");
  await assert.rejects(addDuck(pack, {write: true}, scratch), {code: "EEXIST"});
  assert.equal(await fs.readFile(reserved, "utf8"), "occupied");
  await fs.unlink(reserved);
  assert.deepEqual((await fs.readdir(scratch)).sort(), ["catalog.js", "index.html", "test.cozyduck"]);
  const saved = await addDuck(pack, {write: true}, scratch);
  const after = await read();
  assert.equal(JSON.stringify(before), JSON.stringify(after.slice(0, -1)));
  assert.equal(JSON.stringify(after.at(-1)), JSON.stringify(entry));
  assert.equal(saved.entry.names.de, options.de);
  assert.match(await fs.readFile(local("index.html"), "utf8"), /catalog\.js\?v=duck-\d+/);
  const sizes = [950, ...source.tiers];
  for (const file of saved.files) {
    const meta = await sharp(await fs.readFile(local(file.name))).metadata();
    assert.equal(meta.width, sizes.shift());
    assert.equal(meta.width, meta.height);
    assert(meta.hasAlpha);
  }
  await assert.rejects(addDuck(pack, {write: true}, scratch), /Sammel-ID/);
  await assert.rejects(addDuck(template, {...options, id: "different"}, scratch), /Bildname/);
  assert.equal(JSON.stringify(await read()), JSON.stringify(after));
  assert.throws(() => source.validate({...entry, family: "../fremd_duck"}));
  assert.throws(() => source.validate({...entry, eyes: [[0,0,.2],[.5,.4,.1]]}));
  assert.throws(() => source.validate({...entry, rarity: "event"}));
  const opaque = await sharp({create: {width: 64, height: 64, channels: 3, background: "#ffffff"}}).png().toBuffer();
  await assert.rejects(openSource(opaque, true), /transparent/);
  const animated = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAIAAAACAAAAAAAAAAAAAEAAgAA/F3r2gAAABZJREFUeJxjYCAG/Gdg+I8NDy0F+AAA/gRHuS4Vdc0AAAAaZmNUTAAAAAEAAAAIAAAACAAAAAAAAAAAAAEAAgAAZy4BDgAAABhmZEFUAAAAAnicY2AgDvz/jx0PLQW4AQC2TEe5ll0PnQAAAABJRU5ErkJggg==", "base64");
  await assert.rejects(openSource(animated, true), /ohne Animation/);
  const padded = await sharp(original).resize(512).extend({left: 215, top: 100, bottom: 60, right: 0,
    background: {r: 0, g: 0, b: 0, alpha: 0}}).png().toBuffer();
  const { place } = await openSource(padded, true);
  assert(place.reframe);
  assert.equal(Math.max(place.dw, place.dh), 916);
  assert(Math.abs(place.dw / place.dh - place.width / place.height) < .003);
  console.log("Vorschau, PNG, Augen, .cozyduck, Größen, Zuschnitt, bestehende IDs und Schutz vor Überschreiben geprüft.");
}

(async () => {
  const parent = await fs.realpath(os.tmpdir());
  const project = await fs.mkdtemp(path.join(parent, "cozysite-import-"));
  try { await test(project); }
  finally {
    if (path.dirname(project) === parent && /^cozysite-import-[a-zA-Z0-9]{6}$/.test(path.basename(project)) &&
        await fs.realpath(project) === project) await fs.rm(project, { recursive: true, maxRetries: 3 });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
