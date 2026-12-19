// The album is independent of graphics settings, asset versions and page order.
const duckAlbum = (() => {
  const dialog = document.getElementById("album");
  const toggle = document.getElementById("albumToggle");
  const grid = document.getElementById("albumGrid");
  const portrait = document.getElementById("albumPicture");
  const visibility = document.getElementById("albumVisibility");
  const showAll = document.getElementById("albumShowAll");
  const hiddenEye = visibility.querySelector(".eye-off");
  const prev = document.getElementById("albumPrev");
  const next = document.getElementById("albumNext");
  const notice = document.getElementById("discovery");
  const perPage = 6;
  const pages = Math.ceil(DUCK_CATALOG.length / perPage);
  const counts = new Map();
  const unseen = new Set();
  let selected = 0;
  let noticeTimer;

  // One counter per immutable ID. A new or temporarily absent entry never
  // rewrites the rest of the collection, including finds in other tabs.
  function readCount(id) {
    try {
      const n = Number(localStorage.getItem("cozysite.ducks." + id));
      if (Number.isSafeInteger(n) && n > 0) counts.set(id, Math.max(n, counts.get(id) || 0));
    } catch {
      duckStorageBlocked = true;
    }
    return counts.get(id) || 0;
  }

  function art(entry) {
    return NON_GLOWING_ASSET_SET.byKey[entry.family] ??
      VISION_EVENT_NUMBER_DUCK_VARIANTS.find(v => v.familyKey === entry.family).asset;
  }

  function showPicture(img, entry) {
    const asset = art(entry);
    img.src = asset.url;
    img.onerror = () => {
      img.onerror = null;
      img.src = versionedUrl("images/ducks/" + asset.path + ".png");
    };
  }

  function collect(family, x, y) {
    const entry = DUCK_BY_FAMILY.get(family);
    if (!entry) return;
    const count = readCount(entry.id) + 1;
    counts.set(entry.id, count);
    try {
      localStorage.setItem("cozysite.ducks." + entry.id, String(count));
    } catch {
      duckStorageBlocked = true;
    }

    // Both a tap and a drag count on release. Only a new motif gets a reveal.
    if (!root.classList.contains("ui-hidden")) {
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
    notice.dataset.rarity = entry.rarity;
    showPicture(notice.querySelector("img"), entry);
    notice.querySelector(".discovery-name").textContent = t(family);
    notice.querySelector(".rarity-label").textContent = t(entry.rarity);
    clearTimeout(noticeTimer);
    notice.hidden = false;
    if (!reducedMotion.matches) {
      // End at the actual book icon, including on narrow, icon-only docks.
      const icon = toggle.querySelector("svg").getBoundingClientRect();
      notice.style.setProperty("--book-x", icon.left + icon.width / 2 - innerWidth / 2 + "px");
      notice.style.setProperty("--book-y", icon.top + icon.height / 2 - innerHeight / 2 + "px");
      // A second new motif may arrive during the previous reveal.
      for (const animation of notice.getAnimations({ subtree: true })) animation.currentTime = 0;
    }
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 3100);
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
    document.getElementById("albumNote").textContent = notes.join("\n");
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
    const entry = DUCK_CATALOG[selected];
    setDuckHidden(entry, !isDuckHidden(entry));
    syncVisibility();
  });
  showAll.addEventListener("click", () => {
    showAllDucks();
    syncVisibility();
    grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  });

  function showEntry(index) {
    selected = index;
    const entry = DUCK_CATALOG[index];
    const count = counts.get(entry.id);
    syncVisibility();
    showPicture(portrait, entry);
    portrait.classList.toggle("silhouette", !count);
    const rarity = document.getElementById("albumRarity");
    rarity.dataset.rarity = entry.rarity;
    rarity.textContent = t(entry.rarity);
    document.getElementById("albumName").textContent = count ? t(entry.family) : t("unseen");
    if (!reducedMotion.matches) {
      portrait.animate([
        { transform: "scale(.75) rotate(-12deg)", opacity: .35 },
        { transform: "scale(1.09) rotate(5deg)", offset: .62 },
        { transform: "scale(1) rotate(0)" },
      ], { duration: 350, easing: "ease-out" });
    }
  }

  function showPage(index, direction = 0) {
    const page = Math.floor(index / perPage);
    const start = page * perPage;
    const entries = DUCK_CATALOG.slice(start, start + perPage);
    grid.replaceChildren();
    grid.classList.toggle("short-page", entries.length <= 4);
    entries.forEach((entry, offset) => {
      const number = start + offset;
      const found = counts.has(entry.id);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = number;
      button.dataset.rarity = entry.rarity;
      const label = document.createElement("span");
      label.textContent = "#" + String(number + 1).padStart(3, "0");
      button.setAttribute("aria-label", [label.textContent, found ? t(entry.family) : t("unseen"), t(entry.rarity)].join(", "));
      const img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      showPicture(img, entry);
      img.classList.toggle("silhouette", !found);
      button.classList.toggle("found", found);
      if (unseen.delete(entry.id)) button.classList.add("reveal");
      button.append(img, label);
      if (isSpecialEntry(entry)) button.append(hiddenEye.cloneNode(true));
      button.addEventListener("click", () => showEntry(number));
      grid.append(button);
    });
    toggle.classList.toggle("has-discovery", unseen.size > 0);
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
    document.getElementById("albumPage").textContent = t("page") + " " + (page + 1) + " / " + pages;
    showEntry(index);
    if (direction && !reducedMotion.matches) {
      grid.animate([
        { transform: "perspective(650px) rotateY(" + (direction * 38) + "deg)", opacity: .15 },
        { transform: "perspective(650px) rotateY(0)", opacity: 1 },
      ], { duration: 300, easing: "ease-out" });
    }
  }

  function turnPage(direction) {
    const page = Math.floor(selected / perPage) + direction;
    if (page < 0 || page >= pages) return;
    showPage(page * perPage, direction);
    if (prev.disabled || next.disabled) (prev.disabled ? next : prev).focus({ preventScroll: true });
  }

  toggle.addEventListener("click", () => {
    if (dialog.open || game.open || !guardianEvent.hidden || !visionEvent.hidden) return;
    discardActiveDuckDrag();
    notice.hidden = true;
    const total = DUCK_CATALOG.length;
    const found = DUCK_CATALOG.filter(entry => readCount(entry.id)).length;
    document.getElementById("albumCount").textContent = found + " / " + total;
    dialog.querySelector(".album-track div").style.width = found / total * 100 + "%";
    const fresh = DUCK_CATALOG.findIndex(entry => unseen.has(entry.id));
    showPage(fresh === -1 ? selected : fresh);
    dialog.showModal();
    pauseDuckAnimationClocks();
    syncAttentionTimer();
  });
  prev.addEventListener("click", () => turnPage(-1));
  next.addEventListener("click", () => turnPage(1));
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      turnPage(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  document.getElementById("albumClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    resumeDuckAnimationClocks();
    syncAttentionTimer();
    toggle.focus({ preventScroll: true });
  });

  return { collect };
})();
