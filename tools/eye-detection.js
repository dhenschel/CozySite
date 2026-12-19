"use strict";

// Work on the padded, non-glowing square in the authoring tool only.
// The rain reads the saved coordinates and never scans a picture.
function detectDuckEyes(imageData) {
  const { width, height, data } = imageData || {};
  if (!Number.isInteger(width) || width !== height || width < 96 || width > 4096 ||
      data?.length !== width * height * 4) return null;

  // Downsample very large artwork for a bounded flood fill. A zero border
  // keeps left/right neighbours from wrapping into the following row.
  const step = Math.ceil(width / 1024);
  const start = Math.floor(step / 2);
  const cols = Math.ceil((width - start) / step) + 2;
  const rows = Math.ceil(height * .6 / step) + 2;
  const dark = new Uint8Array(cols * rows);
  for (let y = start, row = 1; y < height * .6; y += step, row++) {
    let p = row * cols + 1;
    for (let x = start; x < width; x += step, p++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] > 180 && data[i] < 74 && data[i + 1] < 74 && data[i + 2] < 74) dark[p] = 1;
    }
  }

  // A cream eyelid must stay inside the face. A nearby glasses frame,
  // a tinted face or a transparent area would show through as a seam.
  function hasClearRim(x, y, diameter) {
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      for (const r of [.60, .70]) {
        // The mask fades out diagonally near the bill.
        if (r > .60 && r * (.866 * Math.abs(dx) + .5 * dy) > .60) continue;
        const u = Math.floor(x + dx * diameter * r);
        const v = Math.floor(y + dy * diameter * r);
        const p = (v * width + u) * 4;
        if (data[p + 3] < 245 || data[p] < 230 || data[p + 1] < 227 || data[p + 2] < 224) return false;
      }
    }
    return true;
  }

  const stack = new Int32Array(dark.length);
  const eyes = [];
  function push(p) {
    if (!dark[p]) return;
    dark[p] = 0;
    stack[depth++] = p;
  }
  let depth = 0;
  for (let i = 0; i < dark.length; i++) {
    if (!dark[i]) continue;
    push(i);
    let left = cols, top = rows, right = 0, bottom = 0, pixels = 0;
    while (depth) {
      const p = stack[--depth];
      const x = p % cols, y = Math.floor(p / cols);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      pixels++;
      push(p - 1);
      push(p + 1);
      push(p - cols);
      push(p + cols);
    }
    const w = right - left + 1, h = bottom - top + 1;
    const fill = pixels / (w * h);
    const diameter = Math.max(w, h) * step;
    if (diameter < width * .05 || diameter > width * .13 ||
        Math.min(w, h) * step < diameter * .84 || fill < .57 || fill > .84) continue;

    const x = (left + right - 2) * step / 2 + start + .5;
    const y = (top + bottom - 2) * step / 2 + start + .5;
    if (x < width * .17 || x > width * .83 || y < height * .14 || y > height * .49 ||
        !hasClearRim(x, y, diameter)) continue;
    eyes.push([x / width, y / height, diameter / width]);
    if (eyes.length > 2) return null;
  }

  if (eyes.length !== 2) return null;
  eyes.sort((a, b) => a[0] - b[0]);
  const [a, b] = eyes;
  const diameter = Math.max(a[2], b[2]);
  const gap = b[0] - a[0];
  if (Math.min(a[2], b[2]) < diameter * .84 || Math.abs(a[1] - b[1]) > diameter * .28 ||
      gap < diameter * 2.4 || gap > diameter * 5.2 || Math.abs((a[0] + b[0]) / 2 - .5) > .08) return null;
  return eyes;
}

if (typeof module !== "undefined") module.exports = { detectDuckEyes };
