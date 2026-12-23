// Local checks. No external service, no installation and no publication.
// node tools/test.cjs [--art] [--browser 8177]
"use strict";
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { parseArgs } = require("node:util");
const { values } = parseArgs({options:{art:{type:"boolean"}, browser:{type:"string"}}});
const root = join(__dirname, "..");
const port = values.browser;
if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
  throw Error("Bitte den lokalen Port des Vorschau-Servers angeben.");
}
const tests = [
  ["catalog"], ["art"], ["sprites"], ["renderer"], ["quality"], ["motion"],
  ["blink", ...(values.art ? ["--art"] : [])], ["sky", ...(values.art ? ["--art"] : [])],
];
if (values.art) tests.push(["import"], ["packs"]);
if (port) {
  tests.push(...["start", "controls", "throw", "glow", "recovery", "game", "album", "personal", "defaults", "fall", "christmas", "glass", "moments", "weather", "coverage"]
    .map(name => [name,port]));
  tests.push(["coverage",port,"--cpu","--phone"]);
  if (values.art) tests.push(["studio",port], ["stream",port,"300"], ["stream",port,"300","--missing","--cpu"]);
}

for (const [test, ...args] of tests) {
  const name = "check-" + test + ".cjs";
  console.log("\n" + name, ...args);
  const result = spawnSync(process.execPath, [join(__dirname, name), ...args],
    {stdio:"inherit", cwd:root, windowsHide:true});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log("\n" + tests.length + " lokale Prüfungen bestanden.");
