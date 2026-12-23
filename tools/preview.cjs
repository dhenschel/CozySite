// Local preview only. GitHub Pages serves the static files directly.
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { join, extname } = require("node:path");

const port = Number(process.argv[2] || 8173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};

const pages = new Set([
  "/tools/preview-menu.js",
  "/winter.js", "/glass-event.js",
  "/weather.js", "/weather-motion.js", "/precipitation.js", "/weather-light.js",
  "/tools/glow.html", "/tools/glow.js",
  "/tools/flock.html", "/tools/flock.js",
  "/tools/logos.html", "/tools/logos.css", "/tools/logos.js",
  "/tools/studio.html", "/tools/studio.css", "/tools/studio.js",
  "/tools/eye-detection.js", "/tools/duck-source.js",
  "/fall-event.js", "/fall-landscape.js", "/fall-wings.js",
  "/duck-blink.js", "/duck-art.js", "/glow-picker.js", "/glow-picker.css",
  "/index.html", "/impressum/index.html", "/datenschutz/index.html",
  "/classic/index.html", "/classic/style.css", "/classic/script.js",
  "/script.js", "/clouds.js", "/rain-renderer.js", "/i18n.js", "/game.js", "/style.css", "/legal.css",
  "/catalog.js", "/album.js", "/album.css", "/personal-ducks.js",
  "/robots.txt", "/sitemap.xml", "/manifest.webmanifest",
]);
const asset = /^\/(?:images|fonts)\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:png|webp|svg|woff2|txt)$/i;

createServer(async (req, res) => {
  if (!["GET", "HEAD"].includes(req.method) ||
      ![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) {
    res.writeHead(403).end();
    return;
  }
  let path = req.url.split("?")[0];
  if (path.endsWith("/")) path += "index.html";
  if (!pages.has(path) && !asset.test(path)) {
    res.writeHead(404).end();
    return;
  }

  try {
    const data = await readFile(join(__dirname, "..", path));
    res.writeHead(200, {
      "Content-Type": types[extname(path).toLowerCase()],
      "Content-Length": data.length,
      "Cache-Control": "no-store",
      "Content-Security-Policy": "frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Referrer-Policy": "no-referrer",
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`CozySite · http://127.0.0.1:${port}/`));
