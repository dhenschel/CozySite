// Compare assets requested on a fresh page. The preview serves uncompressed
// files. Estimate gzip only for text so the two versions are comparable.
// node tools/check-start.cjs 8177 [--previous]
"use strict";
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { gzipSync } = require("node:zlib");
const assert = require("node:assert/strict");
const port = Number(process.argv[2] || 8177);
const origin = new URL("http://127.0.0.1:" + port + "/");
const root = join(__dirname, "..");
const previous = "0dac1ba";

async function sample(browser, old) {
  const page = await browser.newPage({ viewport: {width:1366, height:768} });
  const errors = [], requested = new Set(), cache = new Map();
  const file = path => {
    if (!cache.has(path)) {
      const buf = old ? execFileSync("git", ["show", previous + ":" + path], { cwd: root, maxBuffer: 8 << 20 })
        : readFileSync(join(root, path));
      cache.set(path, buf);
    }
    return cache.get(path);
  };
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    const target = new URL(r.url());
    if (target.origin === origin.origin) requested.add(target.pathname.slice(1) || "index.html");
    else if (!["data:", "blob:"].includes(target.protocol)) errors.push("Unexpected request " + r.url());
  });
  page.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  if (old) {
    await page.route(url => url.origin === origin.origin && (url.pathname === "/" || /\.(?:js|css)$/.test(url.pathname)),
      route => {
        const path = new URL(route.request().url()).pathname.slice(1) || "index.html";
        const type = path.endsWith(".js") ? "javascript" : path.endsWith(".css") ? "css" : "html";
        return route.fulfill({ contentType:"text/" + type + "; charset=utf-8", body:file(path) });
      });
  }
  await page.goto(origin.href, { waitUntil:"networkidle" });
  await page.waitForTimeout(600);
  await page.close();
  assert.deepEqual(errors, []);
  const groups = { text:0, font:0, duck:0, other:0 };
  let total = 0;
  for (const path of requested) {
    assert(!/^(?:tools|classic)\//.test(path), "Unexpected preload " + path);
    const group = path.startsWith("images/ducks/") ? "duck" : path.endsWith(".woff2") ? "font" :
      /\.(?:js|css|html)$/.test(path) ? "text" : "other";
    const bytes = file(path);
    total += bytes.length;
    groups[group] += group === "text" ? gzipSync(bytes, {level:6}).length : bytes.length;
  }
  const estimate = Object.values(groups).reduce((a,b) => a+b);
  const variants = [...requested].filter(path => path.startsWith("images/ducks/") && !path.endsWith("icon.png"));
  if (!old) assert.deepEqual(variants, ["images/ducks/web/256/duck.webp"]);
  console.log(JSON.stringify({version:old ? previous : "current", files:requested.size, total, estimate, groups, variants}));
}

(async () => {
  const browser = await chromium.launch({ channel:"chrome" });
  try {
    if (process.argv.includes("--previous")) await sample(browser, true);
    await sample(browser, false);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
