// Seven reusable pieces share the rain renderer's texture array with the ducks
// and stars. Keep their canvases for picking ducks through transparent areas.
// Each volume is 512 pixels wide. Its natural height also determines its
// row in the two-column texture baked by tools/render-clouds.cjs.
const cottonRows = { crown: 416, left: 304, right: 248, base: 176, mound: 480, billow: 224, bank: 120 };
if (typeof module !== "undefined") module.exports = { cottonRows };

function createCloudSprites(night, style, atlas) {
  function sprite(height, paint) {
    const image = document.createElement("canvas");
    image.width = 512;
    image.height = height;
    paint(image.getContext("2d", { willReadFrequently: true }));
    return { image, sourceWidth: image.width, sourceHeight: image.height };
  }

  if (style === "cotton" && atlas?.naturalWidth) {
    // tools/render-clouds.cjs bakes two lighting conditions for every volume.
    const width = atlas.naturalWidth / 2;
    let top = 0;
    const sprites = {};
    for (const [name, height] of Object.entries(cottonRows)) {
      sprites[name] = sprite(height, ctx => {
        ctx.drawImage(atlas, night ? width : 0, top, width, height, 0, 0, 512, height);
      });
      top += height;
    }
    return sprites;
  }

  function puff(height, color, shape, highlight) {
    return sprite(height * 2, ctx => {
      ctx.scale(2, 2);
      const path = new Path2D(shape);
      ctx.fillStyle = style === "plain" ? color : night ? "#5265a4" : "#b5dafa";
      ctx.fill(path);
      if (style === "plain") return;
      // Cel shading stays inside its own lobe, including when a duck
      // passes between the lobes. Keep the top edges free of outlines.
      ctx.clip(path);
      ctx.save();
      ctx.translate(-4, -height * .11);
      ctx.fillStyle = color;
      ctx.fill(path);
      ctx.restore();
      if (highlight) {
        ctx.fillStyle = night ? "#dae7ff" : "#ffffff";
        ctx.fill(new Path2D(highlight));
      }
    });
  }

  if (style === "plain") {
    const [back, left, right, front] = night
      ? ["#5d7cae", "#738fc0", "#85a1cf", "#9eb6df"]
      : ["#d3ebff", "#e2f3ff", "#edf8ff", "#ffffff"];
    return {
      crown: puff(152, back, "M47 148Q4 148 4 105Q4 4 105 4H151Q252 4 252 105Q252 148 209 148Z"),
      left: puff(112, left, "M56 108A52 52 0 0 1 56 4H193Q252 4 252 63Q252 108 207 108Z"),
      right: puff(122, right, "M32 118Q4 118 4 90Q4 4 90 4H195A57 57 0 0 1 195 118Z"),
      base: puff(60, front, "M30 56A26 26 0 0 1 30 4H226A26 26 0 0 1 226 56Z"),
      mound: puff(152, back, "M32 148Q4 148 4 120Q4 4 131 4H182Q252 4 252 74Q252 148 178 148Z"),
      billow: puff(152, back, "M74 148Q4 148 4 78Q4 4 78 4H102Q252 4 252 120Q252 148 224 148Z"),
      bank: puff(60, front, "M18 56A14 14 0 0 1 18 28H76Q83 4 114 4H226A26 26 0 0 1 226 56Z"),
    };
  }

  // Rounded shoulders and a warm, scalloped front echo the duck's feathers.
  const [back, left, right, front] = night
    ? ["#95a7df", "#8195ce", "#9cadde", "#b5c5ee"]
    : ["#fff6df", "#ebf5ff", "#fffaec", "#fffdf7"];
  return {
    crown: puff(206, back, `M4 128 C4 89 26 58 61 51 C76 17 108 3 143 3
      C202 3 252 54 252 123 C252 185 193 202 124 202 C41 202 4 185 4 128Z`,
      "M86 46Q99 17 130 17Q145 18 136 25Q111 31 96 50Q82 60 86 46Z"),
    left: puff(156, left, `M5 101 C5 73 23 54 52 54 C61 22 89 5 124 5
      C189 5 251 43 251 98 Q251 145 146 146 C113 146 93 141 89 137
      C58 163 5 143 5 101Z`, "M73 40Q85 17 113 17Q129 20 113 27Q95 32 83 45Q69 53 73 40Z"),
    right: puff(160, right, `M4 87 C4 33 49 4 104 4 C150 4 177 27 185 49
      C224 44 252 68 252 103 C252 143 210 157 177 144 C158 162 122 156 112 149
      C50 156 4 147 4 87Z`, "M38 44Q52 19 83 17Q98 18 84 26Q62 31 48 47Q33 57 38 44Z"),
    base: puff(92, front, `M4 53 C4 31 30 18 57 23 C78 -1 124 0 147 17
      C176 7 202 14 212 30 C235 25 252 40 252 56 C252 75 225 83 196 77
      C177 90 151 90 126 83 C98 94 70 88 60 81 C27 86 4 73 4 53Z`),
    mound: puff(190, back, `M5 129 C5 80 46 61 71 65 C78 34 104 28 123 31
      C155 -16 228 3 233 71 C269 103 254 166 198 174 Q152 194 82 182
      Q5 182 5 129Z`, "M139 34Q155 11 179 16Q188 20 179 24Q160 26 149 38Q135 45 139 34Z"),
    billow: puff(190, back, `M3 121 C3 61 37 4 91 4 C127 4 151 18 168 48
      C205 35 250 64 252 113 C255 169 221 188 130 186 Q3 188 3 121Z`,
      "M34 57Q45 24 77 18Q93 16 81 26Q57 37 44 61Q31 72 34 57Z"),
    bank: puff(84, front, `M16 63 Q16 37 52 39 C68 10 97 12 111 19 C146 -6 190 6 207 37
      Q242 33 248 62 C249 75 223 76 201 76 H45 Q16 77 16 63Z`),
  };
}

// Relative height, crown center and span, left and right spans and rises,
// then the width and rise of the lower bank. Interpolate these dimensions
// together so every position of the shape slider keeps the pieces joined.
const cloudProfiles = [
  [.46, .48, .57, .47, .60, .51, .67, .78, .38],
  [.26, .63, .42, .62, .68, .39, .58, .88, .40],
  [.66, .40, .72, .46, .50, .58, .69, .78, .44],
  [.34, .29, .52, .43, .55, .66, .77, .83, .41],
  [.52, .60, .61, .57, .68, .46, .51, .72, .45],
  [.235, .40, .44, .49, .57, .59, .76, .88, .47],
  [.57, .45, .54, .52, .72, .47, .52, .76, .43],
  [.41, .67, .55, .64, .79, .40, .56, .70, .44],
  [.23, .54, .58, .48, .62, .46, .71, .91, .39],
  [.53, .39, .66, .53, .51, .57, .86, .86, .43],
  [.46, .39, .75, .41, .63, .53, .52, .66, .43],
  [.36, .51, .78, .35, .39, .54, .90, .85, .42],
];

// The volume shapes differ in height as well as silhouette. Vary their
// scale and placement, never stretch their texture to fit a cartoon outline.
const cottonProfiles = [
  ["crown", "left", "right", "base"],
  ["right", "billow", "base", "bank"],
  ["mound", "right", "left", "base"],
  ["left", "base", "billow", "bank"],
  ["crown", "billow", "right", "base"],
  ["billow", "base", "bank", "bank"],
  ["left", "mound", "billow", "base"],
  ["left", "right", "base", "bank"],
  ["billow", "bank", "base", "bank"],
  ["crown", "billow", "mound", "base"],
  ["left", "right", "billow", "base"],
  ["right", "base", "left", "bank"],
];

function layoutCloud(cloud, variation, style) {
  const shape = cloudProfiles[cloud.profile];
  const [aspect, x, span, left, leftRise, right, rightRise, base, baseRise] =
    cloudProfiles[0].map((v, i) => v + (shape[i] - v) * variation);
  const cotton = style === "cotton";
  const height = style === "plain" ? aspect * .64 : aspect;
  const profile = variation === 0 ? 0 : cloud.profile;
  const names = cotton ? cottonProfiles[profile] : [
    ["crown", "mound", "billow"][profile % 3], "left", "right", profile % 2 ? "bank" : "base",
  ];
  function place(i, center, width, bottom, rise) {
    const part = cloud.parts[i];
    part.part = names[i];
    part.span = width;
    part.rise = cotton ? width * cottonRows[part.part] / 512 : rise * height;
    part.offsetX = center - .5;
    // The tall volumes have a larger translucent fringe at the foot.
    // Align their dense lower edges with the rest of the cloud.
    part.offsetY = (bottom - .5) * height - part.rise / 2;
    if (cotton) part.offsetY += .13 * (part.rise - .2);
  }
  place(0, x, span, .89, .89);
  place(1, left / 2, left, .93, leftRise);
  place(2, 1 - right / 2, right, .93, rightRise);
  place(3, .50 + (x - .5) * .22, base, 1, baseRise);
  cloud.variation = variation;
  cloud.style = style;
}

// Give each cloud the space between the midpoints to its neighbors. Ducks
// can pass through that interval, but no other cloud can cut into it.
function orderClouds(clouds, count) {
  // Hidden slots keep their motion but must not pin an obsolete palette.
  for (let i = count; i < clouds.length; i++) {
    for (const part of clouds[i].parts) part.asset = null;
  }
  const ordered = clouds.slice(0, count).sort((a, b) => a.depth - b.depth);
  return ordered.flatMap((cloud, i) => {
    // A single distant cloud should not span the entire flock.
    const start = Math.max(cloud.depth - .12, i === 0 ? 0 : (ordered[i - 1].depth + cloud.depth) / 2);
    const end = Math.min(cloud.depth + .12, i === count - 1 ? 1 : (cloud.depth + ordered[i + 1].depth) / 2);
    cloud.parts.forEach((part, j) => {
      // The bank keeps one distance even when ducks pass between slices.
      part.cloudDepth = cloud.depth;
      part.depth = start + (end - start) * (j + .5) / cloud.parts.length;
    });
    return cloud.parts;
  });
}

// A single feathered texture drifts behind the canvas. Let the browser
// composite it separately so it doesn't consume a rain texture or draw call.
function createCirrusField(layer) {
  // Height (%), width (vw), angle, mirror, density, phase, seconds per pass.
  const tracks = [
    [ 6, 73, -4,  1, .81, .46, 210],
    [14, 58,  3, -1, .76, .71, 210],
    [23, 64, -2, -1, .87, .33, 245],
    [31, 69, -5,  1, .78, .96, 210],
    [36, 44,  2,  1, .69, .58, 245],
    [45, 70,  2, -1, .72, .21, 210],
    [58, 49, -4,  1, .51, .08, 245],
    [67, 69, -2,  1, .64, .83, 245],
  ].map(([level, width, angle, mirror, density, phase, seconds]) => {
    const wisp = document.createElement("i");
    wisp.style.top = level + "%";
    wisp.style.width = `max(${width}vw, ${width * 7}px)`;
    wisp.style.setProperty("--density", density);
    layer.append(wisp);
    const pose = ` translateY(-50%) rotate(${angle}deg) scaleX(${mirror})`;
    const motion = wisp.animate([
      { transform: "translateX(-110%)" + pose },
      { transform: "translateX(calc(100vw + 10%))" + pose },
    ], { duration: seconds * 1000, iterations: Infinity });
    motion.pause();
    motion.currentTime = phase * seconds * 1000;
    return motion;
  });

  let opacity, rate = 0;
  return (strength, speed, paused) => {
    if (opacity !== strength) {
      opacity = strength;
      layer.hidden = !strength;
      layer.style.setProperty("--strength", (strength || 0) / 100);
    }
    // An opacity adjustment should leave all eight running timelines alone.
    const next = paused || !strength || !speed ? 0 : speed / 100;
    if (rate === next) return;
    for (const motion of tracks) {
      if (!next) motion.pause();
      else {
        motion.updatePlaybackRate(next);
        if (!rate) motion.play();
      }
    }
    rate = next;
  };
}

// A near bank may be wide or very wide, but never a tiny distant wisp.
// Keep positive offsets so large clouds can still occur in the distance.
function cloudWidthScale(depth, offset, variation) {
  const spread = offset < 0 ? (1 - depth) ** 2 : 1;
  return (.66 + .63 * depth) * (1 + offset * spread * variation);
}

function createCloudField(releaseImage, duckScaleAt) {
  let sprites, palette;
  const cottonAtlas = new Image();
  cottonAtlas.decoding = "async";
  cottonAtlas.onload = cottonAtlas.onerror = requestDuckFrame;
  cottonAtlas.src = versionedUrl("images/clouds.webp");
  let style;
  const desktopClouds = [
    // Phase of the journey, vertical position, depth, profile, size offset.
    // Each of the two speeds has four evenly spaced phases in the first
    // eight slots. Slots 9–16 fill their gaps without moving existing clouds.
    // Front slots arrive sparsely as count grows and track the upper/lower
    // margins. The middle of the screen belongs to distant clouds.
    [.410, .14, .13, 1, -.28],
    [.660, .55, .07, 2, -.33],
    [.160, .69, .24, 5,  .55],
    [.785, .20, .43, 3,  .12],
    [.910, .45, .19, 7, -.21],
    [.285, .32, .32, 6,  .42],
    [.535, .89, .72, 7,  .08],
    [.035, .85, .27, 8, -.51],
    [.660, .24, .38, 9, -.06],
    [.285, .53, .09, 10, -.49],
    [.535, .35, .04, 5, -.28],
    [.910, .65, .46, 6, -.18],
    [.035, .42, .22, 4, -.52],
    [.785, .78, .16, 3, -.15],
    [.410, .80, .54, 7,  .09],
    [.160, .09, .84, 1,  .27],
    [.225, .69, .30, 0, -.18],
    [.475, .24, .11, 6, -.47],
    [.725, .36, .34, 8,  .19],
    [.975, .90, .60, 3, -.22],
  ].map(([phase, level, depth, profile, offset]) => ({
    phase, level, depth, profile, offset, wave: Math.random() * Math.PI * 2,
    parts: Array.from({ length: 4 }, () => ({})),
  }));
  // Keep all four distant phases among the first five clouds, paired with
  // the low foreground bank instead of a second cloud near the header.
  const mobileClouds = desktopClouds.slice();
  [mobileClouds[3], mobileClouds[6]] = [mobileClouds[6], mobileClouds[3]];
  let clouds;
  let lastFrame = 0;
  let active = 0;
  let slices = [];
  const previous = {};

  function update(now, width, height, count, night, paused, settings, speedFactor = 1, maxDuckSize = 0) {
    const dt = lastFrame && !paused ? Math.min((now - lastFrame) / 1000, .1) * settings.cloudSpeed / 100 : 0;
    // Wind transports the whole bank. Its rise and billowing keep their
    // own pace, even as the distance covered per frame changes in a gust.
    const travel = dt * speedFactor;
    lastFrame = paused ? 0 : now;
    const key = settings.skyStyle + (night ? "-night" : "-day");
    // A stationary sky can reuse the same slices for drawing and hit tests.
    // Duck count still matters because it sets the depth of every slice.
    if (!dt && palette === key && previous.width === width && previous.height === height &&
        previous.count === count && previous.maxDuckSize === maxDuckSize &&
        active === settings.cloudCount && previous.size === settings.cloudSize &&
        previous.spread === settings.cloudSizeVariance && previous.shape === settings.cloudShapeVariance) {
      return slices;
    }
    if (palette !== key) {
      // Avoid flashing cartoon shapes while the default sky is loading.
      // A failed download falls back to Comic, even on a paused frame.
      if (settings.skyStyle === "cotton" && !cottonAtlas.complete) return [];
      style = settings.skyStyle === "cotton" && !cottonAtlas.naturalWidth ? "comic" : settings.skyStyle;
      if (sprites && releaseImage) {
        for (const sprite of Object.values(sprites)) releaseImage(sprite.image);
      }
      sprites = createCloudSprites(night, style, cottonAtlas);
      palette = key;
    }
    const mobile = width < DESKTOP_LAYOUT_BREAKPOINT;
    // Let banks extend beyond a phone's edges. In landscape allow extra
    // width so rotating the device doesn't shrink them into small puffs.
    const baseWidth = mobile
      ? Math.min(width * .65, height * .32 + Math.max(width, height) * .08)
      : Math.min(width * .155, height * .27);
    const unit = baseWidth * settings.cloudSize / 100;
    const sizeVariation = settings.cloudSizeVariance / 100 * (mobile ? .48 : 1);
    const variation = settings.cloudShapeVariance / 100;
    // Let even the widest moving shoulder clear the viewport before wrapping.
    const extent = .5 + .12 * variation;
    const layout = mobile ? mobileClouds : desktopClouds;
    const reorder = clouds !== layout || active !== settings.cloudCount;
    if (reorder) {
      clouds = layout;
      active = settings.cloudCount;
      slices = orderClouds(clouds, active);
    }
    if (reorder || previous.count !== count || previous.maxDuckSize !== maxDuckSize ||
        previous.unit !== unit || previous.spread !== settings.cloudSizeVariance) {
      const margin = count >= 3 ? 1 : 0;
      // Protect large ducks even with the cloud slider turned down. Use
      // the narrowest bank possible in each depth slot, not a moving puff
      // or a random duck, so animation and respawns never swap layers.
      // The minimum widths increase with depth. A single forward pass
      // suffices, and only when the layout or the size settings change.
      let limit = maxDuckSize && duckScaleAt ? 0 : count;
      for (const slice of slices) {
        const bank = unit * cloudWidthScale(slice.cloudDepth, -.65, sizeVariation);
        while (limit < count && 6 * maxDuckSize * duckScaleAt(limit) <= bank) limit++;
        const slot = Math.max(margin, Math.min(count - margin, Math.round(count * slice.depth)));
        slice.before = Math.min(limit, slot);
      }
    }
    previous.unit = unit;
    previous.maxDuckSize = maxDuckSize;
    previous.width = width;
    previous.height = height;
    previous.count = count;
    previous.size = settings.cloudSize;
    previous.spread = settings.cloudSizeVariance;
    previous.shape = settings.cloudShapeVariance;
    // Keep hidden slots in phase too, so increasing the count after a
    // long pause at a low setting doesn't introduce a cluster.
    for (let i = 0; i < clouds.length; i++) {
      const cloud = clouds[i];
      cloud.phase += travel / (cloud.depth < .26 ? 130 : 94);
      if (cloud.phase >= 1) {
        // Keep this depth slot on re-entry so other clouds and ducks
        // never jump across one another when an off-screen cloud wraps.
        cloud.phase--;
        if (cloud.depth >= .6) {
          // Prefer low, wide shapes where a tall bank could hide the ducks.
          const shapes = [1, 3, 5, 7, 8, 11];
          cloud.profile = shapes[Math.floor(Math.random() * shapes.length)];
          cloud.offset = randomBetween(-.55, .45);
        } else {
          cloud.profile = Math.floor(Math.random() * cloudProfiles.length);
          cloud.offset = randomBetween(-.65, .75);
        }
        cloud.variation = undefined;
      }
      if (i >= active) continue;
      const envelope = unit * cloudWidthScale(cloud.depth, cloud.offset, sizeVariation);
      // The soft atlas includes a translucent fringe. Leave that space
      // around the opaque vector silhouettes without moving their centers.
      const span = style === "cotton" ? envelope : envelope * .85;
      if (cloud.variation !== variation || cloud.style !== style) layoutCloud(cloud, variation, style);
      cloud.wave += dt * (.15 + cloud.depth * .16);
      // Include both off-screen margins in the journey. A new size changes
      // the distance travelled per second without changing the wrap time.
      const x = cloud.phase * width + (2 * cloud.phase - 1) * extent * envelope;
      const y = height * cloud.level + Math.cos(cloud.wave) * unit * .05;
      for (let j = 0; j < cloud.parts.length; j++) {
        const slice = cloud.parts[j];
        slice.asset = sprites[slice.part];
        // Stagger the build-up and decay of neighboring lobes. Grow upward
        // from their lower edges and keep both texture axes at the same scale.
        let growth = 0, drift = 0;
        if (variation) {
          const phase = cloud.wave * (1 + j * .09) + j * 2.2;
          const amplitude = variation * (j === 0 ? .19 : j === 3 ? .06 : .14);
          growth = amplitude * (.68 * Math.sin(phase) + .32 * Math.sin(phase * .57 + j));
          drift = amplitude * .28 * Math.cos(phase * .81);
        }
        slice.width = slice.span * span * (1 + growth);
        slice.height = slice.rise * span * (1 + growth);
        slice.x = x + (slice.offsetX + drift) * span;
        slice.y = y + (slice.offsetY - .38 * slice.rise * growth) * span;
      }
    }
    return slices;
  }

  return { update, get sprites() { return sprites; } };
}

// Only two star sprites are active at a time. Changing the artwork keeps
// the same stars, their positions and their twinkle phases.
function createStarField(releaseImage) {
  function sprite(style, warm) {
    const image = document.createElement("canvas");
    image.width = image.height = 64;
    const ctx = image.getContext("2d", { willReadFrequently: true });
    if (style === "plain") {
      ctx.fillStyle = warm ? "#fff" : "#cfe5ff";
      ctx.arc(32, 32, 17, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === "comic") {
      ctx.fillStyle = warm ? "#ffcf57" : "#fff3c9";
      ctx.fill(new Path2D("M29 4Q32 -2 35 4Q40 24 59 29Q66 32 59 35Q40 40 35 60Q32 66 29 60Q24 40 5 35Q-2 32 5 29Q24 24 29 4Z"));
      ctx.fillStyle = "#fff";
      ctx.fill(new Path2D("M32 17L36 28L46 32L36 36L32 47L28 36L18 32L28 28Z"));
    } else {
      const tint = warm ? "#ffe2b6" : "#c5dfff";
      const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(.18, "#ffffff");
      glow.addColorStop(.28, tint + "eb");
      glow.addColorStop(.4, tint + "54");
      glow.addColorStop(.64, tint + "19");
      glow.addColorStop(1, tint + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 64, 64);
    }
    return { image, sourceWidth: 64, sourceHeight: 64 };
  }

  let style, warm, cool;
  const stars = [];
  let lastFrame = 0;
  return function draw(now, width, height, paused, drawSprite, settings) {
    const dt = lastFrame && !paused ? Math.min(now - lastFrame, 100) : 0;
    lastFrame = paused ? 0 : now;
    if (style !== settings.skyStyle) {
      if (warm && releaseImage) {
        releaseImage(warm.image);
        releaseImage(cool.image);
      }
      style = settings.skyStyle;
      warm = sprite(style, true);
      cool = sprite(style, false);
    }
    // Keep existing stars in place when the user changes count or size.
    while (stars.length < settings.starCount) {
      const bright = stars.length % 4 === 0;
      stars.push({
        alpha: 0,
        warm: Math.random() < .35,
        brightness: bright ? 1 : randomBetween(.67, .97),
        offset: bright ? randomBetween(.35, 1) : randomBetween(-.7, -.1),
        x: randomBetween(.02, .98),
        y: randomBetween(.02, .94),
        phase: Math.random() * Math.PI * 2,
        speed: Math.PI / randomBetween(900, 2600),
      });
    }
    const spread = settings.starSizeVariance / 100;
    for (let i = 0; i < settings.starCount; i++) {
      const star = stars[i];
      if (dt || !star.alpha) {
        star.phase += star.speed * dt;
        const light = .83 + .11 * Math.sin(star.phase) + .06 * Math.sin(star.phase * 2.71);
        star.alpha = star.brightness * light;
      }
      const size = Math.max(1, settings.starSize * (1 + spread * star.offset));
      drawSprite(star.warm ? warm : cool, star.x * width, star.y * height, size, size, star.alpha);
    }
  };
}

// A gust carries several wisps of mist. Each wisp advects at its own speed
// through the same changing flow, separating and rejoining its neighbors.
function createWindField(container) {
  const trails = [
    { level: .30, progress: .43, speed: 110, phase: 0 },
    { level: .55, progress: .24, speed: 92, phase: 230 },
    { level: .18, progress: .52, speed: 130, phase: 350 },
    { level: .78, progress: .37, speed: 100, phase: 85 },
    { level: .45, progress: .90, speed: 120, phase: 275 },
    { level: .12, progress: .19, speed: 98, phase: 155 },
    { level: .26, progress: .81, speed: 111, phase: 405 },
    { level: .70, progress: .58, speed: 136, phase: 45 },
  ];
  let lastFrame = 0;
  let strength = "soft";
  let active = 0;
  const canvasWidth = 416;
  const canvasHeight = 192;

  // tools/render-wind.cjs bakes 1,344 hairlines into six small brushes.
  // Wait until a style needs them. A missing file still gives moving mist.
  const brushWidth = 224, brushHeight = 80, brushCount = 6;
  let atlas, mist, fog;
  let dirty = true;
  function loadMist() {
    if (atlas) return;
    atlas = new Image();
    atlas.decoding = "async";
    atlas.onload = atlas.onerror = () => {
      const valid = atlas.naturalWidth === brushWidth && atlas.naturalHeight === brushHeight * brushCount;
      mist = valid ? atlas : (fog ??= makeFog());
      if (active && (paint === paintFibers || paint === paintBreeze)) {
        dirty = true;
        requestDuckFrame();
      }
    };
    atlas.src = versionedUrl("images/wind.webp");
  }

  function drawMist(ctx, index, width, height) {
    if (mist === fog) {
      ctx.globalAlpha *= .65;
      ctx.drawImage(fog, -width / 2, -height / 2, width, height);
      return;
    }
    // Eight transparent rows were trimmed from both ends of each brush.
    const h = height * brushHeight / 96;
    ctx.drawImage(mist, 0, index % brushCount * brushHeight, brushWidth, brushHeight, -width / 2, -h / 2, width, h);
  }

  // Let small packets travel through a gust at different speeds. A pair
  // of traveling waves drives the local height and direction of the flow.
  function paintFibers({ ctx, distance, phase, shared }, strong, night) {
    if (!mist) return;
    // The soft brush has already been filtered at build time.
    ctx.imageSmoothingEnabled = shared || mist === fog;
    const flow = distance + phase;
    const density = (night ? .46 : 1.28) * (strong ? 1.3 : 1);
    const spread = strong ? 1.36 : 1;
    const bend = .11 * Math.sin(flow / 189);
    const reach = 229 + 48 * Math.cos(flow / 135);
    for (let i = 0; i < 24; i++) {
      const lane = i % 3 - 1;
      const t = (i / 24 + flow * (.0022 + lane * .00049)) % 1;
      const fade = Math.sin(t * Math.PI);
      const x = (t - .5) * reach;
      const wave = (x - flow * .31) / 61;
      const eddy = (x - flow * .64 + 12 * lane) / 29;
      const shear = lane * (12 + 10 * Math.sin(wave + .4)) * spread;
      const y = x * bend + 11 * Math.sin(wave) + 3 * Math.cos(eddy) + shear;
      const angle = bend + .18 * Math.cos(wave) - .1 * Math.sin(eddy)
        + lane * .16 * spread * Math.cos(wave + .4);
      const length = 92 + 35 * Math.sin(flow / 92 + i * 7.5);
      const breadth = (16 + 32 * (1 - t)) * spread * (1 + .2 * Math.cos(eddy));
      ctx.save();
      ctx.translate(canvasWidth / 2 + x, canvasHeight / 2 + y);
      ctx.rotate(angle);
      // Localized patches pass through the flow instead of brightening
      // the entire gust at once.
      const patch = .82 + .28 * Math.sin(eddy + lane + i * 1.3);
      ctx.globalAlpha = density * fade * patch * (lane ? .17 : .26);
      drawMist(ctx, i, length, breadth);
      ctx.restore();
    }
  }

  // Earlier soft-edged gusts use a round brush rather than individual fibers.
  function makeFog() {
    const image = document.createElement("canvas");
    image.width = image.height = 64;
    const brush = image.getContext("2d");
    const falloff = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    falloff.addColorStop(0, "#ffffff");
    falloff.addColorStop(.21, "#ffffffae");
    falloff.addColorStop(.44, "#ffffff53");
    falloff.addColorStop(.73, "#ffffff11");
    falloff.addColorStop(1, "#ffffff00");
    brush.fillStyle = falloff;
    brush.fillRect(0, 0, 64, 64);
    return image;
  }

  function wisp(ctx, flow, center, length, offset, thickness, density, rate) {
    const count = 20;
    const width = 4.5 * length / count;
    const progress = flow * rate;
    for (let i = 0; i < count; i++) {
      const t = (i / count + progress) % 1;
      const taper = Math.sin(t * Math.PI);
      const x = center + length * (t - .5);
      const y = 64 + 12 * Math.sin((x + flow * .48) / 75)
        + 4 * Math.cos((x - flow * .31) / 37)
        + offset * (.7 + .45 * Math.sin((x - flow) / 43));
      const height = thickness * (.42 + .58 * taper) * (1 + .21 * Math.sin((x + flow) / 29));
      ctx.globalAlpha = density * taper;
      ctx.drawImage(fog, x - width / 2, y - height / 2, width, height);
    }
  }

  function paintFog({ ctx, distance, phase }, strong, night) {
    fog ??= makeFog();
    ctx.translate(canvasWidth / 2 - 170, canvasHeight / 2 - 64);
    const flow = distance + phase;
    const bend = Math.sin(flow / 98);
    const shear = Math.cos(flow / 79);
    const density = (night ? .43 : 1.25) * (strong ? 1.28 : 1);
    const spread = strong ? 1.3 : 1;
    wisp(ctx, flow, 170 + 12 * bend, 242 + 12 * shear, 0, 23 * spread, .15 * density, .002);
    wisp(ctx, flow, 140 - 37 * shear, 132 + 24 * bend, 12 + 6 * shear, 13 * spread, .11 * density, .004);
    wisp(ctx, flow, 194 + 44 * bend, 108 - 26 * shear, -10 + 7 * bend, 16 * spread, .09 * density, .003);
  }

  const points = new Float32Array(2 * 101);

  // The two edges of the cartoon curl taper along the same moving path.
  function ribbon(ctx, steps, thickness) {
    ctx.beginPath();
    for (let side = 1; side >= -1; side -= 2) {
      for (let j = 0; j <= steps; j++) {
        const i = side > 0 ? j : steps - j;
        const prev = Math.max(i - 1, 0) * 2;
        const next = Math.min(i + 1, steps) * 2;
        const dx = points[next] - points[prev];
        const dy = points[next + 1] - points[prev + 1];
        const width = side * thickness * Math.sin(Math.PI * i / steps) / (Math.hypot(dx, dy) || 1);
        ctx.lineTo(points[2 * i] - dy * width, points[2 * i + 1] + dx * width);
      }
    }
    ctx.closePath();
    ctx.fill();
  }

  function paintCurl({ ctx, distance, phase }, strong, night) {
    ctx.translate(canvasWidth / 2 - 160, canvasHeight / 2 - 64);
    const flow = distance + phase;
    ctx.globalAlpha = night ? .63 : 1;
    ctx.fillStyle = "#ffffffcf";
    const bend = 1 + .14 * Math.sin(flow / 67);
    for (let i = 0; i <= 100; i++) {
      const x = 20 + i * 2.2;
      const turn = (x + flow * .78 + 390) % 470;
      const angle = Math.min(turn / 110, 1) * Math.PI * 2;
      const curveX = x + 37 * Math.sin(angle);
      const y = 76 + 9 * Math.sin((curveX + flow * .54) / 50) + 4 * Math.cos((curveX - flow) / 83);
      points[2 * i] = 30 + curveX;
      points[2 * i + 1] = y - 20 * bend * (1 - Math.cos(angle));
    }
    ribbon(ctx, 100, strong ? 2.6 : 1.95);
    ctx.fillStyle = "#ffffffa8";
    for (let i = 0; i <= 36; i++) {
      const x = 70 + 38 * Math.sin(flow / 73) + i * (2.5 + .55 * Math.cos(flow / 59));
      points[2 * i] = 30 + x;
      points[2 * i + 1] = 92 + 7 * Math.sin((x + flow * .54) / 50) + 3 * Math.cos(flow / 39);
    }
    ribbon(ctx, 36, strong ? 1.65 : 1.15);
  }

  function makeGlint(night) {
    const image = document.createElement("canvas");
    image.width = image.height = 32;
    const brush = image.getContext("2d");
    const glint = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    glint.addColorStop(0, night ? "#e5f1ff" : "#fff9db");
    glint.addColorStop(.26, "#fffde6c9");
    glint.addColorStop(.65, "#fffde641");
    glint.addColorStop(1, "#fffde600");
    brush.fillStyle = glint;
    brush.fillRect(0, 0, 32, 32);
    return image;
  }
  let warmDust, coolDust;

  function paintBreeze({ ctx, distance, phase }, strong, night) {
    const flow = distance + phase;
    const spread = strong ? 1.28 : 1;
    const haze = night ? .105 : .29;
    const glint = night ? (coolDust ??= makeGlint(true)) : (warmDust ??= makeGlint(false));

    // Fine mist follows the airflow. Heavier grains lag behind it and
    // travel in small arcs as the eddies carry them past one another.
    for (let i = mist ? 0 : 12; i < (strong ? 56 : 43); i++) {
      const vapor = i < 12;
      const seed = i * 1.73 + phase * .03;
      const mass = .5 + .5 * Math.sin(seed * 4.7);
      const rate = vapor ? .0016 : .00145 - mass * .0009;
      const t = (i * .618034 + flow * rate) % 1;
      const wake = Math.sin(t * Math.PI);
      const u = (t - .5) * (vapor ? 260 : 332);
      const swirl = flow * .022 + seed;
      const wave = (u - flow * .38) / 57;
      const lane = Math.sin(seed) * spread * (vapor ? 12 : 28);
      const x = u + (vapor ? 0 : 9 * Math.cos(swirl));
      const y = 14 * Math.sin(wave) + lane * (.73 + .33 * Math.cos(wave))
        + (vapor ? 3 : 10) * Math.sin(swirl);
      ctx.save();
      ctx.translate(canvasWidth / 2 + x, canvasHeight / 2 + y);
      ctx.rotate(.245 * Math.cos(wave) - lane / 57 * .33 * Math.sin(wave));
      if (vapor) {
        const w = 88 + 48 * mass;
        const h = (16 + 17 * (1 - t)) * spread;
        ctx.globalAlpha = haze * wake * (.8 + .2 * Math.cos(swirl));
        drawMist(ctx, i, w, h);
      } else {
        const radius = 1.24 + 1.8 * mass;
        const rx = radius * (strong ? 1.8 : 1.28);
        ctx.globalAlpha = (night ? .53 : .93) * wake * (.76 + .24 * Math.sin(swirl * .57));
        ctx.drawImage(glint, -rx, -radius, 2 * rx, 2 * radius);
      }
      ctx.restore();
    }
  }

  // Two slim, independently stretching strokes for the minimalist sky.
  function paintLines({ ctx, distance, phase }, strong, night) {
    const t = (distance + phase) / 77;
    const bend = 12 * Math.sin(t);
    const length = 105 + 21 * Math.cos(t * .81);
    ctx.translate(canvasWidth / 2, canvasHeight / 2);
    ctx.lineCap = "round";
    ctx.strokeStyle = night ? "#cee6ff85" : "#ffffffbc";
    ctx.lineWidth = strong ? 3.2 : 2;
    ctx.beginPath();
    ctx.moveTo(-length, -bend);
    ctx.bezierCurveTo(-52, bend * 1.8, 41, -bend * 1.8, length, bend);
    ctx.stroke();
    ctx.lineWidth *= .7;
    ctx.beginPath();
    ctx.moveTo(-52 + 28 * Math.sin(t), 14);
    ctx.quadraticCurveTo(8, 14 - bend * .5, 65 + 33 * Math.cos(t), 14);
    ctx.stroke();
  }

  const painters = {
    cotton: paintFibers, plain: paintLines, comic: paintCurl,
    fibers: paintFibers, fog: paintFog, curl: paintCurl, breeze: paintBreeze,
  };
  let paint = paintFibers;
  const previous = {};

  // Reserve the largest path (including stroke width and a guard band),
  // rather than allocating a full mist canvas for two fine lines.
  const inset = new Map([
    [paintLines, [76, 68]],
    [paintCurl, [52, 40]],
    [paintFog, [32, 38]],
    [paintBreeze, [0, 12]],
  ]);
  const full = [0, 0];

  function resizeTrail(trail, scale, ratio) {
    const { ctx } = trail;
    const canvas = ctx.canvas;
    const [insetX, insetY] = inset.get(paint) || full;
    const width = Math.round(canvasWidth * scale * ratio);
    const height = Math.round(canvasHeight * scale * ratio);
    const sx = width / canvasWidth;
    const sy = height / canvasHeight;
    // Keep the original subpixel phase by clipping whole backing pixels.
    const left = Math.floor(insetX * sx);
    const top = Math.floor(insetY * sy);
    canvas.width = width - 2 * left;
    canvas.height = height - 2 * top;
    trail.left = left * scale / sx;
    trail.top = top * scale / sy;
    canvas.style.left = trail.left + "px";
    canvas.style.top = trail.top + "px";
    canvas.style.width = (canvasWidth * scale - 2 * trail.left) + "px";
    canvas.style.height = (canvasHeight * scale - 2 * trail.top) + "px";
    ctx.setTransform(sx, 0, 0, sy, -left, -top);
    trail.scale = scale;
    trail.ratio = ratio;
    trail.painter = paint;
  }

  function configure(value, count, style) {
    paint = painters[style] || paintFibers;
    strength = value;
    active = value === "off" ? 0 : Math.min(count, trails.length);
    container.hidden = !active;
    dirty = true;
    if (active && (paint === paintFibers || paint === paintBreeze)) loadMist();
    for (const [i, trail] of trails.entries()) {
      if (i < active && !trail.ctx) {
        const canvas = document.createElement("canvas");
        container.append(canvas);
        trail.ctx = canvas.getContext("2d");
        trail.distance = 0;
      }
      if (!trail.ctx) continue;
      const canvas = trail.ctx.canvas;
      if (i >= active && !canvas.hidden) {
        // Release large high-DPI backing stores, preserving the gust's phase.
        canvas.width = canvas.height = 1;
        trail.scale = undefined;
      }
      canvas.hidden = i >= active;
    }
    if (container.hidden) lastFrame = 0;
  }

  // Weak software renderers can spend more time compositing a pair of
  // high-density wind surfaces than painting the entire rain. Draw soft
  // gusts just behind the stars on the reduced-resolution surface instead.
  const gustLayer = { ctx: null, shared: true, distance: 0, phase: 0 };
  function update(now, width, height, paused, night, speed, target = null, density = 1) {
    if (container.hidden) return;
    const dt = lastFrame && !paused ? Math.min((now - lastFrame) / 1000, .1) * speed / 100 : 0;
    lastFrame = paused ? 0 : now;
    const strong = strength === "fresh";
    const scale = Math.min(1.2, Math.max(.58, width / 1320));
    const span = canvasWidth * scale;
    // Soft mist has no extra detail above its brush resolution. Keep the
    // full screen density for tiny glints, ribbons and fine vector lines.
    const limit = paint === paintFibers || paint === paintFog ? 1.25 / scale : 2;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, limit);
    const shared = !!target && (paint === paintFibers || paint === paintFog);
    if (!shared && !previous.shared && !dt && !dirty && previous.width === width && previous.height === height &&
        previous.ratio === ratio && previous.night === night) return;
    previous.shared = shared;
    previous.width = width;
    previous.height = height;
    previous.ratio = ratio;
    previous.night = night;
    dirty = false;
    for (let i = 0; i < active; i++) {
      const trail = trails[i];
      const { ctx } = trail;
      const canvas = ctx.canvas;
      if (shared) {
        if (!canvas.hidden) {
          canvas.hidden = true;
          canvas.width = canvas.height = 1;
          trail.scale = undefined;
        }
      } else if (trail.scale !== scale || trail.ratio !== ratio || trail.painter !== paint) {
        canvas.hidden = false;
        resizeTrail(trail, scale, ratio);
      }
      const gust = 1 + .21 * Math.sin((trail.distance + trail.phase) / 58);
      const step = dt * trail.speed * gust * (strong ? 1.7 : 1);
      trail.distance += step;
      trail.progress = (trail.progress + step * scale / (width + span)) % 1;
      const x = (width + span) * trail.progress - span;
      const y = trail.level * height + scale * (18 * Math.sin((trail.distance + trail.phase) / 165) - canvasHeight / 2);
      if (shared) {
        if (x + span <= -1 || x >= width + 1) continue;
        target.save();
        const factor = scale * density;
        target.setTransform(factor, 0, 0, factor, x * density, y * density);
        target.imageSmoothingQuality = "low";
        gustLayer.ctx = target;
        gustLayer.distance = trail.distance;
        gustLayer.phase = trail.phase;
        paint(gustLayer, strong, night);
        target.restore();
        continue;
      }
      canvas.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      if (x + span - trail.left <= -1 || x + trail.left >= width + 1) continue;
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);
      ctx.save();
      paint(trail, strong, night);
      ctx.restore();
    }
  }

  return { configure, update };
}
