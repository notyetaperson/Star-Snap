import { PLANETS, WEAPON_CATEGORIES, STARSHIP, isBlackHoleWeaponFile } from "./assets.js";
import { CREATIVE_BIOMES, CREATIVE_PLANET_FILE, normalizeCreativeConfig } from "./creative-planet.js";
import { createBgmPlayer } from "./bgm.js";
import { DestructionGame } from "./game.js";

const bgm = createBgmPlayer();

const startScreen = document.getElementById("start-screen");
const planetGrid = document.getElementById("planet-grid");
const playBtn = document.getElementById("play-btn");
const hud = document.getElementById("hud");
const canvas = document.getElementById("c");
const hudPlanet = document.getElementById("hud-planet");
const hudHint = document.getElementById("hud-hint");
const weaponTabs = document.getElementById("weapon-tabs");
const weaponList = document.getElementById("weapon-list");
const btnMenu = document.getElementById("btn-menu");
const toast = document.getElementById("toast");
const pauseMenu = document.getElementById("pause-menu");
const pauseResume = document.getElementById("pause-resume");
const pauseQuit = document.getElementById("pause-quit");
const touchFlightPad = document.getElementById("touch-flight-pad");
const touchOrbitPad = document.getElementById("touch-orbit-pad");
const touchOrbitFire = document.getElementById("touch-orbit-fire");
const touchOrbitZoomIn = document.getElementById("touch-orbit-zoom-in");
const touchOrbitZoomOut = document.getElementById("touch-orbit-zoom-out");
const creativePanel = document.getElementById("creative-panel");
const creativeBiomesHost = document.getElementById("creative-biomes");
const forgePlanetBtn = document.getElementById("forge-planet-btn");

const coarsePointerMq = window.matchMedia("(pointer: coarse)");

function isCoarsePointer() {
  return coarsePointerMq.matches;
}

/** @type {string | null} */
let selectedPlanetFile = null;
/** @type {{ file: string, damage: number } | null} */
let selectedWeapon = null;

/** @type {DestructionGame | null} */
let game = null;
let lastTs = 0;
let raf = 0;
/** Pending `setTimeout` when auto-returning to the menu after the planet is destroyed */
let returnToMenuAfterDestroyT = 0;

function cancelReturnToMenuAfterDestroy() {
  if (returnToMenuAfterDestroyT) {
    clearTimeout(returnToMenuAfterDestroyT);
    returnToMenuAfterDestroyT = 0;
  }
}

let starshipHullId = "sleek";
/** @type {Set<string>} */
const starshipAccIds = new Set(["thruster"]);

/** Matches game.js ship laser fallback (hold-to-charge nose bolt). */
const SHIP_NOSE_LASER = { file: "Weapons/Lasers/Laser_bullet (1).glb", damage: 8 };

const _a0 = WEAPON_CATEGORIES.arsenal.weapons[0];
/** Charged primary fired from the nose; arsenal procedurals use the same patterns as orbit mode. */
let starshipPrimaryWeapon = { file: _a0.file, damage: _a0.damage };

function getStarshipLoadout() {
  const hull = STARSHIP.hulls.find((h) => h.id === starshipHullId) ?? STARSHIP.hulls[0];
  const accs = STARSHIP.accessories.filter((a) => starshipAccIds.has(a.id));
  let ram = hull.damage;
  for (const id of starshipAccIds) {
    const a = STARSHIP.accessories.find((x) => x.id === id);
    if (a) ram += a.damage;
  }
  return {
    hullFile: hull.file,
    accessoryMounts: accs.map((a) => ({
      mountFile: a.file,
      weaponFile: a.weaponFile,
      damage: a.damage,
    })),
    ramDamage: ram,
    primaryWeapon: starshipPrimaryWeapon,
  };
}

function updateHudHint() {
  const cat = WEAPON_CATEGORIES[activeCategory];
  if (!hudHint) return;
  const coarse = isCoarsePointer();
  if (cat.flight === true) {
    hudHint.textContent = coarse
      ? "Hold on view to charge, release to fire • drag to steer • WASD pad + 15× • Menu = pause • ram the planet"
      : "Hold to charge primary + accessories, release to fire • WASD • Shift = 15× hyperspeed • Esc / Pause = pause • Ram the planet";
  } else if (activeCategory === "arsenal") {
    hudHint.textContent = coarse
      ? "Drag to orbit • tap the planet to fire • Menu = pause — procedural multi-shot, ricochets, swirls…"
      : "Click view to lock pointer — mouse looks — center click fires — Esc / Pause = pause — procedural multi-shot, ricochets, swirls…";
  } else {
    hudHint.textContent = coarse
      ? "Drag to orbit • tap the planet to fire • Menu = pause — planet shots; black hole stays fixed and pulls the world"
      : "Click view to lock pointer — mouse looks — center click fires — Esc / Pause = pause — planet shots; black hole stays fixed and pulls the world";
  }
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2200);
}

function bumpCreativeSeed() {
  const el = document.getElementById("creative-seed");
  if (el) el.value = String((Math.random() * 1e9) | 0);
}

function syncCreativeRangeOutputs() {
  const sz = document.getElementById("creative-size");
  const szOut = document.getElementById("creative-size-out");
  const mn = document.getElementById("creative-moons");
  const mnOut = document.getElementById("creative-moons-out");
  if (sz && szOut) {
    const v = (Number(sz.value) || 100) / 100;
    szOut.textContent = `${v.toFixed(2)}×`;
  }
  if (mn && mnOut) mnOut.textContent = String(Number(mn.value) || 0);

  const detail = document.getElementById("creative-detail");
  const detailOut = document.getElementById("creative-detail-out");
  if (detail && detailOut) detailOut.textContent = ((Number(detail.value) || 100) / 100).toFixed(2);

  const warp = document.getElementById("creative-warp");
  const warpOut = document.getElementById("creative-warp-out");
  if (warp && warpOut) warpOut.textContent = `${Number(warp.value) || 0}%`;

  const sharp = document.getElementById("creative-sharp");
  const sharpOut = document.getElementById("creative-sharp-out");
  if (sharp && sharpOut) sharpOut.textContent = ((Number(sharp.value) || 105) / 100).toFixed(2);

  const polar = document.getElementById("creative-polar");
  const polarOut = document.getElementById("creative-polar-out");
  if (polar && polarOut) polarOut.textContent = `${Number(polar.value) || 0}%`;

  const rough = document.getElementById("creative-rough");
  const roughOut = document.getElementById("creative-rough-out");
  if (rough && roughOut) roughOut.textContent = ((Number(rough.value) || 88) / 100).toFixed(2);

  const metal = document.getElementById("creative-metal");
  const metalOut = document.getElementById("creative-metal-out");
  if (metal && metalOut) metalOut.textContent = ((Number(metal.value) || 12) / 100).toFixed(2);

  const env = document.getElementById("creative-env");
  const envOut = document.getElementById("creative-env-out");
  if (env && envOut) envOut.textContent = ((Number(env.value) || 65) / 100).toFixed(2);

  const ms = document.getElementById("creative-moon-size");
  const msOut = document.getElementById("creative-moon-size-out");
  if (ms && msOut) msOut.textContent = `${((Number(ms.value) || 100) / 100).toFixed(2)}×`;

  const md = document.getElementById("creative-moon-dist");
  const mdOut = document.getElementById("creative-moon-dist-out");
  if (md && mdOut) mdOut.textContent = `${((Number(md.value) || 100) / 100).toFixed(2)}×`;

  const msp = document.getElementById("creative-moon-speed");
  const mspOut = document.getElementById("creative-moon-speed-out");
  if (msp && mspOut) mspOut.textContent = `${((Number(msp.value) || 100) / 100).toFixed(2)}×`;
}

function buildCreativeBiomeRows() {
  if (!creativeBiomesHost) return;
  creativeBiomesHost.innerHTML = "";
  const defaults = new Set(["grass", "mountains", "ocean"]);
  for (const b of CREATIVE_BIOMES) {
    const row = document.createElement("div");
    row.className = "creative-biome";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.dataset.biome = b.id;
    cb.checked = defaults.has(b.id);
    const span = document.createElement("span");
    span.className = "creative-biome__name";
    span.textContent = b.label;
    const range = document.createElement("input");
    range.type = "range";
    range.min = "1";
    range.max = "100";
    range.value = String(defaults.has(b.id) ? 55 : 40);
    row.append(cb, span, range);
    creativeBiomesHost.appendChild(row);
  }
}

function readCreativeConfigFromForm() {
  const layers = [];
  for (const row of document.querySelectorAll("#creative-biomes .creative-biome")) {
    const cb = row.querySelector("input[type=checkbox]");
    const w = row.querySelector("input[type=range]");
    if (!cb?.checked) continue;
    const weight = Number(w?.value);
    if (!weight || weight <= 0) continue;
    const biomeId = cb.dataset.biome;
    if (biomeId) layers.push({ biomeId, weight });
  }
  const seedEl = document.getElementById("creative-seed");
  const seedTrim = seedEl?.value != null ? String(seedEl.value).trim() : "";
  const seedRaw = seedTrim !== "" ? Number(seedEl.value) : NaN;
  return normalizeCreativeConfig({
    name: document.getElementById("creative-name")?.value ?? "",
    sizeScale: (Number(document.getElementById("creative-size")?.value) || 100) / 100,
    moonCount: Number(document.getElementById("creative-moons")?.value) || 0,
    layers,
    seed: Number.isFinite(seedRaw) ? seedRaw : undefined,
    terrainDetail: (Number(document.getElementById("creative-detail")?.value) || 100) / 100,
    surfaceWarp: (Number(document.getElementById("creative-warp")?.value) || 38) / 100,
    colorSharpness: (Number(document.getElementById("creative-sharp")?.value) || 105) / 100,
    polarIce: (Number(document.getElementById("creative-polar")?.value) || 0) / 100,
    surfaceRoughness: (Number(document.getElementById("creative-rough")?.value) || 88) / 100,
    surfaceMetalness: (Number(document.getElementById("creative-metal")?.value) || 12) / 100,
    envMapIntensity: (Number(document.getElementById("creative-env")?.value) || 65) / 100,
    moonSize: (Number(document.getElementById("creative-moon-size")?.value) || 100) / 100,
    moonDistance: (Number(document.getElementById("creative-moon-dist")?.value) || 100) / 100,
    moonSpeed: (Number(document.getElementById("creative-moon-speed")?.value) || 100) / 100,
  });
}

/**
 * Orbit mode: mouse wheel / trackpad scrolls the horizontal weapon strip and category tabs.
 * Flight loadout uses the same list with vertical overflow — native wheel scrolling is preserved.
 */
function wireWeaponDockWheel() {
  if (!weaponList && !weaponTabs) return;
  const onWheel = (el) => {
    el.addEventListener(
      "wheel",
      (e) => {
        if (el === weaponList && el.classList.contains("weapon-list--loadout")) return;
        if (el.scrollWidth <= el.clientWidth + 1) return;
        e.preventDefault();
        el.scrollLeft += e.deltaY + e.deltaX;
      },
      { passive: false },
    );
  };
  if (weaponList) onWheel(weaponList);
  if (weaponTabs) onWheel(weaponTabs);
}

function wireCreativePanel() {
  buildCreativeBiomeRows();
  syncCreativeRangeOutputs();
  const creativeRanges = [
    "creative-size",
    "creative-moons",
    "creative-detail",
    "creative-warp",
    "creative-sharp",
    "creative-polar",
    "creative-rough",
    "creative-metal",
    "creative-env",
    "creative-moon-size",
    "creative-moon-dist",
    "creative-moon-speed",
  ];
  for (const id of creativeRanges) {
    document.getElementById(id)?.addEventListener("input", syncCreativeRangeOutputs);
  }
  document.getElementById("creative-shuffle")?.addEventListener("click", () => {
    bumpCreativeSeed();
    showToast("New surface seed");
  });
}

function deselectForgePlanetBtn() {
  forgePlanetBtn?.classList.remove("forge-planet-btn--active");
}

function selectCreativePlanetMode() {
  planetGrid.querySelectorAll(".planet-card").forEach((c) => c.classList.remove("selected"));
  forgePlanetBtn?.classList.add("forge-planet-btn--active");
  selectedPlanetFile = CREATIVE_PLANET_FILE;
  playBtn.disabled = false;
  bumpCreativeSeed();
  creativePanel?.classList.remove("hidden");
}

function wireForgePlanetButton() {
  forgePlanetBtn?.addEventListener("click", () => selectCreativePlanetMode());
}

function buildPlanetMenu() {
  planetGrid.innerHTML = "";
  for (const p of PLANETS) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "planet-card";
    el.textContent = p.name;
    el.dataset.file = p.file;
    el.addEventListener("click", () => {
      planetGrid.querySelectorAll(".planet-card").forEach((c) => c.classList.remove("selected"));
      el.classList.add("selected");
      selectedPlanetFile = p.file;
      playBtn.disabled = false;
      deselectForgePlanetBtn();
      creativePanel?.classList.add("hidden");
    });
    planetGrid.appendChild(el);
  }

  const earth = PLANETS.find((p) => p.id === "earth");
  if (earth) {
    selectedPlanetFile = earth.file;
    playBtn.disabled = false;
    deselectForgePlanetBtn();
    creativePanel?.classList.add("hidden");
    for (const c of planetGrid.querySelectorAll(".planet-card")) {
      if (c.dataset.file === earth.file) c.classList.add("selected");
    }
  }
}

const categoryKeys = Object.keys(WEAPON_CATEGORIES);
let activeCategory = categoryKeys[0];

async function syncFlightFromTab() {
  if (!game) return;
  const cat = WEAPON_CATEGORIES[activeCategory];
  if (cat.flight === true) {
    await game.setFlightMode(true, getStarshipLoadout());
  } else {
    await game.setFlightMode(false, null);
  }
  updateHudHint();
}

function renderWeaponTabs() {
  weaponTabs.innerHTML = "";
  for (const key of categoryKeys) {
    const cat = WEAPON_CATEGORIES[key];
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = cat.label;
    b.className = key === activeCategory ? "active" : "";
    b.addEventListener("click", () => {
      activeCategory = key;
      const next = WEAPON_CATEGORIES[key];
      if (next.flight !== true && next.weapons.length > 0) {
        const match = selectedWeapon && next.weapons.some((w) => w.file === selectedWeapon.file);
        if (!match) {
          const w0 = next.weapons[0];
          selectedWeapon = { file: w0.file, damage: w0.damage };
        }
      }
      renderWeaponTabs();
      renderWeaponList();
      void syncFlightFromTab();
    });
    weaponTabs.appendChild(b);
  }
}

function renderStarshipLoadout() {
  weaponList.innerHTML = "";
  const loadout = getStarshipLoadout();

  const sub = (label) => {
    const h = document.createElement("div");
    h.className = "loadout-subhead";
    h.textContent = label;
    weaponList.appendChild(h);
  };

  sub("Hull");
  for (const h of STARSHIP.hulls) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "weapon-item";
    if (h.id === starshipHullId) btn.classList.add("selected");
    const label = document.createElement("span");
    label.textContent = h.name;
    const dmg = document.createElement("span");
    dmg.className = "dmg";
    dmg.textContent = `${h.damage} hull`;
    btn.appendChild(label);
    btn.appendChild(dmg);
    btn.addEventListener("click", async () => {
      starshipHullId = h.id;
      renderStarshipLoadout();
      showToast(`${h.name} hull`);
      if (game?.isFlightMode()) await game.setFlightMode(true, getStarshipLoadout());
    });
    weaponList.appendChild(btn);
  }

  sub("Primary weapon");
  const primaryChoices = [
    { name: "Standard laser", file: SHIP_NOSE_LASER.file, damage: SHIP_NOSE_LASER.damage },
    ...WEAPON_CATEGORIES.arsenal.weapons.map((w) => ({ name: w.name, file: w.file, damage: w.damage })),
  ];
  for (const w of primaryChoices) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "weapon-item";
    if (starshipPrimaryWeapon.file === w.file && starshipPrimaryWeapon.damage === w.damage) {
      btn.classList.add("selected");
    }
    const label = document.createElement("span");
    label.textContent = w.name;
    const dmg = document.createElement("span");
    dmg.className = "dmg";
    dmg.textContent = `${w.damage} dmg`;
    btn.appendChild(label);
    btn.appendChild(dmg);
    btn.addEventListener("click", async () => {
      starshipPrimaryWeapon = { file: w.file, damage: w.damage };
      renderStarshipLoadout();
      showToast(`${w.name} — primary`);
      if (game?.isFlightMode()) await game.setFlightMode(true, getStarshipLoadout());
    });
    weaponList.appendChild(btn);
  }

  sub("Accessories (toggle)");
  for (const a of STARSHIP.accessories) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "weapon-item loadout-toggle";
    const on = starshipAccIds.has(a.id);
    if (on) btn.classList.add("selected");
    const label = document.createElement("span");
    label.textContent = a.name;
    const dmg = document.createElement("span");
    dmg.className = "dmg";
    const shotLabel = a.weaponFile.replace(/^.*\//, "").replace(/\.glb$/i, "");
    dmg.textContent = `+${a.damage} · ${shotLabel}`;
    btn.appendChild(label);
    btn.appendChild(dmg);
    btn.addEventListener("click", async () => {
      if (starshipAccIds.has(a.id)) starshipAccIds.delete(a.id);
      else starshipAccIds.add(a.id);
      renderStarshipLoadout();
      showToast(
        starshipAccIds.has(a.id) ? `${a.name} mounted (${shotLabel})` : `${a.name} removed`,
      );
      if (game?.isFlightMode()) await game.setFlightMode(true, getStarshipLoadout());
    });
    weaponList.appendChild(btn);
  }

  const foot = document.createElement("p");
  foot.className = "loadout-ram";
  foot.textContent = `Ram damage (hull + rig): ${loadout.ramDamage}`;
  weaponList.appendChild(foot);
}

function renderWeaponList() {
  weaponList.innerHTML = "";
  weaponList.classList.remove("weapon-list--loadout");
  const cat = WEAPON_CATEGORIES[activeCategory];
  if (cat.flight === true) {
    weaponList.classList.add("weapon-list--loadout");
    renderStarshipLoadout();
    updateHudHint();
    return;
  }
  const first = cat.weapons[0];
  if (!selectedWeapon && first) {
    selectedWeapon = { file: first.file, damage: first.damage };
  }
  for (const w of cat.weapons) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "weapon-item";
    if (selectedWeapon && selectedWeapon.file === w.file) btn.classList.add("selected");
    const label = document.createElement("span");
    label.textContent = w.name;
    const dmg = document.createElement("span");
    dmg.className = "dmg";
    dmg.textContent = `${w.damage} dmg`;
    btn.appendChild(label);
    btn.appendChild(dmg);
    btn.addEventListener("click", () => {
      selectedWeapon = { file: w.file, damage: w.damage };
      renderWeaponList();
      showToast(`${w.name} armed`);
    });
    weaponList.appendChild(btn);
  }
  updateHudHint();
}

function updateTouchFlightPad() {
  if (!touchFlightPad) return;
  const show =
    !!game &&
    !hud.classList.contains("hidden") &&
    pauseMenu.classList.contains("hidden") &&
    game.isFlightMode() &&
    isCoarsePointer();
  touchFlightPad.classList.toggle("hidden", !show);
  touchFlightPad.setAttribute("aria-hidden", show ? "false" : "true");
}

function updateTouchOrbitPad() {
  if (!touchOrbitPad) return;
  const show =
    !!game &&
    !hud.classList.contains("hidden") &&
    pauseMenu.classList.contains("hidden") &&
    !game.isFlightMode() &&
    isCoarsePointer();
  touchOrbitPad.classList.toggle("hidden", !show);
  touchOrbitPad.setAttribute("aria-hidden", show ? "false" : "true");
}

function loop(ts) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
  lastTs = ts;
  if (game) game.update(dt);
  updateTouchFlightPad();
}

function hidePauseMenu() {
  pauseMenu.classList.add("hidden");
  pauseMenu.setAttribute("aria-hidden", "true");
  if (game) {
    game.setPaused(false);
    void bgm.resumePlayback()?.catch(() => {});
  }
}

function showPauseMenu() {
  if (!game || hud.classList.contains("hidden")) return;
  pauseMenu.classList.remove("hidden");
  pauseMenu.setAttribute("aria-hidden", "false");
  game.setPaused(true);
  bgm.pausePlayback();
}

function togglePauseMenu() {
  if (!game || hud.classList.contains("hidden")) return;
  if (pauseMenu.classList.contains("hidden")) showPauseMenu();
  else hidePauseMenu();
}

async function startGame() {
  if (!selectedPlanetFile) return;
  cancelReturnToMenuAfterDestroy();
  hidePauseMenu();
  startScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  document.body.classList.add("ingame");

  if (game) game.dispose();
  game = new DestructionGame(canvas, {
    onHealthChange: () => {},
    onDestroyed: () => {
      cancelReturnToMenuAfterDestroy();
      returnToMenuAfterDestroyT = window.setTimeout(() => {
        returnToMenuAfterDestroyT = 0;
        goMenu();
      }, 5000);
    },
  });

  await game.loadSkybox();
  try {
    if (selectedPlanetFile === CREATIVE_PLANET_FILE) {
      const creative = readCreativeConfigFromForm();
      await game.loadPlanet(selectedPlanetFile, { creative });
      hudPlanet.textContent = creative.name;
    } else {
      await game.loadPlanet(selectedPlanetFile);
      const planetMeta = PLANETS.find((p) => p.file === selectedPlanetFile);
      hudPlanet.textContent = planetMeta ? planetMeta.name : "Planet";
    }
  } catch (e) {
    console.error(e);
    showToast("Failed to load planet model");
  }

  await syncFlightFromTab();

  lastTs = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);

  void bgm.startSession().catch(() => {});
}

function goMenu() {
  cancelReturnToMenuAfterDestroy();
  pauseMenu.classList.add("hidden");
  pauseMenu.setAttribute("aria-hidden", "true");
  bgm.stopSession();
  cancelAnimationFrame(raf);
  if (game) {
    game.dispose();
    game = null;
  }
  document.body.classList.remove("ingame");
  hud.classList.add("hidden");
  startScreen.classList.remove("hidden");
  creativePanel?.classList.add("hidden");
  deselectForgePlanetBtn();
}

playBtn.addEventListener("click", () => startGame());
btnMenu.addEventListener("click", () => showPauseMenu());
pauseResume.addEventListener("click", () => hidePauseMenu());
pauseQuit.addEventListener("click", () => goMenu());
pauseMenu.addEventListener("click", (e) => {
  if (e.target === pauseMenu) hidePauseMenu();
});

window.addEventListener("keydown", (e) => {
  const pauseKey = e.code === "Pause" || e.key === "Pause";
  if (e.key !== "Escape" && !pauseKey) return;
  if (!game || hud.classList.contains("hidden")) return;
  e.preventDefault();
  togglePauseMenu();
});

window.addEventListener("orbitpointerdown", (e) => {
  if (!game || !e.detail || game.isFlightMode()) return;
  const { clientX, clientY } = e.detail;
  if (!selectedWeapon) return;
  if (isBlackHoleWeaponFile(selectedWeapon.file)) {
    void game.spawnBlackHole(clientX, clientY, selectedWeapon.file, selectedWeapon.damage);
    return;
  }
  void game.spawnProjectile(clientX, clientY, selectedWeapon.file, selectedWeapon.damage);
});

function wireTouchOrbitPad() {
  if (!touchOrbitPad || touchOrbitPad.dataset.wired) return;
  touchOrbitPad.dataset.wired = "1";
  const fireAtCenter = (ev) => {
    ev.preventDefault();
    if (!game || game.isFlightMode()) return;
    const rect = canvas.getBoundingClientRect();
    window.dispatchEvent(
      new CustomEvent("orbitpointerdown", {
        detail: {
          clientX: rect.left + rect.width * 0.5,
          clientY: rect.top + rect.height * 0.5,
          pointerId: -1,
        },
      }),
    );
  };
  touchOrbitFire?.addEventListener("pointerdown", fireAtCenter);
  touchOrbitZoomIn?.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    game?.orbitZoomStep(1);
  });
  touchOrbitZoomOut?.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    game?.orbitZoomStep(-1);
  });
}

function wireTouchFlightPad() {
  if (!touchFlightPad || touchFlightPad.dataset.wired) return;
  touchFlightPad.dataset.wired = "1";
  const synth = (type, code) => {
    const key =
      code === "ShiftLeft"
        ? "Shift"
        : code === "KeyW"
          ? "w"
          : code === "KeyA"
            ? "a"
            : code === "KeyS"
              ? "s"
              : code === "KeyD"
                ? "d"
                : "Unidentified";
    window.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true }));
  };
  for (const btn of touchFlightPad.querySelectorAll("[data-code]")) {
    const code = btn.getAttribute("data-code");
    if (!code) continue;
    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      synth("keydown", code);
    });
    btn.addEventListener("pointerup", (ev) => {
      ev.preventDefault();
      synth("keyup", code);
    });
    btn.addEventListener("pointercancel", () => synth("keyup", code));
    btn.addEventListener("pointerleave", (ev) => {
      if (ev.buttons === 0) synth("keyup", code);
    });
  }
}

coarsePointerMq.addEventListener("change", () => {
  updateHudHint();
  updateTouchFlightPad();
  updateTouchOrbitPad();
});

wireTouchFlightPad();
wireTouchOrbitPad();
wireWeaponDockWheel();
wireCreativePanel();
wireForgePlanetButton();
buildPlanetMenu();
renderWeaponTabs();
renderWeaponList();
updateHudHint();
