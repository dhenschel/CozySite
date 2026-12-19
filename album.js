// The album is independent of graphics settings, asset versions and page order.
const duckAlbum = (() => {
  const dialog = document.getElementById("album");
  const toggle = document.getElementById("albumToggle");
  const grid = document.getElementById("albumGrid");
  let portrait = document.getElementById("albumPicture");
  const visibility = document.getElementById("albumVisibility");
  const showAll = document.getElementById("albumShowAll");
  const hiddenEye = visibility.querySelector(".eye-off");
  const prev = document.getElementById("albumPrev");
  const next = document.getElementById("albumNext");
  const pageNumber = document.getElementById("albumPage");
  const notice = document.getElementById("discovery");
  const medal = notice.querySelector(".discovery-art");
  const icon = toggle.querySelector("svg");
  const info = dialog.querySelector(".specimen-info");
  const pageStack = document.createElement("div");
  pageStack.className = "album-pages";
  grid.className = "album-grid";
  grid.before(pageStack);
  pageStack.append(grid);
  const perPage = 6;
  const pages = Math.ceil(DUCK_CATALOG.length / perPage);
  const counts = new Map();
  const unseen = new Set();
  const discoveries = [];
  const storagePrefix = "cozysite.ducks.";
  let readAlbum = true;
  let selected = 0;
  let pendingPage = null, pageTimer, lastTurn = -Infinity;
  let noticeTimer, flight, turning, closing, outgoing, detailChange, pageField;

  // One counter per immutable ID. A new or temporarily absent entry never
  // rewrites the rest of the collection, including finds in other tabs.
  function readCount(id) {
    const n = Number(localStorage.getItem(storagePrefix + id));
    if (Number.isSafeInteger(n) && n > 0) counts.set(id, Math.max(n, counts.get(id) || 0));
  }

  // Avoid hundreds of synchronous storage reads on each reopen. Own writes
  // update the map directly. Another tab invalidates the snapshot.
  window.addEventListener("storage", event => {
    if (!event.key || event.key.startsWith(storagePrefix)) readAlbum = true;
  });

  function loadCounts() {
    if (!readAlbum) return;
    try {
      for (const entry of DUCK_CATALOG) readCount(entry.id);
      readAlbum = false;
    } catch {
      duckStorageBlocked = true;
    }
  }

  // The search game asks about a handful of motifs. Avoid a full album scan.
  function hasCollected(id) {
    if (readAlbum && !counts.has(id)) {
      try { readCount(id); } catch { duckStorageBlocked = true; }
    }
    return counts.has(id);
  }

  // Each image carries its own silhouette from the start. Reusing the same
  // element during a slow download can briefly expose the previous duck.
  function picture(entry, pixels, locked = false) {
    const path = "non_glowing_version/" + entry.family;
    const original = versionedUrl("images/ducks/web/" + path + ".webp");
    const source = typeof duckArtUrl === "function" ? duckArtUrl(entry.family, pixels) : original;
    const img = new Image();
    img.alt = "";
    img.draggable = false;
    img.decoding = "async";
    img.classList.toggle("silhouette", locked);
    img.onload = async () => {
      try { await img.decode(); } catch { /* An onload image is still drawable. */ }
      img.classList.add("ready");
    };
    const fallback = [versionedUrl("images/ducks/" + path + ".png")];
    if (source !== original) fallback.push(original);
    img.onerror = () => {
      if (fallback.length) img.src = fallback.pop();
    };
    img.src = source;
    return img;
  }

  function clearDiscoveries() {
    clearTimeout(noticeTimer);
    discoveries.length = 0;
    flight?.cancel();
    flight = null;
    notice.hidden = true;
  }

  function finishDiscovery() {
    flight?.cancel();
    flight = null;
    notice.hidden = true;
    discoveries.shift();
    if (discoveries.length) showDiscovery();
  }

  function landDiscovery() {
    if (reducedMotion.matches || !icon.getClientRects().length) {
      finishDiscovery();
      return;
    }
    // Measure both ends just before landing. The dock might have moved
    // since the duck was found, especially after rotating a phone.
    const from = medal.getBoundingClientRect();
    const to = icon.getBoundingClientRect();
    const dx = to.left + to.width / 2 - from.left - from.width / 2;
    const dy = to.top + to.height / 2 - from.top - from.height / 2;
    notice.classList.add("landing");
    flight = medal.animate([
      { transform: "none", opacity: 1 },
      { transform: "translateY(-10px) scale(1.02)", offset: .24 },
      { transform: `translate(${dx * .64}px, ${dy * .32}px) scale(.66)`, offset: .58, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0 },
    ], { duration: 465, easing: "cubic-bezier(.42,0,.62,1)", fill: "forwards" });
    flight.onfinish = event => {
      if (event.target !== flight) return;
      icon.animate([{ transform: "scale(.86)" }, { transform: "scale(1.2) rotate(-8deg)" }, { transform: "none" }],
        { duration: 280, easing: "ease-out" });
      finishDiscovery();
    };
  }

  function showDiscovery() {
    const { entry, x, y } = discoveries[0];
    notice.classList.remove("landing");
    notice.dataset.rarity = entry.rarity;
    medal.querySelector("img").replaceWith(picture(entry, devicePixelRatio > 1.5 ? 512 : 256));
    notice.hidden = false;
    for (const [selector, key] of [[".discovery-name", entry.family], [".rarity-label", entry.rarity]]) {
      const label = notice.querySelector(selector);
      label.dataset.i18n = key;
      label.textContent = t(key);
    }
    if (!reducedMotion.matches) {
      const box = medal.getBoundingClientRect();
      const dx = clamp(x - box.left - box.width / 2, -140, 140);
      const dy = clamp(y - box.top - box.height / 2, -96, 96);
      flight = medal.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(.5)`, opacity: 0 },
        { transform: "translateY(-4px) scale(1.035)", opacity: 1, offset: .7 },
        { transform: "none" },
      ], { duration: 430, easing: "cubic-bezier(.18,.8,.36,1)" });
    }
    noticeTimer = setTimeout(landDiscovery, reducedMotion.matches ? 3100 : 2470);
  }

  function collect(family, x, y) {
    const entry = DUCK_BY_FAMILY.get(family);
    if (!entry) return;
    try { readCount(entry.id); } catch { duckStorageBlocked = true; }
    const count = (counts.get(entry.id) || 0) + 1;
    counts.set(entry.id, count);
    try {
      localStorage.setItem(storagePrefix + entry.id, String(count));
    } catch {
      duckStorageBlocked = true;
    }

    // Both a tap and a drag count on release. Only a new motif gets a reveal.
    const visible = !root.classList.contains("ui-hidden");
    if (visible) {
      const stamp = document.createElement("strong");
      stamp.className = "album-stamp";
      stamp.setAttribute("aria-hidden", "true");
      stamp.textContent = "+1";
      stamp.style.left = clamp(x, 24, innerWidth - 24) + "px";
      stamp.style.top = clamp(y, 88, innerHeight - 22) + "px";
      document.body.append(stamp);
      setTimeout(() => stamp.remove(), 750);
    }
    if (count > 1) return;
    selected = DUCK_CATALOG.indexOf(entry);
    unseen.add(entry.id);
    toggle.classList.add("has-discovery");
    if (visible) {
      discoveries.push({ entry, x, y });
      if (discoveries.length === 1) showDiscovery();
    }
  }

  function specialOdds(entry) {
    // Hidden draws are skipped, so always use the full catalogue. Prefer a
    // simple exact fraction, even when a tier's share splits unevenly.
    const probability = specialProbability(entry);
    let odds;
    for (let draws = 1; draws <= 1000; draws++) {
      const hits = Math.round(probability * draws);
      if (hits && Math.abs(hits / draws - probability) < Number.EPSILON) {
        odds = t("chanceRatio").replace("{hits}", hits).replace("{draws}", draws);
        break;
      }
    }
    odds ??= probability.toLocaleString(language, { style: "percent", maximumSignificantDigits: 3 });
    return t("specialOdds").replace("{odds}", odds);
  }

  function syncVisibility() {
    const entry = DUCK_CATALOG[selected];
    visibility.hidden = !isSpecialEntry(entry);
    if (!visibility.hidden) {
      const hidden = isDuckHidden(entry);
      visibility.classList.toggle("excluded", hidden);
      visibility.title = t(hidden ? "showDuck" : "hideDuck");
      visibility.setAttribute("aria-label", visibility.title);
    }

    const enabled = areSpecialDucksEnabled();
    const count = counts.get(entry.id);
    const notes = [];
    if (count) notes.push(t("collected") + " × " + count.toLocaleString(language));
    if (isSpecialEntry(entry)) {
      if (isDuckHidden(entry)) notes.push(t("duckHidden"));
      else if (isPreviewing()) notes.push(t("preview"));
      else if (enabled) notes.push(specialOdds(entry));
    } else if (!count) {
      notes.push(t(entry.rarity === "event" ? "eventHint" : "albumHint"));
    }
    const note = document.getElementById("albumNote");
    note.replaceChildren(...notes.map((text, index) => {
      const line = document.createElement("span");
      line.textContent = (index ? "\n" : "") + text;
      return line;
    }));
    document.getElementById("albumPaused").hidden = enabled;
    showAll.hidden = enabled && !hasHiddenDucks();
    document.getElementById("albumStorageWarning").hidden = !duckStorageBlocked;
    for (const button of grid.children) {
      const index = Number(button.dataset.index);
      const excluded = isDuckHidden(DUCK_CATALOG[index]);
      button.setAttribute("aria-pressed", String(index === selected));
      button.classList.toggle("excluded", excluded);
      if (excluded) button.setAttribute("aria-description", t("duckHidden"));
      else button.removeAttribute("aria-description");
    }
  }

  visibility.addEventListener("click", () => {
    keepVisiblePage();
    const entry = DUCK_CATALOG[selected];
    setDuckHidden(entry, !isDuckHidden(entry));
    syncVisibility();
  });
  showAll.addEventListener("click", () => {
    keepVisiblePage();
    showAllDucks();
    syncVisibility();
    grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  });

  function showEntry(index, changing = false) {
    if (changing && index === selected) return;
    selected = index;
    const entry = DUCK_CATALOG[index];
    const count = counts.get(entry.id);
    syncVisibility();
    const large = devicePixelRatio > 1.4 && innerWidth > 740;
    const image = picture(entry, large && count ? 512 : 256, !count);
    image.id = "albumPicture";
    outgoing?.remove();
    if (dialog.open && portrait.classList.contains("ready") && !reducedMotion.matches) {
      // Keep the old image just long enough for a gentle crossfade. A
      // second tap replaces it immediately, even while the new art decodes.
      const old = portrait;
      old.removeAttribute("id");
      old.after(image);
      outgoing = old;
      old.animate([{ opacity: 0, transform: "translateY(4px) scale(.96)" }],
        { duration: 100, easing: "ease-out", fill: "forwards" }).onfinish = () => {
        old.remove();
        if (outgoing === old) outgoing = null;
      };
    } else {
      portrait.replaceWith(image);
    }
    portrait = image;
    const rarity = document.getElementById("albumRarity");
    rarity.dataset.rarity = entry.rarity;
    rarity.textContent = t(entry.rarity);
    document.getElementById("albumName").textContent = count ? t(entry.family) : t("unseen");
    detailChange?.cancel();
    if (dialog.open && !reducedMotion.matches) {
      // Don't label the outgoing portrait with the new name or rarity.
      detailChange = info.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
        { delay: outgoing ? 95 : 0, duration: 150, easing: "ease-out", fill: "backwards" });
    }
  }

  function finishTurn() {
    if (!turning) return;
    turning.cancel();
    turning = null;
    pageStack.querySelector(".previous")?.remove();
    pageStack.removeAttribute("data-turn");
  }

  function flipPage(old, direction) {
    const moving = direction > 0 ? old : grid;
    pageStack.dataset.turn = direction > 0 ? "forward" : "back";
    // The binding runs horizontally on narrow screens. Only the turning
    // sheet moves. The other page, navigation and rings remain stationary.
    const rotation = getComputedStyle(moving).getPropertyValue("--fold");
    turning = moving.animate([
      { transform: "none", opacity: 1 },
      { opacity: 1, offset: .62 },
      { transform: "perspective(1100px) " + rotation, opacity: 0 },
    ], { duration: 325, direction: direction > 0 ? "normal" : "reverse",
      easing: "cubic-bezier(.36,.03,.35,1)", fill: "both" });
    turning.onfinish = event => {
      if (event.target === turning) finishTurn();
    };
  }

  function showPage(index, direction = 0) {
    const page = Math.floor(index / perPage);
    const start = page * perPage;
    const entries = DUCK_CATALOG.slice(start, start + perPage);
    finishTurn();
    let old;
    if (direction && !reducedMotion.matches) {
      old = document.createElement("div");
      old.className = grid.className + " previous";
      old.inert = true;
      old.setAttribute("aria-hidden", "true");
      // Move, don't clone, the outgoing cards and their decoded images.
      old.append(...grid.children);
      pageStack.append(old);
    }
    grid.classList.toggle("short-page", entries.length <= 4);
    const cards = entries.map((entry, offset) => {
      const number = start + offset;
      const found = counts.has(entry.id);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = number;
      button.dataset.rarity = entry.rarity;
      const label = document.createElement("span");
      label.textContent = "#" + String(number + 1).padStart(3, "0");
      button.setAttribute("aria-label", [label.textContent, found ? t(entry.family) : t("unseen"), t(entry.rarity)].join(", "));
      const img = picture(entry, devicePixelRatio > 1.5 ? 256 : 128, !found);
      button.classList.toggle("found", found);
      if (unseen.delete(entry.id)) button.classList.add("reveal");
      button.append(img, label);
      if (isSpecialEntry(entry)) button.append(hiddenEye.cloneNode(true));
      return button;
    });
    grid.replaceChildren(...cards);
    toggle.classList.toggle("has-discovery", unseen.size > 0);
    updateNavigation(page);
    showEntry(index);
    if (old) flipPage(old, direction);
  }

  function updateNavigation(page) {
    const focused = document.activeElement;
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
    if (focused === prev && prev.disabled) next.focus({ preventScroll: true });
    if (focused === next && next.disabled) prev.focus({ preventScroll: true });
    if (pageField) {
      pageField.value = String(page + 1);
      pageField.setAttribute("aria-label", t("page"));
      pageNumber.firstElementChild.textContent = t("page") + " ";
    } else {
      pageNumber.textContent = t("page") + " " + (page + 1) + " / " + pages;
    }
  }

  function currentPage() {
    return pendingPage ?? Math.floor(selected / perPage);
  }

  function keepVisiblePage() {
    if (pendingPage === null) return;
    clearTimeout(pageTimer);
    pendingPage = null;
    updateNavigation(currentPage());
  }

  function turnPage(direction) {
    if (closing || !direction) return;
    const page = currentPage() + direction;
    if (page < 0 || page >= pages) return;
    // The first turn is immediate. While a key is held down, keep the page
    // number responsive but only fetch artwork for the final destination.
    const now = performance.now();
    const rapid = pages > 2 && now - lastTurn < 130;
    lastTurn = now;
    clearTimeout(pageTimer);
    const commit = () => {
      pendingPage = null;
      const step = page - currentPage();
      if (!step) return;
      const fromCard = grid.contains(document.activeElement);
      showPage(page * perPage, step);
      if (fromCard) grid.firstElementChild.focus({ preventScroll: true });
    };
    if (rapid) {
      pendingPage = page;
      updateNavigation(page);
      pageTimer = setTimeout(commit, 90);
    } else {
      commit();
    }
  }

  // Keep the compact page label for small collections. With many pages,
  // the current page becomes an editable number in exactly the same place.
  if (pages > 6) {
    pageField = document.createElement("input");
    pageField.type = "number";
    pageField.inputMode = "numeric";
    pageField.min = "1";
    pageField.max = String(pages);
    pageNumber.parentElement.classList.add("direct-paging");
    pageNumber.append(document.createElement("span"), pageField, " / " + pages);
    const jump = () => {
      const current = currentPage() + 1;
      const entered = pageField.valueAsNumber;
      const target = Number.isSafeInteger(entered) ? clamp(entered, 1, pages) : current;
      pageField.value = String(target);
      turnPage(target - current);
    };
    pageField.addEventListener("focus", () => pageField.select());
    pageField.addEventListener("change", jump);
    pageField.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        jump();
        pageField.select();
      }
    });
  }

  grid.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || closing) return;
    keepVisiblePage();
    showEntry(Number(button.dataset.index), true);
  });

  toggle.addEventListener("click", () => {
    if (dialog.open || game.open || !guardianEvent.hidden || !visionEvent.hidden) return;
    discardActiveDuckDrag();
    clearDiscoveries();
    loadCounts();
    const total = DUCK_CATALOG.length;
    const found = counts.size;
    document.getElementById("albumCount").textContent = found + " / " + total;
    dialog.querySelector(".album-track div").style.width = found / total * 100 + "%";
    const fresh = unseen.size ? DUCK_CATALOG.findIndex(entry => unseen.has(entry.id)) : -1;
    showPage(fresh === -1 ? selected : fresh);
    dialog.showModal();
    pauseDuckAnimationClocks();
    syncAttentionTimer();
  });
  prev.addEventListener("click", () => turnPage(-1));
  next.addEventListener("click", () => turnPage(1));
  dialog.addEventListener("keydown", event => {
    if (event.target === pageField || event.altKey || event.ctrlKey || event.metaKey) return;
    const page = currentPage();
    const directions = { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1, Home: -page, End: pages - 1 - page };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    turnPage(directions[event.key]);
  });
  function closeBook() {
    if (closing || !dialog.open) return;
    keepVisiblePage();
    lastTurn = -Infinity;
    if (reducedMotion.matches) return dialog.close();
    dialog.classList.add("closing");
    closing = dialog.animate([{ transform: "translateY(12px) scale(.977)", opacity: 0 }],
      { duration: 155, easing: "ease-in", fill: "forwards" });
    closing.onfinish = () => dialog.close();
  }
  document.getElementById("albumClose").addEventListener("click", closeBook);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) closeBook();
  });
  dialog.addEventListener("cancel", event => {
    if (!event.cancelable) return;
    event.preventDefault();
    closeBook();
  });
  dialog.addEventListener("close", () => {
    keepVisiblePage();
    finishTurn();
    outgoing?.remove();
    outgoing = null;
    detailChange?.cancel();
    dialog.classList.remove("closing");
    closing?.cancel();
    closing = null;
    if (dialog.open) return;
    resumeDuckAnimationClocks();
    syncAttentionTimer();
    toggle.focus({ preventScroll: true });
  });
  reducedMotion.addEventListener("change", () => {
    if (!reducedMotion.matches) return;
    finishTurn();
    outgoing?.remove();
    detailChange?.cancel();
    for (const animation of icon.getAnimations()) animation.cancel();
    if (closing) dialog.close();
    if (notice.classList.contains("landing") && !notice.hidden) finishDiscovery();
    else flight?.cancel();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearDiscoveries();
  });
  document.getElementById("gameToggle").addEventListener("click", clearDiscoveries);
  document.getElementById("uiVisibilityToggle").addEventListener("click", clearDiscoveries);

  return { collect, hasCollected };
})();
