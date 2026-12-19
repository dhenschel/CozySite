// node tools/export-kit.cjs [output-directory]
// The index and each linked tool work from disk without a server.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { exportBench } = require("./export-bench.cjs");
const { exportStudio } = require("./export-studio.cjs");
const { exportLogos } = require("./export-logos.cjs");

const root = path.join(__dirname, "..");
const directory = path.resolve(process.argv[2] || path.join(root, "output", "CozySite-Werkzeuge"));
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const embed = (file, type) => "data:" + type + ";base64," + fs.readFileSync(path.join(root, file)).toString("base64");

fs.mkdirSync(directory, { recursive:true });
exportStudio(path.join(directory, "CozySite-Entenwerkstatt.html"));
exportBench(path.join(directory, "CozySite-Handytest.html"));
exportLogos(path.join(directory, "CozySite-Logos.html"));

const parts = {
  fredoka:embed("fonts/fredoka-latin.woff2","font/woff2"),
  nunito:embed("fonts/nunito-latin.woff2","font/woff2"),
  licenses:read("fonts/Fredoka-OFL.txt") + "\n" + read("fonts/Nunito-OFL.txt"),
  duck:embed("images/ducks/web/256/duck.webp","image/webp"),
  bread:embed("images/ducks/web/256/bread_duck.webp","image/webp"),
  clouds:embed("images/cirrus.webp","image/webp"),
};
const html = read("tools/kit.html").replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!Object.hasOwn(parts, key)) throw Error("Unknown placeholder " + key);
  return parts[key];
});
const file = path.join(directory, "Start.html");
fs.writeFileSync(file,html);
console.log("Offline-Werkzeuge ·",file);
