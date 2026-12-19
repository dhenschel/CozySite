// Standalone, offline authoring aid. Never loaded by the public site.
"use strict";
const element = id => document.getElementById(id);
const sourceSize = 950;
const glowSize = 1229;
// Pixel centers and radial falloff measured on the existing Photoshop exports.
// The misspelling in "glowing_vesion" is part of the site's asset paths.
const variants = [
  { folder: "non_glowing_version", suffix: "" },
  { folder: "halfglowing_version", suffix: "_halfglow", x: 623, y: 606, inner: 0, outer: 547 },
  { folder: "glowing_vesion", suffix: "_glow", x: 632, y: 618, inner: 193.5, outer: 610 },
];

function surface(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

function addGlow(duck, { x, y, inner, outer }) {
  const ctx = surface(glowSize);
  const layer = ctx.createImageData(glowSize, glowSize);
  const data = layer.data;
  for (let row = 0, i = 0; row < glowSize; row++) {
    const dy = row - y;
    for (let col = 0; col < glowSize; col++, i += 4) {
      const dx = col - x;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r >= outer) continue;
      // Half linear, half smoothstep. The center is hidden by the original art.
      const t = Math.max(0, (r - inner) / (outer - inner));
      data[i] = 232;
      data[i + 1] = 201;
      data[i + 2] = 60;
      data[i + 3] = 255 * (1 - t * (.5 + t * (1.5 - t)));
    }
  }
  ctx.putImageData(layer, 0, 0);
  const inset = Math.floor((glowSize - sourceSize) / 2);
  ctx.drawImage(duck, inset, inset);
  return ctx.canvas;
}

async function prepare(file) {
  const header = new DataView(await file.slice(0, 24).arrayBuffer());
  if (header.byteLength < 24 || header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a) {
    throw Error("Bitte eine PNG-Datei mit transparentem Hintergrund auswählen.");
  }
  if (header.getUint32(16) * header.getUint32(20) > 4096 ** 2) {
    throw Error("Das Bild ist sehr groß. Bitte zuerst eine Kopie mit höchstens 4096 × 4096 Pixeln exportieren.");
  }
  const image = await createImageBitmap(file);
  const ctx = surface(sourceSize);
  const { width, height } = image;
  const scale = sourceSize / Math.max(width, height);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  ctx.drawImage(image, 0, 0, width, height, (sourceSize - w) >> 1, (sourceSize - h) >> 1, w, h);
  image.close();
  const { data } = ctx.getImageData(0, 0, sourceSize, sourceSize);
  let clear = 0, painted = 0, edge = false;
  for (let i = 0; i < sourceSize * sourceSize; i++) {
    const alpha = data[4 * i + 3];
    if (!alpha) clear++;
    if (alpha < 128) continue;
    painted++;
    const x = i % sourceSize, y = Math.floor(i / sourceSize);
    if (!x || !y || x === sourceSize - 1 || y === sourceSize - 1) edge = true;
  }
  if (!painted) throw Error("Die Vorlage enthält kein deutlich sichtbares Motiv.");
  if (clear <= sourceSize * sourceSize - w * h) {
    throw Error("Der Hintergrund ist deckend. Bitte in Photoshop die Hintergrundebene ausblenden und als PNG exportieren.");
  }
  const notes = [];
  if (edge) notes.push("Das Motiv berührt den Rand. Prüfe, ob etwas abgeschnitten ist.");
  if (scale > 1) notes.push("Die Vorlage wurde vergrößert. Feine Details können unscharf sein.");
  if (w !== h) notes.push("Das Motiv wurde ohne Verzerrung auf einer quadratischen Fläche zentriert.");
  return { canvas: ctx.canvas, dimensions: width + " × " + height, notes };
}

function encode(canvas, format) {
  return new Promise((resolve, reject) => {
    const mime = "image/" + format;
    canvas.toBlob(blob => {
      if (blob?.type === mime) resolve(blob);
      else reject(Error("Der Browser unterstützt diesen Export nicht. Bitte in Chrome oder Edge öffnen."));
    }, mime, .9);
  });
}

async function render(duck, webSize) {
  const files = [];
  for (const variant of variants) {
    const canvas = variant.suffix ? addGlow(duck, variant) : duck;
    const png = await encode(canvas, "png");
    const size = Math.round(canvas.width * webSize / sourceSize);
    const thumbnail = surface(size);
    thumbnail.drawImage(canvas, 0, 0, size, size);
    const webp = await encode(thumbnail.canvas, "webp");
    files.push({ ...variant, png, webp, size });
  }
  return files;
}

// Store the six already compressed files in a ZIP without external libraries.
// Only known ASCII path components and small, in-memory images are permitted.
async function archive(files, name) {
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let b = 0; b < 8; b++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n;
  });
  const records = [], directory = [];
  let offset = 0, length = 0;
  for (const file of files) {
    for (const format of ["png", "webp"]) {
      const path = (format === "webp" ? "web/" : "") + file.folder + "/" + name + file.suffix + "." + format;
      const filename = new TextEncoder().encode(path);
      const bytes = new Uint8Array(await file[format].arrayBuffer());
      let crc = 0xffffffff;
      for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
      const header = new DataView(new ArrayBuffer(30));
      header.setUint32(0, 0x04034b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(12, 33, true); // DOS epoch, 1980-01-01
      header.setUint32(14, ~crc, true);
      header.setUint32(18, bytes.length, true);
      header.setUint32(22, bytes.length, true);
      header.setUint16(26, filename.length, true);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(header.buffer, 4));
      entry.setUint32(42, offset, true);
      records.push(header, filename, bytes);
      directory.push(entry, filename);
      offset += 30 + filename.length + bytes.length;
      length += 46 + filename.length;
    }
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length * 2, true);
  end.setUint16(10, files.length * 2, true);
  end.setUint32(12, length, true);
  end.setUint32(16, offset, true);
  return new Blob([...records, ...directory, end], { type: "application/zip" });
}

let original, files;
const family = element("family"), size = element("size"), save = element("save");
const input = element("file"), drop = element("drop");
const sample = element("sample");
function setBusy(busy) {
  for (const control of [family, input, size, sample]) control.disabled = busy;
  save.disabled = busy || !files;
}

function message(text, warning = false) {
  element("status").textContent = text;
  element("status").classList.toggle("warning", warning);
}

async function preview(file) {
  if (input.disabled) return;
  setBusy(true);
  message("Die Leuchtstufen werden berechnet …");
  try {
    if (file === "sample") {
      const response = await fetch("../images/ducks/non_glowing_version/bread_duck.png");
      if (!response.ok) throw Error("Die Beispielvorlage fehlt. Du kannst dein eigenes PNG auswählen.");
      file = new File([await response.blob()], "brot_probe.png", { type: "image/png" });
    }
    if (file) {
      original = await prepare(file);
      element("source").textContent = "Vorlage · " + original.dimensions + " px";
      family.value = file.name.toLowerCase().replace(/\.png$/, "").replace(/[^a-z0-9_-]+/g, "_").slice(0, 64);
    }
    files = await render(original.canvas, Number(size.value));
    document.querySelectorAll("figure").forEach((figure, index) => {
      const img = figure.querySelector("img");
      if (img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
      const variant = files[index];
      img.src = URL.createObjectURL(variant.webp);
      figure.querySelector("small").textContent = variant.size + " px · " + Math.round(variant.webp.size / 1024) + " KiB";
    });
    element("sky").hidden = false;
    message(original.notes.join(" ") || "Die Vorschau zeigt die fertigen WebPs. Die PNGs bleiben in voller Größe.", !!original.notes.length);
  } catch (error) {
    original = files = null;
    element("source").textContent = "Bitte die Vorlage prüfen";
    element("sky").hidden = true;
    message(error.name === "InvalidStateError" ? "Das Bild ließ sich nicht öffnen." : error.message, true);
  } finally {
    setBusy(false);
    input.value = "";
  }
}

input.addEventListener("change", () => { if (input.files.length) preview(input.files[0]); });
// Local file URLs can preview a dropped file but cannot fetch the example.
if (location.protocol === "http:" && location.hostname === "127.0.0.1") {
  sample.hidden = false;
  sample.addEventListener("click", () => preview("sample"));
}
size.addEventListener("change", () => { if (original) preview(); });
element("theme").addEventListener("click", event => {
  const day = element("sky").classList.toggle("day");
  event.currentTarget.textContent = day ? "Bei Nacht ansehen" : "Bei Tag ansehen";
});
document.addEventListener("dragover", event => {
  event.preventDefault();
  drop.classList.add("drag");
});
document.addEventListener("dragleave", event => { if (!event.relatedTarget) drop.classList.remove("drag"); });
document.addEventListener("drop", event => {
  event.preventDefault();
  drop.classList.remove("drag");
  if (event.dataTransfer.files.length === 1) preview(event.dataTransfer.files[0]);
  else message("Bitte jeweils genau ein Motiv ablegen.", true);
});
save.addEventListener("click", async () => {
  const name = family.value.trim();
  if (!/^[a-z0-9_-]{1,64}$/.test(name) || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(name)) {
    message("Bitte einen Bildnamen mit Kleinbuchstaben, Zahlen, Bindestrich oder Unterstrich wählen.", true);
    family.focus();
    return;
  }
  setBusy(true);
  try {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await archive(files, name));
    link.download = name + ".zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    message("Export für " + name + " erstellt. Entpacke die Dateien zuerst in einen eigenen Ordner.");
  } catch {
    message("Das ZIP ließ sich nicht erstellen. Bitte erneut versuchen.", true);
  } finally {
    setBusy(false);
  }
});
