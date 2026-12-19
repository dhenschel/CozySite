// Faint ridges far beyond the edge of the detailed terrain. The lower
// layer dissolves into the map as our gaze moves past the horizon.
export function createHorizon(night) {
  const image = document.createElement("canvas");
  image.width = 1000;
  image.height = 360;
  const g = image.getContext("2d");
  const colours = night ? ["#53699d", "#405887", "#2c4977", "#204e65"]
    : ["#bfe4ef", "#a4d6e1", "#8bc8ce", "#85c7b7"];
  const shapes = [
    "M0 29Q80 -4 150 14T349 18T501 21Q573 37 662 17T819 12Q901 28 1000 13",
    "M0 44Q98 52 214 27T444 38Q502 57 617 43T776 38T1000 42",
    "M0 69Q35 40 158 57T340 65Q409 62 459 51T689 60Q811 70 871 49T1000 71",
    "M0 78Q85 63 200 83Q292 94 418 72T624 79T786 73T1000 86",
  ];
  shapes.forEach((shape, i) => {
    g.fillStyle = colours[i];
    g.fill(new Path2D(shape + "V360H0Z"));
  });
  // Soft strips of fields follow the contours. The distant river disappears
  // behind a nearer ridge, so no abrupt edge shows through the clouds.
  g.fillStyle = night ? "#77abba14" : "#d3ebaa3d";
  g.fill(new Path2D("M0 94Q174 109 326 89T610 94Q432 103 374 123T29 158L0 152Z M1000 91Q824 116 729 101L662 123Q900 163 1000 130Z"));
  g.fillStyle = night ? "#9deaff44" : "#e4faff88";
  g.fill(new Path2D("M676 76Q578 88 630 96C695 108 674 117 583 132Q536 141 506 178L448 178Q499 142 579 129C655 117 702 111 625 97Q576 88 676 76Z"));
  const hill = new Path2D("M0 140Q139 182 305 150T621 166Q700 186 817 148T1000 150V360H0Z");
  g.fillStyle = colours[3];
  g.fill(hill);
  g.fillStyle = night ? "#42788c42" : "#a8dbb75e";
  g.fill(hill);
  g.fillStyle = night ? "#143c5c61" : "#539da547";
  for (let i = 1; i < 145; i++) {
    const band = i % 4;
    const x = [200, 393, 806, 946][band] + 108 * Math.sin(i * 5.29);
    const y = 93 + 18 * band + 11 * Math.sin(x * .016) + 6 * Math.cos(i * 2.45);
    g.beginPath();
    g.ellipse(x, y, 4 + i % 9, 1 + i % 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  const fog = g.createLinearGradient(0, 0, 0, 360);
  fog.addColorStop(0, "#fff6");
  fog.addColorStop(.21, "#fff");
  fog.addColorStop(.63, "#fff");
  fog.addColorStop(1, "#fff0");
  g.globalCompositeOperation = "destination-in";
  g.fillStyle = fog;
  g.fillRect(0, 0, 1000, 360);
  return image;
}

// Bird's-eye illustration for the descent. All coordinates are in the same
// 2000-unit map. The water at (1000, 1000) is the camera's landing point.
export function createLandscape(side, night) {
  const map = document.createElement("canvas");
  map.width = map.height = side;
  const g = map.getContext("2d");
  g.scale(side / 2000, side / 2000);
  g.lineJoin = g.lineCap = "round";

  // Day and night share the same planting and terrain.
  let seed = 719;
  function roll() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const tone = (day, dark) => night ? dark : day;
  const shade = tone("#28684a38", "#09143155");
  const earth = tone("#ae824a", "#453952");
  const wood = tone("#704835", "#22203f");
  const foam = tone("#dffff2", "#98e8ff");
  const light = tone("#ffde75", "#ffd16e");
  const bank = tone("#54865a", "#142b47");
  const shallow = tone("#75e0ce", "#35869d");
  const river = tone("#47c7d7", "#2a648f");

  function place(x, y, scale, angle, draw) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(scale, scale);
    draw();
    g.restore();
  }

  function paint(path, fill, edge, width = 2) {
    if (typeof path === "string") path = new Path2D(path);
    if (fill) {
      g.fillStyle = fill;
      g.fill(path);
    }
    if (edge) {
      g.lineWidth = width;
      g.strokeStyle = edge;
      g.stroke(path);
    }
  }

  function oval(x, y, rx, ry, fill, angle = 0) {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    g.fill();
  }

  function halo(x, y, radius) {
    const grad = g.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, "#ffda77b0");
    grad.addColorStop(1, "#ffb43300");
    g.fillStyle = grad;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  const grass = g.createLinearGradient(0, 0, 800, 2000);
  grass.addColorStop(0, tone("#b9e488", "#36536c"));
  grass.addColorStop(.52, tone("#b5df74", "#367374"));
  grass.addColorStop(1, tone("#8bce70", "#2c506a"));
  g.fillStyle = grass;
  g.fillRect(0, 0, 2000, 2000);
  const hollow = tone("#55b36552", "#131e4938");
  const sunny = tone("#e6f99959", "#66a0b22c");
  paint("M0 0H1070C867 184 987 343 594 404S452 927 0 876Z", hollow);
  paint("M0 0H567C399 188 623 322 300 369S242 583 0 641Z", sunny);
  paint("M0 618Q432 565 404 802C369 1179 783 980 814 1238S198 1298 0 1601Z", hollow);
  paint("M2000 0V1242C1762 1328 1780 880 1543 954C1172 1075 1498 387 1165 419C982 439 1011 169 1110 0Z", hollow);
  paint("M2000 0V730C1853 704 1703 450 1400 509S1035 156 1167 0Z", sunny);
  paint("M0 2000V1559C302 1498 439 1240 631 1314S831 1525 989 1507C1311 1473 1078 1842 1627 2000Z", sunny);
  paint("M2000 2000H932C1494 1753 1074 1372 1585 1233Q1799 1198 2000 846Z", hollow);
  paint("M2000 2000H1476C1768 1662 1660 1351 2000 1365Z", sunny);
  paint("M603 818C658 639 880 751 1028 647C1163 548 1385 704 1340 852S1518 1248 1166 1320C975 1358 957 1240 772 1230S560 943 603 818Z", sunny);

  // Small opposing grass blades, grouped into patches instead of noise.
  const blades = new Path2D("M-8 -2l4 4 2 -7 M2 3l5 -5");
  for (let i = 0; i < 245; i++) {
    const x = roll() * 2000, y = roll() * 2000;
    const colour = roll() < .5 ? tone("#65aa566e", "#1744609c") : tone("#ffffb086", "#aff5e53a");
    for (let k = 0; k < 5; k++) {
      place(x + roll() * 98 - 49, y + roll() * 64 - 32, .48 + roll() * .63, roll() - .5,
        () => paint(blades, null, colour, 3.2));
    }
  }

  // Keep the crops and tree positions stable when adding flower patches.
  const fieldSeed = seed;
  const daisy = new Path2D("M-3 -5C-3 -10 3 -10 3 -5C10 -6 10 2 5 2C8 8 1 11 0 6C-3 11 -9 7 -5 2C-12 1 -8 -7 -3 -5");
  function blooms(x, y, radius, count) {
    for (let i = 0; i < count; i++) {
      const t = i * 2.4, u = radius * Math.sqrt(roll());
      place(x + Math.sin(t) * u, y + Math.cos(t) * u * .64, .48 + roll() * .76, t, () => {
        oval(2, 4, 9, 8, shade);
        paint(daisy, i % 3 ? tone("#fffceb", "#b2c7ee") : tone("#ff899d", "#d17798"));
        oval(0, 0, 3.2, 3.2, light);
      });
    }
  }
  for (const patch of [
    [252,383,60,12], [545,512,73,19], [650,485,50,12], [205,1119,53,9], [426,1396,60,8],
    [114,1618,78,11], [900,1772,63,12], [1149,1490,80,13], [1266,386,37,8],
    [1239,1129,46,9], [1202,1162,46,6], [798,1148,49,12], [840,1283,59,13],
    [708,1058,44,7], [728,849,41,9], [873,771,46,8], [1236,827,63,17], [994,1306,54,9],
    [1761,873,56,11], [1599,1097,79,16], [1441,1557,36,9], [1644,1788,66,8],
  ]) blooms(...patch);
  seed = fieldSeed;

  function stream(path) {
    paint(path, null, bank, 111);
    paint(path, null, tone("#fee198", "#9d8590"), 103);
    paint(path, null, shallow, 88);
    paint(path, null, river, 67);
    g.setLineDash([35, 91, 6, 125, 19, 61]);
    paint(path, null, foam, 3);
    g.setLineDash([]);
  }
  stream(new Path2D("M-70 825C217 697 217 752 362 530S750 422 694 184Q659 52 814 -113"));
  stream(new Path2D("M1462 2080C1353 1737 1644 1744 1741 1601S1866 1310 2100 1364"));

  // Layer all the banks before the dirt so that the forks join smoothly.
  const paths = [
    ["M-40 1612C237 1370 241 1257 426 1140S477 789 734 674S935 786 1119 540S1413 531 1636 653S1934 616 2100 790", 42],
    ["M506 1059C625 1093 593 1182 758 1321S1034 1318 1190 1454S1391 1690 1248 2100", 37],
    ["M1190 1454C1435 1436 1505 1177 1483 1017S1522 729 1636 653", 31],
    ["M660 717C507 635 448 532 321 451S210 159 84 -34", 32],
    ["M738 675Q729 773 829 826", 21],
    ["M1466 1219Q1582 1178 1723 1305T2040 1575", 21],
    ["M272 1275Q395 1292 496 1416", 22],
    ["M1391 1036L1483 1017", 21],
    ["M1130 424L1144 505M1650 524Q1578 567 1620 643", 18],
    ["M271 1095L320 1220M1342 1100Q1406 1104 1413 1034", 17],
  ].map(([d, width]) => [new Path2D(d), width]);
  for (const [curve, w] of paths) paint(curve, null, tone("#999e50", "#264159"), w + 6);
  for (const [curve, w] of paths) paint(curve, null, tone("#e6bc71", "#776176"), w);
  for (const [curve, w] of paths) paint(curve, null, tone("#ffe29b", "#9c8592"), w - 7);

  function bridge(x, y, angle) {
    place(x, y, 1, angle, () => {
      g.fillStyle = shade; g.fillRect(-64, -17, 137, 55);
      g.fillStyle = wood; g.fillRect(-67, -24, 134, 48);
      for (let i = -5; i < 6; i++) {
        g.fillStyle = i % 2 ? tone("#d79155", "#895362") : tone("#e8a765", "#8f6071");
        g.fillRect(i * 12 - 5, -20, 10.5, 40);
      }
      paint("M-68 -22H68M-68 22H68", null, wood, 9);
      paint("M-68 -24H68M-68 20H68", null, tone("#ffce88", "#c38178"), 4);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        oval(a * 64, b * 22, 6, 6, wood);
        oval(a * 64, b * 22 - 1, 4, 4, light);
      }
    });
  }
  bridge(387, 501, .68);
  bridge(1835, 1410, .77);

  function fence(x, y, length, angle) {
    place(x, y, 1, angle, () => {
      const rail = new Path2D();
      rail.moveTo(0, 0); rail.lineTo(length, 0);
      paint(rail, null, wood, 7);
      paint(rail, null, tone("#ffeab9", "#c0a3ab"), 4);
      const n = Math.round(length / 27);
      for (let i = 0; i <= n; i++) {
        const a = i * length / n;
        oval(a + 5, 6, 5, 9, shade, -.65);
        g.fillStyle = wood; g.fillRect(a - 5, -5, 10, 10);
        g.fillStyle = tone("#fff1cc", "#dfc3cc"); g.fillRect(a - 3, -4, 6, 6);
      }
    });
  }

  function field(x, y, width, height, angle, yellow) {
    place(x, y, 1, angle, () => {
      const plot = new Path2D();
      if (plot.roundRect) plot.roundRect(-width / 2, -height / 2, width, height, 25);
      else plot.rect(-width / 2, -height / 2, width, height);
      const green = tone("#599646", "#203851");
      const harvest = tone("#f2af49", "#845f70");
      const straw = tone("#ffe788", "#ce9776");
      paint(plot, yellow ? harvest : green, bank, 5);
      g.clip(plot);
      for (let i = -width / 2 + 8; i < width / 2; i += 17) {
        g.fillStyle = yellow ? straw : tone("#94c84c", "#64857c");
        g.fillRect(i, -height / 2 + 6, 12, height - 12);
        for (let j = 14; j < height - 8; j += 14) {
          oval(i + 5, j - height / 2, 4, 2, yellow ? harvest : green, roll() - .5);
        }
      }
    });
  }
  field(1300, 140, 320, 194, -.19, true);
  field(1594, 106, 222, 187, -.19, false);
  field(1810, 242, 170, 317, -.19, true);
  field(390, 1720, 385, 253, -.41, true);
  field(750, 1735, 188, 361, -.41, false);
  field(296, 931, 196, 94, .42, false);
  field(1619, 1423, 224, 137, .28, true);

  const roof = new Path2D("M-67 -44Q-35 -49 63 -45Q73 -18 66 44Q14 49 -68 43Q-73 1 -67 -44Z");
  function cottage(x, y, angle, scale, slate = false) {
    place(x, y, scale, angle, () => {
      const ridge = slate ? tone("#aadade", "#7880b2") : tone("#ffbb79", "#e08781");
      g.fillStyle = shade;
      g.fillRect(-51, -29, 136, 108);
      g.fillStyle = wood;
      g.fillRect(-62, 33, 124, 26);
      g.fillStyle = tone("#fff5cf", "#a2889e");
      g.fillRect(-59, 37, 118, 19);
      g.fillStyle = wood;
      g.fillRect(-9, 42, 18, 19);
      for (const u of [-38, 38]) {
        g.fillRect(u - 9, 43, 18, 11);
        g.fillStyle = night ? "#ffe17b" : "#75c9e6";
        g.fillRect(u - 7, 45, 14, 7);
        g.fillStyle = wood;
        g.fillRect(u - 1, 45, 2, 7);
        if (night) halo(u, 51, 35);
      }
      paint(roof, slate ? tone("#5385aa", "#394976") : tone("#cf6446", "#883c60"), wood, 4);
      paint("M-66 -41Q-22 -49 61 -43L66 -2H-68Z", slate ? tone("#83bcc7", "#535b92") : tone("#ff8959", "#bc5566"));
      for (let j = -55; j < 65; j += 14) {
        paint("M" + j + " -38v29m0 18v28", null, "#47204148", 3);
      }
      paint("M-69 0Q-7 -4 67 0", null, wood, 10);
      paint("M-69 -2Q-7 -6 67 -2", null, ridge, 6);
      g.fillStyle = shade; g.fillRect(-40, -23, 24, 24);
      g.fillStyle = wood; g.fillRect(-49, -32, 21, 21);
      g.fillStyle = tone("#fce9c7", "#be8893"); g.fillRect(-47, -30, 17, 17);
      g.fillStyle = wood; g.fillRect(-43, -26, 9, 9);
    });
  }
  cottage(1110, 368, -.2, 1.08);
  cottage(1363, 322, -.2, 1.1);
  cottage(1648, 491, .28, .85, true);
  cottage(495, 1445, -.43, 1.15);
  cottage(300, 1039, .38, 1.03, true);
  cottage(1332, 1045, -.23, 1.06);
  fence(226, 1632, 257, -.41);
  fence(96, 1169, 170, .31);
  fence(1132, 299, 179, -.19);
  fence(1630, 588, 171, .26);
  fence(1327, 1146, 114, -.28);
  fence(661, 1128, 145, .92);

  // The crown outline, two layers of leaf clusters and the flecks of light
  // are separate shapes. Each crown varies while the sun stays fixed.
  const greens = night ? [
    ["#162942", "#1a3b54", "#225167", "#477f8f"],
    ["#172144", "#20405e", "#326776", "#6db1ae"],
    ["#16334a", "#255158", "#428174", "#7bb190"],
    ["#30204e", "#5a3b78", "#925782", "#d196b0"],
  ] : [
    ["#275d49", "#237b50", "#3fa656", "#81cf60"],
    ["#317248", "#37944e", "#75be53", "#ade560"],
    ["#548a45", "#70b045", "#a3d449", "#d6ed6b"],
    ["#955563", "#eb8791", "#ffb5af", "#ffe4c5"],
  ];
  const crown = new Path2D("M-42 9C-54 2 -49 -17 -38 -19C-42 -34 -27 -45 -18 -40C-10 -52 10 -54 18 -40C32 -45 43 -33 42 -20C53 -13 52 6 46 12C51 26 37 39 29 38C23 49 9 50 0 46C-12 53 -31 46 -32 38C-45 38 -53 24 -42 9Z");
  const leaves = new Path2D("M-42 6C-51 -6 -47 -15 -35 -18C-41 -33 -28 -42 -17 -38C-10 -49 8 -51 18 -38C29 -43 43 -31 40 -18C49 -14 46 4 33 8Q28 24 11 19C0 37 -17 30 -21 19C-32 23 -43 15 -42 6Z");
  const sunLeaves = new Path2D("M-32 -11Q-39 -34 -17 -35Q7 -58 20 -29Q14 -32 7 -26Q-1 -14 -14 -20Q-21 -10 -32 -11Z M-21 -8Q-12 1 -4 -6Q-8 9 -21 -8Z M25 -17Q32 -23 34 -15Q33 -9 25 -17Z M-32 3Q-23 -1 -26 11Q-32 14 -32 3Z");
  function tree(x, y, r, type) {
    const [rim, dark, green, sun] = greens[type];
    oval(x + r * .19, y + r * .36, r, r * .92, shade, -.25);
    place(x, y, r / 50, roll() * .96 - .48, () => {
      g.scale(.87 + roll() * .24, 1);
      paint(crown, dark, rim, 3.5);
      paint(leaves, green);
      paint(sunLeaves, sun);
    });
  }
  function copses(x, y, rx, ry, count, colour = 0) {
    const spots = [];
    for (let i = 0; i < count; i++) {
      const t = i * 2.4, u = Math.sqrt((i + .4) / count);
      spots.push([x + rx * Math.sin(t) * u, y + ry * Math.cos(t) * u, 30 + roll() * 47,
        colour === 3 ? 3 : Math.min(2, colour + Math.floor(roll() * 2.25))]);
    }
    spots.sort((a, b) => a[1] - b[1]).forEach(args => tree(...args));
  }
  for (const grove of [
    [178,136,260,199,21], [455,137,125,185,14], [86,546,172,111,12,1],
    [922,43,143,214,21], [862,420,150,119,10,1], [1941,511,209,101,14],
    [1952,16,92,265,14], [1558,310,95,36,4,3], [84,926,72,194,10],
    [74,1271,119,141,12,1], [86,1824,168,250,24], [428,1995,322,89,12,1],
    [1103,1768,113,320,18], [1046,1642,91,60,5,3], [812,1496,184,63,8,1],
    [1655,914,109,144,13], [1915,1056,172,207,18,1], [1773,1101,72,76,5,3],
    [1761,1914,241,172,25], [1945,1710,94,83,7,1], [501,662,47,38,3,1],
    [446,847,44,77,5,3], [567,1252,104,75,7,1], [1237,592,72,46,5,1],
    [1152,1280,68,34,4,1], [1375,866,69,101,5,1], [1304,906,56,37,3,3],
    [677,943,52,81,5,1],
  ]) copses(...grove);
  tree(1257, 958, 41, 2);
  tree(965, 759, 51, 3);
  tree(1047, 744, 38, 1);
  tree(860, 1195, 63, 3);
  tree(948, 1242, 44, 2);

  // The wide strokes make concentric banks even at the pond's narrow bays.
  g.translate(1000, 1000);
  const cove = new Path2D("M-213 10C-227 -41 -178 -60 -162 -95C-133 -160 -88 -198 -20 -183C23 -177 42 -142 90 -153C150 -163 200 -117 187 -66C178 -28 221 -4 211 44C200 93 160 147 91 146C49 146 12 194 -47 178C-100 164 -94 137 -135 131C-205 123 -183 72 -213 10Z");
  paint(cove, null, bank, 24);
  paint(cove, null, tone("#ffedac", "#958599"), 19);
  paint(cove, null, tone("#d7a866", "#534766"), 8);
  const water = g.createRadialGradient(-12, -9, 14, -12, -9, 188);
  water.addColorStop(0, tone("#42bce3", "#294d8e"));
  water.addColorStop(.83, tone("#48ceda", "#2872a1"));
  water.addColorStop(1, tone("#6de4d2", "#2f92a6"));
  paint(cove, water, tone("#409994", "#172f58"), 3);
  g.save();
  g.clip(cove);
  paint(cove, null, shallow, 34);
  paint(cove, null, tone("#b3f4db", "#5fbbbf"), 14);
  g.setLineDash([32, 54, 7, 32, 71, 23]);
  paint(cove, null, foam, 6);
  g.setLineDash([]);
  const ripple = tone("#e8ffffaa", "#c5eafb91");
  paint("M-154 -12q9 -5 20 -1t24 -1 M-128 -6h12 M-57 -117q17 4 25 -1t23 0 M-19 -111h7 M116 40q8 -5 16 -2t18 -1 M122 43h14 M-47 117q11 -4 22 0t21 -2 M-23 125h10 M57 -62q8 -4 24 -1 M59 -57h5", null, ripple, 2.8);
  paint("M-72 26q9 -3 13 0t13 0 M-49 32h6 M44 54q6 -3 12 0t13 -1 M51 61h5 M-24 -55l11 -2 M15 83h13", null, tone("#dbffff64", "#b5dfff65"), 2);
  const star = new Path2D("M0 -9Q1 -1 7 0Q1 1 0 9Q-1 1 -7 0Q-1 -1 0 -9Z");
  for (const [x, y, r] of [[-144,-29,.83], [-152,-21,.37], [172,-42,.6], [64,51,.7], [-22,-115,.91], [-89,32,.54], [-51,110,.43]]) {
    place(x, y, r, 0, () => paint(star, tone("#fffef2", "#d6f7ff")));
  }
  g.restore();

  const leaf = new Path2D("M0 0L17 -10C9 -26 -18 -19 -20 -5C-25 16 -1 23 14 13Q21 8 19 -3Z");
  function lily(x, y, r, angle, flowering) {
    place(x, y, r / 20, angle, () => {
      oval(1, 3, 21, 17, tone("#25879685", "#173b6599"));
      paint(leaf, tone("#81c94b", "#48967d"), tone("#32855e", "#17465e"), 2.2);
      paint("M-17 1Q-12 -20 9 -12Q-7 -10 -17 1Z", tone("#cef181", "#92ce98"));
      paint("M-11 -7L0 0L-13 9 M1 0L4 10", null, shade, 1.7);
      if (!flowering) return;
      oval(1, 2, 12, 10, shade);
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI * 2 / 7;
        oval(5.5 * Math.cos(a), 5.5 * Math.sin(a), 6.7, 3.9,
          i % 2 ? tone("#ffbdd1", "#eb8fb0") : tone("#fff3e8", "#f7cdda"), a);
      }
      oval(0, 0, 4.5, 4.5, light);
    });
  }
  lily(87, -99, 14, .82, false);
  lily(123, -106, 20, .17, true);
  lily(133, -68, 13, 1.82, false);
  lily(76, -130, 9, 2.6, false);
  lily(-121, 71, 23, 3, true);
  lily(-158, 53, 12, -1.6, false);
  lily(-96, 95, 14, 2, false);
  lily(120, 107, 11, 1, false);
  lily(96, 99, 16, -1, true);

  const stone = new Path2D("M-13 3Q-14 -7 -4 -9Q9 -12 13 -2Q15 7 7 9Q-10 14 -13 3Z");
  for (const [x, y, r] of [
    [-231,-13,1.3], [-231,8,.64], [-204,81,.66], [-151,148,.82], [-129,146,.49],
    [-83,178,.99], [57,169,.76], [81,166,1.1], [190,114,.61], [206,98,.92],
    [203,-60,.7], [213,-91,1.26], [157,-157,.61], [48,-169,.85], [-83,-189,.81],
  ]) {
    place(x, y, r, roll() - .5, () => {
      oval(3, 5, 14, 10, shade);
      paint(stone, tone("#acaeaa", "#626680"), tone("#696c6d", "#293354"), 2);
      paint("M-11 0Q-8 -14 10 -5Q7 6 -11 0Z", tone("#e5e0d1", "#acabc9"));
    });
  }
  function reeds(x, y, angle) {
    place(x, y, 1, angle, () => {
      oval(0, 3, 23, 9, shade);
      for (let k = -2; k <= 2; k++) {
        place(k * 4.5, 1, .6 + roll() * .5, .47 * k, () => {
          paint("M0 4Q-9 -7 1 -28Q8 -6 0 4Z", tone("#73aa33", "#357164"), bank, 1.8);
          if (k % 2) {
            paint("M0 2v-32", null, tone("#467f42", "#589477"), 2.6);
            paint("M0 -25v-10", null, tone("#9c542b", "#af6870"), 5.8);
          }
        });
      }
    });
  }
  for (const reed of [[-207,-50,-.28], [-187,-72,.22], [8,-187,.45], [104,-163,-.32],
    [210,-7,.67], [222,25,1.2], [157,142,.15], [6,182,.24], [-34,190,-.28], [-179,129,-.48]]) reeds(...reed);

  // A jetty leads in from the lane, with one warm lamp at the far end.
  place(-178, -182, 1, .81, () => {
    g.fillStyle = tone("#285b6561", "#1017428c");
    g.fillRect(7, -13, 125, 45);
    g.fillStyle = wood;
    g.fillRect(0, -21, 122, 42);
    for (let k = 0; k < 10; k++) {
      const x = 1.5 + 12 * k;
      g.fillStyle = k % 2 ? tone("#df9552", "#8d5968") : tone("#efac67", "#a76c72");
      g.fillRect(x, -19, 10.5, 38);
      g.fillStyle = tone("#ffcf83", "#cb8d82");
      g.fillRect(x, -19, 2, 38);
    }
    for (const x of [6, 60, 116]) for (const y of [-20, 20]) {
      oval(x + 2, y + 1, 6.7, 6.7, wood);
      oval(x, y, 5.3, 5.3, tone("#ffcd84", "#c88a79"));
      oval(x, y, 2, 2, earth);
    }
    if (night) {
      halo(116, -20, 67);
      oval(116, -20, 5.5, 5.5, "#fff5a0");
    }
  });
  g.resetTransform();
  return map;
}

// Positions in the pond's own coordinates. Leave open water directly below
// the camera, with swimmers clear of the landing shadow, jetty and lilies.
const swimmers = [
  [17, -92, 33, .39, 2.4],
  [-77, -34, 39, -.54, .1],
  [105, -9, 36, .86, 4.5],
  [-35, 62, 38, -.28, 1.8],
];

// Prepare one small shared image per flight. The wash follows the original
// alpha mask so the water tints just the submerged edges and toes.
const floatingViews = new WeakMap();
function floatingDuck(front, night) {
  const image = document.createElement("canvas");
  image.width = image.height = 256;
  const g = image.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(front, 0, 0, 256, 256);
  g.globalCompositeOperation = "source-atop";
  const wash = g.createLinearGradient(0, 0, 0, 256);
  wash.addColorStop(0, night ? "#779dff42" : "#bfffff00");
  wash.addColorStop(.59, night ? "#7192ea51" : "#bfffff00");
  wash.addColorStop(.81, night ? "#3d94b88c" : "#48d2e544");
  wash.addColorStop(.92, night ? "#316baae3" : "#46c5e1b8");
  g.fillStyle = wash;
  g.fillRect(0, 0, 256, 256);
  return image;
}

export function drawSwimmers(ctx, w, h, camera, time, front, night) {
  if (time < 3.5) return;
  const { f, altitude, drift, sin, cos } = camera;
  const fade = Math.min(1, (time - 2.48) / (4.65 - 2.48));
  const opacity = fade * fade * (3 - 2 * fade);
  let duck = floatingViews.get(camera);
  for (const [x0, y0, size, angle, phase] of swimmers) {
    const beat = time * 2.2 + phase;
    const x = x0 + drift + 3 * Math.sin(time + phase);
    const y = y0 + 2 * Math.cos(beat);
    const depth = altitude * sin - y * cos;
    if (depth <= 0) continue;
    const scale = f / depth;
    const cx = w / 2 + x * scale;
    const cy = h / 2 + (altitude * cos + y * sin) * scale;
    const span = size * scale;
    if (cx < -span || cx > w + span || cy < -span || cy > h + span) continue;
    if (!duck) {
      duck = floatingDuck(front, night);
      floatingViews.set(camera, duck);
    }

    ctx.save();
    // A tangent to the projected water plane keeps the ripples attached
    // to the pond even during the turn from the horizon towards the water.
    const unit = span / 100;
    ctx.transform(unit, 0, unit * x * cos / depth, unit * altitude / depth, cx, cy);
    ctx.rotate(angle + .08 * Math.sin(beat));
    ctx.globalAlpha = opacity;
    ctx.fillStyle = night ? "#0e214492" : "#11779785";
    ctx.beginPath();
    ctx.ellipse(1, 7, 45, 41, 0, 0, Math.PI * 2);
    ctx.fill();

    // Broken rings drift away from the wings. Offset their phases so the
    // flock never bobs in unison.
    const wave = (time * .72 + phase) % 1;
    ctx.lineCap = "round";
    ctx.strokeStyle = night ? "#a3e6ff" : "#dffffe";
    ctx.lineWidth = 3;
    ctx.globalAlpha = opacity * .67 * Math.sin(Math.PI * wave);
    ctx.beginPath();
    const radius = 47 + 22 * wave;
    ctx.ellipse(0, 1, radius, radius * .9, 0, -.55, .82);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 1, radius, radius * .9, 0, 2.7, 3.8);
    ctx.stroke();

    ctx.globalAlpha = opacity;
    const bob = 1.9 * Math.sin(beat);
    ctx.drawImage(duck, -50, -51 + bob, 100, 100);
    // Let a little water wash over the lower feathers and the feet.
    ctx.fillStyle = night ? "#3674a6b0" : "#51cce1a6";
    ctx.beginPath();
    ctx.moveTo(-39, 31);
    ctx.quadraticCurveTo(0, 45 - bob, 39, 31);
    ctx.quadraticCurveTo(0, 59, -39, 31);
    ctx.fill();
    ctx.globalAlpha = opacity * .89;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-44, 29);
    ctx.quadraticCurveTo(-31, 37 + 2 * Math.cos(beat), -18, 36);
    ctx.moveTo(-12, 38);
    ctx.quadraticCurveTo(3, 41 - bob, 10, 38);
    ctx.moveTo(20, 36);
    ctx.quadraticCurveTo(37, 37, 46, 26 + bob);
    ctx.stroke();
    ctx.restore();
  }
}
