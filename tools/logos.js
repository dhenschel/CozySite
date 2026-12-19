"use strict";

// All lettering is drawn here. Each export is an independent vector graphic
// without fonts, scripts, external references or a link back to this page.
const ink = "#203753";
const white = "#fffefa";
const gold = "#ffca48";
const orange = "#f4a12d";

function svg(width, height, title, art) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
    viewBox="0 0 ${width} ${height}" role="img" stroke-linecap="round" stroke-linejoin="round">
    <title>${title}</title>${art}</svg>`;
}

function path(d, fill, stroke = "none", weight = 0) {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
}

function line(d, weight, color) {
  return path(d, "none", color, weight);
}

function circle(x, y, radius, fill, stroke = "none", weight = 0) {
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
}

function group(transform, art) {
  return `<g transform="${transform}">${art}</g>`;
}

function glint(x, y, scale, color, edge, weight) {
  return group(`translate(${x} ${y}) scale(${scale}) rotate(9)`,
    path("M0-19Q4-4 17 0Q4 4 0 19Q-4 4-17 0Q-4-4 0-19Z", color, edge, weight));
}

// Draw a silhouette around the entire word before painting the inner strokes.
function letters(glyphs, color, extra = 0) {
  return glyphs.map(([d, weight]) => line(d, weight + extra, color)).join("");
}

function snooze() {
  const glyphs = [
    ["M82 34C66 20 34 28 26 58C15 98 49 126 86 103", 29],
    ["M219 58Q244 55 268 57Q248 85 215 111Q242 109 268 111", 24],
    ["M306 56C304 83 300 110 325 110Q349 110 354 82M357 57L354 108C352 145 327 159 298 143", 25],
    ["M453 35C430 18 398 28 398 48C398 70 454 65 454 91C454 117 413 122 389 105", 26],
    ["M496 67L497 111", 26],
    ["M544 34L543 90Q543 119 571 107M523 61L566 58", 23],
    ["M600 90Q627 91 652 80C651 47 607 47 598 78C588 113 626 126 653 107", 20],
  ];
  const face = [
    circle(0, 0, 43, white, white, 15),
    path("M-43-5Q-22 52 21 29L30 21Q30 41-3 43Q-45 38-43-5Z", "#eee6d9"),
    circle(0, 0, 41, "none", ink, 8),
    line("M-30-9Q-23 0-15-9M15-9Q23 0 30-9", 6, ink),
    line("M-32 4L-26 5M27 5L32 4", 5, "#ffb8a5"),
    path("M-15 3C-18-1-11 0-8-3Q0-9 8-3C13 0 18-1 16 4C14 14-9 16-15 3Z", orange, ink, 3.5),
    line("M-7 1Q-1-3 5 0", 3, gold),
  ].join("");
  const duck = group("translate(151 81) rotate(-8)", face);
  const word = [
    letters(glyphs, white, 16),
    glint(496, 29, 1, white, white, 23),
    duck,
    letters(glyphs, ink),
    glint(496, 29, 1, gold, ink, 6),
  ].join("");
  return {
    name: "Schlummer", slug: "schlummer",
    caption: "Eine schlafende Ente im kleinen o. Über dem i wacht ein Stern.",
    iconCaption: "Im Browser-Tab rückt der Stern direkt zur schlafenden Ente.",
    word: svg(688, 182, "CozySite", group("translate(8 7)", word)),
    icon: svg(128, 128, "Schlummerente", group("translate(59 69) rotate(-8) scale(1.09)", face) +
      glint(101, 28, .98, white, white, 16) + glint(101, 28, .98, gold, ink, 6)),
  };
}

function feather() {
  // The underline emerges from the y and tapers into the feather's rachis.
  const glyphs = [
    ["M119 70C151 21 90 18 49 75C10 130 40 205 135 126", 25],
    ["M189 102C175 76 132 105 135 138C138 174 188 159 194 108Q194 97 185 102C178 111 195 123 227 102", 20],
    ["M224 103Q250 92 277 99Q244 128 214 155C234 144 255 169 288 138", 20],
    ["M311 98C273 179 321 166 364 104M364 101C341 161 341 202 292 211C263 216 268 186 324 175C389 163 477 199 596 207", 20],
    ["M489 67C525 21 464 21 425 55C370 104 501 94 469 139C450 165 399 165 394 140Q392 132 399 127", 23],
    ["M520 101C483 193 544 152 560 122", 20],
    ["M599 54C571 102 536 199 615 128M554 88L627 81", 20],
    ["M619 133C652 134 681 102 659 95C631 86 593 149 629 157Q657 165 687 133", 19],
  ];
  const plume = "M-8 9C-1-25 43-34 95-28Q77-19 65-8L81-13Q58 13 32 15L37 10Q19 18-8 9Z";
  const quill = path(plume, gold, ink, 7) + path("M-19 16Q17-3 66-19Q21-1-9 20Z", ink);
  const body = [
    letters(glyphs, ink, 12),
    circle(531, 63, 14, gold, ink, 6),
    letters(glyphs, white),
    group("translate(594 201) rotate(5) scale(1.09)", quill),
  ].join("");
  const icon = [
    line(glyphs[0][0], 41, ink),
    line(glyphs[0][0], 25, white),
    group("translate(102 135) rotate(-13) scale(.8)", quill),
  ].join("");
  return {
    name: "Federzug", slug: "federzug",
    caption: "Der Schwung des y führt unter dem Namen bis zur goldenen Feder.",
    iconCaption: "Die Feder schließt den Bogen des großen C.",
    word: svg(720, 268, "CozySite", group("translate(0 14) rotate(-6 355 122)", body)),
    icon: svg(188, 188, "C mit Feder", group("translate(-3 -2)", icon)),
  };
}

function cloud() {
  const upper = [
    ["M144 78C110 48 78 79 82 109C85 134 117 141 143 122", 29],
    ["M218 67C166 66 162 133 216 133C271 133 268 66 218 67Z", 28],
    ["M286 71L352 69L285 132L352 130", 27],
    ["M383 68L415 103L445 69M415 102L415 132", 28],
  ];
  const lower = [
    ["M144 175C118 157 83 169 86 185C88 202 150 193 147 217C144 238 102 236 82 222", 26],
    ["M186 171H238M212 172V230M184 231H239", 26],
    ["M277 171L350 169M314 174L314 230", 27],
    ["M452 169H390V230H455M392 199H439", 25],
  ];
  const outline = `M71 219C5 214 0 129 61 114C44 56 119 15 167 49
    C212-9 292-3 330 45C392 1 472 44 465 107C535 106 544 210 478 218
    C462 269 401 286 359 262C311 302 238 296 210 268C157 308 76 286 71 219Z`;
  const shade = `M71 219Q34 215 26 176Q50 202 91 196Q111 264 211 238Q283 276 356 236
    Q426 254 462 196Q497 205 522 168Q518 207 478 218
    C462 269 401 286 359 262C311 302 238 296 210 268C157 308 76 286 71 219Z`;
  const shape = `M15 88C-5 72 9 44 30 43C29 8 85-1 94 40C127 37 135 94 100 95
    C85 114 66 114 56 105Q33 115 15 88Z`;
  const word = [
    path(outline, white, white, 19),
    path(shade, "#cef0ff"),
    path(outline, "none", ink, 8.5),
    group("translate(23 14) scale(.92)", letters(upper, ink) + letters(lower, "#307cb7")),
    glint(496, 72, 1.68, white, white, 13),
    glint(496, 72, 1.68, gold, ink, 5),
    glint(49, 223, 1.15, white, white, 16),
    glint(49, 223, 1.15, gold, ink, 6),
  ].join("");
  return {
    name: "Wolkenpost", slug: "wolkenpost",
    caption: "Zwei Zeilen in einer Wolke. Die kompakte Form lässt Platz für neue Tiere.",
    iconCaption: "In der kleinen Wolke nimmt ein Stern den Platz des Schriftzugs ein.",
    word: svg(576, 354, "CozySite", group("translate(17 24) rotate(-5 270 150)", word)),
    icon: svg(142, 142, "Wolke mit Stern", group("translate(6 10) rotate(-5 65 61)",
      path(shape, white, white, 14) + path(shape, "none", ink, 7) + glint(66, 64, 1.55, gold, ink, 4))),
  };
}

function horizon(night) {
  const bold = [
    ["M102 39A50 50 0 1 0 102 115", 24],
    ["M168 56A35 35 0 1 0 168 126A35 35 0 1 0 168 56", 21],
    ["M237 57H294L236 125H296", 20],
    ["M324 56V95A31 31 0 0 0 386 95M386 56V128C386 155 358 172 331 156", 21],
  ];
  const slim = [
    ["M488 40C465 17 417 23 419 55C421 86 496 66 494 99C492 133 436 134 415 111", 13],
    ["M529 70V125M584 33V105Q584 129 612 124M562 58H608", 13],
    ["M637 91H704A33 33 0 1 0 694 116", 13],
  ];
  const edge = night ? "#18284d" : white;
  const fill = night ? white : ink;
  const clock = night
    ? path("M-3-19A20 20 0 1 0 20 4Q-4 11-3-19Z", "#ffda79") + glint(13, -11, .38, white, white, 3)
    : circle(0, 0, 13, "#ffb621") + Array.from({ length: 8 }, (_, i) =>
        group("rotate(" + i * 45 + ")", line("M0-20V-23", 5, orange))).join("");
  const form = group("translate(529 33)", circle(0, 0, 31, edge) + clock);
  return {
    name: "Tagtraum", slug: night ? "tagtraum-nacht" : "tagtraum-tag",
    caption: "Der Punkt über dem i wechselt mit dem Himmel zwischen Sonne und Mond.",
    iconCaption: "Das C umrahmt am Tag die Sonne und bei Nacht die Mondsichel.",
    word: svg(730, 190, "CozySite", group("translate(6 4)", letters([...bold, ...slim], edge, 12) + form + letters([...bold, ...slim], fill))),
    icon: svg(150, 150, "Himmel im C", group("translate(6 -2)",
      letters([bold[0]], edge, 12) + letters([bold[0]], fill) +
      group("translate(93 77) scale(1.17)", circle(0, 0, 27, edge) + clock))),
  };
}

const byId = id => document.getElementById(id);
const theme = byId("night");
const preview = byId("preview");
const art = byId("art");
const options = byId("options");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const designs = [snooze(), feather(), cloud(), horizon(false)];
const inputs = [];
let current = 0, raining = false;

function url(art) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(art);
}

for (const [index, design] of designs.entries()) {
  const label = document.createElement("label");
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "design";
  radio.autocomplete = "off";
  radio.addEventListener("change", () => select(index));
  const image = new Image();
  image.src = url(design.word);
  image.alt = "";
  image.draggable = false;
  label.append(radio, image, design.name);
  options.append(label);
  inputs.push(radio);
}

function select(index) {
  current = (index + designs.length) % designs.length;
  const design = designs[current];
  inputs[current].checked = true;
  const word = url(design.word), icon = url(design.icon);
  const isIcon = art.dataset.open === "true";
  byId("large").src = isIcon ? icon : word;
  byId("large").classList.toggle("is-icon", isIcon);
  byId("brand").src = byId("download").href = word;
  byId("iconPreview").src = byId("tabIcon").src = byId("favicon").href = byId("downloadIcon").href = icon;
  byId("favicon").type = "image/svg+xml";
  byId("download").download = "cozysite-" + design.slug + ".svg";
  byId("downloadIcon").download = "cozysite-" + design.slug + "-icon.svg";
  byId("caption").textContent = isIcon ? design.iconCaption : design.caption;
  byId("download").classList.toggle("preferred", !isIcon);
  byId("downloadIcon").classList.toggle("preferred", isIcon);
  byId("active").textContent = design.name;
  if (!raining && !reduced.matches) {
    byId("large").animate([
      { opacity: .4, transform: "translateY(7px) scale(.98)" },
      { opacity: 1, transform: "none" },
    ], { duration: 230, easing: "cubic-bezier(.16,.76,.22,1)" });
  }
}

function togglePreview() {
  raining = !raining;
  preview.setAttribute("aria-pressed", String(raining));
  art.hidden = raining;
  byId("gallery").hidden = raining;
  byId("switcher").hidden = !raining;
  if (raining) {
    if (!dayDuck.src) {
      dayDuck.src = "../images/ducks/web/icon.png";
      nightDuck.src = "../images/ducks/web/glowing_vesion/duck_glow.webp";
    }
    byId("next").focus({ preventScroll: true });
  } else {
    inputs[current].focus({ preventScroll: true });
  }
  syncWeather();
}

function switchTheme() {
  document.documentElement.classList.toggle("night-mode", theme.checked);
  designs[3] = horizon(theme.checked);
  options.querySelector("label:last-child img").src = url(designs[3].word);
  select(current);
  requestDuckFrame();
}

theme.addEventListener("change", switchTheme);
art.addEventListener("click", () => {
  const showIcon = art.dataset.open !== "true";
  art.dataset.open = String(showIcon);
  const label = showIcon ? "Logo ansehen" : "Icon ansehen";
  art.setAttribute("aria-label", label);
  art.querySelector("span").textContent = label;
  select(current);
});
preview.addEventListener("click", togglePreview);
byId("back").addEventListener("click", togglePreview);
byId("prev").addEventListener("click", () => select(current - 1));
byId("next").addEventListener("click", () => select(current + 1));
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === "Escape" && raining) togglePreview();
  if (event.target.name === "design") return; // Native radio keyboard navigation.
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    select(current + (event.key === "ArrowLeft" ? -1 : 1));
  }
});

// Use the actual site sky. The gallery holds a still frame so the artwork can
// be judged against the same background. Only the rain preview runs a loop.
const DESKTOP_LAYOUT_BREAKPOINT = 921;
const randomBetween = (a, b) => a + Math.random() * (b - a);
const versionedUrl = file => "../" + file;
const clouds = createCloudField();
const stars = createStarField();
const cirrus = createCirrusField(document.querySelector(".cirrus"));
const dayDuck = new Image(), nightDuck = new Image();
dayDuck.onload = nightDuck.onload = requestDuckFrame;
const canvas = byId("weather"), ctx = canvas.getContext("2d");
const settings = {
  skyStyle: "cotton", cloudCount: 12, cloudSpeed: 20,
  cloudSize: 300, cloudSizeVariance: 85, cloudShapeVariance: 100,
  starCount: 60, starSize: 6, starSizeVariance: 75,
};
let scheduled = 0, previous = 0, elapsed = 0;

function requestDuckFrame() {
  if (!scheduled && !document.hidden) scheduled = requestAnimationFrame(drawSky);
}

function sprite({ image }, x, y, width, height, opacity = 1) {
  ctx.globalAlpha = opacity;
  ctx.drawImage(image, x - width / 2, y - height / 2, width, height);
}

function drawSky(now) {
  scheduled = 0;
  const paused = !raining || reduced.matches;
  const dt = previous && !paused ? Math.min(100, now - previous) : 0;
  previous = paused ? 0 : now;
  elapsed += dt;
  const width = innerWidth, height = innerHeight;
  const mobile = width < DESKTOP_LAYOUT_BREAKPOINT;
  const count = mobile ? 10 : 15;
  if (width !== canvas.width || height !== canvas.height) {
    canvas.width = width;
    canvas.height = height;
    settings.cloudCount = mobile ? 5 : 16;
    settings.starCount = mobile ? 27 : 60;
  }
  const night = theme.checked;
  ctx.clearRect(0, 0, width, height);
  if (night) stars(now, width, height, paused, sprite, settings);
  const parts = clouds.update(now, width, height, count, night, paused, settings);
  const duck = night ? nightDuck : dayDuck;
  let layer = 0;
  for (let i = 0; i <= count; i++) {
    while (layer < parts.length && parts[layer].before === i) {
      const part = parts[layer++];
      sprite(part.asset, part.x, part.y, part.width, part.height);
    }
    if (!raining || i === count || !duck.naturalWidth) continue;
    const depth = .4 + 1.35 * (i / (count - 1)) ** 1.35;
    const time = i * .56984 + elapsed * (.2 + .8 * depth) / 14000;
    const size = (mobile ? 62 : 82) * depth * (night ? 1229 / 950 : 1);
    const x = ((i * .754877 + .5) % 1) * width + Math.sin(time * 6 + i) * 15;
    const y = time % 1 * (height + size) - size / 2;
    ctx.save();
    ctx.globalAlpha = .68 + .32 * Math.min(depth, 1);
    ctx.translate(x, y);
    ctx.rotate(Math.sin(i + 8 * time) * .37);
    ctx.drawImage(duck, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  if (!paused) requestDuckFrame();
}

function syncWeather() {
  cirrus(55, 20, !raining || reduced.matches || document.hidden);
  requestDuckFrame();
}

window.addEventListener("resize", requestDuckFrame);
reduced.addEventListener("change", syncWeather);
document.addEventListener("visibilitychange", syncWeather);
syncWeather();
switchTheme();
