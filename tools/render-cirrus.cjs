// Offline only. Run with the same sharp dependency as render-clouds.cjs.
const sharp = require("sharp");
const { join } = require("node:path");

const width = 1280, rowHeight = 320;
const height = rowHeight * 2;
const pixels = Buffer.alloc(width * height * 4, 255);
const noise = new Float32Array(256 * 256);
let seed = 1817;
for (let i = 0; i < noise.length; i++) {
  seed = seed * 16807 % 2147483647;
  noise[i] = seed / 1073741824 - 1;
}

const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function sample(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = i & 255, b = (i + 1) & 255;
  const c = (j & 255) << 8, d = ((j + 1) & 255) << 8;
  const u = smooth(x - i);
  return mix(mix(noise[a + c], noise[b + c], u), mix(noise[a + d], noise[b + d], u), smooth(y - j));
}

function turbulence(x, y) {
  let value = 0;
  for (let amplitude = 1; amplitude > .07; amplitude *= .57) {
    value += sample(x, y) * amplitude;
    x = x * 2.13 + 19;
    y = y * 2.07 + 13;
  }
  return value;
}

// Two rows share the image. One has long, patchy streaks and the other
// has softer plumes that feather out into the surrounding sky.
// Each row holds [x, y, length, thickness, slope, bend, density] tuples.
const rows = [
  [
    [392, 156, 409, 24, 21, -19, .9],
    [625, 74, 506, 29, -57, 55, .81],
    [845, 185, 415, 17, -83, -48, .85],
    [751, 238, 321, 29, -76, 11, .65],
    [224, 96, 235, 21, 21, 16, .64],
  ],
  [
    [364, 155, 435, 59, -6, -23, .79],
    [550, 185, 422, 37, 15, -29, .59],
    [790, 106, 428, 44, -33, 54, .74],
    [937, 161, 392, 21, -29, -18, .64],
    [974, 234, 176, 34, -42, -24, .58],
  ],
];

for (let y = 0; y < height; y++) {
  const plumes = rows[Math.floor(y / rowHeight)];
  const v = y % rowHeight;
  for (let x = 0; x < width; x++) {
    const eddy = turbulence(x / 113, y / 78);
    const stretch = x + 24 * turbulence(x / 217, y / 95);
    const lift = v + 7 * eddy + 18 * turbulence(x / 320, y / 160);
    const patches = turbulence(x / 71, y / 38);
    let density = 0;
    for (const [cx, cy, length, thickness, slope, bend, amount] of plumes) {
      const t = (stretch - cx) / length;
      const distance = lift - cy - slope * t - bend * t * t;
      const spread = thickness * (1.3 + .52 * Math.cos(4 * t + cy));
      const radius = t * t + (distance / spread) ** 2;
      if (radius > 3) continue;
      const wisps = turbulence(x / 159 + cy, distance / 21);
      density += amount * Math.exp(-1.6 * radius) * Math.max(0, .56 + .4 * wisps + .18 * patches + .39 * eddy);
    }
    const fade = Math.min(1, x / 186, (width - 1 - x) / 186, v / 64, (rowHeight - 1 - v) / 64);
    pixels[(y * width + x) * 4 + 3] = Math.round(255 * smooth(fade) * (1 - Math.exp(-density)));
  }
}

// The two broad, soft wisps retain their shape at half the former width.
// Match the original blur radius in screen space, before the CSS fades.
sharp(pixels, { raw: { width, height, channels: 4 } })
  .resize(448)
  .blur(1.4)
  .webp({ quality: 90, alphaQuality: 94, effort: 5 })
  .toFile(join(__dirname, "..", "images", "cirrus.webp"))
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
