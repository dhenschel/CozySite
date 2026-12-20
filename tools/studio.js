"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const studio = $("studio");
  const controls = $("controls"), preview = $("preview"), markers = $("markers");
  const edit = $("edit"), blink = $("blink"), test = $("test");
  const buttons = Array.from(markers.querySelectorAll("button"));
  const tints = Array.from(studio.querySelectorAll("[name=tint]"));
  const current = name => studio.querySelector("input[name=" + name + "]:checked")?.value;
  const select = (name, value) => {
    for (const radio of studio.querySelectorAll("input[name=" + name + "]")) radio.checked = radio.value === String(value);
  };
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const size = DuckSource.size;
  const limit = 48 * 1024 * 1024;
  const format = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
  const resultHint = $("result").textContent;
  const sampleNames = { de: "Frühstücksente", en: "Breakfast duck", fr: "Canard du petit déjeuner", es: "Pato del desayuno" };
  let master, detected, eyes, draft, selected = 0, drag;
  let pinned = false, sampleDefaults = false, loading = false, fileJob = 0, interval;

  // Prepare the lighting once, independently of the unlit master. A timer
  // wakes up only for a blink. The floating motion is handled by CSS.
  const glow = createRainGlow(), animateEyes = createDuckBlinks(), slowEyes = createDuckBlinks(20);
  const art = $("art"), ctx = art.getContext("2d");
  const light = document.createElement("canvas");
  light.width = light.height = art.width;
  const paint = light.getContext("2d");
  let width, margin;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let color = current("tint"), paused = reduced.matches;
  let timer = 0, frame = 0, winkRight = false;
  // An old package may inherit the rain's default interval by omitting it.
  const blinkGap = () => interval ?? DEFAULT_BLINK_SECONDS;

  // Restore only the two small regions changed by the previous frame.
  const marks = [];
  function drawLid(asset, x, y, w, h) {
    const left = x - w / 2, top = y - h / 2;
    marks.push([Math.floor(left), Math.floor(top), Math.ceil(w) + 1, Math.ceil(h) + 1]);
    ctx.drawImage(asset.image, left, top, w, h);
  }

  function restoreEyes() {
    for (const [x, y, w, h] of marks) {
      ctx.clearRect(x, y, w, h);
      ctx.drawImage(light, x, y, w, h, x, y, w, h);
    }
    marks.length = 0;
  }

  function compose() {
    if (!master) return;
    width = size / 1229 * art.width;
    margin = 139 / 1229 * art.width;
    paint.clearRect(0, 0, light.width, light.height);
    paint.imageSmoothingQuality = "high";
    const level = Number(current("glow"));
    if (level) glow(master, level, "", color).paintSprite(paint, light.width);
    else paint.drawImage(master, margin, margin, width, width);
    marks.length = 0;
    ctx.clearRect(0, 0, art.width, art.height);
    ctx.drawImage(light, 0, 0);
    paintNeighbours();
  }

  // Compare a single new design at the normal 82 px body size with the
  // original at several depths. Reuse the PNG from the idea panel. Only
  // light changes repaint these small canvases. CSS handles their motion.
  const original = $("originalDuck");
  original.addEventListener("load", paintNeighbours);
  function paintNeighbours() {
    if (!preview.classList.contains("mini") || !original.naturalWidth) return;
    const level = Number(current("glow"));
    const lit = level && glow(original, level, "duck", color);
    for (const canvas of preview.querySelectorAll(".neighbours canvas")) {
      const brush = canvas.getContext("2d");
      if (!brush) continue;
      const size = canvas.width;
      brush.clearRect(0, 0, size, size);
      brush.imageSmoothingQuality = "high";
      if (lit) lit.paintSprite(brush, size);
      else brush.drawImage(original, 139 / 1229 * size, 139 / 1229 * size, 950 / 1229 * size, 950 / 1229 * size);
      if (canvas.parentElement === $("distant")) {
        brush.save();
        brush.globalCompositeOperation = "source-atop";
        brush.fillStyle = current("sky") === "night" ? "rgba(54,80,135,.33)" : "rgba(143,206,243,.33)";
        brush.fillRect(0, 0, size, size);
        brush.restore();
      }
    }
  }

  function neighbours(layer, poses) {
    $(layer).replaceChildren();
    for (const [left, side, seconds, phase, angle, sway] of poses) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = layer === "near" ? 256 : 128;
      tile.style.left = left + "%";
      tile.style.setProperty("--side", side + "px");
      tile.style.setProperty("--time", seconds + "s");
      tile.style.setProperty("--offset", -seconds * phase + "s");
      tile.style.setProperty("--angle", angle + "deg");
      tile.style.setProperty("--sway", sway + "px");
      $(layer).append(tile);
    }
  }

  function schedule(first = false) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    markers.classList.remove("testing");
    restoreEyes();
    if (paused || draft || document.hidden || !blink.checked || !eyes) return;
    timer = setTimeout(() => playBlink(false), first ? 850 : blinkGap() * 1000);
  }

  function setBlinkStyle(style = "normal") {
    select("blinkStyle", style);
    winkRight = false;
    test.querySelector("span").textContent = style === "wink" ? "In Zeitlupe zwinkern" :
      style === "double" ? "Doppelt in Zeitlupe" : "In Zeitlupe blinzeln";
  }

  function playBlink(slow) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    restoreEyes();
    markers.classList.add("testing");
    const style = current("blinkStyle");
    if (style === "wink") winkRight = !winkRight;
    const duration = duckBlinkDuration(style) * (slow ? 890 / 190 : 1);
    const start = performance.now();
    const drawEyes = slow ? slowEyes : animateEyes;
    const center = margin + width / 2;
    function draw(now) {
      const phase = (now - start) / duration;
      if (phase >= 1) return schedule();
      restoreEyes();
      drawEyes(drawLid, draft || eyes, phase, center, center, width, 0, 0, style, winkRight);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function pause(value) {
    paused = value;
    preview.classList.toggle("paused", value);
    $("pause").title = value ? "Vorschau fortsetzen" : "Vorschau pausieren";
    $("pause").setAttribute("aria-label", $("pause").title);
    schedule();
  }

  function showSmall(small) {
    // Let Canvas filter the body once, before the compositor rotates the
    // mini preview. Keep the 950 px master untouched for the package.
    const side = small ? (devicePixelRatio >= 1.75 ? 424 : 212) : size;
    if (art.width !== side) {
      schedule();
      light.width = light.height = art.width = art.height = side;
    }
    preview.classList.toggle("mini", small);
    $("scale").setAttribute("aria-pressed", String(small));
    $("scale").querySelector("span").textContent = small ? "Großansicht" : "Im Regen";
    $("scale").title = small ? "Zur einzelnen Ente zurück" : "Mit der Originalente im Regen vergleichen";
    neighbours("distant", small ? [
      [29, 65, 14, .335, -58, -16], [63, 61, 16, .59, 43, 24],
      [89, 49, 18, .53, -31, -8], [22, 61, 15, .74, 47, 7],
      [38, 53, 17, .81, 73, -30], [63, 54, 18, .21, -47, 30],
    ] : []);
    neighbours("near", small ? [
      [13, 127, 8, .525, -75, 4], [83, 106, 10, .35, 73, -6], [84, 150, 7, .696, -53, 3],
    ] : []);
    if (small) original.loading = "eager";
    compose();
  }

  for (const radio of tints) {
    radio.parentElement.style.setProperty("--color", radio.value);
    radio.addEventListener("click", () => {
      if (current("glow") === "0") setColor(radio.value, false);
    });
  }
  function setColor(value, custom) {
    color = value;
    select("tint", custom ? "" : value);
    $("customColor").value = value;
    $("customColor").parentElement.classList.toggle("chosen", custom);
    $("customColor").parentElement.style.setProperty("--color", custom ? color : "var(--paper)");
    if (current("glow") === "0") select("glow", 2);
    compose();
  }
  $("customColor").addEventListener("click", () => {
    const strength = current("glow"), old = color, custom = !current("tint");
    openGlowPicker($("customColor"), value => setColor(value, true), () => {
      setColor(old, custom);
      select("glow", strength);
      compose();
    }, preview.classList.contains("night"));
  });
  $("scale").addEventListener("click", () => showSmall(!preview.classList.contains("mini")));
  $("pause").addEventListener("click", () => pause(!paused));
  test.addEventListener("click", () => playBlink(true));
  document.addEventListener("visibilitychange", () => schedule());
  reduced.addEventListener("change", () => pause(reduced.matches));
  studio.addEventListener("change", e => {
    const { name, value } = e.target;
    if (name === "sky") {
      const night = value === "night";
      preview.classList.toggle("night", night);
      select("glow", night ? 2 : 0);
      compose();
    }
    if (name === "glow") compose();
    if (name === "tint") setColor(value, false);
    if (name === "side") focusEye(Number(value));
    if (name === "blinkStyle") {
      setBlinkStyle(value);
      if (paused || document.hidden) schedule();
      else playBlink(false);
    }
  });

  // Edit a temporary copy. Escape restores the current saved positions.
  function slider(id, suffix) {
    const input = $(id);
    const percentage = (input.value - input.min) / (input.max - input.min);
    input.style.setProperty("--amount", percentage * 100 + "%");
    $(id + "Value").textContent = format.format(id === "interval" ? blinkGap() : +input.value) + suffix;
  }

  function syncMotion() {
    const on = blink.checked && !!eyes;
    $("timing").hidden = $("eyeStyle").hidden = !on;
    test.hidden = !draft && !on;
    edit.textContent = eyes ? "Augen anpassen" : "Augen setzen";
    $("eyeStatus").textContent = !eyes ? "Augen nicht sicher erkannt" :
      (eyes === detected ? "Augen automatisch erkannt" : "Augen festgelegt");
    slider("interval", " s");
    schedule(true);
  }

  function focusEye(index) {
    selected = index;
    select("side", index);
    for (const [i, button] of buttons.entries()) {
      const [x, y, diameter] = draft[i];
      button.style.left = x * 100 + "%";
      button.style.top = y * 100 + "%";
      button.style.width = diameter * 100 + "%";
      button.setAttribute("aria-pressed", String(i === index));
    }
    $("diameter").value = draft[index][2] * 100;
    slider("diameter", " %");
  }

  function moveEye(x, y, diameter) {
    const d = clamp(diameter, .02, .2);
    const other = draft[1 - selected], padding = d * .76, gap = (d + other[2]) * .61;
    const min = selected ? other[0] + gap : padding;
    const max = selected ? 1 - padding : other[0] - gap;
    if (min <= max) draft[selected] = [clamp(x, min, max), clamp(y, padding, 1 - padding), d];
    focusEye(selected);
  }

  function editEyes(open, apply = false) {
    if (open) {
      if (preview.classList.contains("mini")) showSmall(false);
      draft = (eyes || detected || DUCK_EYES.duck).map(eye => eye.slice());
      focusEye(0);
    } else {
      if (apply) {
        eyes = draft;
        blink.checked = true;
        clearResult();
      }
      draft = drag = null;
    }
    controls.inert = controls.disabled = open;
    $("lights").hidden = open;
    markers.hidden = $("positioner").hidden = !open;
    preview.classList.toggle("editing", open);
    syncMotion();
    if (open) {
      preview.scrollIntoView({ block: "nearest" });
      buttons[0].focus({ preventScroll: true });
    } else edit.focus();
  }

  edit.addEventListener("click", () => editEyes(true));
  $("cancel").addEventListener("click", () => editEyes(false));
  $("apply").addEventListener("click", () => editEyes(false, true));
  $("restore").addEventListener("click", () => {
    draft = (detected || DUCK_EYES.duck).map(eye => eye.slice());
    focusEye(0);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && draft) editEyes(false);
  });
  blink.addEventListener("change", () => {
    if (!eyes && blink.checked) {
      blink.checked = false;
      editEyes(true);
    } else syncMotion();
  });
  $("interval").addEventListener("input", () => {
    interval = Number($("interval").value);
    slider("interval", " s");
    schedule();
  });
  $("diameter").addEventListener("input", e => {
    const [x, y] = draft[selected];
    moveEye(x, y, e.target.value / 100);
  });
  for (const [i, button] of buttons.entries()) {
    button.addEventListener("focus", () => focusEye(i));
    button.addEventListener("pointerdown", e => {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      button.focus({ preventScroll: true });
      focusEye(i);
      button.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, width: markers.getBoundingClientRect().width, eye: draft[i] };
    });
    button.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;
      const [x, y, d] = drag.eye;
      moveEye(x + (e.clientX - drag.x) / drag.width, y + (e.clientY - drag.y) / drag.width, d);
    });
    button.addEventListener("lostpointercapture", () => { drag = null; });
    button.addEventListener("keydown", e => {
      const [x, y, d] = draft[i];
      const delta = (e.shiftKey ? 10 : 1) / size;
      if (e.key === "ArrowLeft") moveEye(x - delta, y, d);
      else if (e.key === "ArrowRight") moveEye(x + delta, y, d);
      else if (e.key === "ArrowUp") moveEye(x, y - delta, d);
      else if (e.key === "ArrowDown") moveEye(x, y + delta, d);
      else if (e.key === "+") moveEye(x, y, d + delta);
      else if (e.key === "-") moveEye(x, y, d - delta);
      else return;
      e.preventDefault();
    });
  }

  // An ID follows a new name until edited by hand or exported once.
  const usedIds = new Set(DUCK_CATALOG.map(entry => entry.id));
  const usedFamilies = new Set([...DUCK_CATALOG.map(entry => entry.family), "squint_duck"]);
  const usedNames = new Set(DUCK_CATALOG.map(entry => entry.names.de.toLowerCase()));
  function suggest() {
    const slug = DuckSource.slug($("name").value).replace(/_duck$/, "") || "neue_ente";
    let key = slug, n = 2;
    while (usedIds.has(key) || usedFamilies.has(key + "_duck")) key = slug + "_" + n++;
    $("duckId").value = key;
    $("family").value = key + "_duck";
    pinned = false;
  }

  function hints() {
    const de = $("name").value.trim();
    $("en").placeholder = de;
    $("fr").placeholder = $("es").placeholder = $("en").value.trim() || de;
    art.setAttribute("aria-label", "Vorschau " + de);
  }

  function clearResult() {
    $("problem").hidden = true;
    $("result").classList.remove("done");
    $("result").textContent = resultHint;
  }

  $("suggest").addEventListener("click", () => { suggest(); clearResult(); });
  controls.addEventListener("input", event => {
    const id = event.target.id;
    if (id === "duckId" || id === "family") pinned = true;
    if (id === "name" && sampleDefaults) {
      for (const lang of ["en", "fr", "es"]) {
        if ($(lang).value === sampleNames[lang]) $(lang).value = "";
      }
      sampleDefaults = false;
    }
    if (id === "name" && !pinned) suggest();
    if (id === "name" || id === "en") hints();
    clearResult();
  });

  // Check dimensions before decoding. APNGs would silently import only
  // their first frame, so check the control chunks before the pixel data.
  async function checkPng(png, packaged) {
    let head = new DataView(await png.slice(0, 4096).arrayBuffer());
    if (head.byteLength < 24 || head.getUint32(0) !== 0x89504e47 || head.getUint32(4) !== 0x0d0a1a0a ||
        head.getUint32(8) !== 13 || head.getUint32(12) !== 0x49484452) {
      throw Error("Bitte ein transparentes PNG oder ein Entenpaket auswählen.");
    }
    const w = head.getUint32(16), h = head.getUint32(20);
    if (!w || !h || w > 4096 || h > 4096) throw Error("Das Bild darf höchstens 4096 × 4096 Pixel groß sein.");
    if (packaged && (w !== size || h !== size)) throw Error("Das Paket braucht eine Vorlage mit 950 × 950 Pixeln.");
    let pos = 33, offset = 0;
    while (pos + 8 <= png.size) {
      if (pos + 8 > offset + head.byteLength) {
        offset = pos;
        head = new DataView(await png.slice(pos, pos + 65536).arrayBuffer());
      }
      const type = head.getUint32(pos - offset + 4);
      if (type === 0x49444154) return; // IDAT
      if (type === 0x6163544c) throw Error("Bitte ein einzelnes PNG ohne Animation auswählen."); // acTL
      pos += 12 + head.getUint32(pos - offset);
    }
    throw Error("Das PNG enthält keine lesbaren Bilddaten.");
  }

  async function prepare(file) {
    if (!file.size || file.size > limit) throw Error("Bitte eine Datei bis 48 MiB auswählen.");
    let entry, png = file;
    if (file.name.toLowerCase().endsWith(".cozyduck")) {
      const pack = JSON.parse(await file.text());
      if (pack?.format !== DuckSource.format || typeof pack.png !== "string") throw Error("Unbekanntes Entenpaket.");
      entry = DuckSource.validate(pack.entry);
      const bytes = atob(pack.png);
      const pixels = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) pixels[i] = bytes.charCodeAt(i);
      png = new Blob([pixels], { type: "image/png" });
    }
    await checkPng(png, !!entry);
    const image = await createImageBitmap(png);
    const src = document.createElement("canvas");
    src.width = image.width;
    src.height = image.height;
    const source = src.getContext("2d", { willReadFrequently: true });
    source.drawImage(image, 0, 0);
    image.close();
    const place = DuckSource.placement(source.getImageData(0, 0, src.width, src.height), !entry);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const target = canvas.getContext("2d", { willReadFrequently: true });
    target.imageSmoothingQuality = "high";
    target.drawImage(src, place.left, place.top, place.width, place.height, place.dx, place.dy, place.dw, place.dh);
    src.width = 0;
    const pair = detectDuckEyes(target.getImageData(0, 0, size, size));
    return { canvas, place, pair, entry };
  }

  function applySource(file, source, sample) {
    const { canvas, place, pair, entry } = source;
    master = canvas;
    detected = pair;
    eyes = entry ? entry.eyes : pair;
    blink.checked = !!eyes;
    setBlinkStyle(entry?.blinkStyle);
    interval = entry?.eyes ? entry.blinkSeconds : DEFAULT_BLINK_SECONDS;
    $("interval").value = blinkGap();
    sampleDefaults = sample;
    const names = entry?.names || (sample ? sampleNames : null);
    const base = file.name.replace(/(_duck)?\.png$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 58) || "Neue Ente";
    let de = names?.de || base.charAt(0).toUpperCase() + base.slice(1);
    if (!entry && usedNames.has(de.toLowerCase())) {
      let n = 2;
      while (usedNames.has((de + " " + n).toLowerCase())) n++;
      de += " " + n;
    }
    $("name").value = de;
    for (const lang of ["en", "fr", "es"]) $(lang).value = names?.[lang] || "";
    select("collection", entry?.collection ?? "classic");
    select("rarity", entry?.rarity || "uncommon");
    if (entry) {
      $("duckId").value = entry.id;
      $("family").value = entry.family;
      pinned = true;
    } else suggest();
    hints();
    const notes = [sample ? "Beispiel" : file.name];
    if (place.reframe) notes.push("automatisch eingepasst");
    if (place.edge) notes.push("Rand auf Beschnitt prüfen");
    if (place.span < 512) notes.push("wenig Details für große Enten");
    $("fileInfo").classList.toggle("caution", place.edge || place.span < 512);
    $("fileInfo").textContent = notes.join(" · ");
    $("more").open = false;
    showSmall(false);
    syncMotion();
  }

  async function load(file) {
    const job = ++fileJob;
    loading = true;
    clearResult();
    $("fileError").hidden = true;
    $("save").disabled = edit.disabled = blink.disabled = true;
    try {
      const sample = !file;
      if (sample) {
        const response = await fetch("../images/ducks/non_glowing_version/bread_duck.png");
        if (!response.ok) throw Error("Beispielbild nicht verfügbar.");
        file = new File([await response.blob()], "bread_duck.png", { type: "image/png" });
      }
      const source = await prepare(file);
      if (job === fileJob) applySource(file, source, sample);
    } catch (error) {
      if (job !== fileJob) return;
      $("fileError").hidden = false;
      $("fileError").querySelector("p").textContent = error instanceof SyntaxError || error instanceof DOMException
        ? "Die Datei konnte nicht gelesen werden. Bitte prüfe das Format." : error.message;
      $("keep").hidden = !master;
      if (!master) $("fileInfo").textContent = "";
    } finally {
      if (job === fileJob) {
        loading = false;
        $("save").disabled = !master || !$("fileError").hidden;
        edit.disabled = blink.disabled = !master;
      }
    }
  }

  $("sample").addEventListener("click", () => load(null));
  $("keep").addEventListener("click", () => {
    $("fileError").hidden = true;
    $("save").disabled = false;
  });
  $("file").addEventListener("change", e => {
    if (e.target.files[0]) load(e.target.files[0]);
    e.target.value = "";
  });
  window.addEventListener("dragover", e => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    if (!draft) document.body.classList.add("drag");
  });
  window.addEventListener("dragleave", e => {
    if (!e.relatedTarget) document.body.classList.remove("drag");
  });
  window.addEventListener("drop", e => {
    e.preventDefault();
    document.body.classList.remove("drag");
    if (!draft && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
  });
  window.addEventListener("paste", e => {
    if (!draft && e.clipboardData?.files[0] && !e.target.matches?.("input[type=text]")) {
      e.preventDefault();
      load(e.clipboardData.files[0]);
    }
  });

  function exportEntry() {
    const de = $("name").value.trim(), en = $("en").value.trim() || de;
    if (!de) throw Error("Bitte gib deiner Ente einen Namen.");
    if (usedNames.has(de.toLowerCase())) throw Error("Dieser Name steht schon im Sammelbuch. Wähle einen anderen.");
    const id = $("duckId").value.trim(), family = $("family").value.trim();
    if (usedIds.has(id) || usedFamilies.has(family)) {
      throw Error("Diese Kennung gibt es bereits. Lass dir unter „Sprachen & Kennungen“ neue vorschlagen.");
    }
    const style = current("blinkStyle"), collection = current("collection");
    return DuckSource.validate({
      id, family, names: { de, en, fr: $("fr").value.trim() || en, es: $("es").value.trim() || en },
      collection: collection === "classic" ? undefined : collection,
      rarity: current("rarity"), eyes: blink.checked ? eyes : undefined, blinkSeconds: interval,
      blinkStyle: blink.checked && style !== "normal" ? style : undefined,
    });
  }

  studio.addEventListener("submit", e => {
    e.preventDefault();
    if (!master || draft || loading || $("save").disabled) return;
    try {
      const entry = exportEntry();
      const png = master.toDataURL("image/png").split(",")[1];
      if (!png) throw Error("Das Entenpaket konnte nicht gespeichert werden.");
      const pack = JSON.stringify({ format: DuckSource.format, entry, png });
      const url = URL.createObjectURL(new Blob([pack], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.download = entry.id + ".cozyduck";
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      pinned = true;
      $("problem").hidden = true;
      $("result").classList.add("done");
      $("result").textContent = "Download gestartet. Gib " + link.download + " an Codex weiter, um das Motiv einzubauen.";
    } catch (error) {
      $("problem").textContent = error.message;
      $("problem").hidden = false;
      if (!$("name").value.trim() || usedNames.has($("name").value.trim().toLowerCase())) $("name").focus();
      else $("more").open = true;
    }
  });

  pause(paused);
  load(null);

  // Use exactly the same transparent PNG for viewing and downloading.
  // The standalone export embeds the image directly, including offline.
  $("downloadDuck").href = $("originalDuck").src;
  const prompt = $("ideaText");
  function describe() {
    const change = $("ideaInput").value.trim().replace(/[.!?]+$/, "") || "ein gelber Südwester auf dem Kopf";
    prompt.value = "Bearbeite die angehängte Originalente für CozySite. Mein Änderungswunsch ist „" + change +
      "“. Behalte die runde Silhouette, Proportionen, Blickrichtung, schwarzen Konturen und die weiche Schattierung der Vorlage bei. " +
      "Lass alle Stellen außerhalb der Änderung so genau wie möglich unverändert. " +
      "Zeige das ganze Motiv mit etwas freiem Rand auf allen Seiten. Gib mir ein einzelnes quadratisches PNG mit transparentem Hintergrund, ohne Text, Leuchtrand oder Bodenschatten.";
    $("copyStatus").textContent = "";
  }
  $("ideaInput").addEventListener("input", describe);
  $("copyIdea").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(prompt.value);
      $("copyStatus").textContent = "Text kopiert";
    } catch {
      prompt.focus();
      prompt.select();
      $("copyStatus").textContent = "Text markiert. Wähle jetzt „Kopieren“.";
    }
  });
  describe();
})();
