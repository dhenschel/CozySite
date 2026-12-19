// Offline only. Run with the same sharp dependency as convert-ducks.cjs.
// Each row holds one volume lit for day (left) and night (right).
const sharp = require("sharp");
const { join } = require("node:path");
const { cottonRows } = require("../clouds.js");

const width = 512, depth = 144;
// Centers and radii in world units. The same scale applies along x and y.
// Small detached lobes around the dense cores make the edges irregular.
const shapes = {
  crown: [[52,141,9,38,33,31], [81,101,4,53,45,42], [125,82,5,54,51,48],
    [166,134,4,54,41,47], [115,139,-27,54,43,35], [204,154,7,34,25,24],
    [80,70,2,18,19,22], [167,90,-10,38,35,34], [122,61,-6,32,37,27]],
  left: [[38,106,5,25,14,20], [74,85,5,41,38,33], [114,75,7,48,51,46],
    [159,89,6,46,36,34], [192,107,8,35,19,23], [120,101,-22,54,30,31], [179,86,-7,14,15,12]],
  right: [[52,86,0,39,19,24], [82,75,6,40,27,24], [104,55,2,29,29,22],
    [144,65,6,46,46,38], [185,78,3,33,26,28], [215,91,5,25,13,16], [137,84,-20,47,24,28]],
  base: [[36,59,3,26,11,15], [72,47,2,30,21,24], [102,44,3,35,30,29],
    [141,52,-2,32,23,24], [178,48,6,35,24,28], [204,56,0,28,14,15], [101,56,-23,38,15,18]],
  mound: [[67,182,17,46,29,27], [74,146,10,53,55,46], [150,132,6,63,71,53],
    [136,97,0,63,59,47], [185,100,4,30,39,32], [183,160,3,51,46,33],
    [135,166,-25,58,36,44], [104,107,-26,45,44,36], [109,57,4,31,30,22],
    [58,115,-10,27,24,24], [178,126,-30,29,32,29]],
  billow: [[48,76,0,32,15,23], [86,59,5,41,36,29], [119,63,8,43,29,30],
    [163,55,3,38,33,33], [198,68,10,29,18,20], [218,78,6,24,11,15], [129,74,-18,47,20,21]],
  bank: [[45,40,2,36,9,11], [88,34,4,43,13,16], [132,29,2,32,18,20],
    [162,32,-4,36,15,16], [199,37,3,27,10,12], [222,41,1,25,6,8], [117,39,-10,49,10,12]],
};

const noise = new Float32Array(64 ** 3);
let seed = 4721;
for (let i = 0; i < noise.length; i++) {
  seed = seed * 16807 % 2147483647;
  noise[i] = seed / 1073741824 - 1;
}
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const clamp = t => Math.max(0, Math.min(1, t));

function sample(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const a = i & 63, b = (i + 1) & 63;
  const c = (j & 63) << 6, d = ((j + 1) & 63) << 6;
  const e = (k & 63) << 12, f = ((k + 1) & 63) << 12;
  const u = smooth(x - i), v = smooth(y - j);
  return mix(
    mix(mix(noise[a+c+e], noise[b+c+e], u), mix(noise[a+d+e], noise[b+d+e], u), v),
    mix(mix(noise[a+c+f], noise[b+c+f], u), mix(noise[a+d+f], noise[b+d+f], u), v),
    smooth(z - k));
}

// Progressively smaller eddies break up the surface, down to fine fibers.
function turbulence(x, y, z) {
  let total = 0;
  for (let amplitude = 16; amplitude > 1; amplitude *= .68) {
    total += amplitude * sample(x, y, z);
    const next = 1.64 * x + 1.23 * y;
    y = 1.64 * y - 1.23 * x;
    x = next;
    z *= 2.03;
  }
  return total;
}

function render(parts, index, image, top, height) {
  const stride = depth + 1;
  const scale = Math.min(29, height / 11);
  const haze = Math.min(1, height / 240);
  let previous = new Float32Array((width + 1) * stride).fill(1);
  let current = previous.slice();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x / 2, py = y / 2;
      const edgeX = smooth(clamp(Math.min(x, width - x - 1) / 105));
      const edgeY = smooth(clamp(Math.min(y, height - y - 1) / (height * .24)));
      let alpha = 0, light = 0;
      for (let z = 0; z < depth; z++) {
        const pz = (z - depth / 2) * 1.25;
        const i = (x + 1) * stride + z + 1;
        // Transport light from the upper left through the previous slab.
        const sun = mix(mix(previous[i], previous[i-stride], .58),
          mix(previous[i-1], previous[i-stride-1], .23), .22);
        let distance = 2.8;
        for (const p of parts) {
          const dx = (px-p[0]) / p[3], dy = (py-p[1]) / p[4], dz = (pz-p[2]) / p[5];
          distance = Math.min(distance, dx*dx + dy*dy + dz*dz);
        }
        if (distance >= 2.8) {
          current[i] = sun;
          continue;
        }

        // Turbulence erodes the surface. Optical thickness accumulates along
        // the ray, so the wisps stay translucent while the core hides a duck.
        const billow = turbulence(px / scale + index * 6.7, py / scale, pz / scale);
        const density = smooth(clamp(.31 + (1 - Math.sqrt(distance)) * 1.37 + billow / 30));
        const water = density * density * edgeX * edgeY;
        current[i] = sun * (1 - .045 * water);
        const scatter = (1 - alpha) * .135 * water;
        light += scatter * (sun * .91 + (1 - y / height) * .19);
        alpha += scatter;
      }
      if (!alpha) continue;
      const t = smooth(clamp(.06 + light / alpha));
      // Increase optical depth in the fine wisps without flattening the
      // light on the opaque core or giving the outermost fibers a hard edge.
      const coverage = alpha * edgeX * edgeY * (.62 + .38 * haze);
      const opacity = 1 - (1 - coverage) ** 1.35;
      // Both columns have exactly the same shape. Round once to 52 levels,
      // preserving 0 and 255 and the tap boundary at 78% opacity. Store that
      // channel losslessly so a second quantizer cannot shift the boundary.
      const channel = Math.round(51 * opacity) * 5;
      const pos = (((top + y) * 2 * width) + x) * 4;
      for (const night of [0, 1]) {
        const offset = pos + night * width * 4;
        image[offset] = night ? mix(60, 146, t) : mix(159, 255, t);
        image[offset+1] = night ? mix(83, 171, t) : mix(188, 255, t);
        image[offset+2] = night ? mix(132, 222, t) : mix(218, 253, t);
        image[offset+3] = channel;
      }
    }
    [current, previous] = [previous, current];
  }
}

async function build() {
  const height = Object.values(cottonRows).reduce((sum, h) => sum + h, 0);
  const raw = { width: width * 2, height, channels: 4 };
  const image = Buffer.alloc(raw.width * raw.height * 4);
  let top = 0;
  for (const [index, name] of Object.keys(cottonRows).entries()) {
    render(shapes[name], index, image, top, cottonRows[name]);
    top += cottonRows[name];
  }
  await sharp(image, { raw }).webp({ quality: 82, alphaQuality: 100, effort: 6 })
    .toFile(join(__dirname, "..", "images", "clouds.webp"));
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
