import * as THREE from "three";

/** Virtual asset path — never passed to GLTF loader. */
export const CREATIVE_PLANET_FILE = "__creative/planet";

/**
 * Preset surface layers (colors + noise character).
 * Optional `moonGlow` tints orbiting moons with emissive light.
 * @type {{ id: string, label: string, color: string, accent: string, noise: number, moonGlow?: { color: string, min: number, max: number } }[]}
 */
export const CREATIVE_BIOMES = [
  { id: "grass", label: "Grass", color: "#2a6b32", accent: "#7ec56a", noise: 2.1 },
  { id: "meadow", label: "Meadow", color: "#3d7a40", accent: "#c8f090", noise: 2.0 },
  { id: "moss", label: "Moss", color: "#1e4a28", accent: "#5cb85c", noise: 2.4 },
  { id: "fern_forest", label: "Fern forest", color: "#0f3d24", accent: "#4a9d6f", noise: 2.5 },
  { id: "autumn", label: "Autumn woods", color: "#5c3d1e", accent: "#e8a038", noise: 2.2 },
  { id: "jungle", label: "Jungle", color: "#0d2818", accent: "#2d8a54", noise: 2.6 },
  { id: "bamboo", label: "Bamboo grove", color: "#2d4a1e", accent: "#a8c878", noise: 2.1 },
  { id: "taiga", label: "Taiga", color: "#1e3a2e", accent: "#6a9888", noise: 2.7 },
  { id: "peat_bog", label: "Peat bog", color: "#1a2e1a", accent: "#4a6b3a", noise: 2.8 },
  { id: "marsh", label: "Marsh", color: "#2a3d2a", accent: "#6a9070", noise: 2.5 },
  { id: "mangrove", label: "Mangrove mud", color: "#3a3020", accent: "#5a7860", noise: 2.3 },
  { id: "kelp", label: "Kelp forest", color: "#0a2a22", accent: "#3a8a72", noise: 1.9 },
  { id: "prairie", label: "Prairie", color: "#6a8238", accent: "#d4d890", noise: 1.8 },
  { id: "savanna", label: "Savanna", color: "#8a7238", accent: "#f0d878", noise: 1.7 },
  { id: "thorn_scrub", label: "Thorn scrub", color: "#4a3a28", accent: "#a89860", noise: 2.0 },
  { id: "desert", label: "Desert", color: "#c4a35a", accent: "#f0e2b8", noise: 1.7 },
  { id: "dunes", label: "Dunes", color: "#c9a86c", accent: "#fff5dc", noise: 1.5 },
  { id: "salt_flats", label: "Salt flats", color: "#d8dce8", accent: "#ffffff", noise: 1.4 },
  { id: "badlands", label: "Badlands", color: "#8a5840", accent: "#d8a878", noise: 2.4 },
  { id: "canyon", label: "Canyon", color: "#6a4030", accent: "#c89070", noise: 3.0 },
  { id: "sandstone", label: "Sandstone", color: "#b89068", accent: "#f5e0c8", noise: 2.2 },
  { id: "clay", label: "Clay hills", color: "#9a6860", accent: "#d8b0a8", noise: 2.1 },
  { id: "mudstone", label: "Mudstone", color: "#4a4038", accent: "#8a7868", noise: 2.6 },
  { id: "shale", label: "Shale", color: "#3a3a42", accent: "#787888", noise: 3.1 },
  { id: "mountains", label: "Mountains", color: "#5a5a68", accent: "#b8b8c8", noise: 3.6 },
  { id: "granite", label: "Granite peaks", color: "#5a5a62", accent: "#d0d0d8", noise: 3.5 },
  { id: "basalt", label: "Basalt", color: "#2a2a32", accent: "#686878", noise: 3.4 },
  { id: "obsidian", label: "Obsidian", color: "#0c0c14", accent: "#3a2a4a", noise: 3.2 },
  { id: "volcanic_glass", label: "Volcanic glass", color: "#1a1a22", accent: "#4a5068", noise: 3.0 },
  { id: "chalk", label: "Chalk cliffs", color: "#e8e4d8", accent: "#ffffff", noise: 2.0 },
  { id: "snow", label: "Snow", color: "#dce8f8", accent: "#ffffff", noise: 2.9 },
  { id: "polar_ice", label: "Polar ice", color: "#c8e8f8", accent: "#f8fcff", noise: 2.4 },
  { id: "hoarfrost", label: "Hoarfrost", color: "#e0ecf8", accent: "#ffffff", noise: 2.8 },
  { id: "ammonia_ice", label: "Ammonia ice", color: "#c8d8e8", accent: "#e8f0ff", noise: 2.2 },
  { id: "comet_ice", label: "Comet ice", color: "#a8c0d8", accent: "#e8f4ff", noise: 2.6 },
  { id: "ocean", label: "Ocean", color: "#082a48", accent: "#1e8cba", noise: 1.6 },
  { id: "deep_sea", label: "Deep sea", color: "#041830", accent: "#0a5088", noise: 1.5 },
  { id: "coral", label: "Coral shoal", color: "#0a3838", accent: "#48c8b0", noise: 2.0 },
  { id: "trench", label: "Abyss trench", color: "#020814", accent: "#102848", noise: 1.8 },
  { id: "sulphur_sea", label: "Sulphur sea", color: "#3a3818", accent: "#c8b030", noise: 2.3 },
  { id: "rust", label: "Rust wastes", color: "#5a3020", accent: "#b86848", noise: 2.5 },
  { id: "iron_oxide", label: "Iron crust", color: "#4a2820", accent: "#986050", noise: 2.7 },
  { id: "copper_patina", label: "Copper patina", color: "#2a4840", accent: "#58a898", noise: 2.4 },
  { id: "cobalt_crust", label: "Cobalt crust", color: "#1e2a48", accent: "#5078c8", noise: 2.6 },
  { id: "nickel_gleam", label: "Nickel gleam", color: "#3a4048", accent: "#a8b0c0", noise: 3.0 },
  { id: "gold_dust", label: "Gold dust", color: "#4a3c18", accent: "#e8c860", noise: 2.1 },
  { id: "mercury", label: "Mercury flats", color: "#6a6a70", accent: "#c0c0c8", noise: 2.8 },
  { id: "graphite", label: "Graphite", color: "#2a2a2a", accent: "#686868", noise: 3.3 },
  { id: "diamond_dust", label: "Diamond dust", color: "#d8e8f8", accent: "#ffffff", noise: 3.2 },
  { id: "emerald_vein", label: "Emerald vein", color: "#0a2818", accent: "#38c878", noise: 2.9 },
  { id: "ruby_regolith", label: "Ruby regolith", color: "#3a1018", accent: "#d04058", noise: 2.7 },
  { id: "sapphire_deep", label: "Sapphire deep", color: "#0a1838", accent: "#4070d8", noise: 2.5 },
  { id: "amethyst", label: "Amethyst cave", color: "#2a1838", accent: "#a878d8", noise: 2.6 },
  { id: "opal", label: "Opal fields", color: "#2a3048", accent: "#88c0e8", noise: 2.8 },
  { id: "pearl_sand", label: "Pearl sand", color: "#d8dce8", accent: "#f8f4ff", noise: 1.9 },
  { id: "crystal", label: "Crystal", color: "#4a7a8a", accent: "#c8f4ff", noise: 2.7, moonGlow: { color: "#a8e8ff", min: 0.08, max: 0.22 } },
  { id: "salt_crystal", label: "Salt crystal", color: "#e8ecf0", accent: "#ffffff", noise: 2.4 },
  { id: "lava", label: "Lava", color: "#2a1010", accent: "#ff5200", noise: 2.3, moonGlow: { color: "#ff3300", min: 0.35, max: 0.78 } },
  { id: "magma_sea", label: "Magma sea", color: "#1a0808", accent: "#ff6a20", noise: 2.2, moonGlow: { color: "#ff4400", min: 0.4, max: 0.82 } },
  { id: "ember_ash", label: "Ember ash", color: "#1a1410", accent: "#ff8040", noise: 2.5, moonGlow: { color: "#ff6020", min: 0.18, max: 0.42 } },
  { id: "acid", label: "Acid lake", color: "#1a3a10", accent: "#88ff40", noise: 2.0, moonGlow: { color: "#66ff22", min: 0.1, max: 0.28 } },
  { id: "toxic", label: "Toxic", color: "#1a4a22", accent: "#7aff3a", noise: 2.5, moonGlow: { color: "#55ff44", min: 0.12, max: 0.28 } },
  { id: "alkali", label: "Alkali pan", color: "#e8e8d0", accent: "#ffffa8", noise: 1.8 },
  { id: "bleach_flats", label: "Bleach flats", color: "#e8f0e8", accent: "#ffffff", noise: 1.6 },
  { id: "singed", label: "Singed moss", color: "#2a2018", accent: "#786040", noise: 2.6 },
  { id: "charcoal", label: "Charcoal burn", color: "#181818", accent: "#484848", noise: 3.0 },
  { id: "petrified", label: "Petrified wood", color: "#3a3028", accent: "#8a7060", noise: 2.9 },
  { id: "mushroom", label: "Fungal forest", color: "#2a1e28", accent: "#c878a8", noise: 2.4 },
  { id: "amber", label: "Amber resin", color: "#4a3010", accent: "#f0a018", noise: 2.1, moonGlow: { color: "#ff9018", min: 0.06, max: 0.18 } },
  { id: "blood_sand", label: "Blood sand", color: "#4a1818", accent: "#c04040", noise: 2.3 },
  { id: "titan_haze", label: "Titan haze", color: "#3a3020", accent: "#a89058", noise: 1.9 },
  { id: "europa", label: "Ice fractures", color: "#a8c0d0", accent: "#e8f4ff", noise: 2.5 },
  { id: "io", label: "Sulfur plains", color: "#6a5820", accent: "#d8c040", noise: 2.4 },
  { id: "enceladus", label: "Enceladus ice", color: "#d0e0e8", accent: "#ffffff", noise: 2.3 },
  { id: "aurora_ice", label: "Aurora ice", color: "#102030", accent: "#40ffa8", noise: 2.2, moonGlow: { color: "#40ffc8", min: 0.12, max: 0.35 } },
  { id: "plasma", label: "Plasma storm", color: "#0a1028", accent: "#88a8ff", noise: 2.6, moonGlow: { color: "#6690ff", min: 0.22, max: 0.55 } },
  { id: "neon_slime", label: "Neon slime", color: "#1a0a28", accent: "#ff00cc", noise: 2.7, moonGlow: { color: "#ff00aa", min: 0.25, max: 0.58 } },
  { id: "biolume", label: "Biolume bay", color: "#0a1820", accent: "#40d8a8", noise: 2.1, moonGlow: { color: "#30f0b0", min: 0.2, max: 0.48 } },
  { id: "reactor", label: "Reactor slag", color: "#101820", accent: "#00f0ff", noise: 3.0, moonGlow: { color: "#00e8ff", min: 0.28, max: 0.62 } },
  { id: "void_rock", label: "Void rock", color: "#080810", accent: "#403060", noise: 3.2, moonGlow: { color: "#6040a0", min: 0.08, max: 0.22 } },
  { id: "star_ash", label: "Star ash", color: "#181420", accent: "#7868a8", noise: 3.1, moonGlow: { color: "#9080c8", min: 0.06, max: 0.16 } },
  { id: "dark_matter", label: "Dark matter grit", color: "#0a0a12", accent: "#282838", noise: 3.8 },
  { id: "quantum_foam", label: "Quantum foam", color: "#1a2040", accent: "#c0a0ff", noise: 3.5, moonGlow: { color: "#b090ff", min: 0.1, max: 0.3 } },
];

/** O(1) biome lookup (avoid per-call Map allocation) */
export const BIOME_BY_ID = new Map(CREATIVE_BIOMES.map((b) => [b.id, b]));

const _tmpParse = new THREE.Color();
/** Packed linear RGB + noise for texture blending (no THREE.Color in pixel loop) */
const BIOME_SAMPLE_RGB = new Map();
for (const b of CREATIVE_BIOMES) {
  _tmpParse.set(b.color);
  const br = _tmpParse.r;
  const bg = _tmpParse.g;
  const bb = _tmpParse.b;
  _tmpParse.set(b.accent);
  BIOME_SAMPLE_RGB.set(b.id, {
    br,
    bg,
    bb,
    ar: _tmpParse.r,
    ag: _tmpParse.g,
    ab: _tmpParse.b,
    noise: b.noise,
  });
}
const FALLBACK_BIOME_RGB = BIOME_SAMPLE_RGB.get(CREATIVE_BIOMES[0].id);

/**
 * @typedef {{ biomeId: string, weight: number }} CreativeLayer
 * @typedef {{
 *   name: string,
 *   sizeScale: number,
 *   moonCount: number,
 *   layers: CreativeLayer[],
 *   seed: number,
 *   terrainDetail: number,
 *   surfaceWarp: number,
 *   colorSharpness: number,
 *   polarIce: number,
 *   surfaceRoughness: number,
 *   surfaceMetalness: number,
 *   envMapIntensity: number,
 *   moonSize: number,
 *   moonDistance: number,
 *   moonSpeed: number,
 * }} CreativePlanetConfig
 */

/** @param {number} ix @param {number} iy @param {number} iz @param {number} seed */
function hash01(ix, iy, iz, seed) {
  const n =
    Math.sin(ix * 12.9898 + iy * 78.233 + iz * 37.719 + seed * 0.001) * 43758.5453123;
  return n - Math.floor(n);
}

/** @param {number} x @param {number} y @param {number} z @param {number} seed */
function valueNoise3(x, y, z, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const ty = y - y0;
  const tz = z - z0;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);
  const uz = tz * tz * (3 - 2 * tz);
  const c = (ix, iy, iz) => hash01(ix, iy, iz, seed);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const z1 = z0 + 1;
  const v000 = c(x0, y0, z0);
  const v100 = c(x1, y0, z0);
  const v010 = c(x0, y1, z0);
  const v110 = c(x1, y1, z0);
  const v001 = c(x0, y0, z1);
  const v101 = c(x1, y0, z1);
  const v011 = c(x0, y1, z1);
  const v111 = c(x1, y1, z1);
  const x00 = v000 + (v100 - v000) * ux;
  const x10 = v010 + (v110 - v010) * ux;
  const x01 = v001 + (v101 - v001) * ux;
  const x11 = v011 + (v111 - v011) * ux;
  const y0v = x00 + (x10 - x00) * uy;
  const y1v = x01 + (x11 - x01) * uy;
  return y0v + (y1v - y0v) * uz;
}

/** Terrain FBM — 4 octaves (was 5) for ~20% less work per sample with similar look */
function fbm3(x, y, z, seed) {
  let a = 0;
  let amp = 1;
  let f = 1;
  for (let o = 0; o < 4; o++) {
    a += valueNoise3(x * f, y * f, z * f, seed + o * 31) * amp;
    f *= 2.05;
    amp *= 0.52;
  }
  return a;
}

/**
 * @param {Partial<CreativePlanetConfig> & Record<string, unknown>} raw
 * @returns {CreativePlanetConfig}
 */
export function normalizeCreativeConfig(raw) {
  const name =
    typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 48) : "Custom world";
  const sizeScale = THREE.MathUtils.clamp(Number(raw.sizeScale) || 1, 0.35, 2.5);
  const moonCount = THREE.MathUtils.clamp(Math.round(Number(raw.moonCount) || 0), 0, 8);
  let layers = Array.isArray(raw.layers)
    ? raw.layers
        .filter((l) => l && typeof l.biomeId === "string" && Number(l.weight) > 0)
        .map((l) => ({ biomeId: l.biomeId, weight: Number(l.weight) }))
    : [];
  if (!layers.length) {
    layers = [
      { biomeId: "grass", weight: 1 },
      { biomeId: "mountains", weight: 0.65 },
      { biomeId: "ocean", weight: 0.5 },
    ];
  }
  const wsum = layers.reduce((s, l) => s + l.weight, 0);
  if (wsum <= 0) {
    layers = [{ biomeId: "grass", weight: 1 }];
  } else {
    layers = layers.map((l) => ({ biomeId: l.biomeId, weight: l.weight / wsum }));
  }
  let seed = Number(raw.seed);
  if (!Number.isFinite(seed)) seed = (Math.random() * 1e9) | 0;
  seed = (seed | 0) % 2147483647;

  const terrainDetail = THREE.MathUtils.clamp(Number(raw.terrainDetail) || 1, 0.65, 1.55);
  const surfaceWarp = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.surfaceWarp)) ? Number(raw.surfaceWarp) : 0.38,
    0,
    1,
  );
  const colorSharpness = THREE.MathUtils.clamp(Number(raw.colorSharpness) || 1.05, 0.75, 1.45);
  const polarIce = THREE.MathUtils.clamp(Number(raw.polarIce) || 0, 0, 0.9);
  const surfaceRoughness = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.surfaceRoughness)) ? Number(raw.surfaceRoughness) : 0.88,
    0.25,
    1,
  );
  const surfaceMetalness = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.surfaceMetalness)) ? Number(raw.surfaceMetalness) : 0.12,
    0,
    0.75,
  );
  const envMapIntensity = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.envMapIntensity)) ? Number(raw.envMapIntensity) : 0.65,
    0.15,
    1.6,
  );
  const moonSize = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.moonSize)) ? Number(raw.moonSize) : 1,
    0.45,
    1.75,
  );
  const moonDistance = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.moonDistance)) ? Number(raw.moonDistance) : 1,
    0.7,
    1.45,
  );
  const moonSpeed = THREE.MathUtils.clamp(
    Number.isFinite(Number(raw.moonSpeed)) ? Number(raw.moonSpeed) : 1,
    0.35,
    2.2,
  );

  return {
    name,
    sizeScale,
    moonCount,
    layers,
    seed,
    terrainDetail,
    surfaceWarp,
    colorSharpness,
    polarIce,
    surfaceRoughness,
    surfaceMetalness,
    envMapIntensity,
    moonSize,
    moonDistance,
    moonSpeed,
  };
}

/**
 * Equirectangular albedo for a sphere.
 * @param {CreativePlanetConfig} cfg
 * @returns {THREE.CanvasTexture}
 */
export function buildCreativePlanetAlbedoTexture(cfg) {
  const w = 384;
  const h = 192;
  const data = new Uint8Array(w * h * 4);
  const seed = cfg.seed;
  const layers = cfg.layers;
  const wm = Math.max(1, w - 1);
  const seedOff = seed * 0.0007;
  const terrainFreq = cfg.terrainDetail ?? 1;
  const warpStrength = (0.08 + (cfg.surfaceWarp ?? 0.38) * 0.42) * 1.15;
  const sharpExp = cfg.colorSharpness ?? 1.05;
  const polarW = cfg.polarIce ?? 0;

  for (let py = 0; py < h; py++) {
    const v = (py + 0.5) / h;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let px = 0; px < w; px++) {
      const theta = (px / wm) * Math.PI * 2;
      const dx = sinPhi * Math.cos(theta);
      const dy = cosPhi;
      const dz = sinPhi * Math.sin(theta);
      const n1 = fbm3(dx * 1.65 * terrainFreq + seedOff, dy * 1.65 * terrainFreq, dz * 1.65 * terrainFreq, seed);
      const n2 = fbm3(dx * 5.8 + 2.1, dy * 5.8, dz * 5.8, seed + 17);
      const warp = warpStrength * (n1 - 0.5);
      const wx = dx + warp * dz;
      const wy = dy + warp * dx;
      const wz = dz + warp * dy;
      const n3 = fbm3(wx * 2.4 * terrainFreq, wy * 2.4 * terrainFreq, wz * 2.4 * terrainFreq, seed + 41);

      let accR = 0;
      let accG = 0;
      let accB = 0;
      for (let li = 0; li < layers.length; li++) {
        const l = layers[li];
        const bio = BIOME_SAMPLE_RGB.get(l.biomeId) ?? FALLBACK_BIOME_RGB;
        const mixRaw = 0.5 + 0.5 * Math.sin(n1 * bio.noise * 3.2 + n2 * 2.1 + n3 * 1.4);
        let t = mixRaw < 0 ? 0 : mixRaw > 1 ? 1 : mixRaw;
        t = Math.pow(t, sharpExp);
        const wgt = l.weight;
        accR += (bio.br + (bio.ar - bio.br) * t) * wgt;
        accG += (bio.bg + (bio.ag - bio.bg) * t) * wgt;
        accB += (bio.bb + (bio.ab - bio.bb) * t) * wgt;
      }

      if (polarW > 0.001) {
        const pole = Math.pow(Math.abs(dy), 2.85);
        const ice = pole * polarW;
        accR = accR * (1 - ice * 0.5) + ice * 0.94;
        accG = accG * (1 - ice * 0.28) + ice * 0.96;
        accB = accB * (1 - ice * 0.12) + ice * 1.0;
      }

      const i = (py * w + px) * 4;
      data[i] = Math.min(255, Math.max(0, (accR * 255) | 0));
      data[i + 1] = Math.min(255, Math.max(0, (accG * 255) | 0));
      data[i + 2] = Math.min(255, Math.max(0, (accB * 255) | 0));
      data[i + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Moon tint from config (deterministic).
 * @param {CreativePlanetConfig} cfg
 * @param {number} moonIndex
 */
export function creativeMoonPalette(cfg, moonIndex) {
  const r = ((cfg.seed * 1103515245 + moonIndex * 12345 + 1) >>> 0) / 4294967296;
  let t = r;
  let pick = cfg.layers[cfg.layers.length - 1];
  for (const l of cfg.layers) {
    t -= l.weight;
    if (t <= 0) {
      pick = l;
      break;
    }
  }
  const bio = BIOME_BY_ID.get(pick.biomeId) ?? CREATIVE_BIOMES[0];
  const c = new THREE.Color(bio.color);
  const c2 = new THREE.Color(bio.accent);
  c.lerp(c2, 0.35 + (r * 0.45) % 1);
  const emissive = new THREE.Color(0x000000);
  let emissiveIntensity = 0;
  const glow = bio.moonGlow;
  if (glow) {
    emissive.set(glow.color);
    emissiveIntensity = glow.min + r * (glow.max - glow.min);
  }
  return { color: c, emissive, emissiveIntensity, roughness: 0.72 + r * 0.18, metalness: 0.05 + r * 0.12 };
}
