// The search game shares the original drawings, but has its own clock and layout.
(() => {
  const intro = document.getElementById("gameIntro");
  const play = document.getElementById("gamePlay");
  const board = document.getElementById("gameBoard");
  const start = document.getElementById("gameStart");
  const title = document.getElementById("gameTitle");
  const message = document.getElementById("gameMessage");
  const record = document.getElementById("gameBest");
  const timer = document.getElementById("gameTime");
  const feedback = document.getElementById("gameFeedback");
  const assets = { ...NON_GLOWING_ASSET_SET.byKey, squint_duck: VISION_EVENT_SQUINT_ASSET };
  const names = ["duck", "glasses_duck", "shaker_duck", "bread_duck", "squint_duck", "spezi_duck"];
  const context = board.getContext("2d");
  const focusLabel = document.getElementById("gameFocus");
  const timeLeft = document.getElementById("timeLeft");
  const sprites = new Map();
  const options = document.getElementById("gameOptions");
  const scoreLabel = document.getElementById("gameScore");
  const goalLabel = document.getElementById("gameGoal");
  const MAX_MS = 60000;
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
  let width, height, size;
  let obscured = 0;

  // Use the same alpha threshold for picking and for the four collision
  // boundaries. Each drawing has different, slightly asymmetric margins.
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

  function updateBest() {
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
    updateBest();
    message.textContent = mode === "ready" ? t("rules") : t("score") + " · " + score;
    start.focus({ preventScroll: true });
  }

  async function prepareGame() {
    const attempt = ++preparation;
    showCard("ready");
    // The game owns its 256 px sprites even after the rain has evicted its
    // copies. On a retry, load only the drawings that failed last time.
    const missing = names.filter(key => !sprites.has(key));
    if (!missing.length) return;
    start.disabled = true;
    start.textContent = t("loading");
    await Promise.allSettled(missing.map(key => loadDuckAsset(assets[key])));
    if (!game.open || phase !== "ready" || attempt !== preparation) return;
    for (const key of missing) {
      if (assets[key].image) sprites.set(key, makeSprite(assets[key].image));
    }
    if (sprites.size < names.length) {
      phase = "error";
      message.textContent = t("loadError");
      start.textContent = t("again");
    } else {
      const lineup = ["bread_duck", "glasses_duck", "shaker_duck"];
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
    timeLeft.style.transform = "scaleX(" + remaining / MAX_MS + ")";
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
    const density = Math.min(1.72, 0.33 + stage * 0.075);
    size = Math.min(176, width / 3.6, height / 3, Math.sqrt(width * height * density / flock.length));
    for (const duck of flock) {
      const sprite = duck.sprite;
      duck.minX = size * (0.5 - sprite.left);
      duck.minY = size * (0.5 - sprite.top);
      duck.travelX = width - size * sprite.width;
      duck.travelY = height - size * sprite.height;
    }
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function populateBoard() {
    const hits = score / POINTS;
    stage = hits + { easy: 0, normal: 2, hard: 5 }[setting("difficulty")];
    const area = board.clientWidth * board.clientHeight;
    const base = clamp(Math.round(Math.sqrt(area) / 85), 7, 12);
    const extra = Math.min(stage, 16) * Math.ceil(base / 4) + Math.max(0, stage - 16);
    const count = Math.min(getManualCountMax(), base + extra);
    // Begin with one distinctive accessory among plain ducks. Introduce a
    // new distractor every three rounds, up to all six drawings.
    const pool = stage < 3 ? ["glasses_duck", "shaker_duck", "bread_duck", "spezi_duck"] : names;
    const key = pick(pool.filter((name) => name !== target?.key));
    const others = names.filter((name) => name !== key);
    const kinds = Math.min(others.length, 1 + Math.floor(stage / 3));
    const decoys = [];
    while (decoys.length < kinds) {
      const index = stage < 3 ? 0 : Math.floor(Math.random() * others.length);
      decoys.push(others.splice(index, 1)[0]);
    }

    const index = Math.floor(randomBetween(count * 0.25, count * 0.91));
    flock = [];
    for (let i = 0; i < count; i++) {
      const name = i === index ? key : decoys[(i < index ? i : i - 1) % kinds];
      const angle = randomBetween(0.32, 1.25);
      const speed = randomBetween(0.82, 1.18) * (0.105 + Math.min(stage, 24) * 0.013);
      // Leave space between the early ducks at spawn. Their paths can cross
      // freely as soon as the round starts.
      let x = Math.random(), y = Math.random();
      for (let n = 0; stage < 4 && n < 12; n++) {
        if (!flock.some(d => Math.hypot(d.x - x, d.y - y) < 0.24 - stage * 0.03)) break;
        x = Math.random();
        y = Math.random();
      }
      flock.push({
        key: name, sprite: sprites.get(name), x, y,
        vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1),
        vy: Math.sin(angle) * speed * (Math.random() < 0.5 ? -1 : 1),
      });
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

  function topDuckAt(x, y) {
    for (let i = flock.length - 1; i >= 0; i--) {
      const duck = flock[i];
      if (covers(duck, x - duck.cx, y - duck.cy)) return duck;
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
    const dx = x - target.cx, dy = y - target.cy;
    if (covers(target, dx, dy)) return target;

    // Keep a short grace period for movement between aiming and pressing.
    const cutoff = performance.now() - TAP_GRACE_MS;
    for (let i = recentFrames.length - 1; i >= 0; i--) {
      const snapshot = recentFrames[i];
      if (snapshot.time < cutoff) break;
      if (covers(target, x - snapshot.x, y - snapshot.y)) return target;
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

  function move(dt) {
    const distance = dt * Math.min(width, height) * (reducedMotion.matches ? 0.00028 : 0.001);
    for (const duck of flock) {
      // Reflect the part of the step that went past the visible edge. Keep
      // normalized positions so resizing never rerolls the board.
      duck.x += duck.vx * distance / duck.travelX;
      duck.y += duck.vy * distance / duck.travelY;
      if (duck.x > 1 || duck.x < 0) {
        duck.x = duck.x > 1 ? 2 - duck.x : -duck.x;
        duck.vx *= -1;
      }
      if (duck.y > 1 || duck.y < 0) {
        duck.y = duck.y > 1 ? 2 - duck.y : -duck.y;
        duck.vy *= -1;
      }
      duck.cx = duck.minX + duck.x * duck.travelX;
      duck.cy = duck.minY + duck.y * duck.travelY;
    }
    obscured = topDuckAt(target.cx, target.cy) === target ? 0 : obscured + dt;
    if (obscured > 1100) {
      // Let the target surface if several passing ducks keep it hidden.
      const focused = flock[selected];
      flock.splice(flock.indexOf(target), 1);
      flock.push(target);
      selected = flock.indexOf(focused);
      obscured = 0;
    }
  }

  function drawDuck(duck) {
    context.drawImage(duck.sprite.source, duck.cx - size / 2, duck.cy - size / 2, size, size);
  }

  function paint() {
    context.clearRect(0, 0, width, height);
    if (phase === "playing") rememberFrame();
    const reveal = phase === "found" || phase === "expired";
    const highlighted = reveal ? target : flock[selected];
    context.globalAlpha = phase === "expired" ? 0.22 : 1;
    for (const duck of flock) drawDuck(duck);
    context.globalAlpha = 1;
    if (highlighted) markDuck(highlighted, reveal);
  }

  function markDuck(highlighted, reveal) {
    context.beginPath();
    context.arc(highlighted.cx, highlighted.cy, size * 0.48, 0, Math.PI * 2);
    context.fillStyle = "#ffcf4044";
    context.fill();
    context.strokeStyle = reveal ? "#e59a0d" : nightModeToggle.checked ? "#7ff6ff" : "#105dad";
    context.lineWidth = Math.max(3, size * 0.035);
    context.stroke();
    if (reveal) drawDuck(highlighted);
  }

  function showRound(resume = false) {
    phase = "playing";
    intro.hidden = true;
    play.hidden = false;
    feedback.textContent = "";
    if (!resume) populateBoard();
    resizeBoard();
    move(0);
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
    if (found && selected < 0) markDuck(target, true);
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

  function choose(duck) {
    if (phase !== "playing" || !duck) return;
    advanceClock();
    if (!remaining) return;
    const found = duck === target;
    remaining = clamp(remaining + (found ? 3000 : -5000), 0, MAX_MS);
    updateTimer();
    if (found) {
      score += POINTS;
      scoreLabel.textContent = score;
    }
    const milestone = found && score % MILESTONE === 0;
    feedback.classList.toggle("penalty", !found);
    feedback.classList.toggle("milestone", milestone);
    feedback.textContent = milestone ? "★ " + score : found ? "+" + POINTS : t("miss");
    const bounds = board.getBoundingClientRect();
    const margin = feedback.offsetWidth / 2 + 5;
    const offset = (duck.cy < size / 2 + 60 ? 1 : -1) * (size / 2 + 22);
    feedback.style.setProperty("--left", bounds.left + clamp(duck.cx, margin, width - margin) + "px");
    feedback.style.setProperty("--top", bounds.top + clamp(duck.cy + offset, 26, height - 26) + "px");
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
  options.addEventListener("change", updateBest);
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
    choose(pointerHit(x, y, event.pointerType === "touch"));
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
    move(0);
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
