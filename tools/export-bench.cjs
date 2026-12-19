// node tools/export-bench.cjs [path/to/CozySite-Handytest.html]
// No server or build dependencies. Rebuild whenever the scene or renderer changes.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n?/g, "\n");
const data = (file, type) => "data:" + type + ";base64," + fs.readFileSync(path.join(root, file)).toString("base64");

// Use the original flock workload with a separate controller. Fail loudly
// when moving scene boundaries instead of accidentally shipping its form.
function sceneSource() {
  const source = read("tools/flock.js");
  function part(start, end) {
    const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
    if (from < 0 || to < 0) throw Error("Check tools/flock.js around " + start);
    return source.slice(from, to);
  }
  return [
    part("const DESKTOP_LAYOUT_BREAKPOINT", "const versionedUrl"),
    part("const randomBetween", "const form"),
    part("const settings", "let canvas"),
    part("function surface(", "async function sourceImage("),
    part("function testVariant(", "function requestDuckFrame("),
  ].join("\n");
}

function exportBench(destination) {
  const script = [
    '"use strict";',
    read("rain-renderer.js"), read("duck-blink.js"), read("clouds.js"),
    sceneSource(), read("tools/phone-bench.js"),
  ].join("\n");
  if (/<\/script/i.test(script)) throw Error("Unexpected closing script tag");
  const parts = {
    script,
    hash: createHash("sha256").update(script).digest("base64"),
    style: read("tools/phone-bench.css"),
    duck: data("images/ducks/web/non_glowing_version/duck.webp", "image/webp"),
    clouds: data("images/clouds.webp", "image/webp"),
    wind: data("images/wind.webp", "image/webp"),
    cirrus: data("images/cirrus.webp", "image/webp"),
    fredoka: data("fonts/fredoka-latin.woff2", "font/woff2"),
    nunito: data("fonts/nunito-latin.woff2", "font/woff2"),
    licenses: read("fonts/Fredoka-OFL.txt") + "\n" + read("fonts/Nunito-OFL.txt"),
  };
  const html = read("tools/phone-bench.html").replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(parts, key)) throw Error("Unknown placeholder " + key);
    return parts[key];
  });
  if (!/\.html?$/i.test(destination)) throw Error("Expected an HTML output path");
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
  return Buffer.byteLength(html);
}

if (require.main === module) {
  const destination = path.resolve(process.argv[2] || path.join(root, "output", "CozySite-Handytest.html"));
  const bytes = exportBench(destination);
  console.log(destination, Math.ceil(bytes / 1024) + " KiB");
}
module.exports = { exportBench };
