"use strict";
// Build-time only. Each cell comes straight from a master PNG. Resizing
// the whole sheet or decoding an individual WebP first would blend edges
// or introduce a second lossy encode.
const fs = require("node:fs/promises");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { size } = require("./duck-source.js");

const cell = 96, columns = 4, side = columns * cell, count = columns ** 2;
const digest = data => createHash("sha256").update(data).digest("hex");

// Some PNG exporters leave a uniform 1–2% transparency across the whole
// character. A single such pixel in the centre prevents exact occlusion
// culling. Repair only widespread near-opacity, after resampling. Leave
// soft edges, translucent characters and the source PNGs alone.
async function webPixels(image, size) {
  const rgba = await image.resize(size, size).toColourspace("srgb").ensureAlpha().raw().toBuffer();
  let almost = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] >= 251 && rgba[i] < 255) almost++;
  }
  if (almost > size * size / 4) {
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] >= 251) rgba[i] = 255;
    }
  }
  return rgba;
}

function updateIndex(catalog, previous, groups) {
  const newline = catalog.includes("\r\n") ? "\r\n" : "\n";
  const block = list => [
    "// Generated from SPECIAL_DUCKS by tools/ducks.cjs build.",
    "const DUCK_SHEETS = [",
    ...list.map(({ key, families }) =>
      "  { key: " + JSON.stringify(key) + ", families: " + JSON.stringify(families) + " },"),
    "];",
  ].join(newline);
  if (previous === undefined) {
    if (!groups.length) return catalog;
    return catalog + (catalog.endsWith("\n") ? "" : newline) + newline + block(groups) + newline;
  }
  // Only replace the generated block. Never erase nearby edits or insert
  // a second declaration if someone has reformatted the existing index.
  if (!Array.isArray(previous) || !catalog.includes(block(previous))) {
    throw Error("Der vorhandene DUCK_SHEETS-Abschnitt weicht vom erzeugten Format ab. Bitte prüfen.");
  }
  return catalog.replace(block(previous), () => block(groups));
}

async function planSheets(catalog, directory, webpOptions, { append = [], output = catalog } = {}) {
  const sharp = require("sharp");
  const { names, previous } = runInNewContext(catalog + "\n({ names: SPECIAL_DUCKS.map(d => d.family), " +
    "previous: typeof DUCK_SHEETS === 'undefined' ? undefined : DUCK_SHEETS })");
  // Only the project's existing code runs above. The validated family
  // names arriving in the new packages are plain data.
  names.push(...append);
  if (new Set(names).size !== names.length || names.some(name =>
    typeof name !== "string" || !/^[a-z0-9_-]+$/.test(name))) {
    throw Error("Doppelte oder ungültige Bildnamen in SPECIAL_DUCKS. Bitte den Katalog prüfen.");
  }
  const groups = [], files = new Map(), masters = new Map();
  for (let first = 0; first + count <= names.length; first += count) {
    const families = Array.from(names.slice(first, first + count));
    // Adding the 320th duck should process 16 PNGs, not 320. Explicit
    // rebuilds still check all masters for artwork changes.
    const old = previous?.[first / count];
    if (append.length && /^[a-f0-9]{16}$/.test(old?.key) && old.families?.length === count &&
        families.every((name, i) => name === old.families[i])) {
      groups.push({ key: old.key, families });
      continue;
    }
    const sheet = Buffer.alloc(side * side * 4);
    for (const [index, family] of families.entries()) {
      const file = path.join(directory, family + ".png");
      if (!(await fs.lstat(file)).isFile()) throw Error("Keine reguläre Vorlage – " + file);
      const input = await fs.readFile(file);
      const image = sharp(input, { failOn: "warning", limitInputPixels: size * size });
      const info = await image.metadata();
      if (info.format !== "png" || info.width !== size || info.height !== size || !info.hasAlpha) {
        throw Error("Für den Bildbogen fehlt ein transparentes Original mit 950 × 950 Pixeln – " + file);
      }
      masters.set(file, digest(input));
      const pixels = await webPixels(image, cell);
      const left = index % columns * cell, top = Math.floor(index / columns) * cell;
      for (let y = 0; y < cell; y++) {
        pixels.copy(sheet, ((top + y) * side + left) * 4, y * cell * 4, (y + 1) * cell * 4);
      }
    }
    const data = await sharp(sheet, { raw: { width: side, height: side, channels: 4 } }).webp(webpOptions).toBuffer();
    const key = digest(data).slice(0, 16);
    if (files.has(key) && !files.get(key).equals(data)) throw Error("Mehrdeutige Bildbogen-Kennung " + key);
    files.set(key, data);
    groups.push({ key, families });
  }
  return { files, masters, groups, remaining: names.length % count, updated: updateIndex(output, previous, groups) };
}

// The quick catalogue check is dependency-free. Check the content names
// and order without ever decoding hundreds of master images.
function checkSheets(names, groups, directory) {
  if (!Array.isArray(groups) || groups.length !== Math.floor(names.length / count)) {
    throw Error("Die Anzahl der Bildbögen passt nicht zum Katalog.");
  }
  for (const [i, group] of groups.entries()) {
    if (!/^[a-f0-9]{16}$/.test(group?.key) || !Array.isArray(group.families) ||
        group.families.length !== count || group.families.some((name, j) => name !== names[i * count + j])) {
      throw Error("Bildbogen " + (i + 1) + " passt nicht zur Reihenfolge im Katalog.");
    }
    const file = path.join(directory, group.key + ".webp");
    const data = readFileSync(file);
    if (digest(data).slice(0, 16) !== group.key) throw Error("Veränderter Bildbogen – " + file);
  }
}

module.exports = { planSheets, checkSheets, count, webPixels };
