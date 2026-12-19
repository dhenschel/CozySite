// The search game shares the original drawings, but has its own clock and layout.
(() => {
  const intro = document.getElementById("gameIntro");
  const play = document.getElementById("gamePlay");
  const board = document.getElementById("gameBoard");
  const start = document.getElementById("gameStart");
  const title = document.getElementById("gameTitle");
  const message = document.getElementById("gameMessage");
  const result = document.getElementById("gameResult");
  const record = document.getElementById("gameBest");
  const timer = document.getElementById("gameTime");
  const feedback = document.getElementById("gameFeedback");
  const assets = { ...NON_GLOWING_ASSET_SET.byKey, squint_duck: VISION_EVENT_SQUINT_ASSET };
  // Use one drawing per group. New catalogue entries never automatically
  // appear in the game and similar faces or drinks don't compete.
  const groups = [
    ["duck", "squint_duck"], ["glasses_duck"], ["bread_duck"], ["shaker_duck", "spezi_duck"],
  ];
  let roster = [];
  const context = board.getContext("2d");
  const focusLabel = document.getElementById("gameFocus");
  const timeLeft = document.getElementById("timeLeft");
  const sprites = new Map();
  const options = document.getElementById("gameOptions");
  const scoreLabel = document.getElementById("gameScore");
  const goalLabel = document.getElementById("gameGoal");
  const standard = { max: 60000, bonus: 3000, penalty: 5000, hint: "rules", miss: "miss" };
  const sprint = { max: 50000, bonus: 5000, penalty: 10000, hint: "sprintRules", miss: "sprintMiss" };
  let rules = standard;
  const POINTS = 100;
  const MILESTONE = 500;
  const records = new Map();
  let score = 0;
  let stage = 0;
  let remaining = 0;
  let lastTick = 0;
  let lastMove = 0;
  let frame = 0;
  let transition = 0;
  let notice = 0;
  let preparation = 0;
  let phase = "closed";
  let flock = [];
  let target;
  let selected = -1;
  let width, height, size, speed;
  let obscured = 0;

  // Ignore the transparent margins when picking and placing a lane.
  const SIDE = 256;
  const SOLID = 64;
  const TAP_GRACE_MS = 100;
  const recentFrames = [];

  function makeSprite(image) {
    const source = document.createElement("canvas");
    source.width = source.height = SIDE;
    const ctx = source.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, SIDE, SIDE);
    const data = ctx.getImageData(0, 0, SIDE, SIDE).data;
    const mask = new Uint32Array(SIDE * SIDE / 32);
    let left = SIDE, top = SIDE, right = 0, bottom = 0;
    for (let y = 0, i = 0; y < SIDE; y++) {
      for (let x = 0; x < SIDE; x++, i++) {
        if (data[4 * i + 3] < SOLID) continue;
        mask[i >>> 5] |= 1 << (i & 31);
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + 1);
        bottom = Math.max(bottom, y + 1);
      }
    }
    return {
      source, mask, left: left / SIDE, top: top / SIDE,
      width: (right - left) / SIDE, height: (bottom - top) / SIDE,
    };
  }

  function setting(name) {
    return options.querySelector('input[name="' + name + '"]:checked').value;
  }

  function recordKey() {
    return setting("difficulty") + "-" + setting("duration");
  }

  function updateOptions() {
    rules = setting("duration") === "10" ? sprint : standard;
    if (phase === "ready" || phase === "finished") message.textContent = t(rules.hint);
    const best = records.get(recordKey()) || 0;
    record.hidden = best === 0;
    record.textContent = t("best") + " · " + best;
  }

  function showCard(mode) {
    phase = mode;
    play.hidden = true;
    intro.hidden = false;
    options.hidden = mode === "paused";
    title.textContent = t(mode === "paused" ? "paused" : mode === "finished" ? "win" : "find");
    start.textContent = t(mode === "paused" ? "resume" : mode === "finished" ? "again" : "start");
    start.disabled = false;
    result.hidden = mode === "ready";
    result.textContent = t("score") + " · " + score;
    message.hidden = mode === "paused";
    updateOptions();
    start.focus({ preventScroll: true });
  }

  async function prepareGame() {
    const attempt = ++preparation;
    showCard("ready");
    roster = groups.map(group => group.filter(name => {
      if (name === "squint_duck") return true; // expression, not a collectible
      const entry = DUCK_BY_FAMILY.get(name);
      return entry && (entry.rarity === "common" || entry.rarity === "uncommon" || duckAlbum.hasCollected(entry.id));
    })).filter(group => group.length);
    // The game owns its 256 px sprites even after the rain has evicted its
    // copies. On a retry, load only the drawings that failed last time.
    const names = roster.flat();
    const missing = names.filter(key => !sprites.has(key));
    if (!missing.length) return;
    start.disabled = true;
    start.textContent = t("loading");
    await Promise.allSettled(missing.map(key => loadDuckAsset(assets[key])));
    if (!game.open || phase !== "ready" || attempt !== preparation) return;
    for (const key of missing) {
      if (assets[key].image) sprites.set(key, makeSprite(assets[key].image));
    }
    if (missing.some(key => !sprites.has(key))) {
      phase = "error";
      message.textContent = t("loadError");
      start.textContent = t("retry");
    } else {
      const lineup = ["bread_duck", "duck", "glasses_duck"].map(name => names.includes(name) ? name : "duck");
      intro.querySelectorAll("img").forEach((img, i) => { img.src = assets[lineup[i]].url; });
      start.textContent = t("start");
    }
    start.disabled = false;
    start.focus();
  }

  function updateTimer() {
    const seconds = String(Math.ceil(remaining / 1000));
    if (timer.textContent !== seconds) {
      timer.textContent = seconds;
      timer.parentElement.classList.toggle("urgent", remaining <= 5000);
    }
    timeLeft.style.transform = "scaleX(" + remaining / rules.max + ")";
  }

  function setBoardSize(w, h) {
    // Even assigning the current size clears the board and resets its context.
    if (board.width !== w) board.width = w;
    if (board.height !== h) board.height = h;
  }

  function resizeBoard() {
    recentFrames.length = 0;
    width = board.clientWidth;
    height = board.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4000000 / (width * height)));
    setBoardSize(Math.round(width * ratio), Math.round(height * ratio));
    context.setTransform(board.width / width, 0, 0, board.height / height, 0, 0);
    // The short side of the viewport sets a single speed for the whole
    // board. Neither the score nor the number of ducks changes it.
    speed = clamp(Math.min(width, height) * .14, 46, 118);
    const density = Math.min(1.95, .48 + stage * .09);
    size = Math.min(184, width / 3.2, height / 2.8, Math.sqrt(width * height * density / flock.length));
    for (const duck of flock) {
      // The moving axis is periodic. Keep the entire silhouette in bounds
      // along the perpendicular axis, even after an orientation change.
      const sprite = duck.sprite;
      duck.minX = duck.vx ? 0 : size * (0.5 - sprite.left);
      duck.minY = duck.vy ? 0 : size * (0.5 - sprite.top);
      duck.travelX = duck.vx ? width : width - size * sprite.width;
      duck.travelY = duck.vy ? height : height - size * sprite.height;
    }
    move(0);
    if (phase === "playing") separateNeighbours();
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function roundMotifs() {
    // At first the player only has to spot an accessory. Later on the
    // ordinary duck can be the target too, among several other motifs.
    const pool = roster.map(group => stage < 4 ? group[0] : pick(group));
    const first = stage < 2;
    const candidates = first ? pool.filter(name => name !== "duck") : pool;
    const key = pick(candidates.filter(name => name !== target?.key)) || candidates[0];
    const others = pool.filter(name => name !== key);
    const decoys = [];
    const kinds = Math.min(others.length, 1 + Math.floor(stage / 3));
    while (decoys.length < kinds) {
      const index = first ? 0 : Math.floor(Math.random() * others.length);
      decoys.push(others.splice(index, 1)[0]);
    }
    return { key, decoys };
  }

  // Stagger the lanes and the slots within them. Each duck holds its own
  // straight course. Later rounds allow neighbouring lanes to overlap.
  function lanes(count, vertical, still) {
    const aspect = board.clientHeight / board.clientWidth;
    const rows = clamp(Math.round(Math.sqrt(count * (vertical ? 1 / aspect : aspect))), 1, count);
    const spread = Math.min(.82, .18 + stage * .06);
    const direction = Math.random() < .5 ? 1 : -1;
    const slots = [];
    for (let row = 0; row < rows; row++) {
      const length = Math.round((row + 1) * count / rows) - Math.round(row * count / rows);
      const sign = still ? 0 : row % 2 ? direction : -direction;
      const shift = randomBetween(-.18, .18);
      for (let i = 0; i < length; i++) {
        const along = (i + .5 + shift + randomBetween(-spread, spread) * .32) / length;
        const across = (row + .5 + randomBetween(-spread, spread) * .64) / rows;
        const x = along - Math.floor(along);
        const y = clamp(across, .01, .99);
        slots.push(vertical ? { x: y, y: x, vx: 0, vy: sign } : { x, y, vx: sign, vy: 0 });
      }
    }
    return slots;
  }

  // Turn some of the existing courses before shuffling the draw order.
  // Start with two crossing slopes, then add shallower and steeper paths.
  function addDiagonals(slots) {
    if (stage < 8) return;
    const share = Math.min(.5, .10 + (stage - 8) * .05);
    const count = Math.round(slots.length * share);
    const angles = stage < 12 ? [45] : [45, 30, 60];
    const start = Math.random();
    const slope = Math.random() < .5 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const duck = slots[Math.floor((i + start) * slots.length / count)];
      const direction = duck.vx || duck.vy;
      const angle = angles[i % angles.length] * Math.PI / 180;
      // Unit vectors keep the actual distance travelled per second constant.
      duck.vx = direction * Math.cos(angle);
      duck.vy = direction * Math.sin(angle) * (i % 2 ? slope : -slope);
    }
  }

  function populateBoard() {
    const hits = score / POINTS;
    stage = hits + { easy: 0, normal: 2, hard: 5 }[setting("difficulty")];
    const area = board.clientWidth * board.clientHeight;
    const base = clamp(Math.round(Math.sqrt(area) / 85), 7, 12);
    const extra = Math.min(stage, 16) * Math.ceil(base / 4) + Math.max(0, stage - 16);
    const limit = Math.max(base, Math.floor(area * 1.95 / (66 * 66)));
    const count = Math.min(getManualCountMax(), limit, base + extra);
    const { key, decoys } = roundMotifs();
    // Two calm introductory rounds only in the short challenge. The usual
    // game starts in motion. Mix horizontal and vertical streams later.
    const still = rules === sprint && stage < 2;
    const crossing = stage >= 6 && stage % 3 === 0;
    const vertical = stage >= 4 && stage % 3 === 1;
    const sideCount = crossing ? Math.floor(count / 3) : 0;
    flock = lanes(count - sideCount, vertical, still);
    if (sideCount) flock.push(...lanes(sideCount, true, false));
    addDiagonals(flock);

    // Randomise depth independently of lane and costume. The last lane
    // must not always cover all of the other lanes at intersections.
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [flock[i], flock[j]] = [flock[j], flock[i]];
    }
    const index = Math.floor(randomBetween(count * .25, count * .91));
    for (let i = 0; i < count; i++) {
      const name = i === index ? key : decoys[(i < index ? i : i - 1) % decoys.length];
      flock[i].key = name;
      flock[i].sprite = sprites.get(name);
    }
    target = flock[index];
    obscured = 0;
    selected = -1;
    focusLabel.textContent = "";
    scoreLabel.textContent = score;
    goalLabel.textContent = (Math.floor(score / MILESTONE) + 1) * MILESTONE;
    document.getElementById("roundNumber").textContent = t("round") + " " + (hits + 1);
    document.getElementById("targetName").textContent = t(key);
    document.getElementById("targetImage").src = assets[key].url;
  }

  function covers(duck, dx, dy) {
    const u = Math.floor((dx / size + 0.5) * SIDE);
    const v = Math.floor((dy / size + 0.5) * SIDE);
    if (!(u >= 0 && u < SIDE && v >= 0 && v < SIDE)) return false;
    const pixel = v * SIDE + u;
    return !!(duck.sprite.mask[pixel >>> 5] & (1 << (pixel & 31)));
  }

  // Measure from the nearest copy of a duck. This also covers a tap
  // just after the centre crossed the seam during the grace period.
  function offset(delta, span) {
    return delta > span / 2 ? delta - span : delta < -span / 2 ? delta + span : delta;
  }

  function topDuckAt(x, y) {
    for (let i = flock.length - 1; i >= 0; i--) {
      const duck = flock[i];
      const dx = duck.vx ? offset(x - duck.cx, width) : x - duck.cx;
      const dy = duck.vy ? offset(y - duck.cy, height) : y - duck.cy;
      if (covers(duck, dx, dy)) return duck;
    }
  }

  // Only the target's position matters for a tap, regardless of draw order.
  function rememberFrame() {
    const snapshot = recentFrames.length === 24 ? recentFrames.shift() : {};
    snapshot.time = performance.now();
    snapshot.x = target.cx;
    snapshot.y = target.cy;
    recentFrames.push(snapshot);
  }

  function pointerHit(x, y, touch) {
    const dx = target.vx ? offset(x - target.cx, width) : x - target.cx;
    const dy = target.vy ? offset(y - target.cy, height) : y - target.cy;
    if (covers(target, dx, dy)) return target;

    // Keep a short grace period for movement between aiming and pressing.
    const cutoff = performance.now() - TAP_GRACE_MS;
    for (let i = recentFrames.length - 1; i >= 0; i--) {
      const snapshot = recentFrames[i];
      if (snapshot.time < cutoff) break;
      const sx = target.vx ? offset(x - snapshot.x, width) : x - snapshot.x;
      const sy = target.vy ? offset(y - snapshot.y, height) : y - snapshot.y;
      if (covers(target, sx, sy)) return target;
    }

    const radius = Math.min(size * .12, touch ? 12 : 4);
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= size / 2 + radius) {
      for (const r of [radius / 2, radius]) {
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4;
          if (covers(target, dx + r * Math.cos(angle), dy + r * Math.sin(angle))) return target;
        }
      }
    }
    return topDuckAt(x, y);
  }

  function liftTarget(index) {
    const focused = flock[selected];
    flock.splice(flock.indexOf(target), 1);
    flock.splice(index, 0, target);
    selected = focused ? flock.indexOf(focused) : -1;
    obscured = 0;
  }

  // Parallel neighbours never separate. On layout, put the target above
  // persistent overlaps, leaving crossing ducks free to pass.
  function separateNeighbours() {
    for (let i = flock.length - 1; i >= 0 && flock[i] !== target; i--) {
      const duck = flock[i];
      if (duck.vx !== target.vx || duck.vy !== target.vy) continue;
      const dx = offset(duck.cx - target.cx, width);
      const dy = offset(duck.cy - target.cy, height);
      if (dx * dx + dy * dy < (size * .72) ** 2) {
        liftTarget(i);
        break;
      }
    }
  }

  function move(dt) {
    const distance = dt * speed * (reducedMotion.matches ? 0.00028 : 0.001);
    const dx = distance / width, dy = distance / height;
    for (const duck of flock) {
      duck.x += duck.vx * dx;
      duck.y += duck.vy * dy;
      duck.x -= Math.floor(duck.x);
      duck.y -= Math.floor(duck.y);
      duck.cx = duck.minX + duck.x * duck.travelX;
      duck.cy = duck.minY + duck.y * duck.travelY;
    }
    obscured = topDuckAt(target.cx, target.cy) === target ? 0 : obscured + dt;
    if (obscured > 1100) liftTarget(flock.length - 1);
  }

  function drawAt(duck, x, y, highlight, reveal) {
    if (highlight) {
      context.beginPath();
      context.arc(x, y, size * 0.48, 0, Math.PI * 2);
      context.fillStyle = "#ffcf4044";
      context.fill();
      context.strokeStyle = reveal ? "#e59a0d" : nightModeToggle.checked ? "#7ff6ff" : "#105dad";
      context.lineWidth = Math.max(3, size * 0.035);
      context.stroke();
    }
    if (!highlight || reveal) context.drawImage(duck.sprite.source, x - size / 2, y - size / 2, size, size);
  }

  function drawDuck(duck, highlight = false, reveal = false) {
    const { cx, cy } = duck;
    drawAt(duck, cx, cy, highlight, reveal);
    // Clip up to four parts in the same layer, including the selection
    // ring when a diagonal path crosses a corner.
    const edge = size / 2 + 2;
    const dx = duck.vx && (cx < edge ? width : cx > width - edge ? -width : 0);
    const dy = duck.vy && (cy < edge ? height : cy > height - edge ? -height : 0);
    if (dx) drawAt(duck, cx + dx, cy, highlight, reveal);
    if (dy) drawAt(duck, cx, cy + dy, highlight, reveal);
    if (dx && dy) drawAt(duck, cx + dx, cy + dy, highlight, reveal);
  }

  function paint() {
    context.clearRect(0, 0, width, height);
    if (phase === "playing") rememberFrame();
    const reveal = phase === "found" || phase === "expired";
    const highlighted = reveal ? target : flock[selected];
    context.globalAlpha = phase === "expired" ? 0.22 : 1;
    for (const duck of flock) drawDuck(duck);
    context.globalAlpha = 1;
    if (highlighted) drawDuck(highlighted, true, reveal);
  }

  function showRound(resume = false) {
    phase = "playing";
    intro.hidden = true;
    play.hidden = false;
    feedback.textContent = "";
    if (!resume) populateBoard();
    resizeBoard();
    paint();
    updateTimer();
    board.focus({ preventScroll: true });
    lastTick = lastMove = performance.now();
    frame = requestAnimationFrame(tick);
    if (document.hidden) pause();
  }

  function reveal(found) {
    phase = found ? "found" : "expired";
    cancelAnimationFrame(frame);
    // Leave the last painted frame intact on a tap. Repaint only to remove
    // a keyboard selection or to dim the flock when time has run out.
    if (found && selected < 0) drawDuck(target, true, true);
    else paint();
    transition = setTimeout(() => {
      if (!game.open) return;
      if (found) return showRound();
      const isBest = score > (records.get(recordKey()) || 0);
      if (isBest) records.set(recordKey(), score);
      showCard("finished");
      if (isBest) record.textContent = t("newBest");
    }, found ? 550 : 1600);
  }

  function advanceClock() {
    const now = performance.now();
    const dt = now - lastTick;
    lastTick = now;
    remaining = Math.max(0, remaining - dt);
    updateTimer();
    if (!remaining) reveal(false);
  }

  function tick() {
    advanceClock();
    if (phase !== "playing") return;
    move(Math.min(lastTick - lastMove, 100));
    lastMove = lastTick;
    paint();
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    if (phase !== "playing") return;
    advanceClock();
    if (!remaining) return;
    cancelAnimationFrame(frame);
    showCard("paused");
  }

  function choose(duck, x = duck?.cx, y = duck?.cy) {
    if (phase !== "playing" || !duck) return;
    advanceClock();
    if (!remaining) return;
    const found = duck === target;
    remaining = clamp(remaining + (found ? rules.bonus : -rules.penalty), 0, rules.max);
    updateTimer();
    if (found) {
      score += POINTS;
      scoreLabel.textContent = score;
    }
    const milestone = found && score % MILESTONE === 0;
    feedback.classList.toggle("penalty", !found);
    feedback.classList.toggle("milestone", milestone);
    feedback.textContent = milestone ? "★ " + score : found ? "+" + POINTS : t(rules.miss);
    const bounds = board.getBoundingClientRect();
    const margin = feedback.offsetWidth / 2 + 5;
    const shift = (y < size / 2 + 60 ? 1 : -1) * (size / 2 + 22);
    feedback.style.setProperty("--left", bounds.left + clamp(x, margin, width - margin) + "px");
    feedback.style.setProperty("--top", bounds.top + clamp(y + shift, 26, height - 26) + "px");
    clearTimeout(notice);
    notice = setTimeout(() => { feedback.textContent = ""; }, 650);
    if (found || !remaining) reveal(found);
  }

  gameToggle.addEventListener("click", () => {
    if (!guardianEvent.hidden || !visionEvent.hidden || game.open) return;
    discardActiveDuckDrag();
    game.showModal();
    root.classList.add("playing");
    pauseDuckAnimationClocks();
    syncAttentionTimer();
    void prepareGame();
  });
  options.addEventListener("change", updateOptions);
  start.addEventListener("click", () => {
    if (phase === "error") return void prepareGame();
    if (phase === "paused") return showRound(true);
    score = 0;
    remaining = Number(setting("duration")) * 1000;
    showRound();
  });
  board.addEventListener("pointerdown", (event) => {
    if (phase !== "playing" || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    const rect = board.getBoundingClientRect();
    const x = (event.clientX - rect.left) * width / rect.width;
    const y = (event.clientY - rect.top) * height / rect.height;
    choose(pointerHit(x, y, event.pointerType === "touch"), x, y);
    selected = -1;
    focusLabel.textContent = "";
  });
  board.addEventListener("keydown", (event) => {
    if (phase !== "playing") return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) choose(flock[selected]);
      return;
    }
    const jump = Math.ceil(Math.sqrt(flock.length));
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -jump, ArrowDown: jump };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    selected = selected < 0 ? 0 : (selected + moves[event.key] + flock.length) % flock.length;
    focusLabel.textContent = t(flock[selected].key) + " · " + (selected + 1);
  });
  new ResizeObserver(() => {
    if (play.hidden || !game.open || !board.clientWidth || !board.clientHeight) return;
    if (width === board.clientWidth && height === board.clientHeight) return;
    resizeBoard();
    paint();
  }).observe(board);
  document.getElementById("gamePause").addEventListener("click", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  for (const id of ["gameClose", "gameExit", "gameLeave"]) {
    document.getElementById(id).addEventListener("click", () => game.close());
  }
  game.addEventListener("close", () => {
    cancelAnimationFrame(frame);
    clearTimeout(transition);
    clearTimeout(notice);
    phase = "closed";
    recentFrames.length = 0;
    flock = [];
    play.hidden = true;
    setBoardSize(1, 1);
    root.classList.remove("playing");
    resumeDuckAnimationClocks();
    syncAttentionTimer();
    gameToggle.focus({ preventScroll: true });
  });
})();
