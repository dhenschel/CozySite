// Compare the public release against this checkout after GitHub Pages finishes.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const origin = "https://www.cozysite.de";
const pages = ["/", "/classic/", "/impressum/", "/datenschutz/"];

function request(url, method = "HEAD") {
  // Inspect the first response so a working HTTPS page cannot mask a bad redirect.
  return fetch(url, { method, redirect: "manual", signal: AbortSignal.timeout(15000) });
}

async function checkLive() {
  for (const host of ["http://www.cozysite.de", "http://cozysite.de", "https://cozysite.de"]) {
    const response = await request(host + "/");
    assert.ok([301, 308].includes(response.status), host + " – dauerhafte Weiterleitung fehlt");
    assert.equal(response.headers.get("location"), origin + "/", host + " – Weiterleitungsziel prüfen");
    console.log(host, response.status, "→", origin);
  }

  for (const path of pages) {
    const response = await request(origin + path, "GET");
    assert.equal(response.status, 200, path + " – Seite nicht erreichbar");
    const html = await response.text();
    const local = readFileSync(join(__dirname, "..", path, "index.html"), "utf8");
    assert.ok(html.replaceAll("\r\n", "\n") === local.replaceAll("\r\n", "\n"),
      path + " – Live-Version weicht vom lokalen HTML ab. Build und Cache prüfen.");
    assert.match(html, /http-equiv="Content-Security-Policy"\s+content="default-src 'none';/i);
    assert.match(html, /name="referrer" content="no-referrer"/i);
    assert.doesNotMatch(html, /(?:src|href)\s*=\s*["']http:\/\//i);
    if (path === "/" || path === "/classic/") assert.match(html, /worker-src 'none'/);
    if (path === "/classic/") assert.match(html, /name="robots" content="noindex, nofollow"/i);
    console.log(path, "– HTML und Schutzregeln geprüft");
  }

  for (const path of ["/tools/preview.cjs", "/tools/preview-menu.js", "/README.md"]) {
    const response = await request(origin + path);
    assert.equal(response.status, 404, path + " – Pages-Ausschlüsse prüfen");
  }
}

checkLive().catch(error => {
  console.error(error.message, error.cause?.message ?? "");
  process.exitCode = 1;
});
