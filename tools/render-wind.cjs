// Build the six white fibre brushes once. Requires the same sharp dependency
// as render-clouds.cjs. The runtime still animates each brush independently.
const { join } = require("node:path");
const sharp = require("sharp");

// The outer eight rows at either edge are empty. Preserve the original
// 224 × 96 frame of reference when scaling the cropped 80-pixel brushes.
const width = 224;
const height = 96;
const count = 6;
let seed = 41;
function random(min, max) {
  seed = seed * 16807 % 2147483647;
  return min + seed / 2147483647 * (max - min);
}

function brush() {
  const paths = [];
  for (let group = 0; group < 7; group++) {
    const y = random(29, 67);
    const curl = random(-21, 21);
    const slope = random(-16, 16);
    for (let strand = 0; strand < 32; strand++) {
      const base = y + random(-9, 9);
      const lift = curl + random(-7, 7);
      const alpha = random(.024, .085);
      const lineWidth = random(.6, 2.8);
      paths.push('<path d="M0 ' + (base - slope) + ' C84 ' + (base + lift) +
        ' 138 ' + (base - lift) + ' 224 ' + (base + slope) + '" stroke-opacity="' +
        alpha + '" stroke-width="' + lineWidth + '"/>');
    }
  }
  const svg = '<svg width="224" height="96" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="t" gradientUnits="userSpaceOnUse" x1="0" x2="224">' +
    '<stop stop-color="white" stop-opacity="0"/><stop stop-color="white" offset=".4"/>' +
    '<stop stop-color="white" offset="1" stop-opacity="0"/></linearGradient></defs>' +
    '<g fill="none" stroke="url(#t)">' + paths.join("") + '</g></svg>';
  return sharp(Buffer.from(svg)).ensureAlpha().extract({ left: 0, top: 8, width, height: height - 16 }).raw().toBuffer();
}

async function bake() {
  // Keep the color constant, including under transparent pixels.
  const data = Buffer.concat(await Promise.all(Array.from({ length: count }, brush)));
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = 255;
  }
  const raw = { width, height: (height - 16) * count, channels: 4 };
  // A subpixel prefilter lets the small moving fibers use point sampling.
  const file = join(__dirname, "..", "images", "wind.webp");
  const info = await sharp(data, { raw }).blur(.6)
    .webp({ quality: 72, alphaQuality: 70, effort: 6 }).toFile(file);
  console.log(`wind.webp ${info.width}×${info.height}, ${info.size} bytes`);
}

bake().catch(error => { console.error(error); process.exitCode = 1; });
