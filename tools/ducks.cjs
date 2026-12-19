"use strict";
// Local artwork preparation. No network, no automatic publication.
const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { runInNewContext } = require("node:vm");
const { parseArgs } = require("node:util");
const sharp = require("sharp");
const source = require("./duck-source.js");
const { detectDuckEyes } = require("./eye-detection.js");
const root = path.join(__dirname, "..");
const marker = "  // New ducks from tools/ducks.cjs are inserted above this line.";
const masterDir = "images/ducks/non_glowing_version";
const webDir = "images/ducks/web";
const digest = data => createHash("sha256").update(data).digest("hex");

async function openSource(input, fit) {
  // Some libvips builds decode an APNG as one frame without reporting pages.
  // Inspect the PNG animation control chunk before the first image data.
  if (Buffer.isBuffer(input) && input.length >= 33 && input.readUInt32BE(0) === 0x89504e47) {
    for (let p = 33; p + 8 <= input.length; p += 12 + input.readUInt32BE(p)) {
      const type = input.readUInt32BE(p + 4);
      if (type === 0x49444154) break;
      if (type === 0x6163544c) throw Error("Bitte ein einzelnes PNG ohne Animation auswählen.");
    }
  }
  const img = sharp(input, { limitInputPixels: 4096 * 4096, failOn: "warning" });
  const meta = await img.metadata();
  if (meta.format !== "png" || (meta.pages || 1) !== 1 || meta.width > 4096 || meta.height > 4096) {
    throw Error("Bitte ein einzelnes transparentes PNG mit maximal 4096 × 4096 Pixeln verwenden.");
  }
  const { data, info } = await img.toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const place = source.placement({ data, width: info.width, height: info.height }, fit);
  const { left, top, width, height, dw, dh, dx, dy } = place;
  const master = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left, top, width, height }).resize(dw, dh, { fit: "fill" })
    .extend({ top: dy, left: dx, bottom: source.size - dh - dy, right: source.size - dw - dx,
      background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 }).toBuffer();
  return { master, place };
}

async function makeTiers(master, family) {
  const files = [];
  for (const size of source.tiers) {
    const data = await sharp(master).resize(size, size)
      .webp({ quality: size === 512 ? 92 : 88, alphaQuality: 100, effort: 5, smartSubsample: true })
      .toBuffer();
    files.push({ name: webDir + "/" + size + "/" + family + ".webp", data });
  }
  return files;
}

async function readBytes(file) {
  const stat = await fs.stat(file);
  if (!stat.isFile() || stat.size > 48 * 1024 * 1024) throw Error("Bitte eine lokale PNG- oder .cozyduck-Datei bis 48 MiB wählen.");
  return fs.readFile(file);
}

function readPackage(input) {
  const pack = JSON.parse(input.toString("utf8"));
  if (pack?.format !== source.format || typeof pack.png !== "string" ||
      !/^[a-zA-Z0-9+/]+={0,2}$/.test(pack.png)) throw Error("Unbekanntes Entenpaket.");
  return { entry: source.validate(pack.entry), png: pack.png };
}

async function readInput(file, opts, expected) {
  const input = await readBytes(file);
  if (expected && digest(input) !== expected) throw Error("Entenpaket wurde während des Imports geändert.");
  if (file.toLowerCase().endsWith(".cozyduck")) {
    const { entry, png } = readPackage(input);
    const { master, place } = await openSource(Buffer.from(png, "base64"), false);
    if (place.width !== source.size || place.height !== source.size) throw Error("Das Paket muss eine quadratische 950-Pixel-Vorlage enthalten.");
    return { entry, master, place };
  }

  const { master, place } = await openSource(input, !opts.original);
  const base = source.slug(path.parse(file).name).replace(/_duck$/, "");
  const raw = await sharp(master).ensureAlpha().raw().toBuffer();
  const eyes = opts.still ? null : detectDuckEyes({ width: source.size, height: source.size, data: raw });
  const entry = source.validate({
    id: opts.id || base, family: opts.family || base + "_duck", rarity: opts.rarity || "uncommon",
    names: { de: opts.de, en: opts.en || opts.de, fr: opts.fr || opts.en || opts.de, es: opts.es || opts.en || opts.de },
    eyes, blinkSeconds: opts.blink ? Number(opts.blink) : undefined, blinkStyle: opts["blink-style"],
  });
  return { entry, master, place };
}

// Only evaluate the project's own existing catalogue. External .cozyduck
// packages are data, and only the validated fields are serialized below.
function planAddition(catalog, html, additions) {
  const entries = runInNewContext(catalog + "\nDUCK_CATALOG");
  const ids = new Set(entries.map(duck => duck.id));
  const families = new Set(entries.map(duck => duck.family));
  if (catalog.split(marker).length !== 2) throw Error("Einfügeposition im Katalog fehlt oder ist nicht eindeutig.");
  const newline = catalog.includes("\r\n") ? "\r\n" : "\n";
  let records = "";
  for (const entry of Array.isArray(additions) ? additions : [additions]) {
    if (ids.has(entry.id)) throw Error("Die Sammel-ID „" + entry.id + "“ ist bereits vergeben. Bestehende Funde bleiben unverändert.");
    if (families.has(entry.family)) throw Error("Der Bildname „" + entry.family + "“ ist bereits vergeben.");
    ids.add(entry.id);
    families.add(entry.family);
    records += JSON.stringify(entry, null, 2).split("\n").map(line => "  " + line).join(newline) + "," + newline;
  }
  const updated = catalog.replace(marker, () => records + marker);
  const next = html.replace(/(src="catalog\.js\?v=)[^"]+/, "$1" + "duck-" + Date.now());
  if (html === next) throw Error("Die Katalogversion im HTML konnte nicht aktualisiert werden.");
  return { updated, next };
}

async function addDucks(inputs, opts = {}, project = root) {
  if (!inputs.length) throw Error("Bitte mindestens eine Datei angeben.");
  const batch = inputs.length > 1;
  if (batch && (!inputs.every(file => /\.cozyduck$/i.test(file)) || Object.keys(opts).some(key => key !== "write"))) {
    throw Error("Für mehrere Motive bitte nur fertige .cozyduck-Dateien und optional --write angeben.");
  }
  const catalogPath = path.join(project, "catalog.js");
  const home = path.join(project, "index.html");
  const catalog = await fs.readFile(catalogPath, "utf8");
  const html = await fs.readFile(home, "utf8");
  // Validate all identities before generating any images. Reading each
  // package twice keeps only one PNG in memory and detects edits in between.
  const plans = [];
  for (const file of inputs) {
    if (!batch) plans.push(await readInput(file, opts));
    else {
      try {
        const bytes = await readBytes(file);
        plans.push({ entry: readPackage(bytes).entry, hash: digest(bytes) });
      } catch (error) {
        error.message = file + " – " + error.message;
        throw error;
      }
    }
  }
  const { updated, next } = planAddition(catalog, html, plans.map(plan => plan.entry));
  const results = [];
  async function prepare(stage) {
    for (const [i, file] of inputs.entries()) {
      try {
        const { entry, master, place } = batch ? await readInput(file, opts, plans[i].hash) : plans[i];
        const files = [{ name: masterDir + "/" + entry.family + ".png", data: master },
          ...await makeTiers(master, entry.family)];
        for (const { name, data } of files) {
          const target = path.join(project, name);
          const stat = await fs.lstat(target).catch(error => {
            if (error.code !== "ENOENT") throw error;
          });
          if (stat) throw Error("Datei bereits vorhanden – " + name);
          if (stage) {
            await fs.mkdir(path.dirname(target), { recursive: true });
            await stage(target, data);
          }
        }
        // Single-file callers also use the generated buffers directly.
        results.push({ entry, place, files: batch ? files.map(({ name, data }) => ({ name, bytes: data.length })) : files });
      } catch (error) {
        if (batch) error.message = file + " – " + error.message;
        throw error;
      }
    }
  }
  if (!opts.write) await prepare();
  else {
    const lockPath = path.join(project, ".duck-import.lock");
    const lock = await fs.open(lockPath, "wx").catch(error => {
      if (error.code === "EEXIST") throw Error("Ein Entenimport läuft bereits. Bitte nach dessen Abschluss erneut prüfen.");
      throw error;
    });
    const created = new Map();
    const staged = async (target, data) => {
      const file = await fs.open(target, "wx");
      created.set(target, data);
      try {
        await file.writeFile(data);
        // Keep the original buffer only for a possible short write.
        created.set(target, { length: data.length, hash: digest(data) });
      } finally { await file.close(); }
    };
    async function ours(file, expected) {
      const stat = await fs.lstat(file).catch(() => null);
      if (!stat?.isFile() || stat.size > expected.length) return false;
      const data = await fs.readFile(file).catch(() => null);
      return data && (Buffer.isBuffer(expected) ? expected.subarray(0, data.length).equals(data) : digest(data) === expected.hash);
    }
    async function verify(file) {
      if (!await ours(file, created.get(file))) throw Error("Datei wurde parallel geändert – " + file);
    }
    async function ownLock() {
      const current = await fs.lstat(lockPath).catch(() => null);
      const held = await lock.stat();
      return current?.isFile() && current.size === 0 && current.dev === held.dev && current.ino === held.ino;
    }
    async function unchanged(expectedHtml = html) {
      if (!await ownLock()) throw Error("Importsperre wurde parallel geändert.");
      if (await fs.readFile(home, "utf8") !== expectedHtml || await fs.readFile(catalogPath, "utf8") !== catalog) {
        throw Error("Katalog oder Startseite wurde parallel geändert. Bitte den Import erneut prüfen.");
      }
    }
    try {
      await unchanged();
      const stagedIndex = home + ".duck-import";
      const stagedCatalog = catalogPath + ".duck-import";
      await staged(stagedIndex, Buffer.from(next));
      await staged(stagedCatalog, Buffer.from(updated));
      await prepare(staged);
      for (const file of created.keys()) {
        if (file !== stagedIndex && file !== stagedCatalog) await verify(file);
      }
      await verify(stagedIndex);
      await unchanged();
      // Install the harmless cache key first and publish the catalogue last.
      // No reader can discover an entry before all its files exist.
      await fs.rename(stagedIndex, home);
      created.delete(stagedIndex);
      try {
        await verify(stagedCatalog);
        await unchanged(next);
        await fs.rename(stagedCatalog, catalogPath);
      } catch (error) {
        if (await fs.readFile(home, "utf8") === next) {
          await staged(stagedIndex, Buffer.from(html));
          await verify(stagedIndex);
          if (await fs.readFile(home, "utf8") === next) {
            await fs.rename(stagedIndex, home);
            created.delete(stagedIndex);
          }
        }
        throw error;
      }
      created.clear();
    } finally {
      try {
        let cleanupError;
        for (const [file, expected] of created) {
          // Never remove a file that has since been changed by someone else.
          if (await ours(file, expected)) {
            try { await fs.unlink(file); }
            catch (error) { if (error.code !== "ENOENT") cleanupError ??= error; }
          }
        }
        if (cleanupError) throw cleanupError;
      } finally {
        const release = await ownLock();
        await lock.close();
        if (release) await fs.unlink(lockPath);
      }
    }
  }
  return results;
}

async function addDuck(file, opts, project = root) {
  return (await addDucks([file], opts, project))[0];
}

async function rebuild(project = root) {
  let total = 0, changed = 0;
  const dir = path.join(project, masterDir);
  for (const filename of (await fs.readdir(dir)).sort()) {
    if (!/^[a-z0-9_-]+\.png$/.test(filename)) continue;
    const files = await makeTiers(path.join(dir, filename), path.parse(filename).name);
    for (const { name, data } of files) {
      const target = path.join(project, name);
      await fs.mkdir(path.dirname(target), { recursive: true });
      const old = await fs.readFile(target).catch(error => { if (error.code !== "ENOENT") throw error; });
      if (!old?.equals(data)) {
        await fs.writeFile(target, data);
        changed++;
      }
      total += data.length;
    }
  }
  console.log(changed, "WebPs aktualisiert · alle Größen zusammen", total, "Bytes");
}

async function main() {
  const options = Object.fromEntries(["id", "family", "de", "en", "fr", "es", "rarity", "blink", "blink-style"].map(k => [k, { type: "string" }]));
  const { values, positionals: [action, ...inputs] } = parseArgs({ allowPositionals: true, options: {
    ...options, write: { type: "boolean" }, original: { type: "boolean" }, still: { type: "boolean" },
  } });
  if (action === "build" && !inputs.length) return rebuild();
  if (action !== "add" || !inputs.length) throw Error("Aufruf mit build, add DATEI [--de NAME] [--write] oder add A.cozyduck B.cozyduck … [--write].");
  const results = await addDucks(inputs, values);
  for (const [i, { entry, place, files }] of results.entries()) {
    if (results.length > 1) console.log((i + 1) + "/" + results.length, inputs[i]);
    console.log(JSON.stringify(entry, null, 2));
    if (place.edge) console.warn("Das Motiv berührt den ursprünglichen Bildrand.");
    if (place.span < 512) console.warn("Die Vorlage hat wenig Bilddetails für die größte Stufe.");
    if (!entry.eyes) console.log("Kein Blinzeln für dieses Motiv.");
    for (const { name, data, bytes } of files) console.log(name, bytes ?? data.length, "Bytes");
  }
  console.log(values.write ? "Lokal angelegt. Katalog mit node tools/check-catalog.cjs prüfen." :
    "Vorschau abgeschlossen. Mit --write lokal übernehmen.");
}

module.exports = { openSource, makeTiers, addDuck, addDucks, planAddition, readInput };
if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
