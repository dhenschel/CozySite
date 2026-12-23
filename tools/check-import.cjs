// Exercise a local import in a new scratch project, never the main catalogue.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const { promisify } = require("node:util");
const execFile = promisify(require("node:child_process").execFile);
const sharp = require("sharp");
const { addDuck, addDucks, openSource, readInput, makeTiers } = require("./ducks.cjs");
const source = require("./duck-source.js");
const root = path.join(__dirname, "..");

async function test(scratch) {
  // Verify the actual WebP alpha after resizing. A nearly opaque body can
  // hide other ducks, but a translucent one must never become an occluder.
  for (const alpha of [253, 110]) {
    const pixels = Buffer.alloc(512 * 512 * 4, 240);
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = i % (512 * 4) < 512 ? 65 : alpha;
    const master = await sharp(pixels, { raw: { width: 512, height: 512, channels: 4 } }).png().toBuffer();
    for (const { data } of await makeTiers(master, "alpha_duck")) {
      const { data: mask, info } = await sharp(data).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
      assert.equal(mask[info.width / 2], alpha === 253 ? 255 : alpha);
      assert.equal(mask[info.width / 8], 65);
    }
  }
  const local = file => path.join(scratch, file);
  const template = path.join(root, "images/ducks/non_glowing_version/duck.png");
  const original = await fs.readFile(template);
  // Keep the single-file and conflict tests independent of the number
  // of ducks in the real collection. check-packs covers sheet boundaries.
  await fs.copyFile(path.join(root, "index.html"), local("index.html"));
  await fs.writeFile(local("catalog.js"), [
    'const DUCK_CATALOG = [{ id: "classic", family: "duck", rarity: "common" },',
    "  // New ducks from tools/ducks.cjs are inserted above this line.",
    "];",
    'const SPECIAL_DUCKS = DUCK_CATALOG.filter(d => d.rarity !== "common");', "",
  ].join("\n"));
  const read = async () => runInNewContext(await fs.readFile(local("catalog.js"), "utf8") + "\nDUCK_CATALOG");
  const before = await read();
  const options = { de: "Tänzerin $& <3", en: "Dancer", es: "Bailarina", fr: "Danseuse",
    family: "tanzprobe_duck", id: "tanz-probe", rarity: "rare" };
  const draft = await addDuck(template, options, scratch);
  assert.deepEqual((await fs.readdir(scratch)).sort(), ["catalog.js", "index.html"]);
  assert.equal(draft.entry.eyes.length, 2);
  assert.equal((await readInput(template, { ...options, collection: "christmas" })).entry.collection, "christmas");
  await assert.rejects(readInput(template, { ...options, collection: "invalid" }), /Kollektion/);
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
  assert.equal((await readInput(pack, { collection: "christmas" })).entry.collection, "christmas");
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
  await testBatch(scratch, entry, draft.files[0].data.toString("base64"));
  console.log("Vorschau, PNG, Augen, .cozyduck, Größen, Zuschnitt, bestehende IDs und Schutz vor Überschreiben geprüft.");
}

async function testBatch(project, original, png) {
  const local = file => path.join(project, file);
  const home = local("index.html"), catalog = local("catalog.js");
  const html = await fs.readFile(home, "utf8"), code = await fs.readFile(catalog, "utf8");
  const make = id => ({ ...original, id, family: id + "_duck", names: { ...original.names, de: "Ente $& " + id } });
  const first = make("sonne"), last = { ...make("mond"), blinkStyle: "double" };
  const a = local("Sonne.cozyduck"), b = local("Blauer Mond.COZYDUCK"), bad = local("Fehler.cozyduck");
  const pack = (file, entry, data = png) => fs.writeFile(file, JSON.stringify({ format: source.format, entry, png: data }));
  await pack(a, first);
  await pack(b, last);
  await fs.writeFile(bad, "{");

  // Run the actual CLI from a copy whose project root is the scratch folder.
  await fs.mkdir(local("tools"));
  for (const name of ["ducks.cjs", "duck-source.js", "eye-detection.js", "pack-ducks.cjs"]) {
    await fs.copyFile(path.join(__dirname, name), local("tools/" + name));
  }
  const cli = (...args) => execFile(process.execPath, [local("tools/ducks.cjs"), "add", ...args], {
    cwd: project, windowsHide: true, env: { ...process.env, NODE_PATH: require.resolve.paths("sharp").join(path.delimiter) },
  });
  const list = async () => (await fs.readdir(project, { recursive: true })).sort();
  const before = await list();
  const unchanged = async () => {
    assert.equal(await fs.readFile(home, "utf8"), html);
    assert.equal(await fs.readFile(catalog, "utf8"), code);
    assert.deepEqual(await list(), before);
  };
  const write = (...files) => addDucks(files, { write: true }, project);
  await assert.rejects(cli(a, "duck.png", "--write"), /nur fertige/);
  await assert.rejects(cli(a, b, "--de", "Test", "--write"), /nur fertige/);
  await assert.rejects(write(a, bad), /Fehler\.cozyduck/);
  await assert.rejects(write(a, local("test.cozyduck")), /Sammel-ID/);
  await pack(bad, { ...last, id: first.id });
  await assert.rejects(write(a, bad), /Sammel-ID/);
  await pack(bad, { ...last, family: first.family });
  await assert.rejects(write(a, bad), /Bildname/);
  await pack(bad, { ...last, names: { de: "Fehlt" } });
  await assert.rejects(write(a, bad), /Namen/);
  await unchanged();

  // Fail after the first image set is already on disk.
  await pack(bad, last, "AAAA");
  await assert.rejects(write(a, bad), /Fehler\.cozyduck/);
  await unchanged();
  const existing = local("images/ducks/web/512/mond_duck.webp");
  await fs.writeFile(existing, "occupied");
  await assert.rejects(write(a, b), /bereits vorhanden/);
  assert.equal(await fs.readFile(existing, "utf8"), "occupied");
  await fs.unlink(existing);
  await unchanged();

  // Introduce deterministic external edits without timing races or test
  // hooks in the production importer. Restore fs before every assertion.
  const readFile = fs.readFile;
  const changeBeforeLast = async change => {
    let reads = 0;
    fs.readFile = async (file, ...args) => {
      if (file === b && ++reads === 2) await change();
      return readFile(file, ...args);
    };
    try { await write(a, b); }
    finally { fs.readFile = readFile; }
  };
  await assert.rejects(changeBeforeLast(() => fs.appendFile(b, "\n")), /während des Imports/);
  await pack(b, last);
  await unchanged();
  const edited = local("images/ducks/non_glowing_version/sonne_duck.png");
  await assert.rejects(changeBeforeLast(() => fs.writeFile(edited, "external")), /parallel/);
  assert.equal(await fs.readFile(edited, "utf8"), "external");
  await fs.unlink(edited);
  await unchanged();
  const lock = local(".duck-import.lock");
  await assert.rejects(changeBeforeLast(() => fs.writeFile(lock, "new owner")), /Importsperre/);
  assert.equal(await fs.readFile(lock, "utf8"), "new owner");
  await fs.unlink(lock);
  await unchanged();

  const changeAfterVersion = async change => {
    const rename = fs.rename;
    let changed = false;
    fs.rename = async (from, to) => {
      await rename(from, to);
      if (to === home && !changed) {
        changed = true;
        await change();
      }
    };
    try { await write(a, b); }
    finally { fs.rename = rename; }
  };
  await assert.rejects(changeAfterVersion(() => fs.appendFile(catalog, "\n// external")), /parallel/);
  assert.equal(await readFile(catalog, "utf8"), code + "\n// external");
  await fs.writeFile(catalog, code);
  await unchanged();
  const pending = catalog + ".duck-import";
  await assert.rejects(changeAfterVersion(() => fs.writeFile(pending, "partial")), /parallel/);
  assert.equal(await fs.readFile(pending, "utf8"), "partial");
  await fs.unlink(pending);
  await unchanged();

  const preview = await addDucks([a, b], {}, project);
  assert.deepEqual(preview.map(item => item.entry), [first, last]);
  assert(preview.every(item => item.files.every(file => !file.data && file.bytes > 0)));
  assert.match((await cli(a, b)).stdout, /2\/2.*Blauer Mond/);
  await unchanged();
  const { stdout } = await cli(a, b, "--write");
  assert.match(stdout, /1\/2.*Sonne/);
  assert.match(stdout, /2\/2.*Blauer Mond/);
  const entries = text => runInNewContext(text + "\nDUCK_CATALOG");
  const updated = await fs.readFile(catalog, "utf8");
  assert.equal(JSON.stringify(entries(updated)), JSON.stringify([...entries(code), first, last]));
  const next = await fs.readFile(home, "utf8");
  assert.notEqual(next, html);
  const version = /catalog\.js\?v=duck-\d+/;
  assert.equal(next.replace(version, ""), html.replace(version, ""));
  assert.deepEqual(await list(), [...before, ...preview.flatMap(item => item.files.map(file => path.normalize(file.name)))].sort());
  for (const item of preview) for (const file of item.files) {
    assert.equal((await fs.stat(local(file.name))).size, file.bytes);
  }
  console.log("Stapelimport mit zwei Paketen, Konflikten, parallelen Änderungen und Rücknahme bei Fehlern geprüft.");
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
