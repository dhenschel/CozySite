// node tools/check-packs.cjs · requires sharp. All builds run in a fresh
// temporary project with synthetic artwork, never in the working tree.
"use strict";
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const execFile = require("node:util").promisify(require("node:child_process").execFile);
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const sharp = require("sharp");
const { rebuild, planAddition, addDucks } = require("./ducks.cjs");
const { format } = require("./duck-source.js");
const { checkSheets } = require("./pack-ducks.cjs");

// Different colours, transparent and translucent edges, including an opaque
// right edge on the first tile to expose any leakage into its neighbour.
async function artwork(index) {
  const raw = Buffer.alloc(950 * 950 * 4);
  const rgb = [index * 47 % 179 + 42, index * 97 % 193 + 40, index * 53 % 191 + 30];
  const opaque = Buffer.from([...rgb, 255]), soft = Buffer.from([...rgb, 85]);
  for (let y = 40; y < 905; y++) {
    const row = y * 950;
    raw.fill(y < 140 ? soft : opaque, (row + 32 + index * 3) * 4, (row + (index ? 910 : 950)) * 4);
  }
  return sharp(raw, { raw: { width: 950, height: 950, channels: 4 } }).png().toBuffer();
}

async function checkPixels(data, files) {
  const { info, data: pixels } = await sharp(data).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [384, 384, 4]);
  for (const [index, file] of files.entries()) {
    const tile = await sharp(file).resize(96, 96).raw().toBuffer();
    const top = Math.floor(index / 4) * 96, left = index % 4 * 96;
    let difference = 0, samples = 0;
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const a = (y * 96 + x) * 4, b = ((top + y) * 384 + left + x) * 4;
      assert.equal(pixels[b + 3], tile[a + 3], file);
      if (tile[a + 3] < 128) continue;
      for (let c = 0; c < 3; c++) difference += Math.abs(pixels[b + c] - tile[a + c]);
      samples += 3;
    }
    assert(difference / samples < 5, "Farbabweichung bei " + file);
  }
}

async function test(project) {
  const local = file => path.join(project, file);
  const dir = local("images/ducks/non_glowing_version");
  const sheets = local("images/ducks/web/sheets");
  const master = name => path.join(dir, name + ".png");
  const catalog = local("catalog.js"), home = local("index.html");
  const read = file => fs.readFile(file, "utf8");
  const metadata = () => Promise.all([read(catalog), read(home)]);
  const sheetsOnly = () => rebuild(project, { sheetsOnly: true });
  const index = async () => JSON.parse(runInNewContext(await read(catalog) + "\nJSON.stringify(DUCK_SHEETS)"));
  const stamp = async file => (await fs.stat(file)).mtimeMs;
  const entries = Array.from({ length: 17 }, (_, i) => ({
    id: "art-" + i, family: "tile_" + (i * 11 % 17) + "_duck", rarity: ["uncommon", "rare", "epic"][i % 3],
    names: { de: "Ente " + i, en: "Duck " + i, fr: "Canard " + i, es: "Pato " + i },
  }));
  const initial = [{ family: "duck", id: "classic", rarity: "common" }, ...entries.slice(0, 3),
    { family: "30_duck", id: "event", rarity: "event" }, ...entries.slice(3, 6)];
  const code = [
    "const DUCK_CATALOG = [", ...initial.map(entry => "  " + JSON.stringify(entry) + ","),
    "  // New ducks from tools/ducks.cjs are inserted above this line.", "];",
    'const SPECIAL_DUCKS = DUCK_CATALOG.filter(e => ["uncommon","rare","epic"].includes(e.rarity));', "",
  ].join("\r\n");
  const html = '<script src="catalog.js?v=test"></script>';
  await fs.mkdir(dir, { recursive: true });
  await fs.mkdir(local("tools"));
  for (const name of ["ducks.cjs", "duck-source.js", "eye-detection.js", "pack-ducks.cjs"]) {
    await fs.copyFile(path.join(__dirname, name), local("tools/" + name));
  }
  const cli = (...args) => execFile(process.execPath, [local("tools/ducks.cjs"), ...args], {
    cwd: project, windowsHide: true, env: { ...process.env, NODE_PATH: require.resolve.paths("sharp").join(path.delimiter) },
  });
  await fs.writeFile(catalog, code);
  await fs.writeFile(home, html);
  for (const [i, entry] of entries.slice(0, 6).entries()) await fs.writeFile(master(entry.family), await artwork(i));
  for (const name of ["duck", "30_duck", "squint_duck"]) await fs.writeFile(master(name), await artwork(20));
  assert.match((await cli("build", "--sheets-only")).stdout, /0 Bildbögen.*6 Sondermotive/);
  await assert.rejects(fs.stat(local("images/ducks/web")), { code: "ENOENT" });
  await assert.rejects(cli("add", master("duck"), "--sheets-only", "--write"), /Aufruf/);
  assert.match((await cli("build")).stdout, /36 WebPs aktualisiert/);
  assert.equal((await rebuild(project)).changed, 0);
  assert.deepEqual(await metadata(), [code, html]);
  await assert.rejects(fs.stat(sheets), { code: "ENOENT" });

  const { updated, next } = planAddition(code, html, entries.slice(6));
  await fs.writeFile(catalog, updated);
  await fs.writeFile(home, next);
  await assert.rejects(rebuild(project), { code: "ENOENT" });
  for (let i = 6; i < entries.length; i++) await fs.writeFile(master(entries[i].family), await artwork(i));
  const locked = local(".duck-import.lock");
  await fs.writeFile(locked, "busy");
  await assert.rejects(rebuild(project), /läuft bereits/);
  assert.equal(await read(locked), "busy");
  await fs.unlink(locked);
  await fs.writeFile(catalog, updated + "\nSPECIAL_DUCKS.push(SPECIAL_DUCKS[0]);");
  await assert.rejects(rebuild(project), /Doppelte/);
  await fs.writeFile(catalog, updated);
  assert.deepEqual(await metadata(), [updated, next]);
  await assert.rejects(fs.stat(sheets), { code: "ENOENT" });

  const result = await rebuild(project);
  assert.deepEqual([result.added, result.remaining, result.indexChanged], [1, 1, true]);
  const first = await metadata();
  const list = await index();
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].families, entries.slice(0, 16).map(entry => entry.family));
  assert(first[0].startsWith(updated) && !/(?<!\r)\n/.test(first[0]));
  assert.notEqual(first[1], next);
  assert.match(first[1], /catalog\.js\?v=duck-\d+/);
  const name = list[0].key + ".webp", file = path.join(sheets, name);
  const data = await fs.readFile(file);
  const names = entries.map(e => e.family);
  checkSheets(names, list, sheets);
  assert.throws(() => checkSheets(names, [], sheets), /Anzahl/);
  assert.throws(() => checkSheets(names.slice().reverse(), list, sheets), /Reihenfolge/);
  assert.equal(list[0].key, createHash("sha256").update(data).digest("hex").slice(0, 16));
  await checkPixels(data, list[0].families.map(master));
  const times = () => Promise.all([stamp(catalog), stamp(home), stamp(file)]);
  const before = await times();
  const repeated = await rebuild(project);
  assert.deepEqual([repeated.added, repeated.changed, repeated.indexChanged], [0, 0, false]);
  assert.deepEqual(await times(), before);
  assert.deepEqual(await metadata(), first);
  await fs.writeFile(file, "occupied");
  assert.throws(() => checkSheets(names, list, sheets), /Veränderter Bildbogen/);
  await assert.rejects(rebuild(project), /bereits vorhanden/);
  assert.equal(await read(file), "occupied");
  await fs.unlink(file);
  assert.equal((await sheetsOnly()).added, 1);
  assert((await fs.readFile(file)).equals(data));
  await fs.writeFile(master(entries[16].family), await artwork(21));
  assert.equal((await rebuild(project)).changed, 4);
  assert.deepEqual(await metadata(), first);

  const selected = master(entries[5].family);
  await fs.writeFile(selected, await artwork(22));
  const reserved = catalog + ".duck-import";
  await fs.writeFile(reserved, "occupied");
  await assert.rejects(rebuild(project), { code: "EEXIST" });
  assert.equal(await read(reserved), "occupied");
  await fs.unlink(reserved);
  // Change a source after planning but before the sheet is written.
  const open = fs.open;
  const changedSource = await fs.readFile(selected);
  let edited = false;
  fs.open = async (target, ...args) => {
    if (!edited && path.dirname(target) === sheets) {
      edited = true;
      await fs.writeFile(selected, await artwork(23));
    }
    return open(target, ...args);
  };
  try { await assert.rejects(sheetsOnly(), /Vorlage wurde parallel geändert/); }
  finally {
    fs.open = open;
    await fs.writeFile(selected, changedSource);
  }
  assert.deepEqual(await metadata(), first);
  assert.deepEqual(await fs.readdir(sheets), [name]);
  const changed = await rebuild(project);
  assert.deepEqual(changed.obsolete, [name]);
  assert.equal(changed.added, 1);
  const second = await metadata();
  assert.notEqual(second[1], first[1]);
  const [replacement] = await index();
  assert.notEqual(replacement.key, list[0].key);
  assert((await fs.readFile(file)).equals(data));
  await checkPixels(await fs.readFile(path.join(sheets, replacement.key + ".webp")), replacement.families.map(master));

  // Shrinking a catalogue invalidates its old index, not its old files.
  await fs.writeFile(catalog, code + second[0].slice(updated.length));
  assert.equal((await sheetsOnly()).obsolete.length, 2);
  assert.deepEqual(await index(), []);
  assert.equal((await fs.readdir(sheets)).length, 2);
  assert.notEqual(await read(home), second[1]);

  // The next group starts with the previous tail. Its first 15 new
  // neighbours fill the sheet and the 33rd special still uses one file.
  const more = entries.slice(0, 16).map(entry => ({ ...entry, id: "more-" + entry.id, family: "more_" + entry.family }));
  for (const [i, entry] of more.entries()) await fs.copyFile(master(entries[i].family), master(entry.family));
  const expanded = planAddition(second[0], second[1], more);
  assert.equal(expanded.specialCount, 33);
  await fs.writeFile(catalog, expanded.updated);
  await fs.writeFile(home, expanded.next);
  // Sheets-only builds ignore unrelated masters and individual WebPs.
  await fs.writeFile(master("squint_duck"), "ignored");
  const { stdout } = await cli("build", "--sheets-only");
  assert.match(stdout, /2 Bildbögen.*1 neu.*1 Sondermotiv/);
  assert.doesNotMatch(stdout, /WebPs aktualisiert/);
  await assert.rejects(fs.stat(local("images/ducks/web/96/" + more[0].family + ".webp")), { code: "ENOENT" });
  const two = await index();
  assert.equal(two.length, 2);
  assert.deepEqual(two[0], replacement);
  assert.deepEqual(two[1].families, [entries[16], ...more.slice(0, 15)].map(entry => entry.family));
  await checkPixels(await fs.readFile(path.join(sheets, two[1].key + ".webp")), two[1].families.map(master));
  const added = await cli("add", master("duck"), "--id", "extra", "--family", "extra_duck", "--de", "Extra", "--write");
  assert.doesNotMatch(added.stdout, /Bildbogen|sheets-only/);
  assert.deepEqual(await index(), two);
  await testAutomatic(local("automatic"), code, html, entries, more, master);
  console.log("Bildbögen mit 6 bis 33 Sondermotiven, automatischer Import, Reihenfolge, Farben, Alpha und Konflikte geprüft.");
}

async function testAutomatic(project, code, html, entries, more, original) {
  const dir = path.join(project, "images/ducks/non_glowing_version");
  const master = name => path.join(dir, name + ".png");
  const sheets = path.join(project, "images/ducks/web/sheets");
  const catalog = path.join(project, "catalog.js"), home = path.join(project, "index.html");
  const index = async () => JSON.parse(runInNewContext(await fs.readFile(catalog, "utf8") + "\nJSON.stringify(DUCK_SHEETS)"));
  const write = files => addDucks(files, {write:true}, project);
  await fs.mkdir(dir, {recursive:true});
  await fs.writeFile(catalog, code);
  await fs.writeFile(home, html);
  for (const {family} of entries.slice(0, 6)) await fs.copyFile(original(family), master(family));
  const packages = [];
  for (const entry of [...entries.slice(6), ...more]) {
    const file = path.join(project, entry.id + ".cozyduck");
    const png = await fs.readFile(original(entry.family), "base64");
    await fs.writeFile(file, JSON.stringify({format, entry, png}));
    packages.push(file);
  }
  // Fill up to 15. The next preview must not modify the index or artwork.
  await write(packages.slice(0, 9));
  const before = await fs.readFile(catalog, "utf8"), version = await fs.readFile(home, "utf8");
  const sixteenth = packages.slice(9, 10);
  await addDucks(sixteenth, {}, project);
  assert(!before.includes("DUCK_SHEETS"));
  assert.equal(await fs.readFile(catalog, "utf8"), before);
  await assert.rejects(fs.stat(sheets), {code:"ENOENT"});
  // An occupied staging path must roll back both the new duck and its
  // sheet. Existing artwork, metadata and the foreign file survive.
  const blocked = catalog + ".duck-import";
  await fs.writeFile(blocked, "occupied");
  await assert.rejects(write(sixteenth), {code:"EEXIST"});
  assert.equal(await fs.readFile(blocked, "utf8"), "occupied");
  await fs.unlink(blocked);
  assert.equal(await fs.readFile(catalog, "utf8"), before);
  assert.equal(await fs.readFile(home, "utf8"), version);
  assert.deepEqual(await fs.readdir(sheets), []);
  await assert.rejects(fs.stat(master(entries[15].family)), {code:"ENOENT"});
  await write(sixteenth);
  const [first] = await index();
  assert.deepEqual(first.families, entries.slice(0, 16).map(entry => entry.family));
  const sheet = path.join(sheets, first.key + ".webp");
  const stamp = (await fs.stat(sheet)).mtimeMs;
  await checkPixels(await fs.readFile(sheet), first.families.map(master));
  const read = fs.readFile;
  const seen = new Set();
  fs.readFile = async (file, ...args) => {
    if (path.dirname(file) === dir) seen.add(file);
    return read(file, ...args);
  };
  try { await write(packages.slice(10)); }
  finally { fs.readFile = read; }
  assert(first.families.every(family => !seen.has(master(family))), "Do not reread completed groups");
  const result = await index();
  assert.equal(result.length, 2);
  checkSheets([...entries, ...more].map(e => e.family), result, sheets);
  assert.deepEqual(result[0], first);
  assert.equal((await fs.stat(sheet)).mtimeMs, stamp);
  assert.deepEqual(result[1].families, [entries[16], ...more.slice(0, 15)].map(e => e.family));
  // A separate full computation must agree byte-for-byte, including
  // sheet names and the position of the final ungrouped duck.
  const check = await rebuild(project, {sheetsOnly:true});
  assert.deepEqual([check.indexChanged, check.added, check.remaining], [false, 0, 1]);
}

(async () => {
  const parent = await fs.realpath(os.tmpdir());
  const project = await fs.mkdtemp(path.join(parent, "cozysite-sheets-"));
  try { await test(project); }
  finally {
    if (path.dirname(project) === parent && /^cozysite-sheets-[a-zA-Z0-9]{6}$/.test(path.basename(project)) &&
        await fs.realpath(project) === project) await fs.rm(project, { recursive: true, maxRetries: 3 });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
