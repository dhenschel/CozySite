// node tools/export-logos.cjs [path/to/CozySite-Logos.html]
// Reuse the local gallery and its actual artwork. No separate set of logos.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n?/g, "\n");
const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
const types = { ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

function data(file) {
  const type = types[path.extname(file)];
  if (!type || !/^(?:fonts|images)\/[\w./-]+$/.test(file) || file.includes("..")) {
    throw Error("Unknown gallery asset " + file);
  }
  return "data:" + type + ";base64," + fs.readFileSync(path.join(root, file)).toString("base64");
}

function exportLogos(destination) {
  const template = path.join(__dirname, "logos.html");
  if (!/\.html?$/i.test(destination) || path.resolve(destination).toLowerCase() === template.toLowerCase()) {
    throw Error("Choose a separate HTML output file");
  }
  const style = [read("style.css"), read("tools/logos.css")].join("\n")
    .replace(/url\(["']?([^)"']+)["']?\)/g, (_, file) => 'url("' + data(file) + '")');
  const clouds = read("clouds.js").replace(/versionedUrl\("(images\/[^"]+)"\)/g, (_, file) => JSON.stringify(data(file)));
  const gallery = read("tools/logos.js").replace(/"\.\.\/(images\/[^"]+)"/g, (_, file) => JSON.stringify(data(file)));
  const script = ['"use strict";', clouds, gallery].join("\n");
  const licenses = read("fonts/Fredoka-OFL.txt") + "\n" + read("fonts/Nunito-OFL.txt");
  if (/<\/script/i.test(script) || /<\/style|@import/i.test(style) || licenses.includes("-->")) {
    throw Error("Check embedded gallery sources");
  }
  const policy = "default-src 'none'; script-src " + hash(script) + "; style-src " + hash(style) +
    "; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
  const html = read("tools/logos.html")
    .replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]+/, "$1" + policy)
    .replace('href="../images/ducks/web/icon.png"', () => 'href="' + data("images/ducks/web/icon.png") + '"')
    .replace(/<link rel="stylesheet" href="\.\.\/style.css">\s*<link rel="stylesheet" href="logos.css">/,
      () => "<style>" + style + "</style>")
    .replace(/\s*<script defer src="(?:\.\.\/clouds|logos)\.js"><\/script>/g, "")
    .replace("</body>", () => "<script>" + script + "</script>\n<!--\n" + licenses + "\n-->\n  </body>");
  if (!html.includes(policy) || !html.includes("<style>") || !html.includes("<script>") ||
      /<(?:script|img|link)\b[^>]*\b(?:src|href)="(?!data:)/i.test(html)) {
    throw Error("Check tools/logos.html for changes to the offline dependencies");
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
  return Buffer.byteLength(html);
}

if (require.main === module) {
  const destination = path.resolve(process.argv[2] || path.join(root, "output", "CozySite-Logos.html"));
  console.log(destination, Math.ceil(exportLogos(destination) / 1024) + " KiB");
}
module.exports = { exportLogos };
