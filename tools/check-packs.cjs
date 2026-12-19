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
const { rebuild, planAddition } = require("./ducks.cjs");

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
  assert.equal(list[0].key, createHash("sha256").update(data).digest("hex").slice(0, 16));
  await checkPixels(data, list[0].families.map(master));
  const times = () => Promise.all([stamp(catalog), stamp(home), stamp(file)]);
  const before = await times();
  const repeated = await rebuild(project);
  assert.deepEqual([repeated.added, repeated.changed, repeated.indexChanged], [0, 0, false]);
  assert.deepEqual(await times(), before);
  assert.deepEqual(await metadata(), first);
  await fs.writeFile(file, "occupied");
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
  assert.match(added.stdout, /node tools\/ducks\.cjs build --sheets-only/);
  assert.deepEqual(await index(), two);
  console.log("Bildbögen mit 6, 17 und 33 Sondermotiven, Reihenfolge, Farben, Alpha, Katalogwechsel und Konflikte geprüft.");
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
