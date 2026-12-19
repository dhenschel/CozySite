"use strict";
// Local artwork preparation. No network, no automatic publication.
const fs = require("node:fs/promises");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const { parseArgs } = require("node:util");
const sharp = require("sharp");
const source = require("./duck-source.js");
const { detectDuckEyes } = require("./eye-detection.js");
const root = path.join(__dirname, "..");
const marker = "  // New ducks from tools/ducks.cjs are inserted above this line.";
const masterDir = "images/ducks/non_glowing_version";
const webDir = "images/ducks/web";

async function openSource(input, fit) {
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

async function readInput(file, opts) {
  const stat = await fs.stat(file);
  if (!stat.isFile() || stat.size > 48 * 1024 * 1024) throw Error("Bitte eine lokale PNG- oder .cozyduck-Datei bis 48 MiB wählen.");
  const input = await fs.readFile(file);
  if (file.toLowerCase().endsWith(".cozyduck")) {
    const pack = JSON.parse(input.toString("utf8"));
    if (pack.format !== source.format || typeof pack.png !== "string" ||
        !/^[a-zA-Z0-9+/]+=*$/.test(pack.png)) throw Error("Unbekanntes Entenpaket.");
    const entry = source.validate(pack.entry);
    const png = Buffer.from(pack.png, "base64");
    const { master, place } = await openSource(png, false);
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
    eyes, blinkSeconds: opts.blink ? Number(opts.blink) : undefined,
  });
  return { entry, master, place };
}

// Only evaluate the project's own existing catalogue. External .cozyduck
// packages are data, and only the validated fields are serialized below.
function planAddition(catalog, html, entry) {
  const entries = runInNewContext(catalog + "\nDUCK_CATALOG");
  if (entries.some(duck => duck.id === entry.id)) throw Error("Diese Sammel-ID ist bereits vergeben. Bestehende Funde bleiben unverändert.");
  if (entries.some(duck => duck.family === entry.family)) throw Error("Dieser Bildname ist bereits vergeben.");
  if (catalog.split(marker).length !== 2) throw Error("Einfügeposition im Katalog fehlt oder ist nicht eindeutig.");
  const newline = catalog.includes("\r\n") ? "\r\n" : "\n";
  const record = JSON.stringify(entry, null, 2).split("\n").map(line => "  " + line).join(newline);
  const updated = catalog.replace(marker, () => record + "," + newline + marker);
  const next = html.replace(/(src="catalog\.js\?v=)[^"]+/, "$1" + "duck-" + Date.now());
  if (html === next) throw Error("Die Katalogversion im HTML konnte nicht aktualisiert werden.");
  return { updated, next };
}

async function addDuck(file, opts, project = root) {
  const catalogPath = path.join(project, "catalog.js");
  const home = path.join(project, "index.html");
  const catalog = await fs.readFile(catalogPath, "utf8");
  const html = await fs.readFile(home, "utf8");
  const { entry, master, place } = await readInput(file, opts);
  const { updated, next } = planAddition(catalog, html, entry);
  const files = [{ name: masterDir + "/" + entry.family + ".png", data: master },
    ...await makeTiers(master, entry.family)];
  for (const { name } of files) {
    const stat = await fs.lstat(path.join(project, name)).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (stat) throw Error("Datei bereits vorhanden – " + name);
  }
  if (opts.write) {
    for (const { name, data } of files) {
      const target = path.join(project, name);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, data, { flag: "wx" });
    }
    if (await fs.readFile(catalogPath, "utf8") !== catalog || await fs.readFile(home, "utf8") !== html) {
      throw Error("Katalog oder Startseite wurde parallel geändert. Die neuen Bilddateien sind noch keinem Eintrag zugeordnet.");
    }
    await fs.writeFile(catalogPath, updated);
    await fs.writeFile(home, next);
  }
  return { entry, place, files };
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
  const options = Object.fromEntries(["id", "family", "de", "en", "fr", "es", "rarity", "blink"].map(k => [k, { type: "string" }]));
  const { values, positionals: [action, file] } = parseArgs({ allowPositionals: true, options: {
    ...options, write: { type: "boolean" }, original: { type: "boolean" }, still: { type: "boolean" },
  } });
  if (action === "build") return rebuild();
  if (action !== "add" || !file) throw Error("Aufruf mit build oder add DATEI [--de NAME] [--write].");
  const { entry, place, files } = await addDuck(file, values);
  console.log(JSON.stringify(entry, null, 2));
  if (place.edge) console.warn("Das Motiv berührt den ursprünglichen Bildrand.");
  if (place.span < 512) console.warn("Die Vorlage hat wenig Bilddetails für die größte Stufe.");
  if (!entry.eyes) console.log("Kein Blinzeln für dieses Motiv.");
  for (const { name, data } of files) console.log(name, data.length, "Bytes");
  console.log(values.write ? "Lokal angelegt. Katalog mit node tools/check-catalog.cjs prüfen." :
    "Vorschau abgeschlossen. Mit --write lokal übernehmen.");
}

module.exports = { openSource, makeTiers, addDuck, planAddition, readInput };
if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
