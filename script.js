const defaults = {
  count: window.innerWidth < 640 ? 10 : 15,
  size: window.innerWidth < 640 ? 62 : 82,
  sizeVariance: window.innerWidth < 640 ? 14 : 26,
  rotation: 17,
  rotationVariance: 17,
  speed: 14,
  speedVariance: 4,
  drift: 26,
  driftVariance: 14,
};

const state = { ...defaults };
const APP_VERSION =
  document.querySelector('meta[name="app-version"]')?.content || "dev";
const SUPER_EVENTS_HOLD_TRIGGER_MS = 10 * 1000;
const ATTENTION_POPUP_DELAY_MS = 10 * 60 * 1000;
const ATTENTION_RESET_INACTIVE_MS = 60 * 60 * 1000;
const DEFAULT_SPECIAL_DUCKS_ENABLED = true;
const DEFAULT_SUPER_EVENTS_ENABLED = true;
const SUPER_EVENT_VIBRATION_PATTERN = [140, 70, 190, 90, 260];
const SECRET_SPECIAL_DUCKS_VIBRATION_PATTERN = [90, 50, 90];
const MOBILE_MANUAL_COUNT_MAX = 400;
const DESKTOP_MANUAL_COUNT_MAX = 1000;
const DESKTOP_LAYOUT_BREAKPOINT = 921;
const MIN_SPEED = 1;
const MAX_SPEED = 200;
const FRONT_SCALE = 1.75;
const DRAG_SCALE = 2;
const DISTANT_SCALE = .4;
const DAY_HAZE = [143, 206, 243];
const NIGHT_HAZE = [54, 80, 135];
const encounterClock = createEncounterClock();
// Relative chances per visit. Never tie the event clock to the size or
// speed of the flock. In reduced motion the remaining weights rescale.
const EVENT_WEIGHTS = {
  vision: 9.75, guardian: 9.75, "super-sign": 9.75, fall: 9.75, christmas: 6, glass: 15,
  rain: 10, thunder: 10, snow: 10, storm: 10,
};
const WEATHER_TYPES = new Set(["rain", "thunder", "snow", "storm"]);
const SUPER_EVENT_TYPES = Object.keys(EVENT_WEIGHTS);
function drawSuperEvent(reduced, roll = Math.random(), automatic = true) {
  const choices = SUPER_EVENT_TYPES.filter(id =>
    (!reduced || (id !== "fall" && id !== "glass")) && (automatic || !WEATHER_TYPES.has(id)));
  let ticket = roll * choices.reduce((sum, id) => sum + EVENT_WEIGHTS[id], 0);
  for (const id of choices) {
    ticket -= EVENT_WEIGHTS[id];
    if (ticket < 0) return id;
  }
  return choices[choices.length - 1];
}
const GUARDIAN_EVENT_FAMILY_KEY = "real_duck";
const GUARDIAN_EVENT_BLACK_FADE_MS = 4200;
const GUARDIAN_EVENT_DUCK_FADE_MS = 3200;
const GUARDIAN_EVENT_BUBBLE_FADE_MS = 1400;
const GUARDIAN_EVENT_HOLD_MS = 10000;
const VISION_EVENT_BLUR_FADE_MS = 4200;
const VISION_EVENT_DUCK_ENTRY_MS = 6200;
const VISION_EVENT_FIRST_LOOK_MS = 5000;
const VISION_EVENT_SECOND_LOOK_MS = 3000;
const VISION_EVENT_THIRD_LOOK_MS = 3000;
const VISION_EVENT_POST_CLEAR_LOOK_MS = 5000;
const VISION_EVENT_DUCK_EXIT_MS = 6200;
const SUPER_SIGN_DUCK_FAMILY_KEY = "sign_duck";
const SUPER_SIGN_DUCK_SPEED = 5;
const THEME_COLOR_DAY = "#85d2ff";
const THEME_COLOR_NIGHT = "#101d49";
const THEME_COLOR_BLACKOUT = "#000000";
const MODE_DEFAULT_GLOW_LEVELS = {
  day: 0,
  night: 2,
};
const MOTION_UPDATE_KEYS = new Set([
  "speed",
  "speedVariance",
  "rotation",
  "rotationVariance",
  "drift",
  "driftVariance",
]);
let nextAssetPreview = 0;
const artStore = createDuckArtStore(repaintLoadedArt, releaseRainImage, createRainGlow());
const blink = createDuckBlinks();
let blinkClock = 0, lastBlinkFrame = 0;
const goldLight = "#e8c93c";
let lightHex = goldLight, lightRgb = [232, 201, 60];
const NON_GLOWING_ASSET_SET = createDuckAssetSet("non_glowing_version");
const rainGlowSets = [NON_GLOWING_ASSET_SET, generatedGlowSet(1), generatedGlowSet(2)];
// Published pages ignore all development links, including the old fall preview.
const previewParams = ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)
  ? new URLSearchParams(location.search) : null;
const glowTrial = previewParams?.get("glow");
const fileGlowSets = glowTrial === "file" ? [
  NON_GLOWING_ASSET_SET, createDuckAssetSet("halfglowing_version", "_halfglow"),
  createDuckAssetSet("glowing_vesion", "_glow")
] : null;
const guardianArt = createDuckAsset("glowing_vesion/" + GUARDIAN_EVENT_FAMILY_KEY + "_glow", 1229);
const VISION_EVENT_NUMBER_DUCK_VARIANTS = DUCK_CATALOG
  .filter(entry => entry.rarity === "event")
  .map(({ family }) => ({
    familyKey: family,
    asset: NON_GLOWING_ASSET_SET.byKey[family],
  }));
const VISION_EVENT_BACK_ASSET = createDuckAsset("back_version/duck_back");
const VISION_EVENT_SQUINT_ASSET = createDuckAsset("non_glowing_version/squint_duck");
const VISION_EVENT_GLASSES_ASSET = NON_GLOWING_ASSET_SET.byKey.glasses_duck;

const root = document.documentElement;
const duckRain = document.getElementById("duckRain");
const duckBatch = document.getElementById("duckBatch");
const cloudField = createCloudField(releaseRainImage, index => duckPool[index].slotScale);
const cirrusLayer = document.querySelector(".cirrus");
const cirrusField = createCirrusField(cirrusLayer);
const windField = createWindField(document.querySelector(".wind"));
let drawStars;
let visibleClouds = [];
let rainRenderer = null;
let batchUnavailable = false;
let qualityLimit = 2;
let stableWindows = 0, lastRecovery = -Infinity, retryQualityAfter = 0;
let resizeRainSurface = true;
let sampleStart = 0;
let lastRainFrame = 0;
let sampleDuration = 0;
let sampleFrames = 0;
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const duckContext =
  duckRain instanceof HTMLCanvasElement
    ? duckRain.getContext("2d", { alpha: true })
    : null;
const form = document.getElementById("duckControls");
const attentionPopup = document.getElementById("attentionPopup");
const attentionPopupClose = document.getElementById("attentionPopupClose");
const guardianEvent = document.getElementById("guardianEvent");
const guardianEventDuck = document.getElementById("guardianEventDuck");
const visionEvent = document.getElementById("visionEvent");
const visionEventDuck = document.getElementById("visionEventDuck");
const uiVisibilityToggle = document.getElementById("uiVisibilityToggle");
const nightModeToggle = document.getElementById("nightModeToggle");
const cloudToggle = document.getElementById("cloudToggle");
const cloudCount = document.getElementById("cloudCount");
let customCloudCount = false;
const windToggle = document.getElementById("windToggle");
const starToggle = document.getElementById("starToggle");
const skyRanges = form.querySelectorAll("[data-sky]");
const skySettings = {};
const pauseToggle = document.getElementById("pauseToggle");
const languagePicker = document.getElementById("languagePicker");
const game = document.getElementById("game");
const album = document.getElementById("album");
const gameToggle = document.getElementById("gameToggle");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const glowLevelInput = document.getElementById("glowLevel");
const lightStrength = document.getElementById("lightStrength");
const lightPicker = document.getElementById("customLight");
let glowDialog = null;
const blinkToggle = document.getElementById("blinkToggle");
const swatches = Array.from(form.elements.glowColor);
const specialDucksToggleRow = document.getElementById("specialDucksToggleRow");
const specialDucksToggle = document.getElementById("specialDucksToggle");
const duckDepthToggle = document.getElementById("duckDepthToggle");
const superEventsToggle = document.getElementById("superEventsToggle");
const superEventsToggleRow = document.getElementById("superEventsToggleRow");
const vibrationToggle = document.getElementById("vibrationToggle");
const vibrationToggleRow = document.getElementById("vibrationToggleRow");
const vibrationOffKey = "cozysite.vibrationOff";
const touchInput = window.matchMedia("(hover: none), (pointer: coarse)");
const glassCard = document.getElementById("glassCard");
const panelToggle = document.getElementById("panelToggle");
const controlElements = Array.from(document.querySelectorAll("[data-setting]"));
const duckPool = [];
// A timed visitor has its own flight, independent of the next free rain slot.
// Even a single slow duck (or a favourite held indefinitely) cannot delay it.
const visitors = [];
// Keep the rain's depth slots fixed. Insertion order puts the last lift on top.
const foregroundDucks = new Set();
let activeDuckDrag = null;
let renderFrame = 0;
let viewportWidth = window.innerWidth;
let attentionElapsedMs = 0;
let attentionActiveStartedAt = 0;
let attentionInactiveStartedAt = 0;
let attentionTimeoutId = 0;
let attentionPopupTriggered = false;
let attentionPopupPending = false;
let guardianEventActive = false;
let fallEventActive = false;
let skyEvent = null;
const fallPreview = previewParams?.get("event") === "fall"
  ? document.createElement("button") : null;
let guardianEventRunId = 0;
let guardianEventRestoreUi = false;
let visionEventActive = false;
let visionEventRunId = 0;
let visionEventRestoreUi = false;
let superSignDuck = null;
let eventPreviewActive = false;
let numberedDuckRainMode = false;
let specialDucksOnlyMode = false;
const hiddenDucksKey = "cozysite.hiddenDucks";
const companionDucksKey = "cozysite.companionDucks";
const rainDefaultKey = "cozysite.rainDefault";
let duckStorageBlocked = false;
const hiddenDuckIds = readDuckIds(hiddenDucksKey);
const companionDuckIds = readDuckIds(companionDucksKey);
const personalRain = new Map();
const rainEntries = new Map(DUCK_CATALOG.map(entry => [entry.id, entry]));
const classicDuck = DUCK_BY_FAMILY.get("duck");
let rainUnlocked = false;
let rainDefault = classicDuck;
let preferredRainId = classicDuck.id;
try { preferredRainId = localStorage.getItem(rainDefaultKey) || classicDuck.id; }
catch { duckStorageBlocked = true; }
let companionDucks = [];
let visibleSpecialDucks = SPECIAL_DUCKS.filter(entry => !isDuckHidden(entry));
let specialDucksHoldTimeoutId = 0;
let suppressSpecialDucksToggleClick = false;
let superEventsHoldTimeoutId = 0;
let suppressSuperEventsToggleClick = false;

const controls = controlElements.reduce((map, element) => {
  const key = element.dataset.setting;
  if (!map[key]) {
    map[key] = {};
  }

  if (element.type === "range") {
    map[key].range = element;
  } else if (element.type === "number") {
    map[key].number = element;
  }

  return map;
}, {});
let duckRenderLoopFrame = 0;
let duckDevicePixelRatio = 1;
let duckCanvasWidth = 0;
let duckCanvasHeight = 0;
let duckIdCounter = 0;

function versionedUrl(path) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}v=${encodeURIComponent(APP_VERSION)}`;
}

function releaseRainImage(image) {
  rainRenderer?.release(image);
}

function repaintLoadedArt(remaining, urgent) {
  // Playing scenes already redraw continuously. A paused preview with
  // hundreds of new motifs should not repaint the sky for each download.
  if (!isRainPaused() || document.hidden) return;
  const now = performance.now();
  if (remaining && !urgent && now < nextAssetPreview) return;
  nextAssetPreview = now + (rainRenderer ? 75 : 250);
  requestDuckFrame();
}

function createDuckAsset(path, dimension = 950) {
  if (path.startsWith("non_glowing_version/")) return artStore.create(path.split("/")[1]);
  // Glowing images have extra transparent margins. Keep the same size before load.
  return {
    path,
    url: versionedUrl(`images/ducks/web/${path}.webp`),
    sourceWidth: dimension,
    sourceHeight: dimension,
    loadPromise: null,
    image: null,
  };
}

function createDuckAssetSet(folder, suffix = "") {
  const assetFor = (key) => {
    if (suffix && !["duck", "bread_duck", "shaker_duck", "glasses_duck", "spezi_duck", "real_duck", "sign_duck"].includes(key)) {
      return rainGlowSets[suffix === "_glow" ? 2 : 1].byKey[key];
    }
    return createDuckAsset(`${folder}/${key}${suffix}`, suffix ? 1229 : 950);
  };
  const base = assetFor("duck");
  const specials = DUCK_CATALOG.filter(entry => entry.family !== "duck")
    .map(({ family }) => [family, assetFor(family)]);
  return {
    baseKey: "duck",
    base,
    byKey: Object.fromEntries([["duck", base], ...specials]),
  };
}

function generatedGlowSet(level) {
  const byKey = {};
  for (const [family, body] of Object.entries(NON_GLOWING_ASSET_SET.byKey)) {
    byKey[family] = artStore.glow(body, level);
  }
  return { baseKey: "duck", base: byKey.duck, byKey };
}

function loadDuckAsset(asset) {
  if (asset.body || asset.glows) return artStore.ensure(asset);
  if (asset.loadPromise) return asset.loadPromise;

  asset.loadPromise = new Promise((resolve) => {
    const probe = new Image();
    probe.decoding = "async";
    probe.onload = async () => {
      // Decode off the draw path when many rare variants arrive together.
      try {
        await probe.decode();
      } catch {
        // onload succeeded, so the browser can still decode during drawing.
      }
      asset.image = probe;
      requestDuckFrame();
      resolve(asset);
    };
    probe.onerror = () => {
      if (asset.url.includes(".webp")) {
        asset.url = versionedUrl(`images/ducks/${asset.path}.png`);
        probe.src = asset.url;
        return;
      }
      asset.loadPromise = null;
      resolve(asset);
    };
    probe.src = asset.url;
  });
  return asset.loadPromise;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function countDecimals(step) {
  const stepText = String(step);
  const decimalPart = stepText.split(".")[1];
  return decimalPart ? decimalPart.length : 0;
}

function isDesktopLayout() {
  return viewportWidth >= DESKTOP_LAYOUT_BREAKPOINT;
}

function getManualCountMax() {
  return isDesktopLayout() ? DESKTOP_MANUAL_COUNT_MAX : MOBILE_MANUAL_COUNT_MAX;
}

function defaultCloudCount() {
  return isDesktopLayout() ? cloudCount.defaultValue : "5";
}

function syncResponsiveControlLimits() {
  const countNumberInput = controls.count?.number;
  const nextManualCountMax = getManualCountMax();

  if (!(countNumberInput instanceof HTMLInputElement)) {
    return false;
  }

  countNumberInput.max = String(nextManualCountMax);

  if (state.count > nextManualCountMax) {
    state.count = nextManualCountMax;
    syncControl("count");
    return true;
  }

  syncControl("count");
  return false;
}

function normalizeValue(key, rawValue, sourceElement = controls[key].range) {
  const min = Number(sourceElement.min);
  const max =
    key === "count" &&
    sourceElement instanceof HTMLInputElement &&
    sourceElement.type === "number"
      ? getManualCountMax()
      : Number(sourceElement.max);
  const step = Number(sourceElement.step || 1);
  const precision = countDecimals(step);
  const numericValue = Number(rawValue);

  if (rawValue === "" || !Number.isFinite(numericValue)) {
    return state[key];
  }

  const clamped = clamp(numericValue, min, max);
  const stepped = Math.round((clamped - min) / step) * step + min;
  return Number(stepped.toFixed(precision));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function randomAround(base, variance, min, max) {
  const candidate = base + randomBetween(-variance, variance);
  return clamp(candidate, min, max);
}

function randomSignedMagnitude(base, variance, min, max) {
  const magnitude = randomAround(base, variance, min, max);
  return magnitude * (Math.random() < 0.5 ? -1 : 1);
}

function speedValueToDuration(speedValue) {
  const safeSpeed = clamp(speedValue, MIN_SPEED, MAX_SPEED);
  return clamp((defaults.speed * defaults.speed) / safeSpeed, 0.08, 70);
}

function createRotationProfile() {
  const direction = Math.random() < 0.5 ? -1 : 1;
  const startMagnitude = randomAround(state.rotation, state.rotationVariance, 0, 360);
  return createRotationProfileFromAngle(direction * startMagnitude, direction);
}

function createRotationProfileFromAngle(start, direction) {
  const mid = start + direction * randomAround(state.rotation * 0.9, state.rotationVariance, 0, 320);
  const end = mid + direction * randomAround(state.rotation * 1.05, state.rotationVariance, 0, 360);
  return { start, mid, end, direction };
}

function getGlowLevel() {
  return Number(glowLevelInput.value);
}

function getModeKey(isNightMode = root.classList.contains("night-mode")) {
  return isNightMode ? "night" : "day";
}

function syncGlowLevelForMode(modeKey) {
  glowLevelInput.value = String(MODE_DEFAULT_GLOW_LEVELS[modeKey]);
  syncLightStrength();
}

function syncLightStrength() {
  const label = t(["glowOff", "glowSoft", "glowBright"][getGlowLevel()]);
  lightStrength.textContent = label;
  glowLevelInput.setAttribute("aria-valuetext", label);
  updateRangeVisual(glowLevelInput);
}

function selectLight(value, enable = true) {
  const before = getActiveDuckAssetSet();
  lightHex = value;
  const rgb = parseInt(value.slice(1), 16);
  lightRgb = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  const custom = lightPicker.parentElement;
  const preset = swatches.find(input => input.value === value);
  for (const input of swatches) input.checked = preset === input;
  lightPicker.value = value;
  custom.classList.toggle("selected", !preset);
  custom.style.setProperty("--custom-color", value);
  custom.style.setProperty("--check-color", lightRgb[0] * .299 + lightRgb[1] * .587 + lightRgb[2] * .114 > 148 ? "#203753" : "#fff");
  if (!enable) return;
  if (!getGlowLevel()) {
    glowLevelInput.value = "1";
    syncLightStrength();
  }
  if (before !== getActiveDuckAssetSet()) refreshExistingDucks("asset");
  requestDuckFrame();
}

function syncSpawnToggleDefaults() {
  specialDucksToggle.checked = DEFAULT_SPECIAL_DUCKS_ENABLED;
  superEventsToggle.checked = DEFAULT_SUPER_EVENTS_ENABLED;
  specialDucksOnlyMode = false;
}

function areSpecialDucksEnabled() {
  return specialDucksToggle.checked;
}

function readDuckIds(key) {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(ids)) return new Set(ids.filter(id => typeof id === "string"));
  } catch (error) {
    if (!(error instanceof SyntaxError)) duckStorageBlocked = true;
  }
  return new Set();
}

function saveDuckIds(key, ids) {
  try {
    if (ids.size) localStorage.setItem(key, JSON.stringify([...ids]));
    else localStorage.removeItem(key);
  } catch { duckStorageBlocked = true; }
}

function getRainDefault() {
  return rainDefault;
}

function canUseRainEntry(entry) {
  return entry && rainUnlocked && (entry.personal || entry === classicDuck || duckAlbum.hasCollected(entry.id));
}

function setRainDefault(entry) {
  const choice = rainEntries.get(entry?.id);
  if (!canUseRainEntry(choice)) return false;
  preferredRainId = choice.id;
  try {
    if (choice === classicDuck) localStorage.removeItem(rainDefaultKey);
    else localStorage.setItem(rainDefaultKey, choice.id);
  } catch { duckStorageBlocked = true; }
  syncRainEntries();
  return true;
}

// Keep private artwork out of the collectible catalogue, search game and
// official rarity draws. Only actual appearances need to decode any pixels.
function syncPersonalRain(entries) {
  const remaining = new Set(personalRain.keys());
  for (const entry of entries) {
    const { family } = entry;
    if (!entry.personal || !family.startsWith("personal_") || DUCK_BY_FAMILY.has(family)) continue;
    remaining.delete(family);
    rainEntries.set(entry.id, entry);
    if (!personalRain.has(family)) {
      const body = artStore.create(family, pixels => personalDucks.url(family, pixels));
      body.onMissing = () => {
        // A missing private image must never leave the entire screen empty.
        // Keep the preference so a later visit can try to restore it.
        if (!personalRain.has(family)) return;
        if (rainDefault.family === family) {
          preferredRainId = classicDuck.id;
          syncRainEntries();
        }
        duckAlbum.warnPersonalStorage();
      };
      NON_GLOWING_ASSET_SET.byKey[family] = body;
      for (const level of [1, 2]) {
        const glow = artStore.glow(body, level);
        rainGlowSets[level].byKey[family] = glow;
        if (fileGlowSets) fileGlowSets[level].byKey[family] = glow;
      }
    }
    personalRain.set(family, entry);
  }
  for (const family of remaining) {
    const { id } = personalRain.get(family);
    personalRain.delete(family);
    rainEntries.delete(id);
    for (const set of rainGlowSets) delete set.byKey[family];
    if (fileGlowSets) for (const set of fileGlowSets) delete set.byKey[family];
    if (companionDuckIds.delete(id)) saveDuckIds(companionDucksKey, companionDuckIds);
    if (preferredRainId === id) {
      preferredRainId = classicDuck.id;
      try {
        if (localStorage.getItem(rainDefaultKey) === id) localStorage.removeItem(rainDefaultKey);
      }
      catch { duckStorageBlocked = true; }
    }
    compactAfterPaint = true;
  }
}

// The album restores discoveries synchronously, personal metadata may arrive
// later. In the meantime show the classic duck and keep the saved preference.
function syncRainEntries(personalEntries) {
  rainUnlocked = duckAlbum.isUnlocked();
  if (personalEntries) syncPersonalRain(personalEntries);
  const choice = rainEntries.get(preferredRainId);
  rainDefault = canUseRainEntry(choice) ? choice : classicDuck;
  companionDucks = [...companionDuckIds].map(id => rainEntries.get(id))
    .filter(entry => canUseRainEntry(entry) && !isSpecialEntry(entry) && entry !== rainDefault);
  visibleSpecialDucks = SPECIAL_DUCKS.filter(entry => !isDuckHidden(entry)).concat(companionDucks);
  syncDuckVisibility();
}

function canBeSpecial(entry) {
  return !!entry?.family && !entry.photo && entry.id !== rainDefault.id &&
    (isSpecialEntry(entry) || !!canUseRainEntry(entry));
}

function isDuckHidden(entry) {
  return !entry || entry.id === rainDefault.id ||
    (isSpecialEntry(entry) ? hiddenDuckIds.has(entry.id) : !companionDuckIds.has(entry.id));
}

function hasHiddenDucks() {
  return visibleSpecialDucks.length < specialChoiceCount();
}

function specialChoiceCount() {
  return SPECIAL_DUCKS.length - Number(isSpecialEntry(rainDefault)) + companionDucks.length;
}

function setDuckHidden(entry, hidden) {
  if (!canBeSpecial(entry)) return;
  // Official visits opt out. Already known outfits and imports opt in.
  const regular = isSpecialEntry(entry);
  const ids = regular ? hiddenDuckIds : companionDuckIds;
  if (regular ? hidden : !hidden) ids.add(entry.id);
  else ids.delete(entry.id);
  saveDuckIds(regular ? hiddenDucksKey : companionDucksKey, ids);
  syncRainEntries();
}

function showAllDucks() {
  hiddenDuckIds.clear();
  specialDucksToggle.checked = true;
  saveDuckIds(hiddenDucksKey, hiddenDuckIds);
  syncRainEntries();
}

function visibleRainFamily(family, mode) {
  if (mode === "normal") return rainDefault.family;
  if (mode !== "special") return family;
  const entry = DUCK_BY_FAMILY.get(family) || personalRain.get(family);
  return !areSpecialDucksEnabled() || isDuckHidden(entry) ? rainDefault.family : family;
}

function isPreviewing() {
  return !!fallPreview || specialDucksOnlyMode || eventPreviewActive;
}

function syncCollectionHint() {
  const count = document.getElementById("specialCount");
  count.hidden = !hasHiddenDucks();
  count.textContent = "(" + visibleSpecialDucks.length + "/" + specialChoiceCount() + ")";
  document.getElementById("collectionHint").textContent =
    t(isPreviewing() ? "preview" : rainUnlocked ? "hint" : "firstDuckHint");
}

function syncDuckVisibility() {
  // Keep the original motif, flight and discovery state. Re-enabling a
  // favourite can restore it even if it is still falling in the same spot.
  if (!visibleSpecialDucks.length) specialDucksOnlyMode = false;
  for (const duck of [...duckPool, ...visitors]) {
    if (numberedDuckRainMode || (duck.spawnMode !== "normal" && duck.spawnMode !== "special")) continue;
    if (duck.familyKey !== visibleRainFamily(duck.normalFamilyKey, duck.spawnMode)) refreshDuckAssetVariant(duck);
  }
  syncCollectionHint();
  requestDuckFrame();
}

function areSuperEventsEnabled() {
  return superEventsToggle.checked;
}

function getActiveDuckAssetSet() {
  const sets = fileGlowSets && lightHex === goldLight ? fileGlowSets : rainGlowSets;
  return sets[getGlowLevel()];
}

function getDuckAssetForFamily(assetSet, familyKey) {
  return assetSet.byKey[familyKey] || assetSet.base;
}

function pickVisionNumberDuckVariant() {
  const index = Math.floor(Math.random() * VISION_EVENT_NUMBER_DUCK_VARIANTS.length);
  return VISION_EVENT_NUMBER_DUCK_VARIANTS[index];
}

function getReferenceAssetForFamily(familyKey) {
  return NON_GLOWING_ASSET_SET.byKey[familyKey] || NON_GLOWING_ASSET_SET.base;
}

function getDuckArtworkSize(logicalSize, familyKey) {
  // In the 950 px originals the duck spans 651 px inside the ice vs 872 px
  // on its own. Enlarge the cube, keeping the size slider and zoom in duck units.
  return familyKey === "xmas_ice_duck" ? logicalSize * 1.34 : logicalSize;
}

function getRenderedDuckSize(baseSize, asset, familyKey) {
  const baseAsset = getReferenceAssetForFamily(familyKey);
  const baseMaxDimension = Math.max(baseAsset.sourceWidth, baseAsset.sourceHeight);
  const assetMaxDimension = Math.max(asset.sourceWidth, asset.sourceHeight);
  const resolutionScale = assetMaxDimension / baseMaxDimension;

  // The size control refers to the body. Room for a halo must not shrink it.
  return getDuckArtworkSize(clamp(baseSize, 18, 520), familyKey) * resolutionScale;
}

function getDuckSizeForMode(logicalSize, asset, familyKey, mode = "normal") {
  if (mode === "super-sign") {
    return window.innerWidth;
  }

  return getRenderedDuckSize(logicalSize, asset, familyKey);
}

function hasActiveSuperEvent() {
  return !!skyEvent || fallEventActive || guardianEventActive || visionEventActive || superSignDuck !== null;
}

function isVisionNumberDuckFamilyKey(familyKey) {
  return DUCK_BY_FAMILY.get(familyKey)?.rarity === "event";
}

function isAttentionPopupBlockingSuperEvents() {
  return attentionPopupPending || attentionPopup.open || isRainPaused();
}

function syncVibrationAvailability() {
  vibrationToggleRow.hidden = !(typeof navigator.vibrate === "function" &&
    (navigator.maxTouchPoints > 0 || touchInput.matches));
}

function vibrate(pattern) {
  if (vibrationToggleRow.hidden || document.visibilityState !== "visible") return;
  if (pattern !== 0 && !vibrationToggle.checked) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // The browser can block vibration even when it exposes the API.
  }
}

function triggerSuperEventVibration() {
  vibrate(SUPER_EVENT_VIBRATION_PATTERN);
}

function triggerSecretSpecialDucksVibration() {
  vibrate(SECRET_SPECIAL_DUCKS_VIBRATION_PATTERN);
}

function saveVibrationPreference() {
  if (!vibrationToggle.checked) vibrate(0); // Stop any pattern already in progress.
  try {
    if (vibrationToggle.checked) localStorage.removeItem(vibrationOffKey);
    else localStorage.setItem(vibrationOffKey, "1");
  } catch {
    // A blocked storage area should not prevent silencing this visit.
  }
}

function finishEvent() {
  if (eventPreviewActive) {
    eventPreviewActive = false;
    if (fallPreview) fallPreview.hidden = false;
    syncCollectionHint();
  }
  flushDeferredAttentionPopup();
}

function startSuperEvent(preview = false, requestedType = null) {
  if (requestedType !== null && (!preview || !previewParams || !SUPER_EVENT_TYPES.includes(requestedType))) return false;
  const previewFall = requestedType === "fall";
  if (hasActiveSuperEvent() || glowDialog?.open || game.open || album.open || document.hidden ||
      attentionPopup.open || (!previewFall && isAttentionPopupBlockingSuperEvents())) return false;
  eventPreviewActive = preview;
  if (preview) syncCollectionHint();
  const type = requestedType ?? drawSuperEvent(reducedMotion.matches, Math.random(), weather.mode === "auto");
  if (fallPreview) fallPreview.hidden = type !== "fall";
  if (type === "christmas" || type === "glass" || WEATHER_TYPES.has(type)) {
    void startSkyEvent(type, preview);
    return true;
  }
  if (type === "fall") {
    void triggerFallEvent(previewFall).finally(finishEvent);
    return true;
  }
  if (type === "super-sign") {
    triggerSuperEventVibration();
    superSignDuck = createCanvasDuck();
    const asset = getDuckAssetForFamily(getActiveDuckAssetSet(), SUPER_SIGN_DUCK_FAMILY_KEY);
    if (asset.body || asset.glows) artStore.ensure(asset, 512);
    else loadDuckAsset(asset);
    const size = duckCanvasWidth;
    const duration = speedValueToDuration(SUPER_SIGN_DUCK_SPEED);
    applyDuckMotionProfile(superSignDuck, {
      mode: "super-sign", familyKey: SUPER_SIGN_DUCK_FAMILY_KEY,
      logicalSize: size, size, duration, asset, preview,
    });
    setDuckPath(superSignDuck, 0, size * -1.25, duckCanvasHeight + size * 1.5, duration);
    restartDuckAnimation(superSignDuck);
    visitors.push(superSignDuck);
  } else {
    const event = type === "vision" ? triggerVisionEvent() : triggerGuardianEvent();
    void event.finally(finishEvent);
  }
  return true;
}

async function prepareSkyEvent(type, preview) {
  // Only award the photo once the visitor actually sees the scene.
  const seen = preview ? null : () => duckAlbum.rememberEvent(type);
  if (type === "glass") {
    const { startGlass } = await import("./glass-event.js?v=4");
    return () => startGlass(seen);
  }
  if (WEATHER_TYPES.has(type)) {
    await weather.prepare(type);
    return () => weather.visit(type, seen);
  }
  const winter = await import("./winter.js?v=5");
  const outfits = await winter.prepareChristmas();
  return () => winter.startChristmas(preview, outfits, seen);
}

async function startSkyEvent(type, preview) {
  // Reserve the slot during the download, without freezing the current rain.
  const pending = { type };
  skyEvent = pending;
  let timeout;
  try {
    const begin = await Promise.race([
      prepareSkyEvent(type, preview),
      new Promise(resolve => {
        pending.destroy = resolve;
        timeout = setTimeout(resolve, 12000);
      }),
    ]);
    if (skyEvent !== pending) return;
    if (!begin) throw Error("Event timed out");
    skyEvent = { type, ...begin() };
    requestDuckFrame();
  } catch (error) {
    if (skyEvent !== pending) return;
    console.warn(`CozySite: ${type} unavailable`, error);
    finishSkyEvent();
  } finally {
    clearTimeout(timeout);
  }
}

function finishSkyEvent() {
  skyEvent = null;
  finishEvent();
}

function stopSkyEvent() {
  if (!skyEvent) return;
  // Snow fades on the rain clock. Glass and pending downloads release the slot immediately.
  if (skyEvent.stop) return skyEvent.stop();
  skyEvent.destroy?.();
  finishSkyEvent();
}

function addVisitor(family, preview, now, special = false) {
  const duck = createCanvasDuck();
  configureFreshDuckSpawn(duck, null, 0, family);
  if (special) duck.spawnMode = "special";
  duck.preview = preview;
  restartDuckAnimation(duck, now);
  visitors.push(duck);
}

function advanceEncounters(now, paused) {
  if (!rainUnlocked || paused || fallPreview || glowDialog?.open || hasActiveSuperEvent() || attentionPopupPending || attentionPopup.open || specialDucksOnlyMode) {
    encounterClock.pause();
    return;
  }
  const due = encounterClock.tick(now, areSpecialDucksEnabled() && visibleSpecialDucks.length > 0, areSuperEventsEnabled());
  if (due === "event") {
    startSuperEvent();
  } else if (due === "special") {
    const entry = pickSpecialEntry();
    if (entry && !isDuckHidden(entry)) addVisitor(entry.family, false, now, true);
    // An optional companion never changes the odds of an official visit.
    if (companionDucks.length) {
      const companion = companionDucks[Math.floor(Math.random() * companionDucks.length)];
      addVisitor(companion.family, false, now, true);
    }
  }
}

// Aim for a duck that will still be in the frame when the cursor catches it.
// Read the live pose without dispatching a click or registering a discovery.
function fallSubject(seconds) {
  let best, nearest = Infinity;
  const now = performance.now();
  const future = now + seconds * 1000;
  for (let i = duckPool.length - 1; i >= 0; i--) {
    const duck = duckPool[i];
    if (duck.familyKey !== "duck" || duck.isDragged || duck.throwMotion || !duck.asset.image || !duck.visual.size) continue;
    const pose = duck.visual;
    const progress = getDuckAnimationProgress(duck, future);
    const x = (duck.startLeft + getDuckDrift(duck, Math.min(1, progress)) + pose.size / 2) / duckCanvasWidth;
    const y = (duck.startTop + progress * duck.fallDistance + pose.displayHeight / 2) / duckCanvasHeight;
    const size = pose.size * getDuckScale(duck, now) * 950 / duck.asset.sourceWidth;
    if (x < .1 || x > .9 || y < .16 || y > .79 || pose.top < -pose.displayHeight) continue;
    // Prefer a nearby, frontmost bird, especially in dense rain.
    const depth = foregroundDucks.has(duck) ? 0 : 1 - (i + 1) / duckPool.length;
    const score = (x - .5) ** 2 + (y - .45) ** 2 + .07 * Math.abs(1 - size / 105) + depth * .22;
    if (score < nearest) {
      nearest = score;
      best = duck;
    }
  }
  if (!best) return null;
  const point = {};
  return () => {
    const pose = best.visual;
    point.x = (pose.left + pose.size / 2) / duckCanvasWidth;
    point.y = (pose.top + pose.displayHeight / 2) / duckCanvasHeight;
    point.size = pose.size * getDuckScale(best, performance.now()) * 950 / best.asset.sourceWidth;
    point.angle = pose.rotation * Math.PI / 180;
    return point;
  };
}

async function triggerFallEvent(direct) {
  fallEventActive = true;
  if (fallPreview) fallPreview.disabled = true;
  const controller = new AbortController();
  const { signal } = controller;
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 10000);
  const cancelled = new Promise(resolve => signal.addEventListener("abort", () => resolve(null), { once: true }));
  window.addEventListener("pagehide", cancel, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); }, { signal });
  reducedMotion.addEventListener("change", cancel, { signal });
  function freeze() {
    duckAlbum.rememberEvent("fall");
    root.classList.add("fall-active", "super-event-active");
    pauseDuckAnimationClocks();
  }
  function restore() {
    if (!root.classList.contains("fall-tracking")) return;
    const frozen = root.classList.contains("fall-active");
    root.classList.remove("fall-tracking", "fall-active", "super-event-active");
    if (frozen) resumeDuckAnimationClocks();
    syncAttentionTimer();
  }
  try {
    const night = nightModeToggle.checked;
    const setup = import("./fall-event.js?v=3").then(module => {
      if (!signal.aborted) {
        // Share both an in-flight upgrade and an already loaded close-up.
        return module.prepareFall(night, signal, artStore.ensure(NON_GLOWING_ASSET_SET.base, 512));
      }
    });
    const run = await Promise.race([setup, cancelled]);
    clearTimeout(timeout);
    // Nothing is paused during download. Recheck the UI before taking over.
    if (!run || signal.aborted || night !== nightModeToggle.checked || activeDuckDrag ||
        (!direct && (isRainPaused() || reducedMotion.matches)) || game.open ||
        glowDialog?.open || album.open || attentionPopup.open) return;
    root.classList.add("fall-tracking");
    pauseAttentionTimer();
    await run({ fallSubject, freeze, signal, restore, label: t("skipFall"), wind: windToggle.checked,
      clouds: cloudToggle.checked ? cloudField.sprites : null, stars: starToggle.checked });
  } catch (error) {
    if (!signal.aborted) {
      console.warn("CozySite: fall unavailable", error);
      if (fallPreview) fallPreview.textContent = t("retry");
    }
  } finally {
    clearTimeout(timeout);
    cancel();
    restore();
    fallEventActive = false;
    if (fallPreview) fallPreview.disabled = false;
  }
}

function createDuckMotionProfile(logicalSize, familyKey) {
  // Ordinary respawns cannot roll a rare motif or start an event. Only the
  // explicit long-press preview replaces the regular ducks in the pool.
  const visitor = !!familyKey;
  const numbers = numberedDuckRainMode && !visitor;
  const costume = !familyKey && skyEvent?.outfit?.();
  const preview = numbers || costume ? eventPreviewActive : !familyKey && specialDucksOnlyMode;
  if (costume) familyKey = costume;
  else if (!numbers && preview && visibleSpecialDucks.length) {
    familyKey = visibleSpecialDucks[Math.floor(Math.random() * visibleSpecialDucks.length)].family;
  }
  // Keep the source of each flight separate from the artwork. The same
  // outfit can be a regular duck, a companion or part of a winter event.
  const mode = visitor || numbers || costume ? "event" : preview ? "special" : "normal";
  const variant = numbers ? pickVisionNumberDuckVariant() : null;
  const normalFamilyKey = variant?.familyKey ?? familyKey ?? rainDefault.family;
  const asset = variant?.asset ?? getDuckAssetForFamily(getActiveDuckAssetSet(), normalFamilyKey);
  if (!asset.body && !asset.glows) loadDuckAsset(asset);
  return {
    asset, mode, preview, normalFamilyKey, logicalSize,
    familyKey: normalFamilyKey,
    size: getRenderedDuckSize(logicalSize, asset, normalFamilyKey),
    duration: createDurationProfile(),
    driftBase: randomAround(state.drift, state.driftVariance, 0, 420),
  };
}

function updateRangeVisual(rangeInput) {
  if (!(rangeInput instanceof HTMLInputElement) || rangeInput.type !== "range") {
    return;
  }

  const min = Number(rangeInput.min);
  const max = Number(rangeInput.max);
  const value = Number(rangeInput.value);
  const resolvedMin = Number.isFinite(min) ? min : 0;
  const resolvedMax = Number.isFinite(max) && max > resolvedMin ? max : resolvedMin + 1;
  const resolvedValue = clamp(
    Number.isFinite(value) ? value : resolvedMin,
    resolvedMin,
    resolvedMax
  );
  const progress = ((resolvedValue - resolvedMin) / (resolvedMax - resolvedMin)) * 100;

  rangeInput.style.setProperty("--range-progress", `${progress.toFixed(4)}%`);
}

function syncControl(key) {
  const value = state[key];
  const range = controls[key].range;
  const number = controls[key].number;
  const rangeMin = Number(range.min);
  const rangeMax = Number(range.max);

  range.value = String(clamp(value, rangeMin, rangeMax));
  number.value = String(value);
  updateRangeVisual(range);
}

function syncAllControls() {
  Object.keys(controls).forEach(syncControl);
}

function handleViewportResize() {
  viewportWidth = window.innerWidth;
  if (!customCloudCount && cloudCount.value !== defaultCloudCount()) {
    cloudCount.value = defaultCloudCount();
    updateSkyValue(cloudCount);
  }
  resizeDuckCanvas();
  if (syncResponsiveControlLimits()) requestRender();
}

function setPanelExpanded(expanded) {
  root.classList.toggle("panel-collapsed", !expanded);
  glassCard.inert = !expanded;
  panelToggle.setAttribute("aria-expanded", String(expanded));
}

function setAttentionPopupOpen(isOpen) {
  if (isOpen) attentionPopup.showModal();
  else if (attentionPopup.open) attentionPopup.close();
}

function setGuardianEventVisible(isOpen) {
  guardianEvent.hidden = !isOpen;
  guardianEvent.setAttribute("aria-hidden", String(!isOpen));
}

function setVisionEventVisible(isOpen) {
  visionEvent.hidden = !isOpen;
  visionEvent.setAttribute("aria-hidden", String(!isOpen));
}

function resetVisionEventScene() {
  visionEvent.classList.remove("is-visible", "is-blurry", "is-duck-visible", "is-duck-exiting");
  visionEventDuck.src = VISION_EVENT_BACK_ASSET.url;
  visionEventDuck.style.setProperty("--vision-duck-move-duration", `${VISION_EVENT_DUCK_ENTRY_MS}ms`);
}

function setNumberedDuckRainMode(isActive) {
  if (numberedDuckRainMode === isActive) {
    return;
  }

  numberedDuckRainMode = isActive;
}

function setSuperEventDucksPaused(isPaused) {
  root.classList.toggle("guardian-event-active", isPaused);
  root.classList.toggle("super-event-active", isPaused);
}

function setSuperEventUiHidden(isHidden) {
  root.classList.toggle("super-event-ui-hidden", isHidden);
}

function waitForMilliseconds(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function triggerGuardianEvent() {
  if (guardianEventActive) {
    return false;
  }

  guardianEventActive = true;
  guardianEventRunId += 1;
  triggerSuperEventVibration();
  const runId = guardianEventRunId;
  const guardianDuckAsset = guardianArt;

  await loadDuckAsset(guardianDuckAsset);

  if (runId !== guardianEventRunId) {
    return false;
  }

  if (isRainPaused() || !guardianDuckAsset.image) {
    guardianEventActive = false;
    syncAttentionTimer();
    return false;
  }

  discardActiveDuckDrag();
  guardianEventRestoreUi = !root.classList.contains("ui-hidden");
  setSuperEventUiHidden(true);
  setUiHidden(true);
  setAttentionPopupOpen(false);
  guardianEventDuck.src = guardianDuckAsset.url;
  guardianEvent.classList.remove("is-visible", "is-duck-visible", "is-bubble-visible");
  setGuardianEventVisible(true);

  await waitForMilliseconds(20);

  if (runId !== guardianEventRunId) {
    return false;
  }

  guardianEvent.classList.add("is-visible");
  await waitForMilliseconds(GUARDIAN_EVENT_BLACK_FADE_MS);

  if (runId !== guardianEventRunId) {
    return false;
  }

  pauseDuckAnimationClocks();
  pauseAttentionTimer();
  setSuperEventDucksPaused(true);
  guardianEvent.classList.add("is-duck-visible");
  duckAlbum.rememberEvent("guardian");
  await waitForMilliseconds(GUARDIAN_EVENT_DUCK_FADE_MS);

  if (runId !== guardianEventRunId) {
    return false;
  }

  guardianEvent.classList.add("is-bubble-visible");
  await waitForMilliseconds(GUARDIAN_EVENT_HOLD_MS);

  if (runId !== guardianEventRunId) {
    return false;
  }

  guardianEvent.classList.remove("is-bubble-visible");
  await waitForMilliseconds(GUARDIAN_EVENT_BUBBLE_FADE_MS);

  if (runId !== guardianEventRunId) {
    return false;
  }

  guardianEvent.classList.remove("is-duck-visible");
  await waitForMilliseconds(GUARDIAN_EVENT_DUCK_FADE_MS);

  if (runId !== guardianEventRunId) {
    return false;
  }

  guardianEvent.classList.remove("is-visible");
  setSuperEventDucksPaused(false);
  resumeDuckAnimationClocks();
  await waitForMilliseconds(GUARDIAN_EVENT_BLACK_FADE_MS);

  if (runId !== guardianEventRunId) {
    return false;
  }

  setGuardianEventVisible(false);
  setSuperEventUiHidden(false);
  if (guardianEventRestoreUi) {
    setUiHidden(false);
  }

  guardianEventRestoreUi = false;
  guardianEventActive = false;
  syncAttentionTimer();

  return true;
}

async function triggerVisionEvent() {
  if (visionEventActive) {
    return false;
  }

  visionEventActive = true;
  visionEventRunId += 1;
  triggerSuperEventVibration();
  const runId = visionEventRunId;
  const visionEventAssets = [
    ...VISION_EVENT_NUMBER_DUCK_VARIANTS.map((entry) => entry.asset),
    VISION_EVENT_BACK_ASSET,
    VISION_EVENT_SQUINT_ASSET,
    VISION_EVENT_GLASSES_ASSET,
  ];

  try {
    await Promise.allSettled(visionEventAssets.map(asset =>
      asset === VISION_EVENT_SQUINT_ASSET || asset === VISION_EVENT_GLASSES_ASSET
        ? artStore.ensure(asset, 512) : loadDuckAsset(asset)));

    if (runId !== visionEventRunId || isRainPaused() || visionEventAssets.some((asset) => !asset.image)) {
      return false;
    }

    if (activeDuckDrag) {
      discardActiveDuckDrag();
    }

    visionEventRestoreUi = !root.classList.contains("ui-hidden");
    setSuperEventUiHidden(true);
    setUiHidden(true);
    setAttentionPopupOpen(false);
    resetVisionEventScene();
    setVisionEventVisible(true);

    await waitForMilliseconds(20);

    if (runId !== visionEventRunId) {
      return false;
    }

    visionEvent.classList.add("is-visible");
    await waitForMilliseconds(40);
    visionEvent.classList.add("is-blurry");
    await waitForMilliseconds(VISION_EVENT_BLUR_FADE_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    setNumberedDuckRainMode(true);
    visionEventDuck.style.setProperty("--vision-duck-move-duration", `${VISION_EVENT_DUCK_ENTRY_MS}ms`);
    visionEventDuck.src = VISION_EVENT_BACK_ASSET.url;
    visionEvent.classList.add("is-duck-visible");
    duckAlbum.rememberEvent("vision");
    await waitForMilliseconds(VISION_EVENT_DUCK_ENTRY_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    await waitForMilliseconds(VISION_EVENT_FIRST_LOOK_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    visionEventDuck.src = VISION_EVENT_SQUINT_ASSET.url;
    await waitForMilliseconds(VISION_EVENT_SECOND_LOOK_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    visionEventDuck.src = VISION_EVENT_GLASSES_ASSET.url;
    await waitForMilliseconds(VISION_EVENT_THIRD_LOOK_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    visionEventDuck.src = VISION_EVENT_BACK_ASSET.url;
    visionEvent.classList.remove("is-blurry");
    await waitForMilliseconds(VISION_EVENT_POST_CLEAR_LOOK_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    visionEventDuck.src = VISION_EVENT_GLASSES_ASSET.url;
    visionEventDuck.style.setProperty("--vision-duck-move-duration", `${VISION_EVENT_DUCK_EXIT_MS}ms`);
    setNumberedDuckRainMode(false);
    visionEvent.classList.add("is-duck-exiting");
    await waitForMilliseconds(VISION_EVENT_DUCK_EXIT_MS);

    if (runId !== visionEventRunId) {
      return false;
    }

    visionEvent.classList.remove("is-duck-visible", "is-duck-exiting");
    visionEvent.classList.remove("is-visible");
    await waitForMilliseconds(220);

    return true;
  } finally {
    if (runId === visionEventRunId) {
      setNumberedDuckRainMode(false);
      resetVisionEventScene();
      setVisionEventVisible(false);
      setSuperEventUiHidden(false);

      if (visionEventRestoreUi) {
        setUiHidden(false);
      }

      visionEventRestoreUi = false;
      visionEventActive = false;
      syncAttentionTimer();
    }
  }
}

function clearSpecialDucksHoldTrigger() {
  if (specialDucksHoldTimeoutId) {
    window.clearTimeout(specialDucksHoldTimeoutId);
    specialDucksHoldTimeoutId = 0;
  }
}

function clearSuperEventsHoldTrigger() {
  if (superEventsHoldTimeoutId) {
    window.clearTimeout(superEventsHoldTimeoutId);
    superEventsHoldTimeoutId = 0;
  }
}

function captureSecretTogglePointer(target, pointerId) {
  if (!(target instanceof Element) || typeof target.setPointerCapture !== "function") {
    return;
  }

  try {
    target.setPointerCapture(pointerId);
  } catch {
    // Ignore browsers that reject capture for this interaction.
  }
}

function releaseSecretTogglePointer(target, pointerId) {
  if (
    !(target instanceof Element) ||
    typeof target.releasePointerCapture !== "function" ||
    typeof target.hasPointerCapture !== "function" ||
    !target.hasPointerCapture(pointerId)
  ) {
    return;
  }

  try {
    target.releasePointerCapture(pointerId);
  } catch {
    // Ignore capture cleanup failures.
  }
}

function resetAttentionTimerState() {
  attentionElapsedMs = 0;
  attentionActiveStartedAt = 0;
  attentionInactiveStartedAt = 0;
  attentionPopupTriggered = false;
  attentionPopupPending = false;
  clearAttentionTimeout();
  setAttentionPopupOpen(false);
}

function clearAttentionTimeout() {
  if (!attentionTimeoutId) {
    return;
  }

  window.clearTimeout(attentionTimeoutId);
  attentionTimeoutId = 0;
}

function isAttentionTimerEligible() {
  return !glowDialog?.open && !isRainPaused() && document.hasFocus();
}

function pauseAttentionTimer() {
  if (attentionActiveStartedAt) {
    attentionElapsedMs += performance.now() - attentionActiveStartedAt;
    attentionActiveStartedAt = 0;
  }

  if (!attentionInactiveStartedAt) {
    attentionInactiveStartedAt = Date.now();
  }

  clearAttentionTimeout();
}

function showAttentionPopup() {
  if (attentionPopupTriggered || attentionPopupPending) {
    return false;
  }

  attentionElapsedMs = ATTENTION_POPUP_DELAY_MS;
  attentionActiveStartedAt = 0;
  clearAttentionTimeout();

  if (hasActiveSuperEvent()) {
    attentionPopupPending = true;
    return false;
  }

  attentionPopupTriggered = true;
  setAttentionPopupOpen(true);
  return true;
}

function flushDeferredAttentionPopup() {
  if (!attentionPopupPending || hasActiveSuperEvent() || !isAttentionTimerEligible()) {
    return false;
  }

  attentionPopupPending = false;
  attentionPopupTriggered = true;
  attentionElapsedMs = ATTENTION_POPUP_DELAY_MS;
  attentionActiveStartedAt = 0;
  clearAttentionTimeout();
  setAttentionPopupOpen(true);
  return true;
}


function syncAttentionTimer() {
  if (flushDeferredAttentionPopup()) {
    return;
  }

  if (!isAttentionTimerEligible()) {
    pauseAttentionTimer();
    return;
  }

  if (
    attentionInactiveStartedAt &&
    Date.now() - attentionInactiveStartedAt >= ATTENTION_RESET_INACTIVE_MS
  ) {
    resetAttentionTimerState();
  } else {
    attentionInactiveStartedAt = 0;
  }

  if (attentionPopupTriggered) {
    return;
  }

  if (attentionActiveStartedAt) {
    return;
  }

  const remainingMs = ATTENTION_POPUP_DELAY_MS - attentionElapsedMs;

  if (remainingMs <= 0) {
    showAttentionPopup();
    return;
  }

  attentionActiveStartedAt = performance.now();
  clearAttentionTimeout();
  attentionTimeoutId = window.setTimeout(() => {
    attentionTimeoutId = 0;

    if (!isAttentionTimerEligible()) {
      pauseAttentionTimer();
      return;
    }

    showAttentionPopup();
  }, remainingMs);
}

function setActionLabel(button, key) {
  button.title = t(key);
  button.setAttribute("aria-label", button.title);
}

function syncLanguage(code) {
  setLanguage(code);
  syncLightStrength();
  syncCollectionHint();
  languagePicker.value = language;
  document.getElementById("localeCode").textContent = language.toUpperCase();
  setActionLabel(uiVisibilityToggle, root.classList.contains("ui-hidden") ? "show" : "hide");
  setActionLabel(pauseToggle, root.classList.contains("paused") ? "resume" : "pause");
}

function setUiHidden(isHidden) {
  root.classList.toggle("ui-hidden", isHidden);
  setActionLabel(uiVisibilityToggle, isHidden ? "show" : "hide");
}

function setNightMode(isEnabled) {
  root.classList.toggle("night-mode", isEnabled);
  nightModeToggle.checked = isEnabled;
  syncGlowLevelForMode(getModeKey(isEnabled));
  requestDuckFrame();
}

function isRainPaused() {
  return document.hidden || game.open || album.open || root.classList.contains("paused") ||
    root.classList.contains("super-event-active");
}

function setRainPaused(paused) {
  root.classList.toggle("paused", paused);
  setActionLabel(pauseToggle, paused ? "resume" : "pause");
  if (paused) pauseDuckAnimationClocks();
  else resumeDuckAnimationClocks();
  syncAttentionTimer();
}

function updateSkyValue(range) {
  const value = range.valueAsNumber;
  if ((range.id === "cloudCount" || range.id === "cloudSize") && value < skySettings[range.id]) {
    restoreSkyQuality();
  }
  skySettings[range.id] = value;
  const unit = range.dataset.sky;
  const output = range.parentElement.querySelector("output");
  output.value = unit ? value + " " + unit : String(value);
  range.setAttribute("aria-valuetext", output.value);
  updateRangeVisual(range);
  if (range.id === "skyGradient") {
    root.style.setProperty("--gradient-strength", value + "%");
    root.classList.toggle("flat-sky", value === 0);
  } else if (range.id === "cloudSpeed" || range.id === "cirrusStrength") {
    syncCirrus();
  }
}

function syncCirrus(paused = isRainPaused()) {
  cirrusField(cloudToggle.checked ? skySettings.cirrusStrength : 0, skySettings.cloudSpeed, paused);
}

function syncWind() {
  const choice = form.elements.windStyle.value;
  const style = choice === "auto" ? skySettings.skyStyle : choice;
  windField.configure(windToggle.checked ? form.elements.wind.value : "off",
    skySettings.windCount, style);
  requestDuckFrame();
}

function syncSkyStyle() {
  skySettings.skyStyle = form.elements.skyStyle.value;
  // Swap just the artwork, preserving each wisp's position and animation clock.
  cirrusLayer.dataset.style = skySettings.skyStyle;
  syncWind();
}

function getActiveThemeColor() {
  if (!guardianEvent.hidden) {
    return THEME_COLOR_BLACKOUT;
  }

  return root.classList.contains("night-mode") ? THEME_COLOR_NIGHT : THEME_COLOR_DAY;
}

function syncThemeColor() {
  if (!(themeColorMeta instanceof HTMLMetaElement)) {
    return;
  }

  const nextThemeColor = getActiveThemeColor();

  if (themeColorMeta.content === nextThemeColor) {
    return;
  }

  themeColorMeta.content = nextThemeColor;
}

function initializeThemeColorSync() {
  syncThemeColor();

  if (typeof MutationObserver !== "function") {
    return;
  }

  const themeColorObserver = new MutationObserver(() => {
    syncThemeColor();
  });

  themeColorObserver.observe(root, {
    attributes: true,
    attributeFilter: ["class"],
  });

  themeColorObserver.observe(guardianEvent, {
    attributes: true,
    attributeFilter: ["class", "hidden"],
  });
}
function createDurationProfile() {
  const effectiveSpeed = randomAround(state.speed, state.speedVariance, MIN_SPEED, MAX_SPEED);
  return speedValueToDuration(effectiveSpeed);
}

function applyDuckAssetVariant(
  duck,
  familyKey,
  logicalSize,
  mode = "normal",
  assetSet = getActiveDuckAssetSet(),
  normalFamilyKey = familyKey
) {
  const visibleFamily = visibleRainFamily(normalFamilyKey, mode);
  const resolvedVariant = numberedDuckRainMode && mode === "normal" && !visitors.includes(duck)
    ? pickVisionNumberDuckVariant()
    : { familyKey: visibleFamily, asset: getDuckAssetForFamily(assetSet, visibleFamily) };
  const asset = resolvedVariant.asset;
  const size = getDuckSizeForMode(logicalSize, asset, resolvedVariant.familyKey, mode);
  const displayHeight = getDuckDisplayHeight(size, asset);

  if (!asset.body && !asset.glows) loadDuckAsset(asset);

  duck.asset = asset;
  duck.familyKey = resolvedVariant.familyKey;
  if (eventPreviewActive && isVisionNumberDuckFamilyKey(duck.familyKey)) duck.preview = true;
  duck.normalFamilyKey = normalFamilyKey;
  duck.logicalSize = logicalSize;
  duck.size = size;
  duck.displayHeight = displayHeight;

  return { asset, size };
}

function interpolateValue(from, to, progress) {
  return from + (to - from) * progress;
}

// Batch large flocks on hardware. A separate 2D canvas stays available for
// pointer capture, browsers without WebGL2 and graphics context loss.
function selectRainRenderer() {
  if (duckPool.length >= 200 && !rainRenderer && !batchUnavailable) {
    rainRenderer = typeof createRainRenderer === "function" && createRainRenderer(duckBatch, () => {
      batchUnavailable = true;
      rainRenderer = null;
      resizeDuckCanvas();
    }, true);
    batchUnavailable = !rainRenderer;
  } else if (rainRenderer && duckPool.length < 150) {
    rainRenderer.dispose();
    rainRenderer = null;
  }
}

// A large glowing duck can cover many screen pixels, even at ordinary DPR.
// Quantize the budget so moving a slider doesn't resize the canvas every tick.
function rainResolution(width, height) {
  const native = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3840 * 2160 / (width * height)));
  if (duckPool.length < 150) return Math.min(native, qualityLimit);
  const meanSquare = state.size ** 2 + state.sizeVariance ** 2 / 3;
  const area = duckPool.length * meanSquare * (getGlowLevel() ? 1.67 : 1);
  // A dense software flock has no hardware batching. Start at one
  // backing pixel per CSS pixel instead of stalling for the first two
  // sampling windows at high DPR. WebGL and the UI retain native detail.
  const ceiling = !rainRenderer && duckPool.length >= 300 ? Math.min(native, 1) : native;
  const limit = Math.sqrt((rainRenderer ? 42000000 : 12000000) / area);
  return Math.min(ceiling, qualityLimit, Math.max(0.625, Math.round(limit * 4) / 4));
}

function restoreSkyQuality() {
  if (qualityLimit === 2) return;
  qualityLimit = 2;
  sampleStart = 0;
  resizeDuckCanvas();
}

function measureRainCadence(now, weatherActive = false) {
  const smallFlock = duckPool.length < 150;
  if ((smallFlock && !cloudToggle.checked && !weatherActive && qualityLimit === 2) || !sampleStart || resizeRainSurface || now - lastRainFrame > 1000) {
    sampleStart = lastRainFrame = now;
    sampleDuration = 0;
    sampleFrames = 0;
    stableWindows = 0;
    return;
  }
  // One slow texture upload or canvas resize should not lower the quality
  // of an otherwise smooth scene. Sustained slow frames still count.
  sampleDuration += Math.min(50, now - lastRainFrame);
  lastRainFrame = now;
  sampleFrames++;
  if (now - sampleStart < 1000) return;
  const average = sampleDuration / sampleFrames;
  sampleFrames = sampleDuration = 0;
  sampleStart = now;
  // Only reduce resolution after a full slow second. Reset when the user
  // reduces the load. Physics, UI and pointer positions stay in CSS pixels.
  const floor = smallFlock ? .75 : .5;
  if (!rainRenderer && !smallFlock && average > 30 && duckDevicePixelRatio <= .5) {
    cacheRotations = true;
  }
  // On high-DPI software canvas, a full second of missed 60 Hz
  // deadlines during precipitation warrants one smaller step first.
  const denseWeather = weatherActive && !rainRenderer && !smallFlock && duckDevicePixelRatio >= 1;
  if ((average > 23 || (denseWeather && average > 19)) && duckDevicePixelRatio > floor) {
    // Back off after an unsuccessful attempt, to avoid oscillating on a
    // device that can just keep up at the lower resolution.
    retryQualityAfter = now + (now - lastRecovery < 5000 ? 60000 : 8000);
    stableWindows = 0;
    qualityLimit = denseWeather && duckDevicePixelRatio > 1 && average <= 23
      ? Math.max(1, (Math.ceil(duckDevicePixelRatio * 4) - 1) / 4)
      : Math.max(floor, Math.floor(duckDevicePixelRatio * 3) / 4);
    resizeDuckCanvas();
  } else if (average <= 18.5 && qualityLimit < 2 && !cacheRotations) {
    if (++stableWindows < 6 || now < retryQualityAfter) return;
    stableWindows = 0;
    lastRecovery = now;
    retryQualityAfter = now + 8000;
    qualityLimit = Math.min(2, qualityLimit + .25);
    resizeDuckCanvas();
  } else {
    stableWindows = 0;
  }
}

function resizeDuckCanvas() {
  if (!duckContext) return;

  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  const ratio = rainResolution(width, height);
  if (width === duckCanvasWidth && height === duckCanvasHeight &&
      ratio === duckDevicePixelRatio && duckBatch.hidden === !rainRenderer && !resizeRainSurface) return;

  const scaleX = width / (duckCanvasWidth || width);
  const scaleY = height / (duckCanvasHeight || height);
  duckCanvasWidth = width;
  duckCanvasHeight = height;
  duckDevicePixelRatio = ratio;
  resizeRainSurface = true;

  // Preserve relative positions when rotating a phone or resizing the window.
  if (duckPool.length && (scaleX !== 1 || scaleY !== 1)) {
    const now = performance.now();
    for (const duck of [...duckPool, ...visitors]) {
      if (duck.isDragged) {
        continue;
      }

      // Scale the flight path, before any edge correction for a wide cube.
      const { size, displayHeight } = duck;
      const progress = Math.min(1, getDuckAnimationProgress(duck, now));
      const centerX = duck.startLeft + getDuckDrift(duck, progress) + size / 2;
      const startCenterY = duck.startTop + displayHeight / 2;
      if (duck.spawnMode === "super-sign") {
        duck.size = width;
        duck.displayHeight = getDuckDisplayHeight(width, duck.asset);
      }
      duck.startLeft += centerX * (scaleX - 1) + (size - duck.size) / 2;
      duck.startTop = startCenterY * scaleY - duck.displayHeight / 2;
      duck.fallDistance *= scaleY;
    }
  }

  requestDuckFrame();
}

// Changing a canvas dimension clears it. Do this immediately before painting
// to avoid a transparent frame when a control changes the rendering budget.
function prepareRainSurface() {
  const width = duckCanvasWidth;
  const height = duckCanvasHeight;
  const ratio = duckDevicePixelRatio;
  duckBatch.hidden = !rainRenderer;
  const surface = rainRenderer ? duckBatch : duckRain;
  const inactive = rainRenderer ? duckRain : duckBatch;
  if (inactive.width !== 1) inactive.width = inactive.height = 1;
  surface.width = Math.max(1, Math.round(width * ratio));
  surface.height = Math.max(1, Math.round(height * ratio));
  duckContext.imageSmoothingQuality = duckPool.length < 150 ? "medium" : "low";
  resizeRainSurface = false;
}

function requestDuckFrame() {
  if (!duckContext || duckRenderLoopFrame) {
    return;
  }

  duckRenderLoopFrame = window.requestAnimationFrame(drawDuckRainFrame);
}

// Limit the backing pixels of Canvas 2D copies, independently of the source
// images. The WebGL renderer has its own texture budget.
const duckSpriteBudget = 32 * 1024 * 1024;
const duckSpriteGroups = new WeakMap();
const duckSprites = new Set();
let duckSpriteBytes = 0;
let duckSpriteFrame = 0;
let duckSpriteLimit = 1229;
let compactAfterPaint = false;

// Last resort for slow software drawing. At half resolution copying a
// pre-rotated image to an integer pixel is much cheaper than resampling it
// for every position. Limit the angle error to half a backing pixel at the
// outermost corner. Never snap a held or recently lifted duck.
const rotationBudget = 20 * 1024 * 1024;
const rotations = new Map();
let cacheRotations = false, rotationBytes = 0, newRotations = 0;

function dropRotation(duck, item) {
  rotationBytes -= item.side * item.side * 4;
  item.ctx.canvas.width = 0;
  rotations.delete(duck);
}

function drawCachedRotation(duck, image, x, y, size, angle) {
  if (size > 150) return false;
  // Fast spinning ducks would pay for both a repaint and a copy every frame.
  const previous = duck.lastCacheAngle;
  duck.lastCacheAngle = angle;
  const glow = duck.asset.image?.light;
  // The unlit body's farthest corner in a generated halo is < .56 of
  // the side away from the centre, even for the offset shaker.
  const tolerance = glow ? .89 : .7;
  if (previous !== undefined && Math.abs(angle - previous) * size > tolerance) return false;
  let item = rotations.get(duck);
  if (!item || item.image !== image || item.tint !== image.haloFill ||
      item.size !== size || Math.abs(angle - item.angle) * size > tolerance) {
    // Put the next copy just ahead in the direction of rotation. Its
    // useful interval now spans both sides of the actual angle, still
    // within the same half-pixel bound even on a sudden reversal.
    if (previous !== undefined) angle += Math.sign(angle - previous) * tolerance * .85 / size;
    const c = Math.cos(angle), s = Math.sin(angle);
    const square = Math.abs(c) + Math.abs(s);
    // Bound the light by its circle and the body by its rotated box.
    // Include the offsets of both profiles and a margin for interpolation.
    const factor = glow ? Math.min(square, Math.max(glow % 2 ? .92 : 1.03, square * 950 / 1229 + .02)) : square;
    const extent = Math.ceil(size * factor) + 2;
    if (item && (item.side < extent || item.side > extent + 12)) {
      dropRotation(duck, item);
      item = null;
    }
    if (!item) {
      const side = extent + 4;
      const bytes = side * side * 4;
      if (newRotations >= 48 || rotationBytes + bytes > rotationBudget) return false;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = side;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return false;
      item = { ctx, side };
      rotations.set(duck, item);
      rotationBytes += bytes;
      newRotations++;
    }
    const { ctx, side } = item;
    ctx.resetTransform();
    ctx.clearRect(0, 0, side, side);
    ctx.setTransform(c, s, -s, c, side / 2, side / 2);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    item.angle = angle;
    item.image = image;
    item.tint = image.haloFill;
    item.size = size;
  }
  item.frame = duckSpriteFrame;
  duckContext.resetTransform();
  duckContext.drawImage(item.ctx.canvas, Math.round(x - item.side / 2), Math.round(y - item.side / 2));
  return true;
}

function spriteGroup(image) {
  let group = duckSpriteGroups.get(image);
  if (!group) {
    group = { copies: new Map(), frame: -1, hazeMask: 0 };
    duckSpriteGroups.set(image, group);
  }
  return group;
}

function trimDuckSprites(compact = false) {
  for (const entry of duckSprites) {
    if (entry.frame === duckSpriteFrame) continue;
    if (!compact && duckSpriteBytes <= duckSpriteBudget && duckSpriteFrame - entry.frame < 120) continue;
    entry.copies.delete(entry.key);
    duckSprites.delete(entry);
    duckSpriteBytes -= entry.sprite.width * entry.sprite.height * 4;
    entry.sprite.width = 0;
  }
}

function advanceDuckSpriteFrame() {
  if (rainRenderer || duckDevicePixelRatio > .5 || duckPool.length < 150) cacheRotations = false;
  newRotations = 0;
  if (rotations.size) {
    for (const [duck, item] of rotations) {
      if (!cacheRotations || item.frame !== duckSpriteFrame) dropRotation(duck, item);
    }
  }
  // Never evict a copy used in the last frame. Otherwise a working set just
  // above the budget could cause every duck to be repainted on every frame.
  if (duckSpriteBytes > duckSpriteBudget || duckSpriteFrame % 120 === 0) trimDuckSprites();
  duckSpriteFrame++;
  if (rainRenderer) return;

  // Count image/tint pairs, not ducks. All size tiers up to 512px for one
  // square pair use 1.33 MiB. Halving the cap fits four times as many pairs.
  let motifs = 0;
  let pairs = 0;
  for (const duck of duckPool) {
    if (!duck.asset.image) continue;
    const group = spriteGroup(duck.asset.image);
    if (group.frame !== duckSpriteFrame) {
      motifs++;
      group.frame = duckSpriteFrame;
      group.hazeMask = 0;
    }
    const bit = 1 << Math.round(duck.haze / .11);
    if (group.hazeMask & bit) continue;
    group.hazeMask |= bit;
    pairs++;
  }
  // Keep the normal single-motif rain sharp even with all five depth tints.
  duckSpriteLimit = motifs <= 1 || pairs <= 3 ? 1229 :
    pairs <= 24 ? 512 : pairs <= 96 ? 256 : pairs <= 384 ? 128 : 64;
}

// Bake this small falloff on the CPU once. Compiling a gradient with
// source-atop on seven GPU canvases at the first shower can stall a frame.
let cloudShadow;
function getCloudShadow() {
  if (cloudShadow !== undefined) return cloudShadow;
  const strip = document.createElement("canvas");
  strip.width = 2;
  strip.height = 128;
  const brush = strip.getContext("2d", { willReadFrequently: true });
  if (!brush) {
    cloudShadow = null;
    return null;
  }
  const shadow = brush.createLinearGradient(0, 0, 0, strip.height);
  shadow.addColorStop(0, "rgba(36,49,81,.48)");
  shadow.addColorStop(1, "rgb(36,49,81)");
  brush.fillStyle = shadow;
  brush.fillRect(0, 0, strip.width, strip.height);
  cloudShadow = strip;
  return strip;
}

function getDuckSprite(asset, size, haze = 0, limit = 1229) {
  const pixels = size * duckDevicePixelRatio;
  // Small, distant ducks lose their outlines if a rotating draw samples
  // only a few pixels of a much larger sprite.
  const tier = pixels <= 32 ? 32 : pixels <= 64 ? 64 : pixels <= 128 ? 128 :
    pixels <= 256 ? 256 : pixels <= 512 ? 512 : pixels <= 1024 ? 1024 : 1229;
  const width = haze < 0 ? limit : Math.min(tier, limit);
  const image = asset.image;
  const actual = image.naturalWidth || image.width || asset.sourceWidth;
  if (!image.paintSprite && !haze && (actual <= width || pixels > 512)) return image;

  // Cache a few distances on the 2D path. Tint only the painted pixels,
  // keeping silhouettes opaque even where two distant ducks overlap.
  const night = haze && nightModeToggle.checked;
  // Share one overcast buffer across all on-screen sizes of the same puff.
  // Repaint on the canvas compositor and keep its alpha for hit testing.
  const key = haze < 0 ? -width : width * 1000 + (night ? 100 : 0) + Math.round(haze * 100);
  const copies = spriteGroup(image).copies;
  let entry = copies.get(key);
  if (!entry) {
    const sprite = document.createElement("canvas");
    sprite.width = width;
    sprite.height = Math.round(getDuckDisplayHeight(width, asset));
    const context = sprite.getContext("2d", {willReadFrequently: limit <= 128});
    if (!context) return image.body || image;
    context.imageSmoothingQuality = limit <= 128 || haze < 0 ? "low" : "high";
    entry = { sprite, context, copies, key, frame: duckSpriteFrame, ready: false };
    copies.set(key, entry);
    duckSprites.add(entry);
    duckSpriteBytes += sprite.width * sprite.height * 4;
  }
  if (!entry.ready || entry.sprite.haloFill !== image.color || (haze < 0 && entry.shade !== haze)) {
    const { context, sprite } = entry;
    if (entry.ready) {
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
      context.clearRect(0, 0, sprite.width, sprite.height);
    }
    entry.ready = true;
    sprite.haloFill = image.color;
    if (image.paintSprite) image.paintSprite(context, width);
    else context.drawImage(image, 0, 0, width, sprite.height);
    if (haze) {
      context.globalCompositeOperation = "source-atop";
      context.globalAlpha = Math.abs(haze);
      if (haze < 0) {
        entry.shade = haze;
        const shadow = getCloudShadow();
        if (shadow) context.drawImage(shadow, 0, 0, sprite.width, sprite.height);
      } else {
        context.fillStyle = "rgb(" + (night ? NIGHT_HAZE : DAY_HAZE).join(",") + ")";
        context.fillRect(0, 0, sprite.width, sprite.height);
      }
    }
  }

  entry.frame = duckSpriteFrame;
  return entry.sprite;
}

function createCanvasDuck() {
  duckIdCounter += 1;

  return {
    id: duckIdCounter,
    nextBlink: -1,
    winkRight: false,
    occluded: false,
    clipX: 0, clipY: 0, clipWidth: 0, clipHeight: 0,
    asset: null,
    familyKey: "duck",
    normalFamilyKey: "duck",
    logicalSize: state.size,
    spawnMode: "normal",
    size: state.size,
    displayHeight: state.size,
    duration: 1,
    delay: 0,
    fallDistance: 0,
    startLeft: 0,
    startTop: 0,
    driftStart: 0,
    driftMid: 0,
    driftEnd: 0,
    rotateStart: 0,
    rotateMid: 0,
    rotateEnd: 0,
    rotationDirection: 1,
    animationStartedAt: 0,
    animationPausedAt: 0,
    isDragged: false,
    throwMotion: null,
    collected: false,
    preview: false,
    scaleTransition: null,
    sizeOffset: 0,
    slotScale: 1,
    depthScale: 1,
    motionScale: 1,
    haze: 0,
    visual: { left: 0, top: 0, size: 0, displayHeight: 0, rotation: 0 },
    dragLeft: 0,
    dragTop: 0,
    currentRotation: 0,
  };
}

function setDuckPath(duck, leftPx, topPx, fallDistance, duration, delay = 0) {
  duck.startLeft = leftPx;
  duck.startTop = topPx;
  duck.duration = duration;
  duck.delay = delay;
  duck.fallDistance = fallDistance;
}

function restartDuckAnimation(duck, now = performance.now()) {
  // Retiming ordinary rain must not change a paused throw's freeze point.
  if (duck.throwMotion) return;
  duck.animationStartedAt = now;
  duck.animationPausedAt = isRainPaused() ? now : 0;
}

function setDuckRotation(duck, profile) {
  duck.rotateStart = profile.start;
  duck.rotateMid = profile.mid;
  duck.rotateEnd = profile.end;
  duck.rotationDirection = profile.direction;
}

function setDuckDrift(duck, driftBase) {
  duck.driftStart = randomSignedMagnitude(driftBase, state.driftVariance, 0, 420);
  duck.driftMid = randomSignedMagnitude(driftBase * 1.2, state.driftVariance, 0, 520);
  duck.driftEnd = randomSignedMagnitude(driftBase * 0.85, state.driftVariance, 0, 520);
}

function applyDuckMotionProfile(duck, profile) {
  const {
    asset,
    familyKey,
    normalFamilyKey = familyKey,
    logicalSize,
    size,
    duration,
    driftBase,
    mode = "normal",
  } = profile;
  const displayHeight = getDuckDisplayHeight(size, asset);

  duck.asset = asset;
  duck.familyKey = familyKey;
  duck.normalFamilyKey = normalFamilyKey;
  duck.logicalSize = logicalSize;
  duck.spawnMode = mode;
  // A pool slot can be reused for another fall of the very same motif.
  duck.collected = false;
  duck.throwMotion = null;
  weatherMotion.reset(duck, true);
  duck.preview = profile.preview;
  duck.scaleTransition = null;
  foregroundDucks.delete(duck);
  setDuckDepth(duck, mode === "super-sign" ? 1 : duck.slotScale);
  duck.size = size;
  duck.displayHeight = displayHeight;

  if (mode === "super-sign") {
    duck.driftStart = 0;
    duck.driftMid = 0;
    duck.driftEnd = 0;
    duck.rotateStart = 0;
    duck.rotateMid = 0;
    duck.rotateEnd = 0;
    duck.rotationDirection = 1;
    return { size, duration };
  }

  setDuckRotation(duck, createRotationProfile());
  setDuckDrift(duck, driftBase);

  return { size, duration };
}

function getDuckDisplayHeight(size, asset) {
  const safeWidth = Math.max(asset.sourceWidth || 1, 1);
  return size * ((asset.sourceHeight || safeWidth) / safeWidth);
}

function getDuckAnimationProgress(duck, now = performance.now()) {
  const elapsed = (duck.animationPausedAt || now) - duck.animationStartedAt;
  return Math.max(0, (elapsed / 1000 - duck.delay) / duck.duration);
}

function getDuckDrift(duck, progress) {
  // Ease into and out of the midpoint so a reversal is not a hard corner.
  const t = progress < 0.5 ? progress * 2 : progress * 2 - 1;
  const eased = t * t * (3 - 2 * t);
  const drift = progress < 0.5
    ? interpolateValue(duck.driftStart, duck.driftMid, eased)
    : interpolateValue(duck.driftMid, duck.driftEnd, eased);
  return drift * duck.motionScale;
}

function depthScaleAt(index) {
  const last = duckPool.length - 1;
  if (!duckDepthToggle.checked || last < 1) return 1;
  return DISTANT_SCALE + (FRONT_SCALE - DISTANT_SCALE) * (index / last) ** 1.35;
}

function setDuckDepth(duck, scale) {
  // Project vertical speed and lateral drift together. Four levels of
  // atmospheric colour soften distant outlines independently of random size.
  duck.depthScale = scale;
  duck.motionScale = .2 + .8 * scale;
  const distance = Math.max(0, 1 - scale) / (1 - DISTANT_SCALE);
  duck.haze = Math.round(distance * 4) * .11;
}

// Pool order is the depth order used to interleave clouds. Lifted ducks
// keep their original slot for the next fall, even if the pool is resized.
function syncDuckDepth() {
  const last = duckPool.length - 1;
  const frontScale = depthScaleAt(last);
  const now = performance.now();
  for (let i = 0; i <= last; i++) {
    const duck = duckPool[i];
    duck.slotScale = depthScaleAt(i);
    if (!duck.asset || duck.spawnMode === "super-sign") continue;
    const scale = foregroundDucks.has(duck) ? frontScale : duck.slotScale;
    if (duck.depthScale === scale) continue;
    const progress = getDuckAnimationProgress(duck, now);
    const drift = getDuckDrift(duck, Math.min(1, progress));
    const previousSpeed = duck.motionScale;
    setDuckDepth(duck, scale);
    duck.startLeft += drift - getDuckDrift(duck, Math.min(1, progress));
    duck.duration *= previousSpeed / duck.motionScale;
    duck.delay = -progress * duck.duration;
    restartDuckAnimation(duck, now);
  }
}

// After a lift, even the smallest size variation should reach the front.
// Use logical size so the transparent margin of a glow never changes the zoom.
function duckDisplayScale(duck) {
  if (duck.spawnMode === "super-sign") return duck.isDragged ? DRAG_SCALE : 1;
  if (!duck.isDragged && !foregroundDucks.has(duck)) return duck.depthScale;
  const zoom = duck.isDragged ? DRAG_SCALE : FRONT_SCALE;
  return zoom * Math.max(1, state.size / duck.logicalSize);
}

function duckClearance(duck) {
  return duck.size * (.75 * Math.max(1, duckDisplayScale(duck)) - .5);
}

function duckFlightDistance(duck, clearance = duckClearance(duck)) {
  return duckCanvasHeight + duck.size + 2 * clearance;
}

function getDuckScale(duck, now) {
  let scale = duckDisplayScale(duck);
  const transition = duck.scaleTransition;
  if (transition) {
    const progress = clamp((now - transition.startedAt) / 160, 0, 1);
    if (progress === 1) duck.scaleTransition = null;
    scale += (transition.from - scale) * (1 - progress) ** 3;
  }
  if (duck.familyKey === "xmas_ice_duck") {
    // Keep even the rotated cube in view on a phone. Ignore the halo here.
    const side = getDuckArtworkSize(duck.logicalSize, duck.familyKey);
    return Math.min(scale, .96 * Math.min(duckCanvasWidth, duckCanvasHeight) / side);
  }
  return scale;
}

function setDuckDragState(duck, isDragged, now) {
  // Start from the current scale even when releasing or grabbing again mid-zoom.
  duck.scaleTransition = isRainPaused() ? null : { from: getDuckScale(duck, now), startedAt: now };
  if (isDragged) duck.throwMotion = null;
  duck.isDragged = isDragged;
}

function getDuckVisualState(duck, now, progress = getDuckAnimationProgress(duck, now)) {
  // Reuse the same pose for drawing and hit testing, without allocating per frame.
  const visual = duck.visual;
  visual.size = duck.size;
  visual.displayHeight = duck.displayHeight;
  if (duck.isDragged) {
    visual.left = duck.dragLeft;
    visual.top = duck.dragTop;
    visual.rotation = duck.currentRotation;
  } else if (duck.throwMotion) {
    positionThrownDuck(duck, visual, now);
  } else {
    // A duck enlarged mid-fall may still be visible past the original endpoint.
    const t = Math.min(progress, 1);
    visual.left = duck.startLeft + getDuckDrift(duck, t);
    visual.top = duck.startTop + duck.fallDistance * progress;
    // Quadratic Bézier interpolation gives continuous angular velocity.
    const start = interpolateValue(duck.rotateStart, duck.rotateMid, t);
    const end = interpolateValue(duck.rotateMid, duck.rotateEnd, t);
    visual.rotation = interpolateValue(start, end, t);
    weatherMotion.apply(duck, visual);
  }

  if (duck.familyKey === "xmas_ice_duck" && !duck.throwMotion?.sideways) {
    // The cube's corners are within 51% of the image width from the centre.
    // Bound the shared drawing and hit-test pose, even when rotated.
    const radius = .51 * getDuckArtworkSize(duck.logicalSize, duck.familyKey) * getDuckScale(duck, now);
    visual.left = clamp(visual.left + visual.size / 2, radius, duckCanvasWidth - radius) - visual.size / 2;
  }

  return visual;
}

function refreshDuckAssetVariant(duck, assetSet = getActiveDuckAssetSet()) {
  if (duck.isDragged) {
    duck.refreshOnRelease = true;
    return;
  }

  duck.refreshOnRelease = false;
  const { size, displayHeight } = duck;
  applyDuckAssetVariant(
    duck,
    duck.familyKey,
    duck.logicalSize,
    duck.spawnMode,
    assetSet,
    duck.normalFamilyKey
  );
  duck.startLeft += (size - duck.size) / 2;
  duck.startTop += (displayHeight - duck.displayHeight) / 2;
}

function continueDuckMotion(duck, left, top, rotation, now) {
  // Keep the full time scale of the drift and rotation even near the bottom.
  // The draw loop ends the fall as soon as the duck clears the lower edge.
  const distance = duckFlightDistance(duck);
  const duration = duck.duration * distance / duck.fallDistance;

  if (duck.spawnMode !== "super-sign") {
    setDuckRotation(duck, createRotationProfileFromAngle(rotation, duck.rotationDirection));
  }

  setDuckPath(duck, left - getDuckDrift(duck, 0), top, distance, duration);
  restartDuckAnimation(duck, now);
  weatherMotion.reset(duck);
}

function refreshDuckMotion(duck, now) {
  if (duck.isDragged || duck.throwMotion || duck.spawnMode === "super-sign") {
    return;
  }

  const { left, top, rotation } = getDuckVisualState(duck, now);
  setDuckDrift(duck, randomAround(state.drift, state.driftVariance, 0, 420));
  continueDuckMotion(duck, left, top, rotation, now);
}

function refreshDuckSpeed(duck, now) {
  if (duck.isDragged || duck.spawnMode === "super-sign") {
    return;
  }

  const progress = getDuckAnimationProgress(duck, now);
  const fullDistance = duckFlightDistance(duck);
  const flight = flightDuration(createDurationProfile(), duck.motionScale, visitors.includes(duck));
  duck.duration = flight * duck.fallDistance / fullDistance;
  duck.delay = -progress * duck.duration;
  restartDuckAnimation(duck, now);
}

function refreshExistingDucks(updateType) {
  if (updateType === "asset") {
    sampleStart = 0;
    qualityLimit = 2;
    resizeDuckCanvas();
  }
  const activeAssetSet = updateType === "asset" ? getActiveDuckAssetSet() : null;
  const now = performance.now();

  [...duckPool, ...visitors].forEach((duck) => {
    if (updateType === "asset") {
      refreshDuckAssetVariant(duck, activeAssetSet);
      return;
    }

    if (updateType === "speed") {
      refreshDuckSpeed(duck, now);
      return;
    }

    refreshDuckMotion(duck, now);
  });

  requestDuckFrame();
}

function pickDuckEntry(duck, occupied, phaseY) {
  // Spread the starts horizontally, keeping the flight phases independent of x.
  // Limit this to small flocks so setting the count to 1000 stays cheap.
  const marginX = Math.min(duckCanvasWidth * 0.3, duck.size / 2 + 12);
  const marginY = Math.min(duckCanvasHeight * 0.35, duck.displayHeight / 2 + 12);
  const toolbarMargin = Math.min(duckCanvasHeight * 0.35, marginY + 64);
  let best;
  let bestDistance = -1;
  for (let attempt = 0; attempt < 18; attempt++) {
    const x = randomBetween(marginX, duckCanvasWidth - marginX);
    const nearHeader = x < 220 || x > duckCanvasWidth - 300;
    const nearFooter = Math.abs(x - duckCanvasWidth / 2) < 280;
    const y = phaseY ?? randomBetween(
      nearHeader ? toolbarMargin : marginY,
      duckCanvasHeight - (nearFooter ? toolbarMargin : marginY)
    );
    let distance = Infinity;
    for (const point of occupied) {
      distance = Math.min(distance, (x - point.x) ** 2 + (y - point.y) ** 2);
    }
    if (distance > bestDistance) {
      best = { x, y };
      bestDistance = distance;
    }
  }

  occupied.push(best);
  return best;
}

function flightDuration(duration, motionScale, visitor) {
  // Keep the rare visit catchable even at the highest rain speed.
  return visitor ? clamp(duration, 8, 22) : duration / motionScale;
}

function configureFreshDuckSpawn(duck, occupied = null, phase = 0, visitorFamily = null) {
  duck.sizeOffset = randomBetween(-1, 1);
  const logicalSize = clamp(state.size + duck.sizeOffset * state.sizeVariance, 24, 520);
  const profile = createDuckMotionProfile(logicalSize, visitorFamily);
  const { size } = applyDuckMotionProfile(duck, profile);
  const duration = flightDuration(profile.duration, duck.motionScale, !!visitorFamily);
  // Leave enough space beyond the viewport for a rotating foreground duck.
  const clearance = duckClearance(duck);
  const fallDistance = duckFlightDistance(duck, clearance);
  const startTop = -size - clearance;
  let startLeft = 0;
  let progress = phase;
  if (visitorFamily) {
    // Enter at the upper edge even at very low speed. Keep enough horizontal
    // space for the actual artwork, including on narrow screens with drift.
    const artwork = getDuckArtworkSize(logicalSize, duck.familyKey) * getDuckScale(duck, performance.now());
    progress = (clearance + (size - artwork) / 2) / fallDistance;
    const margin = Math.min(duckCanvasWidth / 2, artwork / 2 + 16);
    const driftLimit = Math.min(duckCanvasWidth * .12, (duckCanvasWidth - 2 * margin) / 2);
    for (const key of ["driftStart", "driftMid", "driftEnd"]) {
      duck[key] = clamp(duck[key], -driftLimit, driftLimit);
    }
    startLeft = randomBetween(margin + driftLimit, duckCanvasWidth - margin - driftLimit) - size / 2;
  } else if (occupied && occupied.length < 48) {
    const y = startTop + duck.displayHeight / 2 + phase * fallDistance;
    const entry = pickDuckEntry(duck, occupied, duckPool.length < 5 ? null : y);
    progress = (entry.y - duck.displayHeight / 2 - startTop) / fallDistance;
    startLeft = entry.x - size / 2 - getDuckDrift(duck, progress);
  } else {
    const minLeft = -size * 0.35 - duck.motionScale * Math.min(duck.driftStart, duck.driftMid, duck.driftEnd);
    const maxLeft = duckCanvasWidth - size * 0.65 - duck.motionScale * Math.max(duck.driftStart, duck.driftMid, duck.driftEnd);
    startLeft = randomBetween(minLeft, maxLeft);
  }

  setDuckPath(duck, startLeft, startTop, fallDistance, duration, -duration * progress);
}

function discardActiveDuckDrag() {
  if (!activeDuckDrag) {
    return;
  }

  activeDuckDrag.duck.isDragged = false;
  activeDuckDrag.duck.scaleTransition = null;
  activeDuckDrag = null;
  requestDuckFrame();
}

// Measure the end of the gesture in CSS pixels. Keep one point before
// the sampling window so slow delivery of pointer events still works.
function sampleDuckPointer(samples, event) {
  const x = event.clientX, y = event.clientY, time = event.timeStamp;
  const last = samples[samples.length - 1];
  if (last && last.x === x && last.y === y) return;
  samples.push({ x, y, time });
  while (samples.length > 2 && (samples[1].time < time - 85 || samples.length > 32)) samples.shift();
}

function duckReleaseVelocity(samples, time) {
  if (samples.length < 2) return null;
  const end = samples[samples.length - 1];
  const rest = time - end.time;
  if (rest >= 90) return null;

  // Walk back to the last change of direction. Pulling back to wind up
  // a throw should not cancel the flick that follows it.
  let start = end;
  for (let i = samples.length - 2; i >= 0; i--) {
    const p = samples[i];
    if (start !== end && end.time - p.time > 85) break;
    const dx = end.x - start.x, dy = end.y - start.y;
    if (dx * dx + dy * dy > 64 && dx * (start.x - p.x) + dy * (start.y - p.y) < 0) break;
    start = p;
  }
  const dx = end.x - start.x, dy = end.y - start.y;
  // Ignore hand tremor and soften releases just after the pointer stopped.
  const rate = 1000 / clamp(end.time - start.time, 16, 85) * clamp((90 - rest) / 60, 0, 1);
  const distance = Math.hypot(dx, dy);
  if (distance < 12 || distance * rate < 320) return null;
  return { x: dx * rate, y: dy * rate };
}

function startDuckThrow(duck, velocity, now) {
  // Store centre and velocity in viewport units so rotation of a phone or
  // a change in glow padding does not move the duck off its trajectory.
  const x = (duck.dragLeft + duck.size / 2) / duckCanvasWidth;
  const y = (duck.dragTop + duck.displayHeight / 2) / duckCanvasHeight;
  const vx = clamp(velocity.x / duckCanvasWidth, -4.5, 4.5);
  const vy = clamp(velocity.y / duckCanvasHeight, -2.95, 3.8);
  const sideways = Math.abs(velocity.x) > Math.max(800, Math.abs(velocity.y) * 1.15);
  // Drag slows horizontal travel to zero over 0.9 s. Brake earlier near
  // the edge unless this was a deliberate sideways throw.
  const room = Math.max(0, (vx < 0 ? x : 1 - x) - .04);
  const coast = sideways || !vx ? .9 : Math.min(.9, 3 * room / Math.abs(vx));

  // Keep the familiar lift height, but cross the apex under gravity
  // instead of easing to a stop and starting a second animation.
  const rainSpeed = duck.fallDistance / duck.duration / duckCanvasHeight;
  const up = Math.max(0, -vy);
  const gravity = 1.5 * (1.65 + up);
  const rise = up / gravity;
  const lift = .5 * up * rise;
  const down = Math.max(0, vy);
  const carry = clamp((down - rainSpeed) * .38, 0, .23);
  const blend = .32 + Math.min(.1, up * .1) + carry;
  const acceleration = gravity * Math.max(0, 1 - down / rainSpeed);
  const turn = duck.rotateMid - duck.rotateStart;
  const m = {
    startedAt: now, x, y, vx, coast, sideways,
    gravity, rise, lift, down, rainSpeed, carry, blend, acceleration,
    angle: duck.currentRotation,
    spin: clamp(2 * turn / duck.duration, -90, 90),
    twist: clamp(turn, -24, 24) * Math.min(up, 1.8) * 2,
  };

  // Only bridge the part above the viewport that the normal fall would
  // take too long to cover. Finish at rain speed by the time the centre
  // returns to the top edge, even at the slowest setting.
  const above = Math.max(0, lift - y);
  m.returnTime = .42 + Math.sqrt(above);
  m.returnBoost = up && above ? Math.max(0, above - duckDescent(m, m.returnTime)) : 0;
  m.duration = Math.max(vx ? .9 : 0, rise + (m.returnBoost ? m.returnTime : carry + blend));
  duck.throwMotion = m;
}

// A closed-form trajectory keeps picking, drawing and low frame rates in sync.
// The integral of (1 - t/duration)^2 gives a push that dies away smoothly.
function throwDistance(speed, t, duration) {
  if (!duration) return 0;
  const s = Math.min(1, t / duration);
  return speed * duration * s * (1 - s + s * s / 3);
}

function duckDescent(m, time) {
  // A downward toss coasts before braking. At an apex, gravity acts
  // immediately, then air resistance takes over. Integrate the excess
  // velocity (offset + slope * t) * (1 - t / blend)^3 analytically.
  if (time <= m.carry) return m.down * time;
  const t = time - m.carry;
  const s = Math.min(1, t / m.blend);
  const tail = (1 - s) ** 4;
  const offset = m.down - m.rainSpeed;
  const slope = m.acceleration + 3 * offset / m.blend;
  return m.down * m.carry + m.rainSpeed * t
    + offset * m.blend / 4 * (1 - tail)
    + slope * m.blend ** 2 / 20 * (1 - tail * (1 + 4 * s));
}

function verticalThrowDistance(m, t) {
  const down = t - m.rise;
  if (down <= 0) return .5 * m.gravity * down * down - m.lift;
  const travel = duckDescent(m, down) - m.lift;
  if (!m.returnBoost) return travel;
  // The extra descent has zero velocity and acceleration at both ends.
  const u = Math.min(1, down / m.returnTime);
  return travel + m.returnBoost * u ** 3 * (10 - 15 * u + 6 * u * u);
}

function positionThrownDuck(duck, visual, now) {
  const m = duck.throwMotion;
  const t = Math.max(0, ((duck.animationPausedAt || now) - m.startedAt) / 1000);
  const x = m.x + throwDistance(m.vx, t, m.coast);
  const y = m.y + verticalThrowDistance(m, t);
  visual.left = x * duckCanvasWidth - visual.size / 2;
  visual.top = y * duckCanvasHeight - visual.displayHeight / 2;
  const tilt = Math.min(1, t / .9);
  const lean = duck.spawnMode === "super-sign" ? 0 : clamp(m.vx * 12, -32, 32);
  // Carry the duck's own turn through the apex. A gentle extra spin
  // fades out without rewinding the angle before normal flight resumes.
  visual.rotation = m.angle + m.spin * t + throwDistance(m.twist, t, m.duration)
    + lean * 6.75 * tilt * (1 - tilt) ** 2;
}

// Only the animation loop may retire a throw, never a pointer hit test.
function advanceDuckThrow(duck, now) {
  const m = duck.throwMotion;
  const pose = getDuckVisualState(duck, now);
  if (duck.animationPausedAt) return false;
  const clearance = duckClearance(duck);
  if (pose.top > duckCanvasHeight + clearance ||
      (m.sideways && (pose.left > duckCanvasWidth + clearance || pose.left + pose.size < -clearance))) {
    return true;
  }
  if (now - m.startedAt >= m.duration * 1000) {
    duck.throwMotion = null;
    continueDuckMotion(duck, pose.left, pose.top, pose.rotation, now);
  }
  return false;
}

function releaseDuck(pointerId, keepInFront = false, velocity = null) {
  if (!activeDuckDrag || activeDuckDrag.pointerId !== pointerId) {
    return;
  }

  const { duck, lastX, lastY, currentRotation } = activeDuckDrag;
  const now = performance.now();
  if (keepInFront && duck.spawnMode !== "super-sign") {
    foregroundDucks.delete(duck);
    foregroundDucks.add(duck);
    const previousSpeed = duck.motionScale;
    setDuckDepth(duck, depthScaleAt(duckPool.length - 1));
    duck.duration *= previousSpeed / duck.motionScale;
  }
  setDuckDragState(duck, false, now);
  activeDuckDrag = null;
  continueDuckMotion(duck, lastX, lastY, currentRotation, now);
  if (velocity && !isRainPaused()) startDuckThrow(duck, velocity, now);
  if (duck.refreshOnRelease) refreshDuckAssetVariant(duck);
  requestDuckFrame();
}

function staggeredStarts(count) {
  // Give every new duck its own slice of the flight. Shuffle before assigning
  // depths, otherwise the faster foreground can catch the entire row ahead.
  const phases = [];
  for (let i = 0; i < count; i++) {
    const slot = Math.floor(Math.random() * (i + 1));
    phases[i] = phases[slot];
    phases[slot] = (i + randomBetween(.15, .85)) / count;
  }
  return phases;
}

function refreshDuckSize(duck) {
  if (duck.isDragged || duck.spawnMode === "super-sign") return;
  // Keep each duck's random size offset and its position while sliding.
  const size = clamp(state.size + duck.sizeOffset * state.sizeVariance, 24, 520);
  if (size === duck.logicalSize) return;
  duck.logicalSize = size;
  refreshDuckAssetVariant(duck);
}

function renderDucks(reset = false) {
  const count = clamp(Math.round(state.count), 1, getManualCountMax());
  const wasDense = duckPool.length >= 150;
  // A paused preview may not paint another 120 frames for a long time.
  // Let the new scene mark the art it still uses before releasing the rest.
  if (wasDense && (reset || count < 150 || count * 2 <= duckPool.length)) compactAfterPaint = true;
  if (reset || count < duckPool.length) qualityLimit = 2;
  if (reset) {
    discardActiveDuckDrag();
    for (const duck of visitors) foregroundDucks.delete(duck);
    visitors.length = 0;
    if (superSignDuck) {
      superSignDuck = null;
      finishEvent();
    }
  }

  while (duckPool.length > count) {
    const duck = duckPool.pop();
    foregroundDucks.delete(duck);
    if (activeDuckDrag?.duck === duck) {
      discardActiveDuckDrag();
    }
  }

  const previousCount = duckPool.length;
  while (duckPool.length < count) duckPool.push(createCanvasDuck());
  syncDuckDepth();
  const now = performance.now();
  const occupied = [];
  const phases = staggeredStarts(reset ? count : count - previousCount);
  for (let i = 0; i < count; i++) {
    const duck = duckPool[i];
    if (reset || !duck.asset) {
      configureFreshDuckSpawn(duck, occupied, phases.pop());
      restartDuckAnimation(duck, now);
    } else if (!duck.isDragged) {
      refreshDuckSize(duck);
      if (occupied.length < 48 && previousCount < count) {
        const pose = getDuckVisualState(duck, now);
        occupied.push({ x: pose.left + pose.size / 2, y: pose.top + pose.displayHeight / 2 });
      }
    }
  }

  for (const duck of visitors) refreshDuckSize(duck);
  selectRainRenderer();
  if (wasDense !== (count >= 150)) resizeRainSurface = true;
  resizeDuckCanvas();
  requestDuckFrame();
}

function pauseDuckAnimationClocks() {
  encounterClock.pause();
  skyEvent?.pause?.();
  weather.pause();
  lastBlinkFrame = 0;
  syncCirrus(true);
  sampleStart = 0;
  const pausedAt = performance.now();
  if (activeDuckDrag) activeDuckDrag.samples.length = 0;
  for (const duck of [...duckPool, ...visitors]) {
    duck.scaleTransition = null;
    if (!duck.animationPausedAt) {
      duck.animationPausedAt = pausedAt;
    }
  }
}

function resumeDuckAnimationClocks() {
  if (isRainPaused()) {
    return;
  }

  syncCirrus(false);
  const now = performance.now();
  for (const duck of [...duckPool, ...visitors]) {
    if (duck.animationPausedAt) {
      const pause = now - duck.animationPausedAt;
      duck.animationStartedAt += pause;
      if (duck.throwMotion) duck.throwMotion.startedAt += pause;
      duck.animationPausedAt = 0;
    }
  }

  requestDuckFrame();
}

// A single scratch surface builds both the 2 KiB hit map and a conservative
// opaque disk. Don't retain a full RGBA image or read back during animation.
const maskSide = 128;
let maskContext;
function measureDuckShape(asset) {
  asset.coreRadius = 0;
  asset.hitMask = null;
  if (!asset.image) return;
  try {
    if (!maskContext) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = maskSide;
      maskContext = canvas.getContext("2d", { willReadFrequently: true });
      maskContext.imageSmoothingQuality = "high";
    }
    maskContext.clearRect(0, 0, maskSide, maskSide);
    maskContext.drawImage(asset.image, 0, 0, maskSide, maskSide);
    const data = maskContext.getImageData(0, 0, maskSide, maskSide).data;
    const bits = new Uint32Array(maskSide * maskSide / 32);
    // User artwork can consist entirely of translucent pixels. Use the
    // importer's visible bounds without treating them as opaque below.
    const minAlpha = asset.localUrl ? 8 : 128;
    let nearest = (maskSide / 2) ** 2;
    for (let y = 0, i = 0; y < maskSide; y++) {
      const dy = (y + .5 - maskSide / 2) ** 2;
      for (let x = 0; x < maskSide; x++, i++) {
        const alpha = data[i * 4 + 3];
        if (alpha >= minAlpha) bits[i >>> 5] |= 1 << (i & 31);
        if (alpha < 255 && dy < nearest) {
          nearest = Math.min(nearest, (x + .5 - maskSide / 2) ** 2 + dy);
        }
      }
    }
    asset.hitMask = bits;
    asset.coreRadius = Math.max(0, Math.sqrt(nearest) - 5) / maskSide;
  } catch {
    // Keep an unreadable image selectable but never treat it as opaque.
    maskContext = null;
  }
}

function isDuckPointHit(duck, x, y, now = performance.now()) {
  const visual = getDuckVisualState(duck, now);
  const centerX = visual.left + visual.size / 2;
  const centerY = visual.top + visual.displayHeight / 2;
  const localX = x - centerX;
  const localY = y - centerY;
  const scale = getDuckScale(duck, now);
  const bound = Math.max(visual.size, visual.displayHeight) * scale * Math.SQRT1_2;
  if (Math.abs(localX) > bound || Math.abs(localY) > bound) return false;
  const radians = (-visual.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const rotatedX = localX * cos - localY * sin;
  const rotatedY = localX * sin + localY * cos;

  let u = rotatedX / (visual.size * scale) + .5;
  let v = rotatedY / (visual.displayHeight * scale) + .5;
  if (duck.asset.body) {
    const glow = duck.asset.image;
    u = (u - glow.x) / glow.span;
    v = (v - glow.y) / glow.span;
  }
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
  // Don't collect a transparent corner or a halo over a different duck.
  const asset = duck.asset.body || duck.asset;
  if (asset.hitMask === undefined) measureDuckShape(asset);
  const mask = asset.hitMask;
  if (!mask) return true;
  const pixel = Math.floor(v * maskSide) * maskSide + Math.floor(u * maskSide);
  return Boolean(mask[pixel >>> 5] & (1 << (pixel & 31)));
}

function findDuckAtPoint(x, y, now = performance.now()) {
  // The full-screen sign is drawn above the rain, regardless of which
  // duck in the pool was chosen for the event.
  if (superSignDuck?.asset.image && isDuckPointHit(superSignDuck, x, y, now)) return superSignDuck;
  // Hit-test the foreground in reverse draw order, above the cloud masks.
  const lifted = Array.from(foregroundDucks);
  for (let i = lifted.length - 1; i >= 0; i--) {
    const duck = lifted[i];
    if (duck.asset.image && isDuckPointHit(duck, x, y, now)) return duck;
  }
  for (let i = visitors.length - 1; i >= 0; i--) {
    const duck = visitors[i];
    if (duck !== superSignDuck && !foregroundDucks.has(duck) &&
        duck.asset.image && isDuckPointHit(duck, x, y, now)) return duck;
  }
  // Combine the opacity of all wisps in front of the current duck.
  let transmission = 1;
  let cloudIndex = visibleClouds.length - 1;
  for (let index = duckPool.length - 1; index >= 0; index--) {
    while (cloudIndex >= 0 && visibleClouds[cloudIndex].before > index) {
      const cloud = visibleClouds[cloudIndex--];
      const u = (x - cloud.x) / cloud.width + 0.5;
      const v = (y - cloud.y) / cloud.height + 0.5;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const { image } = cloud.asset;
      const alpha = image.getContext("2d").getImageData(u * image.width, v * image.height, 1, 1).data[3];
      transmission *= 1 - alpha / 255;
      if (transmission < 0.22) return null;
    }
    const duck = duckPool[index];
    if (!foregroundDucks.has(duck) && duck.asset.image && isDuckPointHit(duck, x, y, now)) {
      return duck;
    }
  }

  return null;
}

function getCanvasPointerPosition(event) {
  const rect = duckRain.getBoundingClientRect();

  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function handleDuckCanvasPointerDown(event) {
  if (!(duckRain instanceof HTMLCanvasElement) || !duckContext) {
    return;
  }

  if ((event.pointerType === "mouse" && event.button !== 0) || activeDuckDrag) {
    return;
  }

  const pointer = getCanvasPointerPosition(event);
  const targetDuck = findDuckAtPoint(pointer.x, pointer.y);

  if (!targetDuck) {
    return;
  }

  event.preventDefault();

  const now = performance.now();
  const visual = getDuckVisualState(targetDuck, now);

  activeDuckDrag = {
    duck: targetDuck,
    preview: isPreviewing() || targetDuck.preview,
    pointerId: event.pointerId,
    samples: [],
    offsetX: pointer.x - visual.left,
    offsetY: pointer.y - visual.top,
    lastX: visual.left,
    lastY: visual.top,
    currentRotation: visual.rotation,
  };

  sampleDuckPointer(activeDuckDrag.samples, event);
  setDuckDragState(targetDuck, true, now);
  targetDuck.dragLeft = visual.left;
  targetDuck.dragTop = visual.top;
  targetDuck.currentRotation = visual.rotation;

  if (typeof duckRain.setPointerCapture === "function") {
    duckRain.setPointerCapture(event.pointerId);
  }

  requestDuckFrame();
}

function handleDuckCanvasPointerMove(event) {
  if (!activeDuckDrag || activeDuckDrag.pointerId !== event.pointerId) {
    return;
  }

  const pointer = getCanvasPointerPosition(event);
  sampleDuckPointer(activeDuckDrag.samples, event);
  const nextLeft = pointer.x - activeDuckDrag.offsetX;
  const nextTop = pointer.y - activeDuckDrag.offsetY;

  activeDuckDrag.lastX = nextLeft;
  activeDuckDrag.lastY = nextTop;
  activeDuckDrag.duck.dragLeft = nextLeft;
  activeDuckDrag.duck.dragTop = nextTop;

  requestDuckFrame();
}

function handleDuckCanvasPointerUp(event) {
  const drag = activeDuckDrag;
  const released = event.type === "pointerup";
  let velocity = null;
  if (released && drag?.pointerId === event.pointerId) {
    // Touch input can deliver its last position only on pointerup.
    handleDuckCanvasPointerMove(event);
    velocity = duckReleaseVelocity(drag.samples, event.timeStamp);
  }
  releaseDuck(event.pointerId, released, velocity);
  if (released && drag?.pointerId === event.pointerId && !drag.duck.collected &&
      !drag.preview && !isPreviewing()) {
    drag.duck.collected = true;
    duckAlbum.collect(drag.duck.familyKey, event.clientX, event.clientY);
  }

  if (
    typeof duckRain.releasePointerCapture === "function" &&
    duckRain.hasPointerCapture?.(event.pointerId)
  ) {
    duckRain.releasePointerCapture(event.pointerId);
  }
}

let uncovered = new Uint32Array(0);

// One bit per tile, set until a fully opaque disk covers the whole tile.
// Also find the rectangle that still needs painting on software canvas.
function markHiddenDucks(now) {
  const tile = Math.max(8, Math.round(state.size / 20));
  const cols = Math.ceil(duckCanvasWidth / tile), rows = Math.ceil(duckCanvasHeight / tile);
  const stride = Math.ceil(cols / 32);
  let liveWords = stride * rows;
  if (uncovered.length !== liveWords) uncovered = new Uint32Array(liveWords);
  uncovered.fill(-1);
  const tail = 0xffffffff >>> (-cols & 31);
  for (let word = stride - 1; word < liveWords; word += stride) uncovered[word] = tail;
  let newMasks = 2;
  const unit = tile * duckDevicePixelRatio;
  for (let i = duckPool.length - 1; i >= 0; i--) {
    const duck = duckPool[i];
    duck.occluded = false;
    duck.clipWidth = 0;
    if (duck.isDragged || foregroundDucks.has(duck) || duck.spawnMode === "super-sign" || !duck.asset.image) continue;
    const pose = duck.visual;
    const x = (pose.left + pose.size / 2) / tile;
    const y = (pose.top + pose.displayHeight / 2) / tile;
    const scale = getDuckScale(duck, now);
    const outer = (Math.max(pose.size, pose.displayHeight) * scale * Math.SQRT1_2 + 2) / tile;
    const left = Math.max(0, Math.floor(x - outer));
    const right = Math.min(cols, Math.ceil(x + outer));
    const top = Math.max(0, Math.floor(y - outer));
    const bottom = Math.min(rows, Math.ceil(y + outer));
    let x0 = cols, x1 = -1, y0 = rows, y1 = -1;
    const startWord = left >> 5, endWord = (right - 1) >> 5;
    search: for (let row = top; row < bottom; row++) {
      for (let w = startWord; w <= endWord; w++) {
        let bits = uncovered[row * stride + w];
        if (w === startWord) bits &= -1 << (left & 31);
        if (w === endWord) bits &= 0xffffffff >>> (-right & 31);
        if (!bits) continue;
        y1 = row;
        if (rainRenderer) break search;
        y0 = Math.min(y0, row);
        x0 = Math.min(x0, (w << 5) + 31 - Math.clz32(bits & -bits));
        x1 = Math.max(x1, (w << 5) + 31 - Math.clz32(bits));
      }
    }
    if (y1 < 0) {
      duck.occluded = true;
      continue;
    }
    if (!rainRenderer && (x1 + 1 - x0) * (y1 + 1 - y0) < .6 * (right - left) * (bottom - top)) {
      // Clip at integer backing pixels. Keep the same transform and sampling.
      duck.clipX = Math.floor(x0 * unit);
      duck.clipY = Math.floor(y0 * unit);
      duck.clipWidth = Math.ceil((x1 + 1) * unit) - duck.clipX;
      duck.clipHeight = Math.ceil((y1 + 1) * unit) - duck.clipY;
    }

    // Only the body can hide other ducks. Share its mask across glow colours.
    const body = duck.asset.body || duck.asset;
    if (body.coreRadius === undefined) {
      if (!newMasks) continue;
      newMasks--;
      measureDuckShape(body);
    }
    let core = body.coreRadius;
    if (duck.asset.body) {
      const { x, y, span } = duck.asset.image;
      core = core * span - Math.hypot(x + span / 2 - .5, y + span / 2 - .5);
    }
    const inner = (Math.min(pose.size, pose.displayHeight) * scale * core - 3 / duckDevicePixelRatio)
      / tile - Math.SQRT1_2;
    if (inner <= 0) continue;
    for (let row = Math.max(0, Math.ceil(y - inner - .5)); row < rows && row <= y + inner - .5; row++) {
      const dy = row + .5 - y;
      const span = Math.sqrt(Math.max(0, inner ** 2 - dy ** 2));
      const first = Math.max(0, Math.ceil(x - span - .5));
      const end = Math.min(cols, Math.floor(x + span - .5) + 1);
      if (end <= first) continue;
      const a = first >> 5, b = (end - 1) >> 5;
      for (let w = a; w <= b; w++) {
        const word = row * stride + w;
        if (!uncovered[word]) continue;
        let mask = -1;
        if (w === a) mask &= -1 << (first & 31);
        if (w === b) mask &= 0xffffffff >>> (-end & 31);
        uncovered[word] &= ~mask;
        if (!uncovered[word] && !--liveWords) return i;
      }
    }
  }
  return 0;
}

function drawLid(asset, x, y, width, height, angle, opacity, haze) {
  if (rainRenderer) {
    rainRenderer.draw(asset, x, y, width, height, angle, opacity, haze);
    return;
  }
  const ratio = duckDevicePixelRatio;
  const c = Math.cos(angle) * ratio, s = Math.sin(angle) * ratio;
  const image = haze ? getDuckSprite(asset, width, haze) : asset.image;
  duckContext.setTransform(c, s, -s, c, x * ratio, y * ratio);
  duckContext.drawImage(image, -width / 2, -height / 2, width, height);
}

function drawBlink(duck, x, y, size, angle, haze) {
  const entry = DUCK_BY_FAMILY.get(duck.familyKey);
  const eyes = entry?.eyes || DUCK_EYES[duck.familyKey];
  if (!eyes || eyes[0][2] * size * duckDevicePixelRatio < 6) return;
  const style = entry?.blinkStyle;
  const duration = duckBlinkDuration(style);
  if (duck.nextBlink < 0 || blinkClock >= duck.nextBlink + duration) {
    if (style === "wink") duck.winkRight = !duck.winkRight;
    const gap = (entry?.blinkSeconds ?? DEFAULT_BLINK_SECONDS) * 1000;
    duck.nextBlink = blinkClock + (duck.nextBlink < 0 ? Math.random() * gap : randomBetween(.65, 1.35) * gap);
    return;
  }
  const image = duck.asset.image;
  if (image.light) {
    const dx = (image.x + image.span / 2 - .5) * size / image.span;
    const dy = (image.y + image.span / 2 - .5) * size / image.span;
    const c = Math.cos(angle), s = Math.sin(angle);
    x += dx * c - dy * s;
    y += dy * c + dx * s;
  }
  blink(drawLid, eyes, (blinkClock - duck.nextBlink) / duration, x, y, size, angle, haze, style, duck.winkRight);
}

function drawDuckToCanvas(duck, now, favorite = false) {
  const asset = duck.asset;
  const pose = duck.visual;
  const x = pose.left + pose.size / 2;
  const y = pose.top + pose.displayHeight / 2;
  const scale = getDuckScale(duck, now);
  // A bounding circle covers the rotated image, including a held duck.
  const radius = Math.max(pose.size, pose.displayHeight) * scale * Math.SQRT1_2;
  if (
    x + radius < 0 || y + radius < 0 ||
    x - radius > duckCanvasWidth || y - radius > duckCanvasHeight
  ) {
    return;
  }

  const angle = pose.rotation * Math.PI / 180;
  const haze = duck.isDragged ? 0 : duck.haze;
  const priority = favorite || duck.isDragged || duck.spawnMode === "super-sign";
  const front = priority || foregroundDucks.has(duck);
  const ratio = duckDevicePixelRatio;
  const body = asset.body || asset;
  const bodySize = pose.size * scale * 950 / asset.sourceWidth;
  if (body.glows) artStore.need(body, bodySize * ratio, priority);
  if (!asset.image) return;
  const mayBlink = blinkToggle.checked && blinkClock >= duck.nextBlink;
  if (rainRenderer) {
    rainRenderer.draw(asset, x, y, pose.size * scale, pose.displayHeight * scale, angle, 1, haze, priority);
  } else {
    const image = getDuckSprite(asset, pose.size * scale, haze, priority ? 1229 : duckSpriteLimit);
    if (cacheRotations && !front && pose.size === pose.displayHeight &&
        drawCachedRotation(duck, image, x * ratio, y * ratio, pose.size * scale * ratio, angle)) {
      if (mayBlink) drawBlink(duck, x, y, bodySize, angle, haze);
      return;
    }
    const cos = Math.cos(angle) * ratio * scale;
    const sin = Math.sin(angle) * ratio * scale;
    duckContext.setTransform(cos, sin, -sin, cos, x * ratio, y * ratio);
    duckContext.drawImage(image, -pose.size / 2, -pose.displayHeight / 2, pose.size, pose.displayHeight);
  }
  if (mayBlink) drawBlink(duck, x, y, bodySize, angle, haze);
}

function drawSkySprite(asset, x, y, width, height, opacity = 1) {
  if (rainRenderer) {
    rainRenderer.draw(asset, x, y, width, height, 0, opacity);
  } else {
    const ratio = duckDevicePixelRatio;
    duckContext.globalAlpha = opacity;
    duckContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    duckContext.drawImage(getDuckSprite(asset, width), x - width / 2, y - height / 2, width, height);
  }
}

function drawStar(asset, x, y, width, height, opacity) {
  drawSkySprite(asset, x, y, width, height, opacity * weather.frame.starlight);
}

// The channel is behind its own bank, the scattered light on top of it.
// Several banks may share a duck index, especially with very few ducks.
function drawCloud(slice) {
  const source = weather.frame.source;
  if (source && slice === source.first) drawBolt(source);
  drawCloudSlice(slice);
  if (source && slice === source.last) {
    drawLightMap(source, source.dx, source.dy, duckCanvasWidth, duckCanvasHeight, weather.frame.flash);
  }
}

function drawCloudSlice({ asset, x, y, width, height }) {
  if (x + width / 2 <= 0 || y + height / 2 <= 0 ||
      x - width / 2 >= duckCanvasWidth || y - height / 2 >= duckCanvasHeight) return;
  // The cloud textures already have cached size levels. Bilinear filtering
  // avoids rebuilding expensive filters on the software canvas every frame.
  const switchFilter = !rainRenderer && duckPool.length < 150;
  if (switchFilter) duckContext.imageSmoothingQuality = "low";
  const shade = weather.frame.shade;
  if (shade && rainRenderer) {
    rainRenderer.draw(asset, x, y, width, height, 0, 1, -shade);
  } else if (shade) {
    const ratio = duckDevicePixelRatio;
    const sprite = getDuckSprite(asset, width, -Math.round(shade * 128) / 128, weather.frame.quality === 2 ? 512 : 256);
    duckContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    duckContext.drawImage(sprite, x - width / 2, y - height / 2, width, height);
  } else drawSkySprite(asset, x, y, width, height);
  if (switchFilter) duckContext.imageSmoothingQuality = "medium";
}

function drawBolt(source) {
  if (source.opacity > .01) {
    drawLightMap(source.bolt, source.x + source.dx, source.y + source.dy, source.w, source.h, source.opacity, true);
  }
}

function drawLightMap(asset, x, y, w, h, opacity, priority = false) {
  if (rainRenderer) {
    rainRenderer.draw(asset, x + w / 2, y + h / 2, w, h, 0, opacity, 0, priority);
    return;
  }
  const ratio = duckDevicePixelRatio;
  duckContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  duckContext.globalAlpha = opacity;
  duckContext.drawImage(asset.image, x, y, w, h);
  duckContext.globalAlpha = 1;
}

function drawDuckRainFrame(now = performance.now()) {
  duckRenderLoopFrame = 0;
  if (rainRenderer && !rainRenderer.ready()) {
    requestDuckFrame();
    return;
  }
  artStore.begin();
  // WebGL changes a single uniform for the whole flock. Only Canvas 2D
  // needs new tinted sprite recipes, including after a lost GL context.
  if (!rainRenderer) artStore.setColor(lightHex);
  advanceDuckSpriteFrame();
  const paused = isRainPaused();
  if (!paused && lastBlinkFrame) blinkClock += Math.min(100, now - lastBlinkFrame);
  lastBlinkFrame = paused ? 0 : now;
  const night = nightModeToggle.checked;
  if (!paused) measureRainCadence(now, weather.frame.wind > 0);
  advanceEncounters(now, paused);
  if (skyEvent?.update && !skyEvent.update(now, paused, night, skySettings.skyStyle)) {
    finishSkyEvent();
  }
  if (resizeRainSurface) prepareRainSurface();
  const denseCanvas = !rainRenderer && duckPool.length >= 300;
  const weatherQuality = denseCanvas || qualityLimit < 1 || duckDevicePixelRatio < 1 ? 0
    : qualityLimit < 2 || duckPool.length >= 400 ? 1 : 2;
  weather.advance(now, paused, night, duckCanvasWidth, duckCanvasHeight, weatherQuality);
  weatherMotion.update(weather.frame);
  if (rainRenderer) {
    rainRenderer.begin(duckCanvasWidth, duckCanvasHeight, night ? NIGHT_HAZE : DAY_HAZE, lightRgb);
  } else {
    duckContext.resetTransform();
    duckContext.clearRect(0, 0, duckRain.width, duckRain.height);
  }

  const windTarget = !rainRenderer && (qualityLimit < 2 || denseCanvas) && duckDevicePixelRatio <= 1
    ? duckContext : null;
  windField.update(now, duckCanvasWidth, duckCanvasHeight, paused, night, skySettings.windSpeed,
    windTarget, duckDevicePixelRatio);

  for (const duck of duckPool) {
    if (duck.isDragged) continue;
    if (duck.throwMotion) {
      if (!advanceDuckThrow(duck, now)) {
        artStore.retain(duck.asset, now);
        continue;
      }
      configureFreshDuckSpawn(duck);
      restartDuckAnimation(duck, now);
    }
    let progress = getDuckAnimationProgress(duck, now);
    const top = duck.startTop + duck.fallDistance * progress;
    const overshoot = top - duckCanvasHeight - duckClearance(duck);
    if (overshoot > 0 && !duck.animationPausedAt) {
      // Start at the actual crossing time. Rounding every crossing to the
      // next frame gradually synchronizes the flock, especially on slow GPUs.
      const elapsed = overshoot / duck.fallDistance * duck.duration;
      configureFreshDuckSpawn(duck);
      restartDuckAnimation(duck, now - (elapsed % duck.duration) * 1000);
      progress = getDuckAnimationProgress(duck, now);
    }

    getDuckVisualState(duck, now, progress);
    artStore.retain(duck.asset, now);
  }

  // Fast GPUs draw medium flocks more cheaply than the CPU can test them.
  // Use the earlier threshold on software and after a slow sample window.
  const layers = rainRenderer && qualityLimit === 2 ? 120 : 18;
  const checkCoverage = duckPool.length * (state.size ** 2 + state.sizeVariance ** 2 / 3) >
    layers * duckCanvasWidth * duckCanvasHeight;
  const first = checkCoverage ? markHiddenDucks(now) : 0;
  if (!first && night && starToggle.checked) {
    drawStars ??= createStarField(releaseRainImage);
    drawStars(now, duckCanvasWidth, duckCanvasHeight, paused, drawStar, skySettings);
    if (!rainRenderer) duckContext.globalAlpha = 1;
  }

  visibleClouds = cloudToggle.checked
    ? cloudField.update(now, duckCanvasWidth, duckCanvasHeight, duckPool.length, night, paused, skySettings,
      weather.frame.cloudSpeed, duckDepthToggle.checked ? Math.min(520, state.size + state.sizeVariance) : 0)
    : [];
  weather.draw(now, visibleClouds);
  const source = weather.frame.source;
  if (source && !source.first && !first) drawBolt(source);
  let cloudIndex = 0;
  while (cloudIndex < visibleClouds.length && visibleClouds[cloudIndex].before < first) cloudIndex++;
  for (let index = first; index < duckPool.length; index++) {
    while (cloudIndex < visibleClouds.length && visibleClouds[cloudIndex].before === index) {
      drawCloud(visibleClouds[cloudIndex++]);
    }
    const duck = duckPool[index];
    if (duck.isDragged || foregroundDucks.has(duck)) continue;
    if (checkCoverage && duck.occluded) continue;
    if (checkCoverage && duck.clipWidth && !rainRenderer) {
      duckContext.save();
      duckContext.resetTransform();
      duckContext.beginPath();
      duckContext.rect(duck.clipX, duck.clipY, duck.clipWidth, duck.clipHeight);
      duckContext.clip();
      drawDuckToCanvas(duck, now);
      duckContext.restore();
    } else drawDuckToCanvas(duck, now);
  }

  while (cloudIndex < visibleClouds.length) drawCloud(visibleClouds[cloudIndex++]);
  for (let i = 0; i < visitors.length; i++) {
    const duck = visitors[i];
    if (duck.isDragged) continue;
    const body = duck.asset.body || duck.asset;
    if (body.glows) artStore.need(body, getDuckArtworkSize(duck.logicalSize, duck.familyKey) * duckDevicePixelRatio, true);
    if (!duck.asset.image && (body.loadPromise || (body.glows && !body.failedSize))) {
      // A slow first download must not consume the visitor's time on screen.
      restartDuckAnimation(duck, now);
      continue;
    }
    const finished = duck.throwMotion
      ? advanceDuckThrow(duck, now)
      : getDuckVisualState(duck, now).top > duckCanvasHeight + duckClearance(duck);
    if (finished) {
      visitors.splice(i--, 1);
      foregroundDucks.delete(duck);
      if (duck === superSignDuck) {
        superSignDuck = null;
        finishEvent();
      }
    } else if (duck !== superSignDuck && !foregroundDucks.has(duck)) {
      drawDuckToCanvas(duck, now);
    }
  }
  // Keep the entire lifted flock in front. Reserve full resolution for
  // the latest two favourites, the held duck and the large event sign.
  let older = foregroundDucks.size - 2;
  for (const duck of foregroundDucks) {
    if (!duck.isDragged) drawDuckToCanvas(duck, now, older <= 0);
    older--;
  }
  if (superSignDuck && !superSignDuck.isDragged) {
    drawDuckToCanvas(superSignDuck, now);
    const pose = superSignDuck.visual;
    if (!superSignDuck.photoSeen && superSignDuck.asset.image && pose.top + pose.displayHeight * .5 > 0) {
      superSignDuck.photoSeen = true;
      duckAlbum.rememberEvent("super-sign");
    }
  }
  if (activeDuckDrag) {
    getDuckVisualState(activeDuckDrag.duck, now, 0);
    drawDuckToCanvas(activeDuckDrag.duck, now);
  }

  if (rainRenderer) rainRenderer.end();
  const compact = compactAfterPaint && !game.open;
  artStore.end(now, compact);
  if (compact) {
    trimDuckSprites(true);
    compactAfterPaint = false;
  }

  // Explicit requests still repaint a paused scene after a drag or UI change.
  if (!isRainPaused()) {
    requestDuckFrame();
  }
}

function requestRender(reset = false) {
  if (renderFrame) {
    if (!reset) {
      return;
    }
    window.cancelAnimationFrame(renderFrame);
  }

  renderFrame = window.requestAnimationFrame(() => {
    renderFrame = 0;
    renderDucks(reset);
  });
}

function initializeDuckCanvas() {
  if (!(duckRain instanceof HTMLCanvasElement) || !duckContext) {
    return;
  }

  resizeDuckCanvas();
  duckRain.addEventListener("pointerdown", handleDuckCanvasPointerDown);
  duckRain.addEventListener("pointermove", handleDuckCanvasPointerMove);
  duckRain.addEventListener("pointerup", handleDuckCanvasPointerUp);
  duckRain.addEventListener("pointercancel", handleDuckCanvasPointerUp);
  duckRain.addEventListener("lostpointercapture", (event) => {
    if (!activeDuckDrag) {
      return;
    }

    releaseDuck(event.pointerId);
  });
  requestDuckFrame();
}

function isSpeedKey(key) {
  return key === "speed" || key === "speedVariance";
}

function applyValue(key, rawValue, sourceElement = controls[key].range) {
  const nextValue = normalizeValue(key, rawValue, sourceElement);

  if (state[key] === nextValue) {
    syncControl(key);
    return false;
  }

  if ((key === "size" || key === "sizeVariance") && nextValue < state[key]) qualityLimit = 2;
  state[key] = nextValue;
  syncControl(key);
  return true;
}

function resetToDefaults() {
  Object.keys(defaults).forEach((key) => {
    state[key] = defaults[key];
  });

  syncAllControls();
  selectLight(goldLight, false);
  syncGlowLevelForMode(getModeKey());
  blinkToggle.checked = !reducedMotion.matches;
  syncSpawnToggleDefaults();
  syncCollectionHint();
  duckDepthToggle.checked = true;
  cloudToggle.checked = starToggle.checked = windToggle.checked = true;
  customCloudCount = false;
  for (const range of skyRanges) {
    range.value = range.id === "starCount" && viewportWidth <= 600 ? "27" : range.defaultValue;
    if (range === cloudCount) range.value = defaultCloudCount();
    updateSkyValue(range);
  }
  form.elements.skyStyle.value = "cotton";
  form.elements.wind.value = "soft";
  form.elements.windStyle.value = "auto";
  syncSkyStyle();
  requestRender(true);
}

Object.entries(controls).forEach(([key, { range, number }]) => {
  const motion = MOTION_UPDATE_KEYS.has(key);
  function commit(input) {
    applyValue(key, input.value, input);
    if (motion) refreshExistingDucks(isSpeedKey(key) ? "speed" : "motion");
    else requestRender();
  }

  range.addEventListener("input", () => {
    if (applyValue(key, range.value, range) && !motion) requestRender();
  });
  range.addEventListener("change", () => commit(range));
  number.addEventListener("input", () => {
    // Don't rewrite a partly typed decimal or the first digit of a larger value.
    if (!number.value || !number.validity.valid) return;
    if (applyValue(key, number.value, number) && !motion) requestRender();
  });
  number.addEventListener("change", () => commit(number));
  number.addEventListener("blur", () => {
    number.value = String(state[key]);
  });
});

window.addEventListener("resize", handleViewportResize, { passive: true });
window.addEventListener("focus", syncAttentionTimer);
window.addEventListener("blur", syncAttentionTimer);
window.addEventListener("pageshow", () => {
  handleViewportResize();
  resumeDuckAnimationClocks();
  requestDuckFrame();
  syncAttentionTimer();
});
window.addEventListener("pagehide", () => {
  discardActiveDuckDrag();
  pauseDuckAnimationClocks();
  pauseAttentionTimer();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    discardActiveDuckDrag();
    pauseDuckAnimationClocks();
  } else {
    resumeDuckAnimationClocks();
    // Finish a paused preview that loaded while this tab was hidden.
    requestDuckFrame();
  }

  syncAttentionTimer();
});

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("reset", (event) => {
  event.preventDefault();
  resetToDefaults();
  weather.reset();
  vibrationToggle.checked = vibrationToggle.defaultChecked;
  saveVibrationPreference();
});

syncVibrationAvailability();
touchInput.addEventListener("change", syncVibrationAvailability);
try {
  vibrationToggle.checked = localStorage.getItem(vibrationOffKey) !== "1";
} catch {
  // Keep the default if local storage is unavailable.
}
vibrationToggle.addEventListener("change", saveVibrationPreference);

panelToggle.addEventListener("click", () => {
  const isExpanded = panelToggle.getAttribute("aria-expanded") === "true";
  setPanelExpanded(!isExpanded);
});

document.getElementById("closePanel").addEventListener("click", () => {
  setPanelExpanded(false);
  panelToggle.focus();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || game.open || album.open || attentionPopup.open || guardianEventActive || visionEventActive || fallEventActive) return;
  if (root.classList.contains("ui-hidden")) {
    setUiHidden(false);
  } else if (!glassCard.inert) {
    setPanelExpanded(false);
    panelToggle.focus();
  } else if (!glowDialog?.open) {
    stopSkyEvent();
  }
});
const tabs = document.querySelectorAll(".tabs button");
tabs.forEach((tab) => tab.addEventListener("click", () => {
  tabs.forEach((button) => {
    const selected = button === tab;
    button.setAttribute("aria-pressed", String(selected));
    document.getElementById(button.getAttribute("aria-controls")).hidden = !selected;
  });
  form.scrollTop = 0;
}));

languagePicker.addEventListener("change", () => syncLanguage(languagePicker.value));

// Keep the archive completely off the main page's loading path.
let logoTaps = 0;
let firstLogoTap = 0;
document.getElementById("wordmark").addEventListener("click", () => {
  const now = performance.now();
  if (!logoTaps || now - firstLogoTap > 3000) {
    firstLogoTap = now;
    logoTaps = 0;
  }
  if (++logoTaps === 5) {
    logoTaps = 0;
    window.location.assign("classic/");
  }
});

const skySections = form.querySelectorAll(".sky-heading button");
for (const button of skySections) {
  button.addEventListener("click", () => {
    const opening = button.getAttribute("aria-expanded") !== "true";
    for (const heading of skySections) {
      const expanded = opening && heading === button;
      heading.setAttribute("aria-expanded", String(expanded));
      document.getElementById(heading.getAttribute("aria-controls")).hidden = !expanded;
    }
    button.closest(".sky-group").scrollIntoView({ block: opening ? "start" : "nearest" });
  });
}
for (const range of skyRanges) {
  range.addEventListener("input", () => {
    if (range === cloudCount) customCloudCount = true;
    updateSkyValue(range);
    if (range.id === "windCount") syncWind();
    else if (range.id !== "skyGradient") requestDuckFrame();
  });
}
cloudToggle.addEventListener("change", () => {
  syncCirrus();
  if (!cloudToggle.checked) restoreSkyQuality();
  requestDuckFrame();
});
for (const radio of form.elements.skyStyle) radio.addEventListener("change", syncSkyStyle);
starToggle.addEventListener("change", requestDuckFrame);
windToggle.addEventListener("change", syncWind);
for (const radio of form.elements.wind) radio.addEventListener("change", syncWind);
for (const radio of form.elements.windStyle) radio.addEventListener("change", syncWind);
pauseToggle.addEventListener("click", () => setRainPaused(!root.classList.contains("paused")));
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    blinkToggle.checked = false;
    if (skyEvent?.type === "glass") stopSkyEvent();
  }
  setRainPaused(reducedMotion.matches);
});

attentionPopupClose.addEventListener("click", () => {
  setAttentionPopupOpen(false);
  syncAttentionTimer();
});

uiVisibilityToggle.addEventListener("click", () => {
  setUiHidden(!root.classList.contains("ui-hidden"));
});

nightModeToggle.addEventListener("change", () => {
  setNightMode(nightModeToggle.checked);
  refreshExistingDucks("asset");
});

glowLevelInput.addEventListener("input", () => {
  syncLightStrength();
  refreshExistingDucks("asset");
});

for (const input of swatches) {
  input.parentElement.style.setProperty("--swatch", input.value);
  input.addEventListener("change", () => selectLight(input.value));
  input.addEventListener("click", () => {
    if (input.checked && !getGlowLevel()) selectLight(input.value);
  });
}
lightPicker.addEventListener("click", () => {
  const previous = lightHex;
  const strength = glowLevelInput.value;
  glowDialog = openGlowPicker(lightPicker, selectLight, () => {
    glowLevelInput.value = strength;
    syncLightStrength();
    selectLight(previous, false);
    refreshExistingDucks("asset");
  }, nightModeToggle.checked);
  syncAttentionTimer();
  glowDialog.addEventListener("close", event => {
    if (glowDialog === event.target) glowDialog = null;
    syncAttentionTimer();
  }, { once: true });
});
blinkToggle.addEventListener("change", requestDuckFrame);

duckDepthToggle.addEventListener("change", () => {
  syncDuckDepth();
  requestDuckFrame();
});
specialDucksToggle.addEventListener("change", () => {
  if (!specialDucksToggle.checked) {
    specialDucksOnlyMode = false;
    clearSpecialDucksHoldTrigger();
  }
  syncDuckVisibility();
});

specialDucksToggleRow.addEventListener("pointerdown", (event) => {
  if ((event.pointerType === "mouse" && event.button !== 0) || specialDucksHoldTimeoutId) {
    return;
  }

  captureSecretTogglePointer(event.currentTarget, event.pointerId);
  specialDucksHoldTimeoutId = window.setTimeout(() => {
    specialDucksHoldTimeoutId = 0;
    suppressSpecialDucksToggleClick = true;

    if (!areSpecialDucksEnabled() || !visibleSpecialDucks.length || hasActiveSuperEvent()) {
      suppressSpecialDucksToggleClick = false;
      return;
    }
    specialDucksOnlyMode = !specialDucksOnlyMode;
    syncCollectionHint();
    triggerSecretSpecialDucksVibration();
  }, SUPER_EVENTS_HOLD_TRIGGER_MS);
});

specialDucksToggleRow.addEventListener("pointerup", (event) => {
  clearSpecialDucksHoldTrigger();
  releaseSecretTogglePointer(event.currentTarget, event.pointerId);
});

specialDucksToggleRow.addEventListener("pointercancel", (event) => {
  clearSpecialDucksHoldTrigger();
  releaseSecretTogglePointer(event.currentTarget, event.pointerId);
});

specialDucksToggleRow.addEventListener("lostpointercapture", () => {
  clearSpecialDucksHoldTrigger();
});

specialDucksToggleRow.addEventListener("click", (event) => {
  if (!suppressSpecialDucksToggleClick) {
    return;
  }

  suppressSpecialDucksToggleClick = false;
  event.preventDefault();
  event.stopPropagation();
});

specialDucksToggle.addEventListener("click", (event) => {
  if (!suppressSpecialDucksToggleClick) {
    return;
  }

  suppressSpecialDucksToggleClick = false;
  event.preventDefault();
  event.stopPropagation();
});

superEventsToggle.addEventListener("change", () => {
  if (!superEventsToggle.checked) stopSkyEvent();
});

superEventsToggleRow.addEventListener("pointerdown", (event) => {
  if ((event.pointerType === "mouse" && event.button !== 0) || superEventsHoldTimeoutId) {
    return;
  }

  captureSecretTogglePointer(event.currentTarget, event.pointerId);
  superEventsHoldTimeoutId = window.setTimeout(() => {
    superEventsHoldTimeoutId = 0;
    suppressSuperEventsToggleClick = true;

    if (!startSuperEvent(true)) {
      suppressSuperEventsToggleClick = false;
    }
  }, SUPER_EVENTS_HOLD_TRIGGER_MS);
});

superEventsToggleRow.addEventListener("pointerup", (event) => {
  clearSuperEventsHoldTrigger();
  releaseSecretTogglePointer(event.currentTarget, event.pointerId);
});

superEventsToggleRow.addEventListener("pointercancel", (event) => {
  clearSuperEventsHoldTrigger();
  releaseSecretTogglePointer(event.currentTarget, event.pointerId);
});

superEventsToggleRow.addEventListener("lostpointercapture", () => {
  clearSuperEventsHoldTrigger();
});

superEventsToggleRow.addEventListener("click", (event) => {
  if (!suppressSuperEventsToggleClick) {
    return;
  }

  suppressSuperEventsToggleClick = false;
  event.preventDefault();
  event.stopPropagation();
});

superEventsToggle.addEventListener("click", (event) => {
  if (!suppressSuperEventsToggleClick) {
    return;
  }

  suppressSuperEventsToggleClick = false;
  event.preventDefault();
  event.stopPropagation();
});

window.addEventListener("blur", clearSuperEventsHoldTrigger);
window.addEventListener("blur", clearSpecialDucksHoldTrigger);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    clearSpecialDucksHoldTrigger();
    clearSuperEventsHoldTrigger();
  }
});

if (fallPreview) {
  fallPreview.id = "fallPreview";
  fallPreview.className = "primary";
  fallPreview.dataset.i18n = "previewFall";
  fallPreview.addEventListener("click", () => {
    fallPreview.textContent = t("previewFall");
    startSuperEvent(true, "fall");
  });
  document.body.append(fallPreview);
}
if (previewParams) {
  const openPreview = () => import("./tools/preview-menu.js").then(menu => menu.openPreview());
  // Keep the heading and use native button clicks for touch, mouse and keyboard.
  const title = document.getElementById("panelTitle");
  const titleButton = document.createElement("button");
  titleButton.type = "button";
  titleButton.dataset.i18n = title.dataset.i18n;
  delete title.dataset.i18n;
  title.replaceChildren(titleButton);
  for (const button of [panelToggle, titleButton]) {
    button.setAttribute("aria-description", "Achtmal in vier Sekunden für die lokale Vorschau drücken.");
    button.addEventListener("keydown", event => {
      if (event.repeat && event.key === "Enter") event.preventDefault();
    });
  }

  let previousTarget = null, taps = [];
  document.addEventListener("click", event => {
    const target = event.target.closest("#panelToggle, #panelTitle");
    if (target !== previousTarget) taps = [];
    previousTarget = target;
    if (!target) return;
    const now = performance.now();
    taps = taps.filter(time => now - time <= 4000);
    taps.push(now);
    if (taps.length === 8) {
      taps = [];
      openPreview();
    }
  }, true);
}
const weatherMotion = createWeatherMotion();
const weather = createWeather();
syncLanguage(language);
setRainPaused(reducedMotion.matches);
initializeThemeColorSync();
initializeDuckCanvas();
syncResponsiveControlLimits();
setVisionEventVisible(false);
setGuardianEventVisible(false);
setUiHidden(false);
setNightMode(glowTrial === "browser" || glowTrial === "file");
setPanelExpanded(false);
resetToDefaults();
weather.restore();
syncAttentionTimer();
