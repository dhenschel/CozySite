// The album is independent of graphics settings, asset versions and page order.
const duckAlbum = (() => {
  const dialog = document.getElementById("album");
  const closeButton = document.getElementById("albumClose");
  const toggle = document.getElementById("albumToggle");
  const grid = document.getElementById("albumGrid");
  let portrait = document.getElementById("albumPicture");
  const visibility = document.getElementById("albumVisibility");
  const showAll = document.getElementById("albumShowAll");
  const prev = document.getElementById("albumPrev");
  const next = document.getElementById("albumNext");
  const pageNumber = document.getElementById("albumPage");
  const notice = document.getElementById("discovery");
  const medal = notice.querySelector(".discovery-art");
  const icon = toggle.querySelector("svg");
  const info = dialog.querySelector(".specimen-info");
  const book = dialog.querySelector(".book");
  const detailLeaf = dialog.querySelector(".book-leaf");
  const listLeaf = dialog.querySelector(".album-list");
  const classic = { button: document.getElementById("albumClassic"), indices: [] };
  const christmas = { button: document.getElementById("albumChristmas"), indices: [] };
  const moments = { button: document.getElementById("albumEvents"), indices: [] };
  const zoom = document.getElementById("photoZoom");
  const viewer = document.getElementById("eventPhoto");
  const personal = { button: document.getElementById("albumPersonal"), indices: [] };
  const chapters = [classic, christmas, moments, personal];
  const indexToggle = document.getElementById("albumIndexToggle");
  const directory = document.getElementById("albumIndex");
  const search = document.getElementById("albumSearch");
  const results = document.getElementById("albumResults");
  const chapterMenu = directory.querySelector(".album-progress");
  const chooseDefault = document.getElementById("albumDefault");
  const remove = document.getElementById("albumRemove");
  const upload = document.getElementById("personalDialog");
  const deletion = document.getElementById("deleteDialog");
  const file = document.getElementById("personalFile");
  const pick = document.getElementById("choosePersonal");
  const preview = pick.querySelector("img");
  const nameInput = document.getElementById("personalName");
  const save = document.getElementById("savePersonal");
  const confirmDelete = document.getElementById("deletePersonal");
  // Photos are leaves of the book, never spawnable or playable duck types.
  const photos = SUPER_EVENT_TYPES.map(type => ({ id: "moment-" + type, family: "moment-" + type,
    collection: "events", photo: type }));
  let entries;
  for (const chapter of chapters) chapter.title = chapter.button.querySelector("[data-i18n]").dataset.i18n;
  // Keep the frame around the ice outside the duck's normal body size.
  const iceScale = getDuckArtworkSize(1, "xmas_ice_duck");
  book.style.setProperty("--ice-scale", iceScale);
  const snowMark = christmas.button.querySelector("path").cloneNode();
  snowMark.setAttribute("transform", "translate(8 11)");
  snowMark.classList.add("winter-mark");
  const photoMark = moments.button.querySelector("path").cloneNode();
  photoMark.setAttribute("transform", "translate(8 11)");
  photoMark.classList.add("photo-mark");
  detailLeaf.querySelector(".ribbon").append(snowMark, photoMark);
  const perPage = 6;
  // One continuous book. Each collection starts on a fresh page, even if
  // the previous collection is short. Only the visible page needs artwork.
  const spreads = [];
  const pageForEntry = [];
  let pages = 0;
  let personalEntries = [];
  const found = new Set();
  const unseen = new Set();
  const discoveries = [];
  const storagePrefix = "cozysite.ducks.";
  const photoPrefix = "cozysite.events.";
  let readAlbum = true;
  let selected = 0;
  let pendingPage = null, pageTimer, lastTurn = -Infinity;
  let noticeTimer, flight, turning, closing, outgoing, detailChange, pageField;
  const isUnlocked = () => found.has("classic");
  const known = entry => entry.personal || found.has(entry.id);
  const titleOf = entry => entry.personal ? entry.names[language] : t(entry.family);

  function buildBook() {
    entries = DUCK_CATALOG.concat(photos, personalEntries);
    spreads.length = pageForEntry.length = 0;
    for (const chapter of chapters) chapter.indices.length = 0;
    entries.forEach((entry, index) => {
      const chapter = entry.personal ? personal : entry.photo ? moments :
        entry.collection === "christmas" ? christmas : classic;
      chapter.indices.push(index);
    });
    for (const chapter of chapters) {
      chapter.button.hidden = chapter !== personal && !chapter.indices.length;
      chapter.firstPage = spreads.length;
      for (let start = 0; start < chapter.indices.length; start += perPage) {
        const indices = chapter.indices.slice(start, start + perPage);
        for (const index of indices) pageForEntry[index] = spreads.length;
        spreads.push({ chapter, indices });
      }
    }
    pages = spreads.length;
    buildPaging();
  }

  for (const chapter of chapters) {
    chapter.button.addEventListener("click", () => {
      if (closing) return;
      closeIndex();
      keepVisiblePage();
      if (chapter === personal && !chapter.indices.length) return openUpload();
      turnPage(chapter.firstPage - currentPage(), true);
    });
  }

  // A positive legacy count already means found. Never rewrite historical
  // counters or drop a motif just because it temporarily leaves the catalogue.
  function readFind(id) {
    const n = Number(localStorage.getItem(storagePrefix + id));
    if (Number.isSafeInteger(n) && n > 0) found.add(id);
  }

  function readMoment(entry) {
    if (localStorage.getItem(photoPrefix + entry.photo) === "1") found.add(entry.id);
  }

  function rememberEvent(type) {
    if (!isUnlocked() || isPreviewing() || document.hidden) return;
    const entry = photos.find(item => item.photo === type);
    if (!entry || known(entry)) return;
    try {
      readMoment(entry);
      if (known(entry)) return;
      localStorage.setItem(photoPrefix + type, "1");
    } catch {
      duckStorageBlocked = true;
    }
    found.add(entry.id);
    unseen.add(entry.id);
    toggle.classList.add("has-discovery");
  }

  window.addEventListener("storage", event => {
    if (!event.key || event.key.startsWith(storagePrefix) || event.key.startsWith(photoPrefix)) readAlbum = true;
    if (event.key === storagePrefix + "classic" && !isUnlocked() && hasCollected("classic")) {
      toggle.hidden = false;
      syncRainEntries();
      loadPersonal();
    }
  });

  function loadFinds() {
    if (!readAlbum) return;
    try {
      for (const entry of DUCK_CATALOG) readFind(entry.id);
      for (const photo of photos) readMoment(photo);
      readAlbum = false;
    } catch {
      duckStorageBlocked = true;
    }
  }

  function hasCollected(id) {
    if (readAlbum && !found.has(id)) {
      try { readFind(id); } catch { duckStorageBlocked = true; }
    }
    return found.has(id);
  }

  // Each image carries its own silhouette from the start. Reusing the same
  // element during a slow download can briefly expose the previous duck.
  function picture(entry, pixels, locked = false) {
    // Never set a URL, accessible title or meaningful outline for a locked scene.
    if (entry.photo && locked) {
      const blank = document.createElement("b");
      blank.className = "photo-blank ready";
      blank.setAttribute("aria-hidden", "true");
      blank.textContent = "?";
      return blank;
    }
    const img = new Image();
    img.alt = "";
    img.draggable = false;
    img.decoding = "async";
    img.classList.toggle("silhouette", locked);
    if (locked && entry.family === "slime_duck") img.classList.add("translucent-art");
    img.onload = async () => {
      try { await img.decode(); } catch { /* An onload image is still drawable. */ }
      img.classList.add("ready");
    };
    if (entry.personal) {
      personalDucks.url(entry.family, pixels).then(url => { img.src = url; })
        .catch(() => { img.alt = t("personalStorage"); });
      return img;
    }
    if (entry.photo) {
      img.src = versionedUrl("images/events/" + entry.photo + ".webp");
      return img;
    }
    if (entry.family === "xmas_ice_duck" && locked) {
      // Darkening the original would still expose its translucent interior.
      img.src = versionedUrl("images/ducks/ice-silhouette.svg");
      return img;
    }
    if (entry.family === "xmas_ice_duck") {
      img.classList.add("ice-art");
      img.style.setProperty("--ice-scale", iceScale);
    }
    const path = "non_glowing_version/" + entry.family;
    const original = versionedUrl("images/ducks/web/" + path + ".webp");
    const source = typeof duckArtUrl === "function" ? duckArtUrl(entry.family, pixels) : original;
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
    notice.querySelector(".christmas-label").hidden = entry.collection !== "christmas";
    medal.querySelector("img").replaceWith(picture(entry, devicePixelRatio > 1.5 ? 512 : 256));
    notice.hidden = false;
    for (const [selector, key] of [
      [".discovery-caption strong", entry.id === "classic" ? "albumUnlocked" : "newDuck"],
      [".discovery-name", entry.family], [".rarity-label", entry.rarity],
    ]) {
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
    if (!entry || (!isUnlocked() && entry.id !== "classic") || known(entry)) return;
    const first = !isUnlocked();
    try {
      readFind(entry.id);
      if (!known(entry)) localStorage.setItem(storagePrefix + entry.id, "1");
    } catch {
      duckStorageBlocked = true;
    }
    found.add(entry.id);
    if (first) {
      toggle.hidden = false;
      syncRainEntries();
      loadPersonal();
    }
    selected = DUCK_CATALOG.indexOf(entry);
    unseen.add(entry.id);
    toggle.classList.add("has-discovery");
    if (!root.classList.contains("ui-hidden")) {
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
    const entry = entries[selected];
    const unlocked = known(entry);
    const current = entry === getRainDefault();
    chooseDefault.hidden = !!entry.photo || !unlocked;
    chooseDefault.disabled = current;
    chooseDefault.classList.toggle("is-default", current);
    chooseDefault.querySelector("span").textContent = t(current ? "rainDefault" : "makeDefault");
    remove.hidden = !entry.personal;
    visibility.hidden = !canBeSpecial(entry);
    visibility.setAttribute("aria-checked", String(!isDuckHidden(entry)));
    const enabled = areSpecialDucksEnabled();
    const seasonal = entry.collection === "christmas";
    zoom.hidden = !entry.photo || !unlocked;
    let hint = "", odds = "";
    if (entry.photo) {
      if (!unlocked) hint = "photoHint";
    } else if (entry.personal) hint = "personalHint";
    else if (!unlocked && seasonal) hint = "christmasHint";
    else if (isSpecialEntry(entry) && !current) {
      if (isDuckHidden(entry)) hint = "duckHidden";
      else if (isPreviewing()) hint = "preview";
      else if (enabled) odds = specialOdds(entry);
    } else if (!unlocked) hint = entry.rarity === "event" ? "eventHint" : "albumHint";
    document.getElementById("albumNote").textContent = hint ? t(hint) : odds;
    document.getElementById("albumPaused").hidden = !!entry.photo || enabled;
    showAll.hidden = !!entry.photo || (enabled && !hasHiddenDucks());
    document.getElementById("albumStorageWarning").hidden = !duckStorageBlocked;
    for (const button of grid.children) {
      const index = Number(button.dataset.index);
      const item = entries[index];
      const excluded = isSpecialEntry(item) && canBeSpecial(item) && isDuckHidden(item);
      const active = item === getRainDefault();
      button.setAttribute("aria-pressed", String(index === selected));
      button.classList.toggle("excluded", excluded);
      button.classList.toggle("is-default", active);
      if (excluded || active) button.setAttribute("aria-description", t(active ? "rainDefault" : "duckHidden"));
      else button.removeAttribute("aria-description");
    }
  }

  chooseDefault.addEventListener("click", () => {
    keepVisiblePage();
    if (setRainDefault(entries[selected])) {
      syncVisibility();
      grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    }
  });

  zoom.addEventListener("click", () => {
    keepVisiblePage();
    if (zoom.hidden || !portrait.src) return;
    viewer.querySelector("img").src = portrait.src;
    document.getElementById("photoTitle").textContent = t(entries[selected].family);
    viewer.showModal();
  });
  viewer.addEventListener("click", event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => viewer.querySelector("img").removeAttribute("src"));

  visibility.addEventListener("click", () => {
    keepVisiblePage();
    const entry = entries[selected];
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
    const entry = entries[index];
    const unlocked = known(entry);
    syncVisibility();
    const large = devicePixelRatio > 1.4 && innerWidth > 740;
    const image = picture(entry, large && unlocked ? 512 : 256, !unlocked);
    image.id = "albumPicture";
    outgoing?.remove();
    if (changing && portrait.classList.contains("ready") && !reducedMotion.matches) {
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
    rarity.hidden = !!entry.personal;
    rarity.dataset.rarity = entry.photo ? "photo" : entry.rarity;
    rarity.textContent = t(entry.photo ? "event" : entry.rarity);
    document.getElementById("albumName").textContent = unlocked ? titleOf(entry) : t("unseen");
    detailChange?.cancel();
    if (changing && !reducedMotion.matches) {
      // Don't label the outgoing portrait with the new name or rarity.
      detailChange = info.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
        { delay: outgoing ? 95 : 0, duration: 150, easing: "ease-out", fill: "backwards" });
    }
  }

  function finishTurn() {
    if (!turning) return;
    cancelAnimationFrame(turning.frame);
    turning.layer.remove();
    closeButton.style.transformOrigin = "";
    closeButton.style.transform = "";
    closeButton.style.opacity = "";
    dialog.classList.remove("turning");
    turning = null;
  }

  // The actual book stays interactive under a temporary, inert copy. Both
  // surfaces use the same markup and images as the two visible spreads.
  function copyLeaf(leaf) {
    const copy = leaf.cloneNode(true);
    for (const element of copy.querySelectorAll("[id]")) element.removeAttribute("id");
    // Newly inserted artwork may still be decoding. Its own load callback
    // stays on the live image and does not carry over to a clone.
    for (const image of copy.querySelectorAll("img")) image.classList.add("ready");
    copy.style.width = getComputedStyle(leaf).width;
    copy.style.height = getComputedStyle(leaf).height;
    return copy;
  }

  function flipPage(oldLeft, oldRight, direction) {
    const forward = direction > 0;
    const vertical = listLeaf.offsetTop !== detailLeaf.offsetTop;
    const axis = vertical ? "Y" : "X";
    const length = vertical ? "height" : "width";
    const layer = document.createElement("div");
    layer.className = "turn-layer";
    layer.classList.toggle("vertical", vertical);
    layer.inert = true;
    layer.setAttribute("aria-hidden", "true");
    const paper = document.createElement("div");
    paper.className = "turn-paper";
    // The old left page remains visible until covered by the new portrait
    // printed on the back of the sheet. Reverse the same fold to go back.
    const under = forward ? oldLeft : oldRight;
    const base = forward ? detailLeaf : listLeaf;
    under.style.left = base.offsetLeft + "px";
    under.style.top = base.offsetTop + "px";
    paper.style.left = listLeaf.offsetLeft + "px";
    paper.style.top = listLeaf.offsetTop + "px";
    paper.style.width = listLeaf.offsetWidth + "px";
    paper.style.height = listLeaf.offsetHeight + "px";
    layer.append(under, paper);

    // Each face is one continuous surface. Independently clipped strips
    // left vertical seams in Firefox, especially near the resting position.
    function surface(copy, back) {
      const size = parseFloat(copy.style[length]);
      const shadow = document.createElement("div");
      const face = document.createElement("div");
      const light = document.createElement("span");
      shadow.className = "turn-shadow" + (back ? " back" : "");
      face.className = "turn-face" + (back ? " back" : "");
      light.className = "paper-light";
      shadow.style[length] = face.style[length] = size + "px";
      copy.append(light);
      face.append(copy);
      paper.append(shadow, face);
      return { size, shadow, face, light };
    }

    const front = surface(forward ? oldRight : copyLeaf(listLeaf), false);
    const back = surface(forward ? copyLeaf(detailLeaf) : oldLeft, true);
    dialog.classList.add("turning");
    book.append(layer);
    turning = { layer };
    // Keep the one focusable button and its hit area on the paper. Its
    // corner belongs to the right leaf on desktop, the top leaf on phones.
    const perspective = getComputedStyle(paper).perspective;
    const hingeX = paper.offsetLeft + (vertical ? paper.offsetWidth / 2 : 0);
    const hingeY = paper.offsetTop + (vertical ? 0 : paper.offsetHeight / 2);
    closeButton.style.transformOrigin = `${hingeX - closeButton.offsetLeft}px ${hingeY - closeButton.offsetTop}px`;
    const started = performance.now();
    function draw(now) {
      const time = Math.min(1, (now - started) / 620);
      if (time === 1 || reducedMotion.matches) return finishTurn();
      const progress = .5 - .5 * Math.cos(Math.PI * (forward ? time : 1 - time));
      const angle = Math.PI * progress;
      const lift = Math.sin(angle);
      const showingBack = progress > .5;
      // Stacked pages on phones have different heights. Match both end
      // positions exactly, changing the length while the paper is edge-on.
      const size = front.size + (back.size - front.size) * progress;
      for (const side of [front, back]) {
        const projection = Math.max(0, Math.cos(angle) * (side === front ? 1 : -1));
        side.shadow.style.opacity = String(lift * (.24 + projection));
        side.shadow.style.transform = `scale${axis}(${Math.min(1, .34 + .92 * projection)})`;
      }
      // Switch faces edge-on. A travelling highlight and a slightly bowed
      // projection suggest the paper flexing, with no overlapping edges.
      const side = showingBack ? back : front;
      front.face.hidden = showingBack;
      back.face.hidden = !showingBack;
      const rotation = (angle - (showingBack ? Math.PI : 0)) * (vertical ? 1 : -1);
      const scale = size / side.size * (1 - .04 * lift * lift);
      const transform = `rotate${vertical ? "X" : "Y"}(${rotation}rad) scale${axis}(${scale})`;
      side.face.style.transform = transform;
      // Hand off to the uncovered corner as the paper passes edge-on.
      closeButton.style.transform = showingBack === vertical ? `perspective(${perspective}) ${transform}` : "none";
      closeButton.style.opacity = String(Math.min(1, Math.abs(Math.cos(angle)) * 2));
      side.light.style.opacity = String(lift);
      side.light.style.setProperty("--glint", (88 - 52 * lift) + "%");
      turning.frame = requestAnimationFrame(draw);
    }
    draw(started);
  }

  function showPage(index, direction = 0) {
    const page = pageForEntry[index];
    const { chapter, indices } = spreads[page];
    finishTurn();
    outgoing?.remove();
    const animate = direction && !reducedMotion.matches && dialog.scrollHeight <= dialog.clientHeight;
    const oldLeft = animate && copyLeaf(detailLeaf);
    const oldRight = animate && copyLeaf(listLeaf);
    // Keep the chapter on each leaf so the old and new sides of a turn
    // retain their own bookmark, tab and paper colour.
    for (const leaf of [detailLeaf, listLeaf]) {
      leaf.classList.toggle("winter-chapter", chapter === christmas);
      leaf.classList.toggle("photo-chapter", chapter === moments);
      leaf.classList.toggle("own-chapter", chapter === personal);
    }
    grid.setAttribute("aria-labelledby", chapter.button.id);
    grid.classList.toggle("short-page", indices.length <= 4);
    showChapter(chapter);
    const cards = indices.map(number => {
      const entry = entries[number];
      const found = known(entry);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = number;
      button.classList.toggle("found", found);
      if (unseen.delete(entry.id)) button.classList.add("reveal");
      if (entry.photo) {
        const name = found ? t(entry.family) : t("unseen");
        button.setAttribute("aria-label", name + ", " + (number - chapter.indices[0] + 1));
        const numberTag = document.createElement("span");
        numberTag.setAttribute("aria-hidden", "true");
        numberTag.textContent = String(number - chapter.indices[0] + 1).padStart(2, "0");
        button.append(picture(entry, 0, !found), numberTag);
        return button;
      }
      button.dataset.rarity = entry.rarity;
      const label = document.createElement("span");
      label.textContent = entry.personal ? titleOf(entry) : "#" + String(number + 1).padStart(3, "0");
      button.setAttribute("aria-label", entry.personal ? titleOf(entry) :
        [label.textContent, found ? t(entry.family) : t("unseen"), t(entry.rarity)].join(", "));
      const img = picture(entry, devicePixelRatio > 1.5 ? 256 : 128, !found);
      button.append(img, label);
      if (entry.personal) button.title = titleOf(entry);
      return button;
    });
    grid.replaceChildren(...cards);
    toggle.classList.toggle("has-discovery", unseen.size > 0);
    indexToggle.classList.toggle("has-discovery", unseen.size > 0);
    for (const { button, indices } of chapters) {
      button.classList.toggle("has-discovery", unseen.size > 0 && indices.some(i => unseen.has(entries[i].id)));
    }
    updateNavigation(page);
    showEntry(index);
    if (animate) flipPage(oldLeft, oldRight, direction);
  }

  function updateNavigation(page) {
    const focused = document.activeElement;
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
    for (const [button, step] of [[prev, -1], [next, 1]]) {
      const target = spreads[page + step]?.chapter;
      const label = target && target !== spreads[page].chapter ? t(target.title) : t(button.dataset.label);
      button.setAttribute("aria-label", label);
      button.title = label;
    }
    if (focused === prev && prev.disabled) next.focus({ preventScroll: true });
    if (focused === next && next.disabled) prev.focus({ preventScroll: true });
    if (pageField) {
      pageField.value = String(page + 1);
      pageField.setAttribute("aria-label", t("page"));
      pageNumber.firstElementChild.textContent = t("page") + " ";
    } else {
      const { chapter } = spreads[page];
      const name = t(chapter.title);
      const local = page - chapter.firstPage + 1;
      const total = Math.ceil(chapter.indices.length / perPage);
      pageNumber.textContent = name + " · " + local + " / " + total;
    }
  }

  function currentPage() {
    return pendingPage ?? pageForEntry[selected];
  }

  function keepVisiblePage() {
    finishTurn();
    if (pendingPage === null) return;
    clearTimeout(pageTimer);
    pendingPage = null;
    updateNavigation(currentPage());
  }

  function turnPage(direction, direct = false) {
    // The preference can already have changed before its change event runs.
    if (reducedMotion.matches) finishTurn();
    if (closing || !direction) return;
    const page = currentPage() + direction;
    if (page < 0 || page >= pages) return;
    // The first turn is immediate. While a key is held down, keep the page
    // number responsive but only fetch artwork for the final destination.
    const now = performance.now();
    const rapid = !direct && pages > 2 && now - lastTurn < 130;
    lastTurn = direct ? -Infinity : now;
    clearTimeout(pageTimer);
    const commit = () => {
      pendingPage = null;
      const step = page - currentPage();
      if (!step) return;
      const fromCard = grid.contains(document.activeElement);
      showPage(spreads[page].indices[0], step);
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
  function buildPaging() {
    pageField = null;
    pageNumber.replaceChildren();
    pageNumber.parentElement.classList.remove("direct-paging");
    if (pages <= 6) return;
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
      turnPage(target - current, true);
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

  function updateScores(chapter) {
    for (const section of chapters) {
      const total = section.indices.length;
      const score = section === personal ? String(total) :
        section.indices.filter(i => known(entries[i])).length + " / " + total;
      section.button.querySelector(".album-score").textContent = score;
    }
    showChapter(chapter);
  }

  function showChapter(chapter) {
    for (const { button } of chapters) button.setAttribute("aria-pressed", String(button === chapter.button));
    indexToggle.querySelector(".chapter-name").textContent = t(chapter.title);
    document.getElementById("albumCount").textContent = chapter.button.querySelector(".album-score").textContent;
  }

  function closeIndex() {
    if (directory.hidden) return;
    directory.hidden = true;
    indexToggle.setAttribute("aria-expanded", "false");
    grid.inert = pageNumber.parentElement.inert = false;
    results.replaceChildren();
    if (directory.contains(document.activeElement)) indexToggle.focus({ preventScroll: true });
  }

  function updateSearch(start = 0) {
    const query = search.value.trim().toLocaleLowerCase(language);
    if (!start) results.replaceChildren();
    chapterMenu.hidden = !!query;
    results.hidden = !query;
    if (!query) return;
    // Search only known names. Unknown specimens can still be located by
    // their printed number. Never fetch images when browsing the index.
    const number = /^#?\d+$/.test(query) ? Number(query.replace("#", "")) : null;
    const matches = [];
    for (let i = start; i < entries.length; i++) {
      const entry = entries[i];
      if ((!entry.photo && !entry.personal && i + 1 === number) ||
          known(entry) && titleOf(entry).toLocaleLowerCase(language).includes(query)) {
        const button = document.createElement("button");
        button.type = "button";
        if (matches.length === 30) {
          button.dataset.more = i;
          button.textContent = t("moreResults");
          matches.push(button);
          break;
        }
        button.dataset.index = i;
        button.textContent = known(entry) ? titleOf(entry) : t("unseen");
        const tag = document.createElement("span");
        tag.textContent = entry.personal || entry.photo ? t(spreads[pageForEntry[i]].chapter.title) :
          "#" + String(i + 1).padStart(3, "0");
        button.append(tag);
        matches.push(button);
      }
    }
    if (matches.length) results.append(...matches);
    else results.textContent = t("albumNoResults");
    if (start) matches[0]?.focus({ preventScroll: true });
    else directory.scrollTop = 0;
  }
  search.addEventListener("input", () => updateSearch());
  search.addEventListener("keydown", event => {
    if (event.key === "Enter") results.querySelector("button")?.click();
  });
  results.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.more) {
      button.remove();
      return updateSearch(Number(button.dataset.more));
    }
    const index = Number(button.dataset.index);
    closeIndex();
    showPage(index, pageForEntry[index] - currentPage());
    grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  });
  indexToggle.addEventListener("click", () => {
    if (!directory.hidden) return closeIndex();
    keepVisiblePage();
    indexToggle.setAttribute("aria-expanded", "true");
    directory.hidden = false;
    grid.inert = pageNumber.parentElement.inert = true;
    search.value = "";
    search.placeholder = t("albumSearchLabel");
    updateSearch();
    directory.scrollTop = 0;
    if (matchMedia("(pointer:fine)").matches) search.focus({ preventScroll: true });
  });
  dialog.addEventListener("pointerdown", event => {
    if (!directory.hidden && !directory.contains(event.target) && !indexToggle.contains(event.target)) closeIndex();
  });

  // Personal images are always available to their owner. They have no
  // unlock key, official number, or effect on the catalogue's progress.
  function setPersonal(list, targetId) {
    keepVisiblePage();
    const id = targetId || entries[selected]?.id;
    personalEntries = list;
    syncRainEntries(list);
    buildBook();
    selected = Math.max(0, entries.findIndex(entry => entry.id === id));
    if (dialog.open) {
      updateScores(spreads[pageForEntry[selected]].chapter);
      showPage(selected);
      if (!directory.hidden) updateSearch();
    }
  }

  let pendingList;
  function warnPersonalStorage() {
    document.getElementById("personalStorageWarning").hidden = false;
    if (dialog.open) syncVisibility();
  }

  function loadPersonal() {
    if (!isUnlocked()) return;
    pendingList = personalDucks.list().then(list => {
      if (list.length) setPersonal(list);
    }).catch(warnPersonalStorage);
  }

  function openUpload() {
    closeIndex();
    keepVisiblePage();
    upload.querySelector(".motif-error").hidden = true;
    file.value = nameInput.value = "";
    setFile(null);
    upload.showModal();
  }
  function showError(modal, error) {
    const message = modal.querySelector(".motif-error");
    const keys = { format: "badPng", size: "largePng", empty: "emptyPng", storage: "personalStorage" };
    message.textContent = t(keys[error.code] || "personalStorage");
    message.hidden = false;
  }
  let draft, revision = 0;
  async function setFile(chosen) {
    const current = ++revision;
    draft = null;
    save.disabled = true;
    if (preview.hasAttribute("src")) {
      URL.revokeObjectURL(preview.src);
      preview.removeAttribute("src");
    }
    preview.hidden = true;
    pick.querySelector("span").textContent = chosen?.name || t("choosePng");
    nameInput.value = chosen ? chosen.name.replace(/\.png$/i, "").replace(/[_-]+/g, " ").slice(0, 40) : "";
    upload.querySelector(".motif-error").hidden = true;
    if (!chosen) return;
    try {
      const prepared = await personalDucks.draft(chosen);
      if (current !== revision) return;
      draft = prepared;
      preview.src = URL.createObjectURL(draft.thumbnail);
      preview.hidden = save.disabled = false;
    } catch (error) {
      if (current === revision) showError(upload, error);
    }
  }
  document.getElementById("albumAdd").addEventListener("click", openUpload);
  pick.addEventListener("click", () => file.click());
  file.addEventListener("change", () => setFile(file.files[0]));
  pick.addEventListener("dragover", event => {
    event.preventDefault();
    pick.classList.add("dragover");
  });
  pick.addEventListener("dragleave", () => pick.classList.remove("dragover"));
  pick.addEventListener("drop", event => {
    event.preventDefault();
    pick.classList.remove("dragover");
    if (!pick.disabled) setFile(event.dataTransfer.files[0]);
  });
  for (const modal of [upload, deletion]) {
    modal.querySelector(".motif-cancel").addEventListener("click", () => modal.close());
    modal.addEventListener("cancel", e => {
      if (modal.hasAttribute("aria-busy")) e.preventDefault();
    });
  }
  async function saveChange(modal, action) {
    const controls = modal.querySelectorAll("button,input");
    if (modal.hasAttribute("aria-busy")) return;
    modal.setAttribute("aria-busy", "true");
    for (const control of controls) control.disabled = true;
    try {
      await pendingList;
      await action();
      modal.close();
      grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    } catch (error) {
      showError(modal, error);
    } finally {
      modal.removeAttribute("aria-busy");
      for (const control of controls) control.disabled = false;
    }
  }
  save.addEventListener("click", () => {
    if (!draft) return;
    saveChange(upload, async () => {
      const item = await draft.save(nameInput.value);
      document.getElementById("personalStorageWarning").hidden = true;
      setPersonal([...personalEntries, item], item.id);
    });
  });
  upload.addEventListener("close", () => {
    file.value = "";
    setFile(null);
  });
  remove.addEventListener("click", () => {
    keepVisiblePage();
    const entry = entries[selected];
    if (!entry.personal) return;
    deletion.querySelector(".motif-error").hidden = true;
    deletion.querySelector(".motif-confirm").textContent = t("deleteConfirm").replace("{name}", () => titleOf(entry));
    deletion.showModal();
  });
  confirmDelete.addEventListener("click", () => {
    const entry = entries[selected];
    if (!entry.personal) return;
    saveChange(deletion, async () => {
      await personalDucks.remove(entry.id);
      const others = personalEntries.filter(item => item.id !== entry.id);
      setPersonal(others, others[0]?.id || "classic");
    });
  });

  grid.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || closing) return;
    keepVisiblePage();
    showEntry(Number(button.dataset.index), true);
  });

  let opened = false;
  toggle.addEventListener("click", () => {
    if (!isUnlocked() || dialog.open || game.open || !guardianEvent.hidden || !visionEvent.hidden) return;
    discardActiveDuckDrag();
    clearDiscoveries();
    loadFinds();
    if (!opened) selected = Math.max(0, entries.indexOf(getRainDefault()));
    opened = true;
    updateScores(spreads[pageForEntry[selected]].chapter);
    const fresh = unseen.size ? entries.findIndex(entry => unseen.has(entry.id)) : -1;
    showPage(fresh === -1 ? selected : fresh);
    dialog.showModal();
    pauseDuckAnimationClocks();
    syncAttentionTimer();
  });
  prev.addEventListener("click", () => turnPage(-1));
  next.addEventListener("click", () => turnPage(1));
  dialog.addEventListener("keydown", event => {
    if (!directory.hidden || event.target === pageField || event.altKey || event.ctrlKey || event.metaKey) return;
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
  closeButton.addEventListener("click", closeBook);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) closeBook();
  });
  dialog.addEventListener("cancel", event => {
    if (!event.cancelable) return;
    event.preventDefault();
    if (!directory.hidden) closeIndex();
    else closeBook();
  });
  dialog.addEventListener("close", () => {
    closeIndex();
    keepVisiblePage();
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
    if (document.hidden) {
      finishTurn();
      clearDiscoveries();
    }
  });
  window.addEventListener("resize", finishTurn);
  document.getElementById("gameToggle").addEventListener("click", clearDiscoveries);
  document.getElementById("uiVisibilityToggle").addEventListener("click", clearDiscoveries);

  buildBook();
  toggle.hidden = !hasCollected("classic");
  loadPersonal();
  return { collect, hasCollected, rememberEvent, isUnlocked, warnPersonalStorage };
})();
syncRainEntries();
