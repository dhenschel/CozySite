// node tools/export-studio.cjs [path/to/CozySite-Entenwerkstatt.html]
// Rebuild after changing the studio or catalogue. Only Node is required.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r\n?/g, "\n");
const base64 = file => fs.readFileSync(path.join(__dirname, file)).toString("base64");
const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
const types = { ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
function dataUrl(file) {
  const type = types[path.extname(file)];
  if (!type) throw Error("Unknown studio asset " + file);
  return "data:" + type + ";base64," + base64(file);
}

// Keep the studio's normal file loader. Its sample gets a local Response
// built from the original PNG, without calling fetch, even on first open.
function sampleResponse(encoded) {
  const data = atob(encoded);
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
  return new Response(bytes, { headers: { "Content-Type": "image/png" } });
}

function exportStudio(destination) {
  if (!/\.html?$/i.test(destination)) throw Error("Expected an HTML output path");
  const scripts = [sampleResponse.toString().replace(/\r\n?/g, "\n")];
  // Follow the same order as the deferred scripts. Inline scripts run after
  // the form, since defer has no effect on a classic inline script.
  let html = read("studio.html").replace(/ *<script defer src="([^"]+)"><\/script>\n/g, (_, file) => {
    scripts.push(read(file));
    return "";
  });
  const script = scripts.join("\n").replace(/await fetch\("([^"]+\.png)"\)/g,
    (_, file) => 'sampleResponse("' + base64(file) + '")');
  if (!script.includes('sampleResponse("') || /\bfetch\s*\(|<\/script/i.test(script)) {
    throw Error("Check the sample loader and script tags in tools/studio");
  }
  const style = read("studio.css").replace(/url\(([^)]+)\)/g, (_, file) => 'url("' + dataUrl(file) + '")')
    + "\n" + read("../glow-picker.css");
  const licenses = read("../fonts/Fredoka-OFL.txt") + "\n" + read("../fonts/Nunito-OFL.txt");
  if (/<\/style/i.test(style) || licenses.includes("-->")) throw Error("Invalid embedded stylesheet or license");
  const policy = "default-src 'none'; script-src " + hash(script) + "; style-src " + hash(style) +
    "; img-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
  html = html
    .replace(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/,
      () => '<meta http-equiv="Content-Security-Policy" content="' + policy + '">')
    .replace(/<link rel="icon" href="([^"]+)">/, (_, file) => '<link rel="icon" href="' + dataUrl(file) + '">')
    .replace(/<img id="originalDuck" src="([^"]+)"/, (_, file) => '<img id="originalDuck" src="' + dataUrl(file) + '"')
    .replace('<link rel="stylesheet" href="../glow-picker.css">', "")
    .replace('<link rel="stylesheet" href="studio.css">', () => "<style>" + style + "</style>")
    .replace("</body>", () => "<!--\n" + licenses + "\n-->\n<script>" + script + "</script>\n</body>");
  if (!html.includes(policy) || !html.includes("<style>") || !html.includes("<script>") ||
      /<(?:link|script|img)\b[^>]*\b(?:href|src)="(?!data:)/i.test(html)) {
    throw Error("Check new references in tools/studio.html");
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
  return Buffer.byteLength(html);
}

if (require.main === module) {
  const destination = path.resolve(process.argv[2] || path.join(__dirname, "..", "output", "CozySite-Entenwerkstatt.html"));
  const bytes = exportStudio(destination);
  console.log(destination, Math.ceil(bytes / 1024) + " KiB");
}
module.exports = { exportStudio };
