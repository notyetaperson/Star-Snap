import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinnedObject3D } from "three/addons/utils/SkeletonUtils.js";
import {
  STARSHIP,
  STARSHIP_ACCESSORY_LAYOUT,
  STARSHIP_ACCESSORY_PRIORITY,
  TORPEDO_SPREAD,
  TWIN_SHOT,
  HEAVY_SLUG,
  NEEDLE_VOLLEY,
  KINETIC_RAM,
  PULSE_ORB,
  TRI_BOLT,
  RICOCHET_CHIP,
  METEOR_SPLIT,
  GRAV_WELL,
  SNIPER_SPIKE,
  ECHO_PAIR,
  QUAD_FAN,
  SWIRL_DART,
  BUCKSHOT_BURST,
  MAG_BRAKE,
  PENTA_RING,
  SKIMMER_DISK,
  WILD_COMET,
  FLAK_CLOUD,
  GYRO_BALL,
  HEX_BLOOM,
  RUBY_CHIP,
  VOID_SPIKE,
  SALVO_LINE,
  MOLTEN_BLOB,
  isBlackHoleWeaponFile,
  isBuiltinWeaponFile,
} from "./assets.js";
import {
  CREATIVE_PLANET_FILE,
  buildCreativePlanetAlbedoTexture,
  creativeMoonPalette,
  normalizeCreativeConfig,
} from "./creative-planet.js";
import { GRAVITY, SpaceGravityEngine } from "./gravity-engine.js";
import { createSpaceBackdrop, createShaderStarfield } from "./space-visuals.js";

const loader = new GLTFLoader();
const _box = new THREE.Box3();
const _vec = new THREE.Vector3();
const _vec2 = new THREE.Vector3();
const _tmpImpact = new THREE.Vector3();
const _crVWorld = new THREE.Vector3();
const _crToOrigin = new THREE.Vector3();
const _crImpact = new THREE.Vector3();
const _crInvWorld = new THREE.Matrix4();
const _crBS = new THREE.Sphere();
const _crN = new THREE.Vector3();
const _crE1 = new THREE.Vector3();
const _crE2 = new THREE.Vector3();
const _crTe1 = new THREE.Vector3();
const _crTe2 = new THREE.Vector3();
const _crDtan = new THREE.Vector3();
const _plScorchTint = new THREE.Color();
const _plScorchEm = new THREE.Color();
const _chargeDir = new THREE.Vector3();
const _chargePos = new THREE.Vector3();
const _chargeQuat = new THREE.Quaternion();
const _impactBaseQ = new THREE.Quaternion();
const _impactTwist = new THREE.Quaternion();
const _gravDelta = new THREE.Vector3();
const _lenseDv = new THREE.Vector3();
const _forkTan = new THREE.Vector3();
const _forkPoint = new THREE.Vector3();
const _spagTan = new THREE.Vector3();
const _spagBitan = new THREE.Vector3();
const _projNext = new THREE.Vector3();
const _segA = new THREE.Vector3();
const _shipToPlanetRay = new THREE.Vector3();

/** Shared scrap draw data — avoids thousands of unique geometries/materials */
const SCRAP_TETRA = new THREE.TetrahedronGeometry(0.1, 0);
const SCRAP_ICO = new THREE.IcosahedronGeometry(0.085, 0);

/** One material per explosion family — different look per weapon type */
const SCRAP_MAT = {
  default: new THREE.MeshBasicMaterial({
    color: 0xff6622,
    transparent: true,
    opacity: 0.93,
    depthWrite: false,
  }),
  anomaly: new THREE.MeshBasicMaterial({
    color: 0x9955ee,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  }),
  laser: new THREE.MeshBasicMaterial({
    color: 0x44ddff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }),
  monster: new THREE.MeshBasicMaterial({
    color: 0xcc2244,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  }),
  thrown_planet: new THREE.MeshBasicMaterial({
    color: 0xdd8833,
    transparent: true,
    opacity: 0.93,
    depthWrite: false,
  }),
  starship_ram: new THREE.MeshBasicMaterial({
    color: 0xb8c8e8,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
  }),
  starship_bolt: new THREE.MeshBasicMaterial({
    color: 0x66eeff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }),
  prototype: new THREE.MeshBasicMaterial({
    color: 0x77ccff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  }),
  finale: new THREE.MeshBasicMaterial({
    color: 0xff9944,
    transparent: true,
    opacity: 0.93,
    depthWrite: false,
  }),
  finale_magenta: new THREE.MeshBasicMaterial({
    color: 0xff006e,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }),
  finale_cyan: new THREE.MeshBasicMaterial({
    color: 0x00f5d4,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }),
  finale_ember: new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }),
};

/** Global “slow motion” feel — velocities, timers, shock growth */
const PACE = {
  projectileSpeed: 0.34,
  projectileTtl: 1.65,
  flightAccel: 0.38,
  flightMaxSpeed: 0.42,
  flightDrag: 0.13,
  /** When not thrusting, drag factor × {@link flightDrag} so gravity can curve / capture without bleeding all speed */
  flightDragCoastMul: 0.32,
  flightSteer: 0.48,
  flightMouse: 0.55,
  flightCamLerp: 5.5,
  ramKnockback: 0.4,
  ramCd: 1.35,
  debrisFall: 0.42,
  debrisVel: 0.38,
  sparkVel: 0.4,
  spin: 0.48,
  shockGrowth: 0.52,
  sparkDrag: 0.993,
  /** Volumetric smoke puffs from impacts */
  smokeDrag: 0.988,
  orbitRotate: 0.5,
  orbitZoom: 0.52,
  /** Hyperspeed (Shift): thrust + max speed vs cruise */
  hyperSpeedMul: 15,
  /** Hyperspeed (Shift): extra camera FOV at full blend */
  hyperFovBoost: 52,
  /** Hyperspeed: added tone-mapping exposure at full blend */
  hyperExposureBoost: 0.78,
  /** Hyperspeed: how fast the effect ramps in/out (1/s) */
  hyperBlendSpeed: 18,
  /** Hyperspeed: streak scroll multiplier at full blend (visual only) */
  hyperStreakScrollMul: 14,
  /** Planet dust particles spawned toward BH (per tidal burst, capped) */
  bhAccretionDustPerSpawn: 340,
};

const MAX_DEBRIS_CHUNKS = 420;
const MAX_ACTIVE_MONSTERS = 7;
const MAX_ACTIVE_SATELLITES = 6;
const MAX_TETHER_MINES = 6;
/** World scale for summoned monsters vs default weapon-sized glTF */
const MONSTER_VISUAL_SCALE = 15;
/** Black hole: fixed in space, tidal deform, consume — then stays in scene */
const BH_SPEED_MULT = 1.5;
const BH_APPROACH_DURATION = 50 / BH_SPEED_MULT;
const BH_CONSUME_DURATION = 9 / BH_SPEED_MULT;
const BH_FLAKE_ACC_INTERVAL = 0.11 / BH_SPEED_MULT;
/** World distance from planet center along aim ray (BH does not move after spawn) */
const BH_FIXED_DIST_MULT = 6.05;
/** GLTF mesh scale vs ~1.05× planet radius baseline */
const BLACK_HOLE_VISUAL_SCALE = 300;
const _bhWorldUp = new THREE.Vector3(0, 1, 0);
const RING_SEGMENTS = 22;
/** Starfield point count — lower = less vertex shader work */
const STAR_COUNT = 1200;

/** Fit radius for loaded planet meshes — large on screen (Solar Smash–style framing) */
const PLANET_MESH_TARGET = 2.2 * 5 * 1.22;
/** Orbit / spawn offsets scale with planet size */
const PLANET_SCENE_MULT = 5;
/** Flight: hull + accessories + ram hit vs original 1.45u diagonal tuning */
const STARSHIP_VISUAL_SCALE = 3;
/** Chase cam: pull back slightly when hull is larger */
const STARSHIP_CAM_DIST_MULT = 1 + (STARSHIP_VISUAL_SCALE - 1) * 0.38;
/** Orbit tap / aim: pick sphere slightly larger than {@link planetRadius} for easier hits */
const PLANET_PICK_RADIUS_MULT = 1.06;
/** Planet HP pool; damage numbers are unchanged so higher = more durable (3× baseline vs 100). */
const PLANET_MAX_HEALTH = 300;

/** Orbit-mode planet shot GLBs (`Weapons/Planets/*.glb`) are this many times larger than other weapon models. */
const PLANET_SHOT_MODEL_SCALE = 5;

/** Starship primary fire (matches Weapons/Lasers/Laser_bullet (1).glb) */
const SHIP_LASER_FILE = "Weapons/Lasers/Laser_bullet (1).glb";
const SHIP_LASER_DAMAGE = 8;
const SHIP_LASER_COOLDOWN = 0.14;

/**
 * Crater “magma”: {@link damageHeat} per vertex + shader tint (MeshStandard / Physical only).
 * @param {THREE.Material} mat
 */
function patchPlanetCraterMagmaMaterial(mat) {
  if (!mat || mat.userData._craterMagmaPatched) return;
  if (!mat.isMeshStandardMaterial && !mat.isMeshPhysicalMaterial) return;
  mat.userData._craterMagmaPatched = true;
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.customProgramCacheKey = function () {
    return (prevKey ? prevKey.call(this) : "") + "_crMagV2";
  };
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(mat, shader, renderer);

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
attribute float damageHeat;
varying float vDamageHeat;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vDamageHeat = damageHeat;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying float vDamageHeat;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
float ch = clamp( vDamageHeat, 0.0, 1.0 );
vec3 coolCrust = diffuseColor.rgb * vec3( 0.82, 0.84, 0.92 );
vec3 dullMagma = vec3( 0.95, 0.12, 0.03 );
vec3 brightMagma = vec3( 1.0, 0.42, 0.1 );
vec3 whiteHot = vec3( 1.0, 0.78, 0.48 );
float ramp = ch * ( 0.65 + 0.35 * smoothstep( 0.12, 0.9, ch ) );
vec3 incan = mix( dullMagma, brightMagma, pow( ch, 1.25 ) );
incan = mix( incan, whiteHot, pow( ch, 3.2 ) * 0.85 );
diffuseColor.rgb = mix( diffuseColor.rgb, coolCrust * 0.35 + incan * 1.15, ramp );
diffuseColor.rgb += incan * pow( ch, 1.8 ) * 0.42;
diffuseColor.rgb += vec3( 1.0, 0.9, 0.55 ) * pow( ch, 4.0 ) * 0.38;
}`,
    );

    const roughChunk = "#include <roughnessmap_fragment>";
    if (shader.fragmentShader.includes(roughChunk) && shader.fragmentShader.includes("roughnessFactor")) {
      shader.fragmentShader = shader.fragmentShader.replace(
        roughChunk,
        `${roughChunk}
{
float _ch = clamp( vDamageHeat, 0.0, 1.0 );
roughnessFactor = mix( roughnessFactor, 0.06, _ch * _ch * 0.88 );
}`,
      );
    }
  };
  mat.needsUpdate = true;
}

/**
 * @param {string} file
 */
function explosionStyleFromWeaponFile(file) {
  const n = file.replace(/\\/g, "/");
  if (n.startsWith("__builtin/")) return "prototype";
  if (isBlackHoleWeaponFile(file) || n.includes("/Anomolies/")) return "anomaly";
  if (n.includes("/Lasers/")) return "laser";
  if (n.includes("/Monster/")) return "monster";
  if (n.includes("/Planets/")) return "thrown_planet";
  if (n.includes("/Starship/")) return "starship_bolt";
  return "default";
}

/** Mini planets thrown in orbit mode — assets under `Weapons/Planets/`. */
function isPlanetShotWeaponFile(file) {
  if (!file) return false;
  return file.replace(/\\/g, "/").includes("Weapons/Planets/");
}

/** @type {WeakSet<HTMLCanvasElement>} */
const _pointerCapturePatched = new WeakSet();

/**
 * OrbitControls calls setPointerCapture on pointerdown; browsers may throw
 * InvalidStateError (capture race, shadow roots, etc.). Swallow so controls still attach move/up.
 * @param {HTMLCanvasElement} canvas
 */
function patchCanvasPointerCaptureSafe(canvas) {
  if (_pointerCapturePatched.has(canvas)) return;
  _pointerCapturePatched.add(canvas);
  const capture = canvas.setPointerCapture.bind(canvas);
  const release = canvas.releasePointerCapture.bind(canvas);
  canvas.setPointerCapture = function (pointerId) {
    try {
      capture(pointerId);
    } catch (e) {
      if (e && /** @type {DOMException} */ (e).name === "InvalidStateError") return;
      throw e;
    }
  };
  canvas.releasePointerCapture = function (pointerId) {
    try {
      release(pointerId);
    } catch (e) {
      const n = e && /** @type {DOMException} */ (e).name;
      if (n === "NotFoundError" || n === "InvalidStateError") return;
      throw e;
    }
  };
}

/**
 * @param {string} style
 */
/**
 * Stable hue tweak per asset path so two lasers don’t look identical.
 * @param {string} file
 */
function fileHueNudge(file) {
  if (!file) return 0;
  let h = 2166136261;
  const s = file.replace(/\\/g, "/");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 251) / 251 - 0.125;
}

function explosionSpec(style) {
  const S = {
    default: {
      flashA: 0xfff0dd,
      flashB: 0xff4400,
      ringH0: 0.07,
      ringHSpread: 0.045,
      ringBonus: 0,
      sparkColor: 0xffcc77,
      sparkSize: 0.13,
      scrapKey: "default",
      vDebris: 1,
      vSpark: 1,
      spin: 1,
      shockMag: 1,
      ringOpacity: 0.94,
    },
    anomaly: {
      flashA: 0xeeddff,
      flashB: 0x7722ff,
      ringH0: 0.76,
      ringHSpread: 0.07,
      ringBonus: 1,
      sparkColor: 0xcc88ff,
      sparkSize: 0.17,
      scrapKey: "anomaly",
      vDebris: 0.82,
      vSpark: 0.88,
      spin: 1.35,
      shockMag: 1.2,
      ringOpacity: 0.88,
    },
    laser: {
      flashA: 0xccffff,
      flashB: 0x00aaff,
      ringH0: 0.52,
      ringHSpread: 0.025,
      ringBonus: 2,
      sparkColor: 0x66ffff,
      sparkSize: 0.09,
      scrapKey: "laser",
      vDebris: 1.15,
      vSpark: 1.2,
      spin: 0.55,
      shockMag: 0.72,
      ringOpacity: 0.85,
    },
    monster: {
      flashA: 0xffdde0,
      flashB: 0x660018,
      ringH0: 0.02,
      ringHSpread: 0.06,
      ringBonus: -1,
      sparkColor: 0xff3355,
      sparkSize: 0.16,
      scrapKey: "monster",
      vDebris: 0.72,
      vSpark: 0.62,
      spin: 1.2,
      shockMag: 0.85,
      ringOpacity: 0.92,
    },
    thrown_planet: {
      flashA: 0xffffee,
      flashB: 0xcc5522,
      ringH0: 0.09,
      ringHSpread: 0.035,
      ringBonus: 0,
      sparkColor: 0xffaa44,
      sparkSize: 0.14,
      scrapKey: "thrown_planet",
      vDebris: 0.9,
      vSpark: 0.8,
      spin: 0.85,
      shockMag: 1.05,
      ringOpacity: 0.93,
    },
    starship_ram: {
      flashA: 0xffffff,
      flashB: 0xff7700,
      ringH0: 0.11,
      ringHSpread: 0.03,
      ringBonus: 1,
      sparkColor: 0xffeedd,
      sparkSize: 0.11,
      scrapKey: "starship_ram",
      vDebris: 1,
      vSpark: 0.88,
      spin: 0.5,
      shockMag: 1.25,
      ringOpacity: 0.9,
    },
    starship_bolt: {
      flashA: 0xd8ffff,
      flashB: 0x0088dd,
      ringH0: 0.54,
      ringHSpread: 0.04,
      ringBonus: 1,
      sparkColor: 0x88eeff,
      sparkSize: 0.1,
      scrapKey: "starship_bolt",
      vDebris: 1.05,
      vSpark: 1.1,
      spin: 0.62,
      shockMag: 0.78,
      ringOpacity: 0.86,
    },
    prototype: {
      flashA: 0xccffff,
      flashB: 0x9966ff,
      ringH0: 0.7,
      ringHSpread: 0.045,
      ringBonus: 1,
      sparkColor: 0x99eeff,
      sparkSize: 0.12,
      scrapKey: "prototype",
      vDebris: 1,
      vSpark: 1.08,
      spin: 0.88,
      shockMag: 1.05,
      ringOpacity: 0.9,
    },
    finale: {
      flashA: 0xff66ee,
      flashB: 0x00f5d4,
      ringH0: 0.88,
      ringHSpread: 0.09,
      ringBonus: 3,
      sparkColor: 0xfff5e6,
      sparkSize: 0.22,
      scrapKey: "finale",
      vDebris: 1.18,
      vSpark: 1.12,
      spin: 1.35,
      shockMag: 1.55,
      ringOpacity: 0.94,
    },
  };
  return S[style] ?? S.default;
}

/**
 * @param {THREE.Vector3} norm unit surface normal
 * @param {THREE.Vector3} out
 */
function _randomTangentInPlane(norm, out) {
  out.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
  out.addScaledVector(norm, -norm.dot(out));
  if (out.lengthSq() < 1e-8) {
    out.set(0, 1, 0).cross(norm);
    if (out.lengthSq() < 1e-8) out.set(1, 0, 0).cross(norm);
  }
  out.normalize();
}

/**
 * @param {string} weaponFile
 * @returns {THREE.Group}
 */
function createBuiltinWeaponGroup(weaponFile) {
  const inner = new THREE.Group();
  inner.name = "builtinWeaponInner";
  if (weaponFile === TORPEDO_SPREAD) {
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 0.42, 10),
        new THREE.MeshBasicMaterial({ color: 0xffaa66 }),
      ),
    );
  } else if (weaponFile === TWIN_SHOT) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x66eeff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    inner.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), mat));
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.07, 0.28, 8),
        new THREE.MeshBasicMaterial({ color: 0x4488aa, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    inner.children[1].rotation.x = Math.PI / 2;
    inner.children[1].position.z = 0.12;
  } else if (weaponFile === HEAVY_SLUG) {
    inner.add(
      new THREE.Mesh(
        new THREE.CapsuleGeometry(0.14, 0.38, 6, 12),
        new THREE.MeshBasicMaterial({ color: 0x886644, flatShading: true }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
  } else if (weaponFile === NEEDLE_VOLLEY) {
    inner.add(
      new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.36, 6),
        new THREE.MeshBasicMaterial({
          color: 0xffeedd,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
  } else if (weaponFile === KINETIC_RAM) {
    const wedge = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.48, 4),
      new THREE.MeshBasicMaterial({ color: 0xccd0dd, flatShading: true }),
    );
    wedge.rotation.x = Math.PI / 2;
    wedge.position.z = 0.1;
    inner.add(wedge);
    inner.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x99a0b0 }),
      ),
    );
  } else if (weaponFile === PULSE_ORB) {
    inner.add(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.18, 1),
        new THREE.MeshBasicMaterial({
          color: 0xaa66ff,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.add(
      new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.28, 24),
        new THREE.MeshBasicMaterial({
          color: 0xdd99ff,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[1].rotation.x = Math.PI / 2;
  } else if (weaponFile === TRI_BOLT) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x44ffaa,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat);
      const a = (i / 3) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0);
      inner.add(m);
    }
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 0.22, 8),
        new THREE.MeshBasicMaterial({ color: 0x226644, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    inner.children[3].rotation.x = Math.PI / 2;
    inner.children[3].position.z = 0.16;
  } else if (weaponFile === RICOCHET_CHIP) {
    inner.add(
      new THREE.Mesh(
        new THREE.OctahedronGeometry(0.2, 0),
        new THREE.MeshBasicMaterial({
          color: 0xeeffff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
  } else if (weaponFile === METEOR_SPLIT) {
    inner.add(
      new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0x8b7355, flatShading: true }),
      ),
    );
  } else if (weaponFile === GRAV_WELL) {
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 12),
        new THREE.MeshBasicMaterial({
          color: 0x110022,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.03, 8, 28),
        new THREE.MeshBasicMaterial({
          color: 0x6633cc,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[1].rotation.x = Math.PI / 2;
  } else if (weaponFile === SNIPER_SPIKE) {
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.055, 0.52, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffccaa,
          transparent: true,
          opacity: 0.97,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
  } else if (weaponFile === ECHO_PAIR) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffaa66,
      transparent: true,
      opacity: 0.93,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const a = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mat);
    a.position.z = 0.12;
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat.clone());
    b.position.z = -0.1;
    inner.add(a, b);
  } else if (weaponFile === QUAD_FAN) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x55ddff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.09, 0), mat);
      const ang = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(ang) * 0.12, Math.sin(ang) * 0.12, 0);
      inner.add(m);
    }
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x226688, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    inner.children[4].position.z = 0.02;
  } else if (weaponFile === SWIRL_DART) {
    inner.add(
      new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.4, 8),
        new THREE.MeshBasicMaterial({
          color: 0x88ffcc,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
    inner.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.025, 8, 20),
        new THREE.MeshBasicMaterial({
          color: 0x44aa88,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[1].rotation.x = Math.PI / 2;
    inner.children[1].position.z = 0.06;
  } else if (weaponFile === BUCKSHOT_BURST) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xddcc99, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), mat);
      const u = (i % 3) - 1;
      const v = Math.floor(i / 3) - 0.5;
      m.position.set(u * 0.07, v * 0.08, (i % 2) * 0.04 - 0.02);
      inner.add(m);
    }
  } else if (weaponFile === MAG_BRAKE) {
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16),
        new THREE.MeshBasicMaterial({
          color: 0xcc4444,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
    inner.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.12, 0.18),
        new THREE.MeshBasicMaterial({ color: 0x553333, flatShading: true }),
      ),
    );
    inner.children[1].position.z = -0.05;
  } else if (weaponFile === PENTA_RING) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffee55,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coneUp = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), mat);
      const a = (i / 5) * Math.PI * 2;
      const radial = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      c.position.copy(radial).multiplyScalar(0.11);
      c.quaternion.setFromUnitVectors(coneUp, radial);
      inner.add(c);
    }
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffaa22, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    inner.children[5].position.z = 0.03;
  } else if (weaponFile === SKIMMER_DISK) {
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.04, 24),
        new THREE.MeshBasicMaterial({
          color: 0xccffff,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
  } else if (weaponFile === WILD_COMET) {
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0xff6622,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.4, 8),
      new THREE.MeshBasicMaterial({
        color: 0xff9944,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    tail.rotation.x = Math.PI / 2;
    tail.position.z = 0.22;
    inner.add(tail);
  } else if (weaponFile === FLAK_CLOUD) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xc0c8d8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.045 + (i % 3) * 0.012, 6, 6), mat);
      const u = Math.cos((i / 8) * Math.PI * 2) * 0.1;
      const v = Math.sin((i / 8) * Math.PI * 2) * 0.1;
      s.position.set(u, v, (i % 2) * 0.05 - 0.025);
      inner.add(s);
    }
  } else if (weaponFile === GYRO_BALL) {
    inner.add(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.15, 0),
        new THREE.MeshBasicMaterial({
          color: 0x66aaff,
          transparent: true,
          opacity: 0.93,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.02, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0x88ccff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const r2 = r1.clone();
    r2.rotation.x = Math.PI / 2;
    inner.add(r1, r2);
  } else if (weaponFile === HEX_BLOOM) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x99ff77,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.22), mat);
      const a = (i / 6) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
      b.rotation.z = a + Math.PI / 2;
      inner.add(b);
    }
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x44aa44, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    inner.children[6].position.z = 0.02;
  } else if (weaponFile === RUBY_CHIP) {
    inner.add(
      new THREE.Mesh(
        new THREE.OctahedronGeometry(0.19, 0),
        new THREE.MeshBasicMaterial({
          color: 0xff2244,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
  } else if (weaponFile === VOID_SPIKE) {
    inner.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.055, 0.55, 8),
        new THREE.MeshBasicMaterial({
          color: 0x1a0a2e,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[0].rotation.x = Math.PI / 2;
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0x6600aa,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.children[1].position.z = 0.28;
  } else if (weaponFile === SALVO_LINE) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xaaccff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const z of [-0.12, 0, 0.12]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.26, 8), mat);
      c.rotation.x = Math.PI / 2;
      c.position.z = z;
      inner.add(c);
    }
  } else if (weaponFile === MOLTEN_BLOB) {
    inner.add(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.17, 1),
        new THREE.MeshBasicMaterial({
          color: 0xff6600,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    inner.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0xffaa33,
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
  } else {
    inner.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.28),
        new THREE.MeshBasicMaterial({ color: 0x8899aa }),
      ),
    );
  }
  inner.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = false;
      c.frustumCulled = false;
    }
  });
  _box.setFromObject(inner);
  const size = _vec.subVectors(_box.max, _box.min).length();
  const target = 0.55;
  if (size > 0.001) inner.scale.setScalar(target / size);
  const wrap = new THREE.Group();
  wrap.add(inner);
  return wrap;
}

/**
 * @param {string} url
 */
function assetUrl(url) {
  return new URL(url, window.location.href).href;
}

const LASER_CHARGE_MIN_S = 0.14;
const LASER_CHARGE_MAX_S = 1.05;

/**
 * Hold duration → 0…1 charge. Shorter than {@link LASER_CHARGE_MIN_S} = no shot.
 * @param {number} holdSec
 * @returns {number | null}
 */
export function laserCharge01FromHold(holdSec) {
  if (holdSec < LASER_CHARGE_MIN_S) return null;
  return Math.min(1, (holdSec - LASER_CHARGE_MIN_S) / (LASER_CHARGE_MAX_S - LASER_CHARGE_MIN_S));
}

/**
 * @param {number} charge01
 * @returns {{ speed: number, damage: number }}
 */
function laserPowerFromCharge(charge01) {
  return {
    speed: 0.5 + 1.55 * charge01,
    damage: 0.38 + 0.92 * charge01,
  };
}

/**
 * Additive rings + core + light while laser is charging (orbit or flight).
 * @returns {{ group: THREE.Group, rings: THREE.Mesh[], core: THREE.Mesh, light: THREE.PointLight, _geos: THREE.BufferGeometry[], _mats: THREE.Material[] }}
 */
function createLaserChargeVisual() {
  const group = new THREE.Group();
  group.name = "laserChargeFx";
  group.renderOrder = 500;
  const segs = 56;
  /** @type {THREE.Mesh[]} */
  const rings = [];
  /** @type {THREE.BufferGeometry[]} */
  const _geos = [];
  /** @type {THREE.Material[]} */
  const _mats = [];
  const specs = [
    { inner: 0.1, outer: 0.28, color: 0x22eeff },
    { inner: 0.3, outer: 0.5, color: 0xcc66ff },
    { inner: 0.52, outer: 0.78, color: 0xffffff },
  ];
  for (let i = 0; i < specs.length; i++) {
    const { inner, outer, color } = specs[i];
    const geo = new THREE.RingGeometry(inner, outer, segs);
    _geos.push(geo);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    _mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2;
    group.add(mesh);
    rings.push(mesh);
  }
  const coreGeo = new THREE.IcosahedronGeometry(0.07, 1);
  _geos.push(coreGeo);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xccffff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  _mats.push(coreMat);
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);
  const light = new THREE.PointLight(0x88eeff, 0, 14, 1.8);
  group.add(light);
  group.visible = false;
  return { group, rings, core, light, _geos, _mats };
}

/**
 * Camera-local warp: scrolling streak lines + tunnel rings + fill light (Shift flight).
 * @returns {{
 *   group: THREE.Group,
 *   lines: THREE.LineSegments,
 *   geo: THREE.BufferGeometry,
 *   positions: Float32Array,
 *   velocities: Float32Array,
 *   streakCount: number,
 *   mat: THREE.LineBasicMaterial,
 *   ring: THREE.Mesh,
 *   ring2: THREE.Mesh,
 *   ringGeo: THREE.TorusGeometry,
 *   ringMat: THREE.MeshBasicMaterial,
 *   light: THREE.PointLight,
 * }}
 */
function createHyperspeedFx() {
  const streakCount = 400;
  const positions = new Float32Array(streakCount * 6);
  const velocities = new Float32Array(streakCount);

  for (let i = 0; i < streakCount; i++) {
    const bx = (Math.random() - 0.5) * 34;
    const by = (Math.random() - 0.5) * 22;
    const bz = -12 - Math.random() * 56;
    const len = 2 + Math.random() * 12;
    const i6 = i * 6;
    positions[i6] = bx;
    positions[i6 + 1] = by;
    positions[i6 + 2] = bz;
    positions[i6 + 3] = bx * (0.92 + Math.random() * 0.08);
    positions[i6 + 4] = by * (0.92 + Math.random() * 0.08);
    positions[i6 + 5] = bz + len;
    velocities[i] = 38 + Math.random() * 92;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0x88eeff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 1000;

  const heatCount = 220;
  const heatPos = new Float32Array(heatCount * 6);
  const heatVel = new Float32Array(heatCount);
  for (let i = 0; i < heatCount; i++) {
    const bx = (Math.random() - 0.5) * 26;
    const by = (Math.random() - 0.5) * 16;
    const bz = -8 - Math.random() * 44;
    const len = 1.2 + Math.random() * 9;
    const i6 = i * 6;
    heatPos[i6] = bx;
    heatPos[i6 + 1] = by;
    heatPos[i6 + 2] = bz;
    heatPos[i6 + 3] = bx * (0.9 + Math.random() * 0.1);
    heatPos[i6 + 4] = by * (0.9 + Math.random() * 0.1);
    heatPos[i6 + 5] = bz + len;
    heatVel[i] = 55 + Math.random() * 130;
  }
  const heatGeo = new THREE.BufferGeometry();
  heatGeo.setAttribute("position", new THREE.BufferAttribute(heatPos, 3));
  const heatMat = new THREE.LineBasicMaterial({
    color: 0xffaa66,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const heatLines = new THREE.LineSegments(heatGeo, heatMat);
  heatLines.frustumCulled = false;
  heatLines.renderOrder = 1001;

  const ringGeo = new THREE.TorusGeometry(2.65, 0.018, 8, 96);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x66ccff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.z = -2.4;
  const ring2 = new THREE.Mesh(ringGeo, ringMat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.z = -4.2;
  ring2.scale.setScalar(1.55);
  const ring3 = new THREE.Mesh(ringGeo, ringMat);
  ring3.rotation.x = Math.PI / 2;
  ring3.position.z = -1.35;
  ring3.scale.setScalar(0.62);

  const light = new THREE.PointLight(0xaaddff, 0, 0, 2.2);
  light.position.set(0, 0.15, -0.5);
  const rimLight = new THREE.PointLight(0xff8866, 0, 0, 2.4);
  rimLight.position.set(0.2, -0.1, -1.2);

  const group = new THREE.Group();
  group.add(lines);
  group.add(heatLines);
  group.add(ring);
  group.add(ring2);
  group.add(ring3);
  group.add(light);
  group.add(rimLight);

  return {
    group,
    lines,
    heatLines,
    geo,
    heatGeo,
    positions,
    velocities,
    heatPos,
    heatVel,
    streakCount,
    heatCount,
    mat,
    heatMat,
    ring,
    ring2,
    ring3,
    ringGeo,
    ringMat,
    light,
    rimLight,
  };
}

export class DestructionGame {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ onHealthChange: (n: number) => void, onDestroyed: () => void }} callbacks
   */
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      stencil: false,
    });
    this._maxPixelRatio = 1.5;
    const { w: cw0, h: ch0 } = this._canvasCssSize();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._maxPixelRatio));
    this.renderer.setSize(cw0, ch0, true);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.sortObjects = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040818);
    this.camera = new THREE.PerspectiveCamera(55, cw0 / ch0, 0.1, 5000);
    this.camera.position.set(0, 1.95 * PLANET_SCENE_MULT, 5.75 * PLANET_SCENE_MULT);
    this._flightBaseFov = this.camera.fov;
    /** Orbit camera only: FOV punch during BH consume finale */
    this._orbitBaseFov = this.camera.fov;
    this._bhConsumeFov = 0;
    this._hyperBlend = 0;
    this._hyperFx = createHyperspeedFx();
    this.camera.add(this._hyperFx.group);
    this._hyperFx.group.visible = false;

    this.controls = new OrbitControls(this.camera, canvas);
    patchCanvasPointerCaptureSafe(canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.35 * PLANET_SCENE_MULT;
    this.controls.maxDistance = 22 * PLANET_SCENE_MULT;
    this.controls.target.set(0, 0, 0);
    this.controls.rotateSpeed = -PACE.orbitRotate;
    this.controls.zoomSpeed = PACE.orbitZoom;

    this.ambientLight = new THREE.AmbientLight(0x6080c0, 0.58);
    this.scene.add(this.ambientLight);
    this.sun = new THREE.DirectionalLight(0xfff8f0, 1.55);
    this.sun.position.set(8, 6, 5);
    this.scene.add(this.sun);
    this.rim = new THREE.DirectionalLight(0x99b8ff, 0.45);
    this.rim.position.set(-6, -2, -8);
    this.scene.add(this.rim);

    /** Default exposure; Earth uses a brighter preset for a crisper read */
    this._defaultExposure = 1.12;

    /** Drives procedural space + star twinkle + planet rim pulse */
    this._visualTime = { value: 0 };
    this._spaceBackdrop = createSpaceBackdrop(this._visualTime);
    this.scene.add(this._spaceBackdrop);
    this.starField = createShaderStarfield(STAR_COUNT, this._visualTime);
    this.scene.add(this.starField);

    this._laserChargeFx = createLaserChargeVisual();
    this.scene.add(this._laserChargeFx.group);

    /**
     * @type {null | {
     *   group: THREE.Group,
     *   light: THREE.PointLight,
     *   visual: THREE.Object3D,
     *   dir: THREE.Vector3,
     *   t: number,
     *   phase: string,
     *   consumeT: number,
     *   flakeAcc: number,
     *   lingerT: number,
     *   weaponFile: string,
     *   bridgeLight?: THREE.PointLight | null,
     *   planetRimLight?: THREE.PointLight | null,
     *   _lastRocheRing?: number,
     * }}
     */
    this._blackHole = null;
    /** @type {{ mesh: THREE.Mesh, base: Float32Array }[]} */
    this._bhVertexRef = [];

    /** @type {THREE.Group | null} */
    this.planetRoot = null;
    this.planetRadius = 1;
    /** Planet + black-hole field — see `gravity-engine.js`. */
    this.gravity = new SpaceGravityEngine(PLANET_SCENE_MULT);
    this._recomputeGravityParameters();
    this.maxHealth = PLANET_MAX_HEALTH;
    this.health = PLANET_MAX_HEALTH;

    /** @type {Map<string, THREE.Group>} */
    this.weaponCache = new Map();

    /** @type {{ mesh: THREE.Object3D, velocity: THREE.Vector3, damage: number, ttl: number }[]} */
    this.projectiles = [];

    /**
     * Summoned monsters: latch near the click point and deal damage on an interval.
     * @type {{ mesh: THREE.Object3D, attachN: THREE.Vector3, hover: number, tickAcc: number, tickIv: number, damagePerTick: number, weaponFile: string, wobble: number, life: number }[]}
     */
    this.monsters = [];

    /**
     * Orbital rail satellites: great-circle path, periodic surface strikes.
     * @type {{ mesh: THREE.Object3D, attachN: THREE.Vector3, t1: THREE.Vector3, phi: number, speed: number, hover: number, tickAcc: number, tickIv: number, damagePerTick: number, weaponFile: string, life: number }[]}
     */
    this.satellites = [];

    /**
     * Pulsing mines fixed above the surface.
     * @type {{ mesh: THREE.Object3D, attachN: THREE.Vector3, hover: number, tickAcc: number, tickIv: number, damagePerTick: number, weaponFile: string, life: number, pulse: number }[]}
     */
    this.tetherMines = [];

    /** @type {{ mesh: THREE.Mesh, velocity: THREE.Vector3, life: number, spin: THREE.Vector3 }[]} */
    this.debris = [];

    /** @type {{ light: THREE.PointLight, decay: number }[]} */
    this.flashes = [];

    /** @type {{ mesh: THREE.Mesh, life: number, maxLife: number }[]} */
    this.shockwaves = [];

    /** Camera / post-style punch (orbit path unchanged next frame) */
    this._shake = 0;
    /** Added on top of scene base exposure */
    this._exposurePulse = 0;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._planetHitSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1);
    /** @type {THREE.Mesh[]} */
    this._planetMeshes = [];
    /** Meshes with cloned geometry for crater deformation */
    /** @type {{ mesh: THREE.Mesh }[]} */
    this._planetDeformTargets = [];
    this._planetNormalsDirty = false;
    /** @type {WeakMap<THREE.Material, { color: THREE.Color; emissive: THREE.Color; emissiveIntensity: number; roughness: number; metalness: number; envMapIntensity?: number }>} */
    this._planetMatBaseline = new WeakMap();
    /** Planet mesh scale from structural damage (1 = intact); impact pulse multiplies this */
    this._planetIntegrityScale = 1;
    /** While true, {@link _planetDamageVisual} must not overwrite root scale (impact pulse active). */
    this._planetScalePulseActive = false;
    /** Phase for unstable rotation as integrity fails */
    this._planetWobbleT = 0;

    /** Procedural creative planet: meshes whose geometry/materials we own */
    /** @type {THREE.Mesh[] | null} */
    this._creativeMeshesToDispose = null;
    /** @type {{ mesh: THREE.Mesh, angle: number, speed: number, orbitR: number, tilt: number }[]} */
    this._creativeMoons = [];

    this._onResize = () => this._resize();
    window.addEventListener("resize", this._onResize);
    this._resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => this._resize()) : null;
    if (this._resizeObserver) this._resizeObserver.observe(this.canvas);

    this._boundPointer = (e) => this._onPointerDown(e);
    this._boundPointerUp = (e) => this._onPointerUp(e);
    this._boundPointerLeave = () => this._onPointerLeave();
    this._boundPointerMove = (e) => this._onPointerMove(e);
    this._boundPointerCancel = (e) => this._onPointerCancel(e);
    canvas.addEventListener("pointerdown", this._boundPointer);
    canvas.addEventListener("pointerup", this._boundPointerUp);
    canvas.addEventListener("pointerleave", this._boundPointerLeave);
    canvas.addEventListener("pointermove", this._boundPointerMove);
    canvas.addEventListener("pointercancel", this._boundPointerCancel);
    /** Orbit: count of active touch pointers on canvas (pinch = no tap-fire). */
    this._orbitTouchCount = 0;
    this._orbitTouchMulti = false;
    /** @type {{ pointerId: number, x0: number, y0: number, t0: number, moved: boolean } | null} */
    this._orbitTapCandidate = null;
    /** Flight: primary touch id driving mouselook while charging. */
    this._flightTouchLookId = null;
    /** @type {{ x: number, y: number } | null} */
    this._flightTouchLast = null;
    /** @type {number | null} flight mode: press time for charge */
    this._shipLaserHoldStart = null;

    this.skyboxLoaded = false;
    /** @type {boolean} */
    this._earthClarity = false;

    /** Pilot mode: fly hull into the planet */
    this.flightMode = false;
    /** Simulation frozen while pause overlay is open */
    this._paused = false;
    /** @type {THREE.Group | null} */
    this.playerShip = null;
    this.shipVelocity = new THREE.Vector3();
    this._shipRamDamage = 14;
    this._collisionCd = 0;
    this._shipLaserCd = 0;
    /** @type {{ file: string, damage: number }[]} */
    this._shipProjectileSlots = [{ file: SHIP_LASER_FILE, damage: SHIP_LASER_DAMAGE }];
    this._camSmooth = new THREE.Vector3();
    this._flightLook = new THREE.Euler(0, 0, 0, "YXZ");

    /** @type {Set<string>} */
    this._keys = new Set();
    this._mouseDX = 0;
    this._mouseDY = 0;
    /** Timestamp of last pointer-lock exit (Esc / programmatic); immediate re-request throws SecurityError. */
    this._pointerLockExitAt = 0;
    this._pointerWasLocked = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._pointerLockRetryTimer = null;

    this._onKeyDown = (e) => {
      if (!this.flightMode || this._paused) return;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this._keys.add("shift");
        e.preventDefault();
        return;
      }
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        this._keys.add(k);
        e.preventDefault();
      }
    };
    this._onKeyUp = (e) => {
      if (this._paused) return;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this._keys.delete("shift");
        return;
      }
      this._keys.delete(e.key.toLowerCase());
    };
    this._onMouseMove = (e) => {
      if (this._paused) return;
      if (document.pointerLockElement !== this.canvas) return;
      if (this.flightMode) {
        this._mouseDX += e.movementX;
        this._mouseDY += e.movementY;
        return;
      }
      if (!this.controls.enabled) return;
      const el = this.canvas;
      const k =
        (Math.PI * 2 * Math.abs(this.controls.rotateSpeed)) / Math.max(1, el.clientHeight);
      /** @type {{ _rotateLeft: (a: number) => void, _rotateUp: (a: number) => void }} */
      const oc = this.controls;
      oc._rotateLeft(e.movementX * k);
      oc._rotateUp(e.movementY * k);
    };
    this._onPointerLockChange = () => {
      const locked = document.pointerLockElement === this.canvas;
      if (!this.flightMode) {
        this.controls.enableRotate = !locked;
      }
      if (!locked) {
        this._mouseDX = 0;
        this._mouseDY = 0;
        if (this._pointerWasLocked) {
          this._pointerLockExitAt = performance.now();
        }
      }
      this._pointerWasLocked = locked;
    };

    document.addEventListener("mousemove", this._onMouseMove);
    document.addEventListener("pointerlockchange", this._onPointerLockChange);
  }

  isFlightMode() {
    return this.flightMode;
  }

  /**
   * @param {boolean} p
   */
  setPaused(p) {
    this._paused = p;
    if (p) {
      this._keys.clear();
      this._mouseDX = 0;
      this._mouseDY = 0;
      this._shipLaserHoldStart = null;
      this._orbitTouchCount = 0;
      this._orbitTouchMulti = false;
      this._orbitTapCandidate = null;
      this._flightTouchLookId = null;
      this._flightTouchLast = null;
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    }
  }

  isPaused() {
    return this._paused;
  }

  /**
   * @param {boolean} enabled
   * @param {{
   *   hullFile: string,
   *   accessoryMounts: { mountFile: string, weaponFile: string, damage: number }[],
   *   ramDamage: number,
   *   primaryWeapon?: { file: string, damage: number } | null,
   * } | null} loadout
   */
  async setFlightMode(enabled, loadout) {
    if (enabled === this.flightMode && !loadout) return;

    if (!enabled) {
      if (this.flightMode) this._unbindFlightInput();
      this.flightMode = false;
      this.controls.enabled = true;
      this.controls.enableRotate = document.pointerLockElement !== this.canvas;
      this._shipLaserHoldStart = null;
      this._keys.delete("shift");
      this._clearHyperspeedVisuals();
      if (this.playerShip) {
        this.scene.remove(this.playerShip);
        this.playerShip = null;
      }
      this.shipVelocity.set(0, 0, 0);
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      return;
    }

    const wasFlight = this.flightMode;
    this.flightMode = true;
    this._clearMonsters();
    this._clearSatellites();
    this._clearProjectiles();
    this._clearBlackHole();
    this.controls.enabled = false;
    if (!wasFlight) this._bindFlightInput();
    if (loadout) {
      this._shipRamDamage = loadout.ramDamage;
      await this._rebuildPlayerShip(loadout);
    }
    this._respawnShip();
  }

  _bindFlightInput() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
  }

  _unbindFlightInput() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
  }

  /**
   * @param {string} hullFile
   */
  async _ensureStarshipHull(hullFile) {
    const key = `hull:${hullFile}:s${STARSHIP_VISUAL_SCALE}`;
    if (this.weaponCache.has(key)) return this.weaponCache.get(key);
    const gltf = await loader.loadAsync(assetUrl(hullFile));
    const template = gltf.scene;
    template.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = false;
        c.frustumCulled = true;
      }
    });
    _box.setFromObject(template);
    const size = _vec.subVectors(_box.max, _box.min).length();
    const target = 1.45 * STARSHIP_VISUAL_SCALE;
    if (size > 0.001) template.scale.setScalar(target / size);
    const g = new THREE.Group();
    g.add(template);
    this.weaponCache.set(key, g);
    return g;
  }

  /**
   * @param {{
   *   hullFile: string,
   *   accessoryMounts: { mountFile: string, weaponFile: string, damage: number }[],
   *   primaryWeapon?: { file: string, damage: number } | null,
   * }} loadout
   */
  async _rebuildPlayerShip(loadout) {
    const { hullFile, accessoryMounts = [] } = loadout;
    if (this.playerShip) {
      this.scene.remove(this.playerShip);
      this.playerShip = null;
    }

    const hullTpl = await this._ensureStarshipHull(hullFile);
    const hull = hullTpl.clone(true);
    this.playerShip = new THREE.Group();
    this.playerShip.add(hull);

    const sorted = [...accessoryMounts].sort((a, b) => {
      const ia = STARSHIP_ACCESSORY_PRIORITY.indexOf(a.mountFile);
      const ib = STARSHIP_ACCESSORY_PRIORITY.indexOf(b.mountFile);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    let noseIndex = 0;
    for (const spec of sorted) {
      const file = spec.mountFile;
      const accTpl = await this.ensureWeaponModel(file);
      const acc = accTpl.clone(true);
      const layout = STARSHIP_ACCESSORY_LAYOUT[file] ?? {
        pos: [0, 0, -0.35],
        rot: [0, 0, 0],
        scale: 0.5,
      };
      const s = STARSHIP_VISUAL_SCALE;
      acc.position.set(layout.pos[0] * s, layout.pos[1] * s, layout.pos[2] * s);
      acc.rotation.set(layout.rot[0], layout.rot[1], layout.rot[2]);
      const isNose =
        file.includes("Dual_barrel") ||
        file.includes("Laser_cannon") ||
        file.includes("laser_cannon");
      if (isNose && noseIndex > 0) {
        acc.position.x += noseIndex % 2 === 0 ? 0.22 * s : -0.22 * s;
        acc.position.y += 0.04 * noseIndex * s;
      }
      if (isNose) noseIndex += 1;
      acc.scale.multiplyScalar(layout.scale * s);
      acc.visible = false;
      this.playerShip.add(acc);
    }

    const accSlots = sorted.map((spec) => ({
      file: spec.weaponFile,
      damage: spec.damage,
    }));
    const primary = loadout.primaryWeapon;
    if (primary) {
      this._shipProjectileSlots = [primary, ...accSlots];
    } else if (accSlots.length > 0) {
      this._shipProjectileSlots = accSlots;
    } else {
      this._shipProjectileSlots = [{ file: SHIP_LASER_FILE, damage: SHIP_LASER_DAMAGE }];
    }

    this.scene.add(this.playerShip);
  }

  _respawnShip() {
    if (!this.playerShip || !this.planetRoot) return;
    const r = this.planetRadius + 6.2 * PLANET_SCENE_MULT;
    this.playerShip.position.set(0, r * 0.28, r);
    this.shipVelocity.set(0, 0, 0);
    this.playerShip.lookAt(0, 0, 0);
    this._flightLook.setFromQuaternion(this.playerShip.quaternion, "YXZ");

    const back = _vec.copy(this.playerShip.position).normalize().multiplyScalar(-1);
    this._camSmooth
      .copy(this.playerShip.position)
      .addScaledVector(back, 5.5 * PLANET_SCENE_MULT * STARSHIP_CAM_DIST_MULT)
      .add(new THREE.Vector3(0, 1.15 * PLANET_SCENE_MULT * STARSHIP_CAM_DIST_MULT, 0));
    this.camera.position.copy(this._camSmooth);
    this.camera.lookAt(this.playerShip.position);
  }

  /**
   * Recompute μ and softening after {@link loadPlanet} (radius drives the field).
   */
  _recomputeGravityParameters() {
    this.gravity.recompute(this.planetRadius);
  }

  /**
   * Circular-orbit tangential velocity around a point mass (random phase in the orbital plane).
   * @param {THREE.Vector3} worldPos
   * @param {THREE.Vector3} bodyPos
   * @param {number} mu
   * @param {THREE.Vector3} velOut
   */
  _orbitalVelocityAroundBody(worldPos, bodyPos, mu, velOut) {
    const rVec = _tmpImpact.copy(worldPos).sub(bodyPos);
    const dist = Math.max(rVec.length(), 0.06);
    const vMag = Math.sqrt(mu / dist) * (0.88 + Math.random() * 0.22);
    const rad = _chargeDir.copy(rVec).multiplyScalar(1 / dist);
    if (Math.abs(rad.y) < 0.85) _vec2.set(0, 1, 0);
    else _vec2.set(1, 0, 0);
    const tang = _crVWorld.copy(_vec2).cross(rad).normalize();
    const bitan = _crToOrigin.copy(rad).cross(tang).normalize();
    const ang = Math.random() * Math.PI * 2;
    velOut
      .copy(tang)
      .multiplyScalar(Math.cos(ang) * vMag)
      .addScaledVector(bitan, Math.sin(ang) * vMag);
    return velOut;
  }

  /**
   * Composite planet field (multi-layer + J₂) + optional black hole (Plummer).
   * @param {THREE.Vector3} worldPos
   * @param {THREE.Vector3} out
   * @param {number} [planetMul=1]
   * @param {number} [blackHoleMul] If omitted, uses `planetMul`.
   */
  _spaceGravityAcceleration(worldPos, out, planetMul = 1, blackHoleMul) {
    out.set(0, 0, 0);
    if (!this.planetRoot || this.health <= 0) return out;
    const bh = this._blackHole;
    const bhM = blackHoleMul === undefined ? planetMul : blackHoleMul;
    this.gravity.sample(worldPos, out, {
      planetMul,
      blackHoleMul: bhM,
      blackHolePos: bh?.group ? bh.group.position : null,
    });
    return out;
  }

  _clearHyperspeedVisuals() {
    this._hyperBlend = 0;
    if (!this._hyperFx) return;
    this._hyperFx.group.visible = false;
    this._hyperFx.mat.opacity = 0;
    this._hyperFx.heatMat.opacity = 0;
    this._hyperFx.ringMat.opacity = 0;
    this._hyperFx.light.intensity = 0;
    this._hyperFx.rimLight.intensity = 0;
    this.camera.fov = this._flightBaseFov;
    this.camera.updateProjectionMatrix();
  }

  /**
   * @param {number} dt
   */
  _tickHyperspeedFx(dt) {
    const fx = this._hyperFx;
    const blend = this._hyperBlend;
    const { positions, velocities, streakCount, heatPos, heatVel, heatCount } = fx;
    const wrapHi = 16;
    const wrapLo = -72;
    const scrollMul = 1 + PACE.hyperStreakScrollMul * blend * blend;
    const scroll = blend * dt * scrollMul;
    const scrollHeat = scroll * 1.65;

    const respawnCold = (i6) => {
      const bx = (Math.random() - 0.5) * 34;
      const by = (Math.random() - 0.5) * 22;
      const bz = wrapLo - Math.random() * 40;
      const len = 2 + Math.random() * 12;
      positions[i6] = bx;
      positions[i6 + 1] = by;
      positions[i6 + 2] = bz;
      positions[i6 + 3] = bx * (0.92 + Math.random() * 0.08);
      positions[i6 + 4] = by * (0.92 + Math.random() * 0.08);
      positions[i6 + 5] = bz + len;
    };

    const respawnHeat = (i6) => {
      const bx = (Math.random() - 0.5) * 26;
      const by = (Math.random() - 0.5) * 16;
      const bz = wrapLo - Math.random() * 36;
      const len = 1.2 + Math.random() * 9;
      heatPos[i6] = bx;
      heatPos[i6 + 1] = by;
      heatPos[i6 + 2] = bz;
      heatPos[i6 + 3] = bx * (0.9 + Math.random() * 0.1);
      heatPos[i6 + 4] = by * (0.9 + Math.random() * 0.1);
      heatPos[i6 + 5] = bz + len;
    };

    for (let i = 0; i < streakCount; i++) {
      const v = velocities[i];
      const dz = v * scroll;
      const i6 = i * 6;
      positions[i6 + 2] += dz;
      positions[i6 + 5] += dz;
      const zMin = Math.min(positions[i6 + 2], positions[i6 + 5]);
      if (zMin > wrapHi) respawnCold(i6);
    }
    fx.geo.attributes.position.needsUpdate = true;

    for (let i = 0; i < heatCount; i++) {
      const v = heatVel[i];
      const dz = v * scrollHeat;
      const i6 = i * 6;
      heatPos[i6 + 2] += dz;
      heatPos[i6 + 5] += dz;
      const zMin = Math.min(heatPos[i6 + 2], heatPos[i6 + 5]);
      if (zMin > wrapHi) respawnHeat(i6);
    }
    fx.heatGeo.attributes.position.needsUpdate = true;

    const punch = blend * blend;
    const t = this._visualTime.value;
    const warpPulse = 0.92 + Math.sin(t * (14 + punch * 22)) * 0.08 * punch;

    fx.mat.opacity = 0.14 + punch * 0.62;
    const c = 0.28 + punch * 0.72;
    fx.mat.color.setRGB(0.08 + 0.22 * c, 0.38 + 0.5 * c, 0.82 + 0.18 * c);

    fx.heatMat.opacity = punch * (0.35 + 0.42 * warpPulse);
    fx.heatMat.color.setHSL(0.07 + punch * 0.04, 0.95, 0.52 + punch * 0.28);

    fx.ringMat.opacity = punch * (0.62 + 0.18 * warpPulse);
    fx.ringMat.color.setHSL(0.54 - punch * 0.1, 0.82, 0.48 + punch * 0.28);

    fx.ring.rotation.z += dt * (4.5 + punch * 28) * warpPulse;
    fx.ring2.rotation.z -= dt * (3.2 + punch * 22);
    fx.ring3.rotation.z += dt * (6.8 + punch * 36);
    fx.ring.scale.setScalar((1 + punch * 0.48) * warpPulse);
    fx.ring2.scale.setScalar(1.55 * (1 + punch * 0.34) * (0.98 + 0.04 * Math.sin(t * 9)));
    fx.ring3.scale.setScalar(0.62 * (1 + punch * 0.55) * (1.04 - punch * 0.06 * Math.sin(t * 17)));

    fx.light.intensity = punch * (8 + 6 * warpPulse);
    fx.light.distance = 12 + punch * 62;
    fx.light.color.setHSL(0.55, 0.75, 0.55 + punch * 0.2);

    fx.rimLight.intensity = punch * (5 + 4 * warpPulse);
    fx.rimLight.distance = 8 + punch * 48;
  }

  _updateFlight(dt) {
    if (!this.flightMode || !this.playerShip || !this.planetRoot || this.health <= 0) return;

    const ship = this.playerShip;
    const sens = 0.0018 * PACE.flightMouse;
    this._flightLook.y += this._mouseDX * sens;
    this._flightLook.x += this._mouseDY * sens;
    this._flightLook.x = Math.max(-Math.PI / 2.15, Math.min(Math.PI / 2.15, this._flightLook.x));
    this._mouseDX = 0;
    this._mouseDY = 0;

    const yawKey = (this._keys.has("a") ? 1 : 0) - (this._keys.has("d") ? 1 : 0);
    const pitchKey = (this._keys.has("arrowup") ? 1 : 0) - (this._keys.has("arrowdown") ? 1 : 0);
    const rollKey = (this._keys.has("arrowleft") ? 1 : 0) - (this._keys.has("arrowright") ? 1 : 0);
    this._flightLook.y += yawKey * 1.35 * PACE.flightSteer * dt;
    this._flightLook.x += pitchKey * 1.1 * PACE.flightSteer * dt;
    this._flightLook.x = Math.max(-Math.PI / 2.15, Math.min(Math.PI / 2.15, this._flightLook.x));
    ship.rotation.set(this._flightLook.x, this._flightLook.y, rollKey * 0.08, "YXZ");

    const q = ship.quaternion;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(q);

    const thrust = (this._keys.has("w") ? 1 : 0) - (this._keys.has("s") ? 0.45 : 0);
    const hyper = this._keys.has("shift");
    const accelMul = hyper ? PACE.hyperSpeedMul : 1;
    const maxSpdMul = hyper ? PACE.hyperSpeedMul : 1;
    const accel = 26 * PACE.flightAccel;
    if (thrust !== 0) {
      this.shipVelocity.addScaledVector(forward, thrust * accel * dt * accelMul);
    }

    this._spaceGravityAcceleration(ship.position, _vec2);
    _vec2.multiplyScalar(GRAVITY.gravityFlightMul);
    this.shipVelocity.addScaledVector(_vec2, dt);
    const bhG = this._blackHole;
    if (bhG?.group) {
      this.gravity.appendLenseThirring(
        ship.position,
        this.shipVelocity,
        bhG.group.position,
        this.gravity.muBlackHole(1),
        dt,
        _lenseDv,
      );
      this.shipVelocity.add(_lenseDv);
    }

    const spd = this.shipVelocity.length();
    const maxSpd = 42 * PACE.flightMaxSpeed * maxSpdMul * GRAVITY.gravityMaxSpeedMul;
    if (spd > maxSpd) this.shipVelocity.multiplyScalar(maxSpd / spd);

    const drag =
      thrust === 0 ? PACE.flightDrag * PACE.flightDragCoastMul : PACE.flightDrag;
    this.shipVelocity.multiplyScalar(Math.exp(-drag * dt));
    ship.position.addScaledVector(this.shipVelocity, dt);

    const hitR = 0.55 * STARSHIP_VISUAL_SCALE;
    const dist = ship.position.length();
    this._collisionCd = Math.max(0, this._collisionCd - dt);
    if (dist < this.planetRadius * 1.28 + hitR && this._collisionCd <= 0) {
      _shipToPlanetRay.copy(ship.position).normalize().negate();
      const hullHit = this._raycastPlanetMeshesFirst(
        ship.position,
        _shipToPlanetRay,
        this.planetRadius * 3.5,
      );
      if (hullHit && hullHit.distance < hitR + 0.08) {
        this._collisionCd = 0.65 * PACE.ramCd;
        const surface = hullHit.point.clone();
        let sn = _forkTan.copy(hullHit.face.normal).transformDirection(hullHit.object.matrixWorld).normalize();
        if (sn.dot(_shipToPlanetRay) > 0) sn.negate();
        const intensity = Math.min(4.5, 0.5 + this._shipRamDamage / 4);
        this._impactFx(surface, intensity, "starship_ram", "", 1, sn);

        this.health = Math.max(0, this.health - this._shipRamDamage);
        this.callbacks.onHealthChange(this.health);
        this._planetDamageVisual(this.health / this.maxHealth);

        ship.position
          .copy(surface)
          .addScaledVector(sn, (2.1 + 0.55 * (STARSHIP_VISUAL_SCALE - 1)) * PLANET_SCENE_MULT);
        this.shipVelocity.addScaledVector(sn, 14 * PACE.ramKnockback);

        if (this.health <= 0 && this.planetRoot) {
          this.scene.remove(this.planetRoot);
          this.planetRoot = null;
          if (this.playerShip) {
            this.scene.remove(this.playerShip);
            this.playerShip = null;
          }
          this._clearMonsters();
          this._clearSatellites();
          this._spawnFinalDebris();
          this.callbacks.onDestroyed();
          this.flightMode = false;
          this.controls.enabled = true;
          this._unbindFlightInput();
          this._clearHyperspeedVisuals();
          if (document.pointerLockElement === this.canvas) document.exitPointerLock();
          return;
        }
      }
    }

    const thrusting = thrust > 0.02;
    const targetHyperBlend = hyper ? (thrusting ? 1 : 0.4) : 0;
    const hs = PACE.hyperBlendSpeed;
    this._hyperBlend += (targetHyperBlend - this._hyperBlend) * (1 - Math.exp(-hs * dt));
    const fovTarget = this._flightBaseFov + PACE.hyperFovBoost * this._hyperBlend * this._hyperBlend;
    this.camera.fov += (fovTarget - this.camera.fov) * (1 - Math.exp(-11 * dt));
    this.camera.updateProjectionMatrix();
    const showHyper = this._hyperBlend > 0.03;
    this._hyperFx.group.visible = showHyper;
    if (showHyper) this._tickHyperspeedFx(dt);

    if (hyper && thrusting && this._hyperBlend > 0.12) {
      const sh = (0.05 + this._hyperBlend * this._hyperBlend * 0.22) * (0.85 + Math.random() * 0.3);
      this._shake = Math.max(this._shake, sh);
    }

    const camZ = 5.8 * PLANET_SCENE_MULT * STARSHIP_CAM_DIST_MULT;
    const camY = 1.35 * PLANET_SCENE_MULT * STARSHIP_CAM_DIST_MULT;
    const camTarget = _vec
      .copy(ship.position)
      .add(new THREE.Vector3(0, 0, camZ).applyQuaternion(q))
      .add(new THREE.Vector3(0, camY, 0));
    this._camSmooth.lerp(camTarget, 1 - Math.exp(-PACE.flightCamLerp * dt));
    this.camera.position.copy(this._camSmooth);
    this.camera.lookAt(ship.position);
  }

  /**
   * @param {number} holdSec time primary button was held (seconds)
   */
  async _fireShipLaser(holdSec) {
    if (!this.flightMode || !this.playerShip || !this.planetRoot || this.health <= 0) return;
    if (this._shipLaserCd > 0) return;

    const charge = laserCharge01FromHold(holdSec);
    if (charge == null) return;
    const { speed: spdMul, damage: dmgMul } = laserPowerFromCharge(charge);

    const ship = this.playerShip;
    const q = ship.quaternion;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);

    const slots = this._shipProjectileSlots;
    const n = slots.length;
    const noseZ = -1.35 * PLANET_SCENE_MULT * STARSHIP_VISUAL_SCALE;
    const baseMuzzle = new THREE.Vector3(0, 0, noseZ).applyQuaternion(q).add(ship.position);
    const muzzleHit = this._raycastPlanetMeshesFirst(baseMuzzle, forward, 1e9);
    if (!muzzleHit) return;

    const pushBolt = (proj, dir, slotDmg, wFile) => {
      const styleKey = explosionStyleFromWeaponFile(wFile);
      const speed = (24 + Math.random() * 5) * PACE.projectileSpeed * spdMul;
      const velocity = new THREE.Vector3().copy(dir).setLength(speed);
      this.projectiles.push({
        mesh: proj,
        velocity,
        damage: slotDmg * dmgMul,
        ttl: 8 * PACE.projectileTtl,
        explosionStyle: styleKey,
        weaponFile: wFile,
      });
    };

    await Promise.all(
      slots.map(async (slot, i) => {
        const lateral =
          (i - (n - 1) / 2) * 0.24 * PLANET_SCENE_MULT * STARSHIP_VISUAL_SCALE;
        const vBias =
          Math.abs(i - (n - 1) / 2) * 0.05 * PLANET_SCENE_MULT * STARSHIP_VISUAL_SCALE;
        const muzzle = baseMuzzle.clone().addScaledVector(right, lateral).addScaledVector(up, vBias);

        if (slot.file === TORPEDO_SPREAD) {
          const template = await this.ensureWeaponModel(slot.file);
          const axis = up.clone().normalize();
          for (let j = -2; j <= 2; j++) {
            const proj = template.clone(true);
            const qSpread = new THREE.Quaternion().setFromAxisAngle(axis, j * 0.1);
            const dirJ = forward.clone().applyQuaternion(qSpread);
            proj.position.copy(muzzle).addScaledVector(dirJ, 0.12 * Math.abs(j));
            proj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dirJ);
            this.scene.add(proj);
            const styleKey = explosionStyleFromWeaponFile(slot.file);
            const speed = (18 + Math.random() * 4) * PACE.projectileSpeed * spdMul * 0.72;
            const velocity = dirJ.normalize().multiplyScalar(speed);
            this.projectiles.push({
              mesh: proj,
              velocity,
              damage: slot.damage * dmgMul * 0.38,
              ttl: 8 * PACE.projectileTtl,
              explosionStyle: styleKey,
              weaponFile: slot.file,
            });
          }
          return;
        }

        if (isBuiltinWeaponFile(slot.file)) {
          const template = await this.ensureWeaponModel(slot.file);
          await this._spawnArsenalVolleyCore(
            slot.file,
            slot.damage,
            template,
            muzzle.clone(),
            forward,
            spdMul,
            dmgMul,
            true,
          );
          return;
        }

        const template = await this.ensureWeaponModel(slot.file);
        const proj = template.clone(true);
        proj.position.copy(muzzle);
        proj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), forward);
        this.scene.add(proj);
        pushBolt(proj, forward, slot.damage, slot.file);
      }),
    );

    this._shipLaserCd = SHIP_LASER_COOLDOWN;
  }

  /**
   * @param {string} planetFile
   */
  _isEarthPlanet(planetFile) {
    const n = planetFile.replace(/\\/g, "/");
    return n.endsWith("Earth.glb") || n.includes("/Earth.glb");
  }

  /**
   * Earth: stronger sun, less fill haze, neutral sunlight, sharper textures.
   * @param {boolean} isEarth
   */
  _setEarthClarityMode(isEarth) {
    this._earthClarity = isEarth;
    this._applyBaseExposure();
  }

  _baseExposureValue() {
    return this._earthClarity ? 1.22 : this._defaultExposure;
  }

  _applyBaseExposure() {
    if (this._earthClarity) {
      this.ambientLight.intensity = 0.42;
      this.ambientLight.color.setHex(0x5878a8);
      this.sun.intensity = 1.82;
      this.sun.color.setHex(0xffffff);
      this.rim.intensity = 0.24;
    } else {
      this.ambientLight.intensity = 0.58;
      this.ambientLight.color.setHex(0x6080c0);
      this.sun.intensity = 1.55;
      this.sun.color.setHex(0xfff8f0);
      this.rim.intensity = 0.45;
    }
    this.renderer.toneMappingExposure = this._baseExposureValue() + this._exposurePulse;
  }

  /**
   * @param {THREE.Object3D} root
   * @param {{ earth: boolean }} opts
   */
  /**
   * GLTF often assigns aoMap/lightMap without uv2; MeshStandardMaterial then fails fragment compile.
   * Also strips physical features that break on some drivers.
   * @param {THREE.Object3D} root
   */
  _repairPlanetGltfMaterials(root) {
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const geo = obj.geometry;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];

      let wantUv2 = false;
      let needsTangent = false;
      for (const m of mats) {
        if (!m) continue;
        if (m.aoMap || m.lightMap) wantUv2 = true;
        if (m.normalMap) needsTangent = true;
      }
      if (wantUv2 && geo?.attributes?.uv && !geo.attributes.uv2) {
        const uv = geo.attributes.uv;
        geo.setAttribute("uv2", typeof uv.clone === "function" ? uv.clone() : uv);
      }
      if (needsTangent && geo?.attributes?.uv && !geo.attributes.tangent) {
        try {
          geo.computeTangents();
        } catch {
          for (const m of mats) {
            if (m) m.normalMap = null;
          }
        }
      }

      for (const m of mats) {
        if (!m) continue;
        if (m.isMeshPhysicalMaterial) {
          m.transmission = 0;
          m.thickness = 0;
          m.attenuationDistance = Number.POSITIVE_INFINITY;
          m.clearcoat = 0;
          m.iridescence = 0;
          if (typeof m.sheen === "number") m.sheen = 0;
          if (typeof m.anisotropy === "number") m.anisotropy = 0;
        }
        m.needsUpdate = true;
      }
    });
  }

  _tunePlanetMaterials(root, opts) {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const texKeys = [
      "map",
      "normalMap",
      "roughnessMap",
      "metalnessMap",
      "emissiveMap",
      "aoMap",
    ];
    root.traverse((c) => {
      if (!c.isMesh || !c.material) return;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of mats) {
        for (const key of texKeys) {
          const tex = m[key];
          if (tex && tex.isTexture) {
            tex.anisotropy = maxAniso;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.generateMipmaps = true;
          }
        }
        if (opts.earth && m.isMeshStandardMaterial) {
          m.envMapIntensity = Math.max(m.envMapIntensity ?? 1, 1);
          const r = m.roughness ?? 1;
          m.roughness = Math.min(0.92, r * 0.88);
        }
      }
    });
  }

  /**
   * CSS pixels for the canvas element — matches layout in embedded / split previews where
   * `window.innerWidth` can disagree with the real draw surface.
   */
  _canvasCssSize() {
    const r = this.canvas.getBoundingClientRect();
    let w = Math.round(r.width);
    let h = Math.round(r.height);
    if (w < 2 || h < 2) {
      w = Math.max(2, window.innerWidth || 640);
      h = Math.max(2, window.innerHeight || 480);
    }
    return { w, h };
  }

  _resize() {
    const { w, h } = this._canvasCssSize();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._maxPixelRatio));
    this.renderer.setSize(w, h, true);
  }

  _planetMeshesReadyForRaycast() {
    return !!(this.planetRoot && this.health > 0 && this._planetMeshes.length);
  }

  /**
   * @param {THREE.Vector3} origin
   * @param {THREE.Vector3} direction unit not required; normalized internally
   * @param {number} [maxDist]
   * @returns {THREE.Intersection | null}
   */
  _raycastPlanetMeshesFirst(origin, direction, maxDist = 1e9) {
    if (!this._planetMeshesReadyForRaycast()) return null;
    _chargeDir.copy(direction).normalize();
    this.raycaster.set(origin, _chargeDir);
    this.raycaster.near = 0;
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(this._planetMeshes, false);
    return hits.length ? hits[0] : null;
  }

  /**
   * Moving projectile / line segment vs planet triangles.
   * @param {THREE.Vector3} fromWorld
   * @param {THREE.Vector3} toWorld
   * @param {THREE.Vector3} outPoint
   * @param {THREE.Vector3} outNormal outward surface normal (world)
   * @returns {boolean}
   */
  _segmentHitPlanetSurface(fromWorld, toWorld, outPoint, outNormal) {
    if (!this._planetMeshesReadyForRaycast()) return false;
    _chargeDir.subVectors(toWorld, fromWorld);
    const segLen = _chargeDir.length();
    if (segLen < 1e-9) return false;
    _chargeDir.multiplyScalar(1 / segLen);
    this.raycaster.set(fromWorld, _chargeDir);
    this.raycaster.near = 0;
    this.raycaster.far = segLen + 0.025;
    const hits = this.raycaster.intersectObjects(this._planetMeshes, false);
    if (!hits.length) return false;
    const h = hits[0];
    outPoint.copy(h.point);
    outNormal.copy(h.face.normal).transformDirection(h.object.matrixWorld).normalize();
    if (outNormal.dot(_chargeDir) > 0) outNormal.negate();
    return true;
  }

  /**
   * Orbit camera: screen ray must hit planet geometry (mesh-accurate).
   * @param {number} clientX
   * @param {number} clientY
   * @param {THREE.Vector3} aimOut world intersection on mesh
   * @param {THREE.Vector3} [normalOut] outward unit normal at hit
   * @returns {boolean}
   */
  _orbitPointerToPlanetAim(clientX, clientY, aimOut, normalOut = null) {
    if (!this._planetMeshesReadyForRaycast()) return false;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this._planetMeshes, false);
    if (hits.length) {
      const h = hits[0];
      aimOut.copy(h.point);
      if (normalOut) {
        normalOut.copy(h.face.normal).transformDirection(h.object.matrixWorld).normalize();
        if (normalOut.dot(this.raycaster.ray.direction) > 0) normalOut.negate();
      }
      return true;
    }
    this._planetHitSphere.center.set(0, 0, 0);
    this._planetHitSphere.radius = this.planetRadius * PLANET_PICK_RADIUS_MULT;
    const fatHit = this.raycaster.ray.intersectSphere(this._planetHitSphere, _tmpImpact);
    if (!fatHit) return false;
    aimOut.copy(fatHit).normalize().multiplyScalar(this.planetRadius);
    if (normalOut) normalOut.copy(aimOut).normalize();
    return true;
  }

  /**
   * For UI gating (e.g. laser charge) in orbit mode.
   * @param {number} clientX
   * @param {number} clientY
   */
  orbitAimHitsPlanet(clientX, clientY) {
    if (!this.planetRoot || this.health <= 0 || this.flightMode) return false;
    return this._orbitPointerToPlanetAim(clientX, clientY, _crImpact);
  }

  /**
   * Step orbit camera distance (mobile zoom buttons). OrbitControls treats
   * negative deltaY as dolly in and positive as dolly out.
   * @param {number} sign +1 = zoom in (closer), -1 = zoom out
   */
  _clearPointerLockRetry() {
    if (this._pointerLockRetryTimer != null) {
      clearTimeout(this._pointerLockRetryTimer);
      this._pointerLockRetryTimer = null;
    }
  }

  /**
   * Browsers reject pointer lock if requested right after unlock; defer slightly and swallow errors.
   */
  _requestPointerLockSafe() {
    if (this._paused || !this.canvas?.requestPointerLock) return;
    this._clearPointerLockRetry();
    const cooldownMs = 450;
    const elapsed = performance.now() - this._pointerLockExitAt;
    const run = () => {
      this._pointerLockRetryTimer = null;
      if (this._paused) return;
      if (document.pointerLockElement === this.canvas) return;
      try {
        const p = this.canvas.requestPointerLock();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch {
        /* ignore */
      }
    };
    if (this._pointerLockExitAt > 0 && elapsed < cooldownMs) {
      this._pointerLockRetryTimer = window.setTimeout(run, cooldownMs - elapsed);
    } else {
      run();
    }
  }

  orbitZoomStep(sign) {
    if (this.flightMode || !this.controls?.enabled || this._paused) return;
    const canvas = this.canvas;
    const r = canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const deltaY = sign > 0 ? -120 : 120;
    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY,
        clientX: cx,
        clientY: cy,
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  /**
   * @param {PointerEvent} e
   */
  _onPointerDown(e) {
    if (this._paused) return;
    if (e.button !== 0) return;
    if (this.flightMode && this.playerShip && this.planetRoot && this.health > 0) {
      const isTouch = e.pointerType === "touch";
      if (!isTouch) {
        if (document.pointerLockElement !== this.canvas) {
          this._requestPointerLockSafe();
        }
      } else {
        this._flightTouchLookId = e.pointerId;
        this._flightTouchLast = { x: e.clientX, y: e.clientY };
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      this._shipLaserHoldStart = performance.now();
      return;
    }
    if (!this.flightMode) {
      if (e.pointerType === "touch") {
        if (!this.planetRoot || this.health <= 0) return;
        this._orbitTouchCount++;
        if (this._orbitTouchCount > 1) this._orbitTouchMulti = true;
        if (this._orbitTouchCount === 1) {
          this._orbitTapCandidate = {
            pointerId: e.pointerId,
            x0: e.clientX,
            y0: e.clientY,
            t0: performance.now(),
            moved: false,
          };
        }
        return;
      }
      if (document.pointerLockElement !== this.canvas) {
        this._requestPointerLockSafe();
        return;
      }
      if (!this.planetRoot || this.health <= 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      window.dispatchEvent(
        new CustomEvent("orbitpointerdown", {
          detail: { clientX: cx, clientY: cy, pointerId: e.pointerId },
        }),
      );
    }
  }

  /**
   * @param {PointerEvent} e
   */
  _onPointerMove(e) {
    if (this._paused) return;
    if (
      this.flightMode &&
      this._flightTouchLookId === e.pointerId &&
      this._flightTouchLast &&
      this.playerShip
    ) {
      this._mouseDX += e.clientX - this._flightTouchLast.x;
      this._mouseDY += e.clientY - this._flightTouchLast.y;
      this._flightTouchLast.x = e.clientX;
      this._flightTouchLast.y = e.clientY;
      return;
    }
    if (
      !this.flightMode &&
      this._orbitTapCandidate &&
      e.pointerId === this._orbitTapCandidate.pointerId
    ) {
      const dx = e.clientX - this._orbitTapCandidate.x0;
      const dy = e.clientY - this._orbitTapCandidate.y0;
      if (dx * dx + dy * dy > 100) this._orbitTapCandidate.moved = true;
    }
  }

  _onPointerUp(e) {
    if (this._paused) return;
    if (e.button !== 0) return;

    if (this.flightMode && this._shipLaserHoldStart != null) {
      if (e.pointerType === "touch" && this._flightTouchLookId === e.pointerId) {
        this._flightTouchLookId = null;
        this._flightTouchLast = null;
        try {
          this.canvas.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      const hold = (performance.now() - this._shipLaserHoldStart) / 1000;
      this._shipLaserHoldStart = null;
      if (this.playerShip && this.planetRoot && this.health > 0) {
        void this._fireShipLaser(hold);
      }
      return;
    }

    if (!this.flightMode && e.pointerType === "touch" && this._orbitTouchCount > 0) {
      this._orbitTouchCount = Math.max(0, this._orbitTouchCount - 1);
      const cand = this._orbitTapCandidate;
      const liftPrimary = cand && e.pointerId === cand.pointerId;
      if (this._orbitTouchCount === 0) {
        const dt = cand ? performance.now() - cand.t0 : 999;
        const shouldTap =
          liftPrimary &&
          cand &&
          !this._orbitTouchMulti &&
          !cand.moved &&
          dt < 520 &&
          this.planetRoot &&
          this.health > 0 &&
          this.orbitAimHitsPlanet(cand.x0, cand.y0);
        if (shouldTap) {
          window.dispatchEvent(
            new CustomEvent("orbitpointerdown", {
              detail: { clientX: cand.x0, clientY: cand.y0, pointerId: cand.pointerId },
            }),
          );
        }
        this._orbitTapCandidate = null;
        this._orbitTouchMulti = false;
      } else if (liftPrimary) {
        this._orbitTapCandidate = null;
      }
    }
  }

  /**
   * @param {PointerEvent} e
   */
  _onPointerCancel(e) {
    if (this._paused) return;
    if (this.flightMode) {
      if (e.pointerType === "touch" && this._flightTouchLookId === e.pointerId) {
        this._flightTouchLookId = null;
        this._flightTouchLast = null;
      }
      if (this._shipLaserHoldStart != null) {
        const hold = (performance.now() - this._shipLaserHoldStart) / 1000;
        this._shipLaserHoldStart = null;
        if (this.playerShip && this.planetRoot && this.health > 0) {
          void this._fireShipLaser(hold);
        }
      }
      return;
    }
    if (e.pointerType === "touch" && this._orbitTouchCount > 0) {
      this._orbitTouchCount = Math.max(0, this._orbitTouchCount - 1);
      if (this._orbitTapCandidate && e.pointerId === this._orbitTapCandidate.pointerId) {
        this._orbitTapCandidate = null;
      }
      if (this._orbitTouchCount === 0) {
        this._orbitTouchMulti = false;
        this._orbitTapCandidate = null;
      }
    }
  }

  _onPointerLeave() {
    if (this._paused) return;
    if (this._shipLaserHoldStart != null) this._shipLaserHoldStart = null;
  }

  async loadSkybox() {
    if (this.skyboxLoaded) return;
    this.skyboxLoaded = true;
    this.scene.background = new THREE.Color(0x030612);
  }

  _disposeCreativePlanetGpu() {
    if (this._creativeMeshesToDispose) {
      for (const mesh of this._creativeMeshesToDispose) {
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
      this._creativeMeshesToDispose = null;
    }
    this._creativeMoons = [];
  }

  _finalizePlanetLoad() {
    this._initPlanetDeformation();
    this._snapshotPlanetMaterialBaselines();
    this._patchPlanetCraterMagmaMaterials();
    this._planetDamageVisual(1);

    this.health = this.maxHealth;
    this.callbacks.onHealthChange(this.health);
    this.controls.target.set(0, 0, 0);
    const m = PLANET_SCENE_MULT;
    this.camera.position.set(
      0,
      this.planetRadius * 0.2 + 1.0 * m,
      this.planetRadius * 1.04 + 4.35 * m,
    );
    this.camera.lookAt(0, 0, 0);
    this.controls.update();
  }

  /**
   * @param {unknown} [creativeRaw]
   */
  async _loadCreativePlanet(creativeRaw) {
    const cfg = normalizeCreativeConfig(
      creativeRaw && typeof creativeRaw === "object" ? creativeRaw : {},
    );
    this._setEarthClarityMode(false);
    const tex = buildCreativePlanetAlbedoTexture(cfg);
    const R = (PLANET_MESH_TARGET * 0.5) * cfg.sizeScale;
    const geo = new THREE.SphereGeometry(R, 128, 80);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: cfg.surfaceRoughness,
      metalness: cfg.surfaceMetalness,
      envMapIntensity: cfg.envMapIntensity,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = "creativePlanet";
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const root = new THREE.Group();
    root.add(mesh);

    const toDispose = [mesh];
    const seed = cfg.seed;

    const moonSizeMul = cfg.moonSize ?? 1;
    const moonDistMul = cfg.moonDistance ?? 1;
    const moonSpeedMul = cfg.moonSpeed ?? 1;

    for (let i = 0; i < cfg.moonCount; i++) {
      const moonR = R * (0.09 + ((seed >>> (i * 3)) & 7) / 70) * moonSizeMul;
      const orbitR = R * (1.42 + i * 0.2 + ((i * 17 + seed) % 13) / 130) * moonDistMul;
      const moonGeo = new THREE.IcosahedronGeometry(moonR, 2);
      const pal = creativeMoonPalette(cfg, i);
      const moonMat = new THREE.MeshStandardMaterial({
        color: pal.color,
        roughness: pal.roughness,
        metalness: pal.metalness,
        emissive: pal.emissive,
        emissiveIntensity: pal.emissiveIntensity,
        envMapIntensity: 0.55,
      });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.castShadow = false;
      moonMesh.receiveShadow = false;
      root.add(moonMesh);
      toDispose.push(moonMesh);

      const rFn = ((cfg.seed * 9301 + 49297 + i * 23456) % 233280) / 233280;
      const tilt = 0.12 + rFn * 0.38;
      const speed = (0.07 + ((i * 3 + seed) % 5) * 0.016) * moonSpeedMul;

      this._creativeMoons.push({
        mesh: moonMesh,
        angle: (i / Math.max(1, cfg.moonCount)) * Math.PI * 2 + rFn,
        speed,
        orbitR,
        tilt,
      });
    }

    this._creativeMeshesToDispose = toDispose;
    this.planetRoot = root;
    this.scene.add(root);
    this._planetMeshes = [mesh];
    this.planetRadius = R;
    this._planetHitSphere.radius = R * PLANET_PICK_RADIUS_MULT;
    this._recomputeGravityParameters();

    this._finalizePlanetLoad();
  }

  /**
   * @param {string} planetFile
   * @param {{ creative?: Record<string, unknown> }} [options]
   */
  async loadPlanet(planetFile, options = {}) {
    if (this.planetRoot) {
      this.scene.remove(this.planetRoot);
      this.planetRoot = null;
    }
    this._disposeCreativePlanetGpu();
    this._clearMonsters();
    this._clearSatellites();
    this._clearProjectiles();
    this._clearBlackHole();
    this._planetDeformTargets = [];
    this._planetNormalsDirty = false;
    this._planetScalePulseActive = false;

    if (planetFile === CREATIVE_PLANET_FILE) {
      await this._loadCreativePlanet(options.creative);
      return;
    }

    const isEarth = this._isEarthPlanet(planetFile);
    this._setEarthClarityMode(isEarth);

    const gltf = await loader.loadAsync(assetUrl(planetFile));
    const root = gltf.scene;
    this._planetMeshes = [];
    root.traverse((c) => {
      if (c.isMesh) {
        this._planetMeshes.push(c);
        c.castShadow = false;
        c.receiveShadow = false;
        if (c.material) {
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          for (const m of mats) {
            if (m.emissive) {
              // Earth: keep more emissive so atmosphere/clouds stay legible, not muddy
              m.emissive.multiplyScalar(isEarth ? 0.52 : 0.15);
            }
          }
        }
      }
    });
    this._repairPlanetGltfMaterials(root);
    this._tunePlanetMaterials(root, { earth: isEarth });
    _box.setFromObject(root);
    const center = _box.getCenter(new THREE.Vector3());
    root.position.sub(center);
    const size = _vec.subVectors(_box.max, _box.min).length();
    const target = PLANET_MESH_TARGET;
    if (size > 0.001) root.scale.setScalar(target / size);
    _box.setFromObject(root);
    this.planetRadius = _vec.subVectors(_box.max, _box.min).length() * 0.5;
    /** Loose bounds only (collisions use {@link _planetMeshes} raycasts). */
    this._planetHitSphere.radius = this.planetRadius * PLANET_PICK_RADIUS_MULT;
    this._recomputeGravityParameters();

    this.planetRoot = new THREE.Group();
    this.planetRoot.add(root);
    this.scene.add(this.planetRoot);

    this._finalizePlanetLoad();
  }

  /**
   * @param {string} weaponFile
   */
  async ensureWeaponModel(weaponFile) {
    const key = weaponFile;
    if (this.weaponCache.has(key)) return this.weaponCache.get(key);
    if (isBuiltinWeaponFile(weaponFile)) {
      const g = createBuiltinWeaponGroup(weaponFile);
      this.weaponCache.set(key, g);
      return g;
    }
    const gltf = await loader.loadAsync(assetUrl(weaponFile));
    const template = gltf.scene;
    template.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = false;
        c.frustumCulled = true;
      }
    });
    _box.setFromObject(template);
    const size = _vec.subVectors(_box.max, _box.min).length();
    const target = 0.55 * (isPlanetShotWeaponFile(weaponFile) ? PLANET_SHOT_MODEL_SCALE : 1);
    if (size > 0.001) template.scale.setScalar(target / size);
    const g = new THREE.Group();
    g.add(template);
    this.weaponCache.set(key, g);
    return g;
  }

  /**
   * Procedural arsenal volley from a fixed origin (orbit camera or ship muzzle).
   * Orbit mode: kinetic ram / mag brake camera kicks run in {@link spawnProjectile} before `origin` is cloned.
   * @param {boolean} fromShip
   */
  async _spawnArsenalVolleyCore(weaponFile, damage, template, origin, baseDir, spdMul, dmgMul, fromShip) {
    const styleKey = explosionStyleFromWeaponFile(weaponFile);
    /**
     * @param {THREE.Object3D} proj
     * @param {THREE.Vector3} dir
     * @param {number} dmgScale
     * @param {number} speedScale
     * @param {{ planetGravMul?: number, gravVisualMul?: number, swirlStr?: number, ricochetLeft?: number }} [extras]
     */
    const pushBolt = (proj, dir, dmgScale, speedScale, extras) => {
      const d = dir.clone().normalize();
      proj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d);
      this.scene.add(proj);
      const speed =
        (fromShip ? 24 + Math.random() * 5 : 22 + Math.random() * 6) *
        PACE.projectileSpeed *
        spdMul *
        speedScale;

      const velocity = new THREE.Vector3().copy(d).multiplyScalar(speed);
      this.projectiles.push({
        mesh: proj,
        velocity,
        damage: damage * dmgMul * dmgScale,
        ttl: 8 * PACE.projectileTtl,
        explosionStyle: styleKey,
        weaponFile,
        planetGravMul: extras?.planetGravMul ?? 1,
        gravVisualMul: extras?.gravVisualMul ?? 1,
        swirlStr: extras?.swirlStr,
        ricochetLeft: extras?.ricochetLeft,
      });
    };

    if (weaponFile === TWIN_SHOT) {
      _forkTan.set(0, 1, 0).cross(baseDir);
      if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(baseDir);
      _forkTan.normalize();
      for (const sign of [1, -1]) {
        const dir = baseDir.clone().addScaledVector(_forkTan, sign * 0.09).normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.8);
        pushBolt(proj, dir, 0.52, 0.98, {});
      }
      return;
    }

    if (weaponFile === NEEDLE_VOLLEY) {
      for (let i = 0; i < 3; i++) {
        const dir = baseDir.clone();
        const sp = 0.06;
        dir.x += (Math.random() - 0.5) * sp;
        dir.y += (Math.random() - 0.5) * sp;
        dir.z += (Math.random() - 0.5) * sp;
        dir.normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.78 + i * 0.02);
        proj.scale.multiplyScalar(0.65);
        pushBolt(proj, dir, 0.32, 1.12, {});
      }
      return;
    }

    if (weaponFile === HEAVY_SLUG) {
      const dir = baseDir.clone();
      const sp = 0.018;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.82);
      proj.scale.multiplyScalar(1.42);
      pushBolt(proj, dir, 1.22, 0.76, { planetGravMul: 1.12, gravVisualMul: 1.06 });
      return;
    }

    if (weaponFile === KINETIC_RAM) {
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(baseDir, 0.85);
      pushBolt(proj, baseDir, 1.02, 1.08, {});
      return;
    }

    if (weaponFile === PULSE_ORB) {
      const dir = baseDir.clone();
      const spread = 0.035;
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.8);
      pushBolt(proj, dir, 1, 1, { swirlStr: 2.9, gravVisualMul: 1.05 });
      return;
    }

    if (weaponFile === TRI_BOLT) {
      _forkTan.set(0, 1, 0).cross(baseDir);
      if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(baseDir);
      _forkTan.normalize();
      _forkPoint.copy(baseDir).cross(_forkTan).normalize();
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2;
        const dir = baseDir
          .clone()
          .addScaledVector(_forkTan, Math.cos(ang) * 0.085)
          .addScaledVector(_forkPoint, Math.sin(ang) * 0.085)
          .normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.8);
        pushBolt(proj, dir, 0.36, 1.01, {});
      }
      return;
    }

    if (weaponFile === RICOCHET_CHIP) {
      const dir = baseDir.clone();
      const sp = 0.022;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.82);
      pushBolt(proj, dir, 0.88, 1.02, { ricochetLeft: 2 });
      return;
    }

    if (weaponFile === METEOR_SPLIT) {
      for (let i = 0; i < 4; i++) {
        const dir = baseDir.clone();
        const sp = 0.11;
        dir.x += (Math.random() - 0.5) * sp;
        dir.y += (Math.random() - 0.5) * sp;
        dir.z += (Math.random() - 0.5) * sp;
        dir.normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.76 + i * 0.015);
        proj.scale.multiplyScalar(0.52 + Math.random() * 0.08);
        pushBolt(proj, dir, 0.23, 0.95, {});
      }
      return;
    }

    if (weaponFile === GRAV_WELL) {
      const dir = baseDir.clone();
      const sp = 0.025;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.81);
      pushBolt(proj, dir, 1.08, 0.64, { planetGravMul: 1.62, gravVisualMul: 1.48 });
      return;
    }

    if (weaponFile === SNIPER_SPIKE) {
      const dir = baseDir.clone();
      const sp = 0.006;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.83);
      pushBolt(proj, dir, 1.3, 1.22, {});
      return;
    }

    if (weaponFile === ECHO_PAIR) {
      const dir = baseDir.clone();
      const sp = 0.012;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      for (const along of [0.72, 0.88]) {
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, along);
        pushBolt(proj, dir, 0.5, 1.04, {});
      }
      return;
    }

    if (weaponFile === QUAD_FAN) {
      _forkTan.set(0, 1, 0).cross(baseDir);
      if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(baseDir);
      _forkTan.normalize();
      _forkPoint.copy(baseDir).cross(_forkTan).normalize();
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.125;
        const dir = baseDir
          .clone()
          .addScaledVector(_forkTan, Math.cos(ang) * 0.095)
          .addScaledVector(_forkPoint, Math.sin(ang) * 0.095)
          .normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.79);
        pushBolt(proj, dir, 0.27, 1.03, {});
      }
      return;
    }

    if (weaponFile === SWIRL_DART) {
      const dir = baseDir.clone();
      const sp = 0.02;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.82);
      pushBolt(proj, dir, 0.96, 1.09, { swirlStr: 4.25, gravVisualMul: 1.08 });
      return;
    }

    if (weaponFile === BUCKSHOT_BURST) {
      for (let i = 0; i < 6; i++) {
        const dir = baseDir.clone();
        const sp = 0.14;
        dir.x += (Math.random() - 0.5) * sp;
        dir.y += (Math.random() - 0.5) * sp;
        dir.z += (Math.random() - 0.5) * sp;
        dir.normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.74 + i * 0.008);
        proj.scale.multiplyScalar(0.42 + Math.random() * 0.06);
        pushBolt(proj, dir, 0.17, 0.92, {});
      }
      return;
    }

    if (weaponFile === MAG_BRAKE) {
      const dir = baseDir.clone();
      const sp = 0.02;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.84);
      pushBolt(proj, dir, 1.14, 0.74, { planetGravMul: 1.18, gravVisualMul: 1.12 });
      return;
    }

    if (weaponFile === PENTA_RING) {
      _forkTan.set(0, 1, 0).cross(baseDir);
      if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(baseDir);
      _forkTan.normalize();
      _forkPoint.copy(baseDir).cross(_forkTan).normalize();
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2;
        const dir = baseDir
          .clone()
          .addScaledVector(_forkTan, Math.cos(ang) * 0.09)
          .addScaledVector(_forkPoint, Math.sin(ang) * 0.09)
          .normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.8);
        pushBolt(proj, dir, 0.21, 1.02, {});
      }
      return;
    }

    if (weaponFile === SKIMMER_DISK) {
      const dir = baseDir.clone();
      const sp = 0.018;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.81);
      pushBolt(proj, dir, 0.8, 1.01, { ricochetLeft: 3 });
      return;
    }

    if (weaponFile === WILD_COMET) {
      const dir = baseDir.clone();
      const sp = 0.028;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.82);
      pushBolt(proj, dir, 0.92, 1.14, { swirlStr: 3.65, gravVisualMul: 1.1 });
      return;
    }

    if (weaponFile === FLAK_CLOUD) {
      for (let i = 0; i < 8; i++) {
        const dir = baseDir.clone();
        const sp = 0.165;
        dir.x += (Math.random() - 0.5) * sp;
        dir.y += (Math.random() - 0.5) * sp;
        dir.z += (Math.random() - 0.5) * sp;
        dir.normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.72 + i * 0.006);
        proj.scale.multiplyScalar(0.35 + Math.random() * 0.08);
        pushBolt(proj, dir, 0.125, 0.9, {});
      }
      return;
    }

    if (weaponFile === GYRO_BALL) {
      const dir = baseDir.clone();
      const sp = 0.024;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.81);
      pushBolt(proj, dir, 1.04, 0.99, {
        swirlStr: 2.35,
        planetGravMul: 1.22,
        gravVisualMul: 1.14,
      });
      return;
    }

    if (weaponFile === HEX_BLOOM) {
      _forkTan.set(0, 1, 0).cross(baseDir);
      if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(baseDir);
      _forkTan.normalize();
      _forkPoint.copy(baseDir).cross(_forkTan).normalize();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const dir = baseDir
          .clone()
          .addScaledVector(_forkTan, Math.cos(ang) * 0.088)
          .addScaledVector(_forkPoint, Math.sin(ang) * 0.088)
          .normalize();
        const proj = template.clone(true);
        proj.position.copy(origin).addScaledVector(dir, 0.79);
        pushBolt(proj, dir, 0.18, 1.01, {});
      }
      return;
    }

    if (weaponFile === RUBY_CHIP) {
      const dir = baseDir.clone();
      const sp = 0.016;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.82);
      pushBolt(proj, dir, 0.74, 1.02, { ricochetLeft: 4 });
      return;
    }

    if (weaponFile === VOID_SPIKE) {
      const dir = baseDir.clone();
      const sp = 0.003;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.84);
      pushBolt(proj, dir, 1.24, 1.2, {});
      return;
    }

    if (weaponFile === SALVO_LINE) {
      _forkTan.set(0, 1, 0).cross(baseDir);
      if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(baseDir);
      _forkTan.normalize();
      for (const t of [-1, 0, 1]) {
        const muzzle = _forkPoint.copy(origin).addScaledVector(_forkTan, t * 0.16);
        const proj = template.clone(true);
        proj.position.copy(muzzle).addScaledVector(baseDir, 0.81);
        pushBolt(proj, baseDir, 0.35, 1.03, {});
      }
      return;
    }

    if (weaponFile === MOLTEN_BLOB) {
      const dir = baseDir.clone();
      const sp = 0.032;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      const proj = template.clone(true);
      proj.position.copy(origin).addScaledVector(dir, 0.8);
      proj.scale.multiplyScalar(1.18);
      pushBolt(proj, dir, 1.06, 0.67, { planetGravMul: 1.48, gravVisualMul: 1.32 });
      return;
    }

    const proj = template.clone(true);
    proj.position.copy(origin);
    const dir = baseDir.clone();
    proj.position.addScaledVector(dir, 0.8);
    const spread = 0.04;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();
    pushBolt(proj, dir, 1, 1, {});
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   * @param {string} weaponFile
   * @param {number} damage
   * @param {number} [laserCharge01] 0…1 for laser weapons; omit for full-power non-laser shots
   */
  async spawnProjectile(clientX, clientY, weaponFile, damage, laserCharge01) {
    if (this.flightMode || !this.planetRoot || this.health <= 0) return;
    if (isBlackHoleWeaponFile(weaponFile)) return;

    let spdMul = 1;
    let dmgMul = 1;
    if (laserCharge01 !== undefined && laserCharge01 !== null) {
      const p = laserPowerFromCharge(laserCharge01);
      spdMul = p.speed;
      dmgMul = p.damage;
    }

    const aim = new THREE.Vector3();
    const surfN = new THREE.Vector3();
    if (!this._orbitPointerToPlanetAim(clientX, clientY, aim, surfN)) return;

    const baseDir = _vec.copy(aim).sub(this.camera.position).normalize();

    if (weaponFile === KINETIC_RAM) {
      this.controls.target.addScaledVector(surfN, this.planetRadius * 0.024);
      this.camera.position.addScaledVector(surfN, this.planetRadius * 0.038);
    } else if (weaponFile === MAG_BRAKE) {
      this.controls.target.addScaledVector(surfN, -this.planetRadius * 0.02);
      this.camera.position.addScaledVector(surfN, -this.planetRadius * 0.032);
    }

    const origin = this.camera.position.clone();
    const template = await this.ensureWeaponModel(weaponFile);
    await this._spawnArsenalVolleyCore(weaponFile, damage, template, origin, baseDir, spdMul, dmgMul, false);
  }

  _disposeBhConsumeAuxLights(bh) {
    if (!bh) return;
    if (bh.bridgeLight) {
      this.scene.remove(bh.bridgeLight);
      bh.bridgeLight = null;
    }
    if (bh.planetRimLight && this.planetRoot) {
      this.planetRoot.remove(bh.planetRimLight);
      bh.planetRimLight = null;
    }
  }

  _clearBlackHole() {
    this._disposeBhConsumeAuxLights(this._blackHole);
    if (this._blackHole?.group) {
      this.scene.remove(this._blackHole.group);
    }
    this._blackHole = null;
    this._bhVertexRef = [];
  }

  /**
   * Large black hole model scaled to the current planet.
   * @param {string} weaponFile
   */
  async _ensureBlackHoleVisual(weaponFile) {
    const key = `bh:${weaponFile}:${Math.round(this.planetRadius * 100)}:${BLACK_HOLE_VISUAL_SCALE}`;
    if (this.weaponCache.has(key)) {
      return /** @type {THREE.Group} */ (this.weaponCache.get(key).clone(true));
    }
    const gltf = await loader.loadAsync(assetUrl(weaponFile));
    const root = gltf.scene;
    root.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = false;
        c.receiveShadow = false;
        c.frustumCulled = false;
      }
    });
    _box.setFromObject(root);
    const size = _vec.subVectors(_box.max, _box.min).length();
    const target = this.planetRadius * 1.05 * BLACK_HOLE_VISUAL_SCALE;
    if (size > 0.001) root.scale.setScalar(target / size);
    const g = new THREE.Group();
    g.add(root);
    this.weaponCache.set(key, g);
    return g.clone(true);
  }

  _snapshotBhVertexRef() {
    this._bhVertexRef = [];
    for (const { mesh } of this._planetDeformTargets) {
      const pos = mesh.geometry.attributes.position;
      if (!pos) continue;
      this._bhVertexRef.push({ mesh, base: new Float32Array(pos.array) });
    }
  }

  /**
   * Roche-style tidal warp: quadrupole bulge, accretion stream pull, spiral striations, shell clamp.
   * @param {number} strength01
   * @param {number} [animT] Wobble phase (seconds); animates fibrils and ripple.
   */
  _applyBlackHoleSpaghettify(strength01, animT = 0) {
    if (!this._blackHole || strength01 < 0.001 || !this._bhVertexRef.length) return;
    const bhPos = this._blackHole.group.position;
    const R = this.planetRadius;
    const bhNorm = _vec2.copy(bhPos).normalize();
    /** No vertex may end up inside this shell around the BH (prevents overshoot / bow-tie). */
    const softR = Math.max(R * 0.042, 0.038);
    const s = strength01;
    const ripple = Math.sin(animT * 2.8);
    const swirlA = animT * 5.5;
    const fibrilA = animT * 8.2;

    for (const { mesh, base } of this._bhVertexRef) {
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      mesh.updateMatrixWorld(true);
      const mw = mesh.matrixWorld;
      _crInvWorld.copy(mw).invert();

      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        _crVWorld.set(bx, by, bz).applyMatrix4(mw);

        _tmpImpact.copy(bhPos).sub(_crVWorld);
        const distToBh = _tmpImpact.length();
        if (distToBh < 1e-5) continue;
        _tmpImpact.multiplyScalar(1 / distToBh);

        const radialLen = _crVWorld.length();
        const radial =
          radialLen > 1e-6
            ? _crToOrigin.copy(_crVWorld).multiplyScalar(1 / radialLen)
            : _bhWorldUp;

        const faceFull = THREE.MathUtils.clamp(radial.dot(bhNorm), -1, 1);
        const falloffNear = Math.max(0, faceFull);
        const falloffPow = Math.pow(falloffNear, 0.82);
        const hemiMix = falloffNear * falloffNear * (3 - 2 * falloffNear);

        const p2 = 0.5 * (3 * faceFull * faceFull - 1);
        const band = 1 + 0.42 * ripple + 0.28 * Math.sin(swirlA + radialLen * 5.5 + faceFull * 4.2);
        const bulge = s * R * 0.2 * p2 * band;
        _crVWorld.addScaledVector(radial, bulge);

        _spagTan.copy(bhNorm).cross(radial);
        if (_spagTan.lengthSq() < 1e-12) _spagTan.set(1, 0, 0).cross(radial);
        if (_spagTan.lengthSq() < 1e-12) _spagTan.set(0, 1, 0);
        _spagTan.normalize();
        _spagBitan.copy(_spagTan).cross(_tmpImpact);
        if (_spagBitan.lengthSq() < 1e-12) _spagBitan.copy(radial).cross(_spagTan);
        _spagBitan.normalize();

        const swirlWt = hemiMix * (1 - Math.abs(faceFull) * 0.55);
        const helix =
          s *
          R *
          0.072 *
          swirlWt *
          Math.sin(swirlA + distToBh * 3.8 + faceFull * 6.5 + radialLen * 3.1);
        _crVWorld.addScaledVector(_spagTan, helix);

        const fibril =
          s *
          R *
          0.038 *
          falloffPow *
          Math.sin(fibrilA * 1.15 + distToBh * 7.2 + i * 0.031);
        _crVWorld.addScaledVector(_spagBitan, fibril);

        const lead = Math.max(0, _tmpImpact.dot(radial));
        const streamBoost = 1 + 0.72 * Math.pow(lead, 1.25);
        const distSoft = Math.max(distToBh, R * 0.055);
        const nearBoost = 1 + 2.05 / (1 + distSoft / (R * 1.95));
        const pull = s * R * 0.34 * falloffPow * nearBoost * streamBoost;
        const maxToward = Math.max(0, distToBh - softR);
        const dp = Math.min(pull, maxToward);
        _crVWorld.addScaledVector(_tmpImpact, dp);

        const tidal = s * R * 0.055 * hemiMix * faceFull;
        _crVWorld.addScaledVector(bhNorm, tidal);

        _forkPoint.copy(bhPos).sub(_crVWorld);
        const dAfter = _forkPoint.length();
        if (dAfter < softR) {
          if (dAfter > 1e-7) {
            _forkPoint.multiplyScalar(softR / dAfter);
            _crVWorld.copy(bhPos).sub(_forkPoint);
          } else {
            _crVWorld.copy(bhPos).addScaledVector(_tmpImpact, -softR);
          }
        }

        _crVWorld.applyMatrix4(_crInvWorld);
        pos.setXYZ(i, _crVWorld.x, _crVWorld.y, _crVWorld.z);
      }
      pos.needsUpdate = true;
    }
    this._planetNormalsDirty = true;
  }

  /**
   * Accretion flakes + dust stream. {@code finale01} scales the pre-explosion “burn” (hotter colors, more particles).
   * @param {number} intensity
   * @param {number} [finale01]
   */
  _spawnBhTidalFlakes(intensity, finale01 = 0) {
    if (!this._blackHole || !this.planetRoot) return;
    const bhPos = this._blackHole.group.position;
    const R = this.planetRadius;
    const f = Math.max(0, Math.min(1, finale01));
    const n = Math.min(56, 7 + Math.floor(intensity * 11 + f * 22));
    const dustN = Math.min(
      PACE.bhAccretionDustPerSpawn + 420,
      70 +
        Math.floor(intensity * (PACE.bhAccretionDustPerSpawn * 0.48)) +
        Math.floor(f * 580),
    );
    const scrapMat = SCRAP_MAT.anomaly;
    this._evictMeshDebris(n + 1);
    const muBh = this.gravity.muBlackHole(1);

    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const surf = new THREE.Vector3(
        R * Math.sin(phi) * Math.cos(theta),
        R * Math.sin(phi) * Math.sin(theta),
        R * Math.cos(phi),
      );
      const geo = Math.random() < 0.5 ? SCRAP_TETRA : SCRAP_ICO;
      const mesh = new THREE.Mesh(geo, scrapMat);
      mesh.position.copy(surf);
      const v = new THREE.Vector3();
      this._orbitalVelocityAroundBody(surf, bhPos, muBh, v);
      const outward = _crImpact.copy(surf).normalize();
      v.addScaledVector(outward, (0.35 + Math.random() * 0.85) * PACE.debrisVel * 0.35);
      const spin = new THREE.Vector3(
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24,
      );
      const life = 3.2 + Math.random() * 3.5;
      this.debris.push({
        mesh,
        velocity: v,
        life,
        maxLife: life,
        spin,
        usesSharedScrap: true,
        bhAccretionOnly: true,
      });
      this.scene.add(mesh);
    }

    const posArr = new Float32Array(dustN * 3);
    const velArr = new Float32Array(dustN * 3);
    for (let i = 0; i < dustN; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const surf = new THREE.Vector3(
        R * Math.sin(phi) * Math.cos(theta),
        R * Math.sin(phi) * Math.sin(theta),
        R * Math.cos(phi),
      );
      const i3 = i * 3;
      posArr[i3] = surf.x;
      posArr[i3 + 1] = surf.y;
      posArr[i3 + 2] = surf.z;
      this._orbitalVelocityAroundBody(surf, bhPos, muBh, _chargePos);
      velArr[i3] = _chargePos.x;
      velArr[i3 + 1] = _chargePos.y;
      velArr[i3 + 2] = _chargePos.z;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    const pSize = Math.max(0.035, Math.min(0.14, R * 0.009));
    const dustCol = new THREE.Color().setHSL(0.58 - f * 0.2, 0.62 + f * 0.32, 0.52 + f * 0.18);
    const dMat = new THREE.PointsMaterial({
      color: dustCol,
      size: pSize * (1 + f * 0.55),
      transparent: true,
      opacity: 0.72 + f * 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const dust = new THREE.Points(dGeo, dMat);
    dust.frustumCulled = false;
    this.scene.add(dust);
    const dustLife = 4.8 + Math.random() * 4 + f * 3.2;
    this.debris.push({
      mesh: dust,
      life: dustLife,
      maxLife: dustLife,
      isBhDust: true,
      bhAccretionOnly: true,
      dustVel: velArr,
      dustParticleSize: pSize,
    });

    if (f > 0.18) {
      const n2 = Math.floor(dustN * (0.28 + f * 0.35));
      const pos2 = new Float32Array(n2 * 3);
      const vel2 = new Float32Array(n2 * 3);
      const muBh2 = this.gravity.muBlackHole(1);
      for (let i = 0; i < n2; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const surf = new THREE.Vector3(
          R * Math.sin(phi) * Math.cos(theta),
          R * Math.sin(phi) * Math.sin(theta),
          R * Math.cos(phi),
        );
        const i3 = i * 3;
        pos2[i3] = surf.x;
        pos2[i3 + 1] = surf.y;
        pos2[i3 + 2] = surf.z;
        this._orbitalVelocityAroundBody(surf, bhPos, muBh2, _chargePos);
        vel2[i3] = _chargePos.x * (1.05 + f * 0.35);
        vel2[i3 + 1] = _chargePos.y * (1.05 + f * 0.35);
        vel2[i3 + 2] = _chargePos.z * (1.05 + f * 0.35);
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute("position", new THREE.BufferAttribute(pos2, 3));
      const hotCol = new THREE.Color().setHSL(0.91 + Math.random() * 0.06, 1, 0.52 + f * 0.12);
      const m2 = new THREE.PointsMaterial({
        color: hotCol,
        size: pSize * (0.65 + f * 0.5),
        transparent: true,
        opacity: 0.55 + f * 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
      const dust2 = new THREE.Points(g2, m2);
      dust2.frustumCulled = false;
      this.scene.add(dust2);
      const life2 = 3.2 + Math.random() * 2.8 + f * 2.4;
      this.debris.push({
        mesh: dust2,
        life: life2,
        maxLife: life2,
        isBhDust: true,
        bhAccretionOnly: true,
        dustVel: vel2,
        dustParticleSize: pSize * 0.82,
      });
    }
  }

  /**
   * Expanding Roche / tension rings between the planet and the black hole during the consume finale.
   * @param {THREE.Vector3} bhPos
   * @param {number} consumeT
   * @param {number} finaleEase 0–1 smoothstepped consume progress
   */
  _spawnBhRocheShockRings(bhPos, consumeT, finaleEase) {
    if (!this._blackHole || finaleEase < 0.06) return;
    const R = this.planetRadius;
    const mid = _chargePos.copy(bhPos).multiplyScalar(0.14 + finaleEase * 0.31);
    const ax = _vec.copy(bhPos).normalize();
    const nRing = finaleEase > 0.78 ? 3 : finaleEase > 0.35 ? 2 : 1;
    for (let r = 0; r < nRing; r++) {
      const inner = R * (0.042 + r * 0.028 + finaleEase * 0.07);
      const outer = inner + R * (0.038 + Math.random() * 0.028);
      const geo = new THREE.RingGeometry(inner, outer, RING_SEGMENTS);
      const hue = (0.82 + r * 0.045 + consumeT * 0.11 + Math.random() * 0.05) % 1;
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(hue, 1, 0.5 + finaleEase * 0.14),
        transparent: true,
        opacity: 0.82 + finaleEase * 0.12,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.copy(mid);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax);
      this.scene.add(ring);
      const maxLife = 0.72 + r * 0.14 + finaleEase * 0.38;
      const growth =
        (28 + maxLife * 9) * PACE.shockGrowth * (1.05 + finaleEase * 1.15);
      this.shockwaves.push({ mesh: ring, life: maxLife, maxLife, growth });
    }
  }

  /**
   * Restore planet vertices after tidal deformation.
   */
  _releaseBlackHoleSpaghettify() {
    for (const { mesh, base } of this._bhVertexRef) {
      const pos = mesh.geometry?.attributes?.position;
      if (!pos) continue;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
      }
      pos.needsUpdate = true;
    }
    this._planetNormalsDirty = true;
  }

  /**
   * End approach/consume: optionally destroy the planet, then keep the black hole in scene.
   * @param {{ timerOnly?: boolean }} [opts]
   */
  _blackHoleEnterLinger(opts = {}) {
    const bh = this._blackHole;
    if (!bh || bh.phase === "linger") return;

    this._disposeBhConsumeAuxLights(bh);

    const timerOnly = opts.timerOnly === true;
    if (timerOnly && this.planetRoot) {
      this._releaseBlackHoleSpaghettify();
    }

    if (this.planetRoot && this.health <= 0) {
      this.health = 0;
      this.callbacks.onHealthChange(this.health);
      this.scene.remove(this.planetRoot);
      this.planetRoot = null;
      this._clearMonsters();
      this._clearSatellites();
      this._bhVertexRef = [];
      this._spawnFinalDebris();
      this.callbacks.onDestroyed();
    }

    bh.phase = "linger";
    bh.lingerT = 0;
  }

  /**
   * Idle animation at the origin after consumption (black hole is never removed).
   * @param {number} dt
   * @param {object} bh
   */
  _updateBlackHoleLinger(dt, bh) {
    bh.lingerT += dt;
    bh.visual.rotation.y += dt * 1.85;
    bh.visual.rotation.z += dt * 0.28;
    const pulse = 0.88 + Math.sin(bh.lingerT * 2.05) * 0.09;
    bh.light.intensity = (46 + pulse * 22) * pulse;
  }

  /**
   * Widen orbit camera FOV during the BH consume finale (flight mode keeps its own FOV).
   * @param {number} dt
   */
  _tickBhOrbitConsumeFov(dt) {
    if (this.flightMode) {
      this._bhConsumeFov *= Math.exp(-6.2 * dt);
      if (this._bhConsumeFov < 0.04) this._bhConsumeFov = 0;
      return;
    }
    const bh = this._blackHole;
    let target = 0;
    if (bh && bh.phase === "consume" && this.planetRoot && this.health > 0) {
      const c = Math.min(1, bh.consumeT / BH_CONSUME_DURATION);
      const finale = THREE.MathUtils.clamp((c - 0.34) / 0.66, 0, 1);
      const finaleEase = finale * finale * (3 - 2 * finale);
      target =
        4.2 +
        finaleEase * 17 * (0.7 + 0.3 * Math.sin(bh.consumeT * 6.2));
    }
    this._bhConsumeFov += (target - this._bhConsumeFov) * (1 - Math.exp(-7.8 * dt));
    if (this._bhConsumeFov < 0.035 && target < 0.06) this._bhConsumeFov = 0;
    this.camera.fov = this._orbitBaseFov + this._bhConsumeFov;
    this.camera.updateProjectionMatrix();
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   * @param {string} weaponFile
   * @param {number} _damage unused (sequence destroys the world)
   */
  async spawnBlackHole(clientX, clientY, weaponFile, _damage) {
    if (this.flightMode || !this.planetRoot || this.health <= 0) return;

    const aim = new THREE.Vector3();
    if (!this._orbitPointerToPlanetAim(clientX, clientY, aim)) return;

    this._clearBlackHole();
    this._clearMonsters();
    this._clearSatellites();
    this._clearProjectiles();

    const dir = _vec.copy(aim).normalize();

    const visualWrap = await this._ensureBlackHoleVisual(weaponFile);
    const group = new THREE.Group();
    group.add(visualWrap);
    const visual = visualWrap;

    const R = this.planetRadius;
    const s = BLACK_HOLE_VISUAL_SCALE;

    const light = new THREE.PointLight(0xffaa66, 2.2, 0, 1.85);
    light.distance = R * 14 * s;
    group.add(light);

    group.position.copy(dir).multiplyScalar(R * BH_FIXED_DIST_MULT);
    _chargeQuat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().multiplyScalar(-1));
    group.quaternion.copy(_chargeQuat);

    this.scene.add(group);
    this._snapshotBhVertexRef();

    this._blackHole = {
      group,
      light,
      visual,
      dir: dir.clone(),
      t: 0,
      phase: "approach",
      consumeT: 0,
      lingerT: 0,
      flakeAcc: 0,
      weaponFile,
      bridgeLight: null,
      planetRimLight: null,
      _lastRocheRing: -1,
    };

    this._spawnBhTidalFlakes(0.32, 0);

    this._shake = Math.min(2.2, this._shake + 0.6);
    this._exposurePulse = Math.min(1.4, this._exposurePulse + 0.35);
  }

  /**
   * @param {number} dt
   */
  _updateBlackHole(dt) {
    const bh = this._blackHole;
    if (!bh) return;

    if (bh.phase === "linger") {
      this._updateBlackHoleLinger(dt, bh);
      return;
    }

    if (!this.planetRoot || this.health <= 0) {
      this._blackHoleEnterLinger({});
      this._updateBlackHoleLinger(dt, bh);
      return;
    }

    const R = this.planetRadius;
    const smooth = (x) => x * x * (3 - 2 * x);

    if (bh.phase === "approach") {
      bh.t += dt / BH_APPROACH_DURATION;
      bh.t = Math.min(1, bh.t);
      const u = smooth(bh.t);

      bh.visual.rotation.y += dt * 0.38;
      bh.visual.rotation.z += dt * 0.12;

      const spag = Math.max(0, smooth((bh.t - 0.08) / 0.82));
      const spagAnim = bh.t * 18 + bh.consumeT * 4;
      this._applyBlackHoleSpaghettify(spag * (0.55 + 0.45 * u), spagAnim);

      const prox = Math.max(0, (bh.t - 0.72) / 0.28);
      if (prox > 0) {
        this.health = Math.max(0, this.health - dt * 3.2 * prox * BH_SPEED_MULT);
        this.callbacks.onHealthChange(this.health);
        this._planetDamageVisual(this.health / this.maxHealth);
      }

      bh.light.intensity = 2.2 + bh.t * 38 + spag * 22;

      if (this.health <= 0) {
        this._blackHoleEnterLinger({});
        this._updateBlackHoleLinger(dt, bh);
        return;
      }

      if (bh.t >= 1) {
        bh.phase = "consume";
        bh.consumeT = 0;
        this._shake = Math.min(3.5, this._shake + 1.2);
      }
    } else if (bh.phase === "consume") {
      bh.consumeT += dt;
      const c = Math.min(1, bh.consumeT / BH_CONSUME_DURATION);
      const finale = THREE.MathUtils.clamp((c - 0.34) / 0.66, 0, 1);
      const finaleEase = finale * finale * (3 - 2 * finale);
      bh.visual.rotation.y += dt * (0.55 + finaleEase * 1.85);
      bh.visual.rotation.z += dt * finaleEase * 0.42;

      const spagAnimC = bh.consumeT * 16 + Math.sin(bh.consumeT * 4.2) * 1.8;
      const spagStrength =
        1 +
        c * 1.14 +
        Math.sin(bh.consumeT * 6) * 0.11 +
        finaleEase * (1.48 + 0.42 * Math.sin(bh.consumeT * 17));
      this._applyBlackHoleSpaghettify(spagStrength, spagAnimC);
      this.health = Math.max(
        0,
        this.health - dt * (14 + c * 22 + finaleEase * 18) * BH_SPEED_MULT,
      );
      this.callbacks.onHealthChange(this.health);
      this._planetDamageVisual(this.health / this.maxHealth);

      const flakeIv = BH_FLAKE_ACC_INTERVAL * Math.max(0.2, 1 - 0.82 * finaleEase);
      bh.flakeAcc += dt;
      if (bh.flakeAcc > flakeIv) {
        bh.flakeAcc = 0;
        this._spawnBhTidalFlakes(0.52 + c * 1.05 + finaleEase * 1.15, finaleEase);
        if (finaleEase > 0.48) {
          this._spawnBhTidalFlakes(0.45 + finaleEase * 0.95, finaleEase * 0.88);
        }
      }

      const ringIv = Math.max(0.08, 0.24 - finaleEase * 0.14);
      if (finaleEase > 0.18 && bh.consumeT - (bh._lastRocheRing ?? -1) >= ringIv) {
        bh._lastRocheRing = bh.consumeT;
        this._spawnBhRocheShockRings(bh.group.position, bh.consumeT, finaleEase);
      }

      if (!bh.planetRimLight && c > 0.36 && this.planetRoot) {
        const rim = new THREE.PointLight(0xff1493, 0, R * 11, 2.25);
        rim.position.copy(bh.group.position).setLength(R * 0.93);
        this.planetRoot.add(rim);
        bh.planetRimLight = rim;
      }
      if (bh.planetRimLight && this.planetRoot) {
        bh.planetRimLight.position.copy(bh.group.position).setLength(R * 0.93);
        bh.planetRimLight.intensity = 6 + finaleEase * 105 + Math.sin(bh.consumeT * 14) * finaleEase * 28;
        bh.planetRimLight.color.setHSL((bh.consumeT * 1.15) % 1, 0.92, 0.48 + finaleEase * 0.2);
        bh.planetRimLight.distance = R * (7 + finaleEase * 14);
      }

      if (!bh.bridgeLight && c > 0.4) {
        const bridge = new THREE.PointLight(0x00ffd5, 0, R * 36, 2);
        this.scene.add(bridge);
        bh.bridgeLight = bridge;
      }
      if (bh.bridgeLight) {
        bh.bridgeLight.position.copy(_tmpImpact.copy(bh.group.position).multiplyScalar(0.36));
        bh.bridgeLight.intensity =
          14 + finaleEase * 210 + Math.sin(bh.consumeT * 16) * finaleEase * 42;
        bh.bridgeLight.color.setHSL(((bh.consumeT * 1.35) % 1) * 0.92, 0.9, 0.5 + finaleEase * 0.18);
        bh.bridgeLight.distance = R * (15 + finaleEase * 26);
      }

      const s = BLACK_HOLE_VISUAL_SCALE;
      bh.light.color.setHSL(
        (0.09 - finaleEase * 0.08 + bh.consumeT * 0.055 + Math.sin(bh.consumeT * 9) * 0.02 * finaleEase) %
          1,
        0.82 + finaleEase * 0.14,
        0.5 + finaleEase * 0.24,
      );
      bh.light.distance = R * 14 * s * (1 + finaleEase * 0.52);
      bh.light.intensity =
        48 +
        c * 96 +
        Math.sin(bh.consumeT * 11) * 14 +
        finaleEase * (62 + Math.sin(bh.consumeT * 23) * 26);
      this._shake = Math.min(5.85, this._shake + dt * (1.85 + finaleEase * 5.1));
      this._exposurePulse = Math.min(3.35, this._exposurePulse + dt * (0.4 + finaleEase * 1.12));

      if (this.health <= 0 || bh.consumeT >= BH_CONSUME_DURATION) {
        this._blackHoleEnterLinger({
          timerOnly: this.health > 0 && bh.consumeT >= BH_CONSUME_DURATION,
        });
        this._updateBlackHoleLinger(dt, bh);
      }
    }
  }

  _clearMonsters() {
    for (const m of this.monsters) {
      this.scene.remove(m.mesh);
    }
    this.monsters.length = 0;
  }

  _clearSatellites() {
    for (const s of this.satellites) {
      this.scene.remove(s.mesh);
    }
    this.satellites.length = 0;
    this._clearTetherMines();
  }

  _clearTetherMines() {
    for (const t of this.tetherMines) {
      this.scene.remove(t.mesh);
    }
    this.tetherMines.length = 0;
  }

  _clearProjectiles() {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      if (p.cometTrail) {
        this.scene.remove(p.cometTrail.line);
        p.cometTrail.line.geometry.dispose();
        p.cometTrail.line.material.dispose();
      }
    }
    this.projectiles.length = 0;
  }

  /**
   * Spawn a creature on the planet that deals damage every few seconds until it expires.
   * @param {number} clientX
   * @param {number} clientY
   * @param {string} weaponFile
   * @param {number} weaponDamage one-shot stat from weapon list; scaled for per-tick damage
   */
  async spawnMonster(clientX, clientY, weaponFile, weaponDamage) {
    if (this.flightMode || !this.planetRoot || this.health <= 0) return;

    const aim = new THREE.Vector3();
    const attachN = new THREE.Vector3();
    if (!this._orbitPointerToPlanetAim(clientX, clientY, aim, attachN)) return;

    if (this.monsters.length >= MAX_ACTIVE_MONSTERS) {
      const old = this.monsters.shift();
      this.scene.remove(old.mesh);
    }

    const template = await this.ensureWeaponModel(weaponFile);
    const mesh = cloneSkinnedObject3D(template);
    mesh.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
    });
    const scaleMul = Math.max(1.35, this.planetRadius * 0.11);
    mesh.scale.multiplyScalar(scaleMul * MONSTER_VISUAL_SCALE);

    const hoverBase = this.planetRadius * 0.052 + 0.14 * PLANET_SCENE_MULT;
    const hover = hoverBase + scaleMul * MONSTER_VISUAL_SCALE * 0.2;
    const wobble = Math.random() * Math.PI * 2;
    const bob = Math.sin(wobble) * this.planetRadius * 0.02 * MONSTER_VISUAL_SCALE;

    mesh.position.copy(aim).addScaledVector(attachN, hover + bob);
    const inward = _vec2.copy(attachN).negate();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), inward);

    this.scene.add(mesh);

    const tickIv = 0.88 * (0.34 / PACE.projectileSpeed) * (0.92 + Math.random() * 0.14);
    const damagePerTick = Math.max(2, weaponDamage * 0.21);
    const maxLife = 36 + Math.random() * 14;

    this.monsters.push({
      mesh,
      attachN: attachN.clone(),
      hover,
      tickAcc: tickIv * 0.4,
      tickIv,
      damagePerTick,
      weaponFile,
      wobble,
      life: maxLife,
      symbiote: false,
      burrower: false,
      t1: null,
      symPhi: 0,
      symSpeed: 0.58 + Math.random() * 0.22,
    });

    this._impactFx(aim, Math.min(1.85, 0.32 + weaponDamage / 14), "monster", weaponFile, 1, attachN);
  }

  /**
   * Small satellite on a great circle through the aim point; beams the surface as it orbits.
   * @param {number} clientX
   * @param {number} clientY
   * @param {string} weaponFile
   * @param {number} weaponDamage
   */
  spawnOrbitalSatellite(clientX, clientY, weaponFile, weaponDamage) {
    if (this.flightMode || !this.planetRoot || this.health <= 0) return;

    const aim = new THREE.Vector3();
    const attachN = new THREE.Vector3();
    if (!this._orbitPointerToPlanetAim(clientX, clientY, aim, attachN)) return;

    if (this.satellites.length >= MAX_ACTIVE_SATELLITES) {
      const old = this.satellites.shift();
      this.scene.remove(old.mesh);
    }

    _forkTan.set(0, 1, 0).cross(attachN);
    if (_forkTan.lengthSq() < 1e-6) _forkTan.set(1, 0, 0).cross(attachN);
    _forkTan.normalize();

    const sc = Math.max(1.12, this.planetRadius * 0.11);
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.38),
      new THREE.MeshBasicMaterial({ color: 0x9aacbf }),
    );
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14),
      new THREE.MeshBasicMaterial({ color: 0x4488dd, transparent: true, opacity: 0.94 }),
    );
    dish.rotation.z = Math.PI / 2;
    dish.position.set(0.22, 0, 0);
    group.add(body);
    group.add(dish);
    group.scale.setScalar(sc);
    group.frustumCulled = false;

    const hover = this.planetRadius * 0.055 + 0.12 * PLANET_SCENE_MULT;
    const phi0 = Math.random() * Math.PI * 2;
    const surfaceDist = aim.length();

    _tmpImpact
      .copy(attachN)
      .multiplyScalar(Math.cos(phi0))
      .addScaledVector(_forkTan, Math.sin(phi0));
    _tmpImpact.normalize().multiplyScalar(surfaceDist + hover);
    group.position.copy(_tmpImpact);
    const inward = _vec2.copy(_tmpImpact).normalize().negate();
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), inward);
    group.rotateZ(phi0 * 1.15);

    this.scene.add(group);

    const tickIv = 0.52 * (0.34 / PACE.projectileSpeed) * (0.9 + Math.random() * 0.12);

    this.satellites.push({
      mesh: group,
      attachN: attachN.clone(),
      t1: _forkTan.clone(),
      phi: phi0,
      speed: 0.72 + Math.random() * 0.4,
      hover,
      tickAcc: tickIv * 0.35,
      tickIv,
      damagePerTick: Math.max(1.8, weaponDamage * 0.17),
      weaponFile,
      life: 38 + Math.random() * 16,
    });

    this._impactFx(aim, Math.min(1.55, 0.28 + weaponDamage / 16), "prototype", weaponFile, 1, attachN);
  }

  /**
   * @param {THREE.Vector3} point surface position (world)
   * @param {number} intensity
   * @param {string} [styleKey]
   * @param {string} [weaponFile] for per-asset color variation
   * @param {number} [holeBoost] Crater scale; {@code 1} = default, &gt;1 for kinetic pits (orbit projectiles).
   * @param {THREE.Vector3 | null} [surfaceNormal] outward mesh normal; if omitted, uses radial from origin through {@code point}.
   */
  _impactFx(point, intensity, styleKey = "default", weaponFile = "", holeBoost = 1, surfaceNormal = null) {
    const spec = explosionSpec(styleKey);
    const hueShift = fileHueNudge(weaponFile) * 0.85;
    const scrapMat = SCRAP_MAT[spec.scrapKey] ?? SCRAP_MAT.default;
    let n;
    if (surfaceNormal && surfaceNormal.lengthSq() > 1e-12) {
      n = _vec2.copy(surfaceNormal).normalize();
    } else {
      n = point.lengthSq() > 1e-6 ? _vec2.copy(point).normalize() : _vec2.set(0, 1, 0);
    }

    this._shake = Math.min(3.2, this._shake + 0.55 + intensity * 0.95);
    this._exposurePulse = Math.min(2.1, this._exposurePulse + 0.22 + intensity * 0.38);
    this.renderer.toneMappingExposure = this._baseExposureValue() + this._exposurePulse;

    const addFlash = (color, str, dist, decay) => {
      const L = new THREE.PointLight(color, str, dist, 2.2);
      L.position.copy(point);
      this.scene.add(L);
      this.flashes.push({ light: L, decay });
    };
    addFlash(spec.flashA, 95 * intensity + 55, 72, 0.88);
    addFlash(spec.flashB, 62 * intensity + 35, 58, 0.9);
    _plScorchTint.setHSL((spec.ringH0 + 0.43 + hueShift * 0.55 + 1) % 1, 1, 0.54);
    addFlash(_plScorchTint.getHex(), 44 * intensity + 32, 96, 0.875);

    const ringCount = Math.max(
      1,
      Math.min(6, 1 + Math.floor(intensity) + spec.ringBonus + (intensity > 0.72 ? 1 : 0)),
    );
    for (let r = 0; r < ringCount; r++) {
      const inner = 0.06 + r * 0.04;
      const outer = inner + 0.12 + Math.random() * 0.1;
      const geo = new THREE.RingGeometry(inner, outer, RING_SEGMENTS);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(spec.ringH0 + r * spec.ringHSpread + hueShift, 1, 0.52),
        transparent: true,
        opacity: spec.ringOpacity,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.copy(point);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      this.scene.add(ring);
      const maxLife = 0.95 + r * 0.18 + intensity * 0.14;
      const growth = (16 + intensity * 9 + maxLife * 5) * PACE.shockGrowth * spec.shockMag;
      this.shockwaves.push({
        mesh: ring,
        life: maxLife,
        maxLife,
        growth,
        spinZ: (r % 2 === 0 ? 1 : -1) * (1.1 + intensity * 0.65),
      });
    }

    if (intensity > 0.34) {
      _randomTangentInPlane(n, _forkTan);
      _impactBaseQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      for (let k = 0; k < 2; k++) {
        const inner = 0.075 + k * 0.048 + intensity * 0.022;
        const outer = inner + 0.095 + Math.random() * 0.085;
        const geo = new THREE.RingGeometry(inner, outer, RING_SEGMENTS);
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color().setHSL(
            (spec.ringH0 + 0.11 * k + hueShift * 0.95 + 1) % 1,
            1,
            0.46 + k * 0.05,
          ),
          transparent: true,
          opacity: spec.ringOpacity * 0.86,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(geo, mat);
        ring.position.copy(point);
        _impactTwist.setFromAxisAngle(_forkTan, Math.PI / 4 + k * (Math.PI / 2));
        ring.quaternion.copy(_impactBaseQ).multiply(_impactTwist);
        this.scene.add(ring);
        const maxLife = 0.72 + intensity * 0.14 + k * 0.07;
        const growth = (19 + intensity * 10) * PACE.shockGrowth * spec.shockMag * 1.14;
        this.shockwaves.push({
          mesh: ring,
          life: maxLife,
          maxLife,
          growth,
          spinZ: (k % 2 === 0 ? 1 : -1) * (3.2 + intensity * 1.5),
        });
      }
    }

    const dv = PACE.debrisVel;
    const sv = PACE.sparkVel;

    const count = Math.min(145, 34 + Math.floor(intensity * 26));
    this._evictMeshDebris(count);
    for (let i = 0; i < count; i++) {
      const geo = Math.random() < 0.5 ? SCRAP_TETRA : SCRAP_ICO;
      const mesh = new THREE.Mesh(geo, scrapMat);
      mesh.position.copy(point);
      mesh.scale.setScalar(0.45 + Math.random() * 1.35);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 2.2,
      );
      v.addScaledVector(n, 0.8 + Math.random() * 2.4);
      v.normalize().multiplyScalar((12 + Math.random() * 38 + intensity * 12) * dv * spec.vDebris);
      const spin = new THREE.Vector3(
        (Math.random() - 0.5) * 14 * spec.spin,
        (Math.random() - 0.5) * 14 * spec.spin,
        (Math.random() - 0.5) * 14 * spec.spin,
      );
      const life = 2.6 + Math.random() * 3.2 + intensity * 0.55;
      this.debris.push({
        mesh,
        velocity: v,
        life,
        maxLife: life,
        spin,
        usesSharedScrap: true,
      });
      this.scene.add(mesh);
    }

    const sparkN = Math.min(300, 88 + Math.floor(intensity * 44));
    const sparkPos = new Float32Array(sparkN * 3);
    const sparkVel = new Float32Array(sparkN * 3);
    for (let i = 0; i < sparkN; i++) {
      sparkPos[i * 3] = point.x;
      sparkPos[i * 3 + 1] = point.y;
      sparkPos[i * 3 + 2] = point.z;
      const svec = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
      );
      svec.addScaledVector(n, 0.5 + Math.random());
      svec.normalize().multiplyScalar((18 + Math.random() * 55) * sv * spec.vSpark);
      sparkVel[i * 3] = svec.x;
      sparkVel[i * 3 + 1] = svec.y;
      sparkVel[i * 3 + 2] = svec.z;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sparkCol = new THREE.Color(spec.sparkColor);
    const hsl = { h: 0, s: 0, l: 0 };
    sparkCol.getHSL(hsl);
    sparkCol.setHSL((hsl.h + hueShift + 1) % 1, hsl.s, hsl.l);
    const sMat = new THREE.PointsMaterial({
      color: sparkCol,
      size: (0.1 + intensity * 0.05) * (spec.sparkSize / 0.13),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const sparks = new THREE.Points(sGeo, sMat);
    this.scene.add(sparks);
    const sparkLife = 0.75 + intensity * 0.28;
    this.debris.push({
      mesh: sparks,
      velocity: new THREE.Vector3(),
      life: sparkLife,
      maxLife: sparkLife,
      spin: new THREE.Vector3(),
      sparkVel,
      isSparks: true,
    });

    const ionN = Math.min(155, 26 + Math.floor(intensity * 42));
    const ionPos = new Float32Array(ionN * 3);
    const ionVel = new Float32Array(ionN * 3);
    for (let i = 0; i < ionN; i++) {
      ionPos[i * 3] = point.x;
      ionPos[i * 3 + 1] = point.y;
      ionPos[i * 3 + 2] = point.z;
      const svec = new THREE.Vector3(
        (Math.random() - 0.5) * 2.1,
        (Math.random() - 0.5) * 2.1,
        (Math.random() - 0.5) * 2.1,
      );
      svec.addScaledVector(n, 0.85 + Math.random() * 1.8);
      svec.normalize().multiplyScalar((26 + Math.random() * 72) * sv * spec.vSpark * 1.12);
      ionVel[i * 3] = svec.x;
      ionVel[i * 3 + 1] = svec.y;
      ionVel[i * 3 + 2] = svec.z;
    }
    const ionGeo = new THREE.BufferGeometry();
    ionGeo.setAttribute("position", new THREE.BufferAttribute(ionPos, 3));
    const ionCol = new THREE.Color(spec.sparkColor);
    const ionHsl = { h: 0, s: 0, l: 0 };
    ionCol.getHSL(ionHsl);
    ionCol.setHSL((ionHsl.h + 0.14 + hueShift + 1) % 1, Math.min(1, ionHsl.s + 0.12), ionHsl.l + 0.08);
    const ionMat = new THREE.PointsMaterial({
      color: ionCol,
      size: (0.055 + intensity * 0.038) * (spec.sparkSize / 0.13),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const ions = new THREE.Points(ionGeo, ionMat);
    this.scene.add(ions);
    const ionLife = 0.42 + intensity * 0.22;
    this.debris.push({
      mesh: ions,
      velocity: new THREE.Vector3(),
      life: ionLife,
      maxLife: ionLife,
      spin: new THREE.Vector3(),
      sparkVel: ionVel,
      isSparks: true,
    });

    const smokeN = Math.min(110, 20 + Math.floor(intensity * 26));
    const smokePos = new Float32Array(smokeN * 3);
    const smokeVel = new Float32Array(smokeN * 3);
    const smokeHue = (spec.ringH0 * 0.35 + 0.07 + hueShift * 0.2 + 1) % 1;
    for (let i = 0; i < smokeN; i++) {
      smokePos[i * 3] = point.x + (Math.random() - 0.5) * 0.06;
      smokePos[i * 3 + 1] = point.y + (Math.random() - 0.5) * 0.06;
      smokePos[i * 3 + 2] = point.z + (Math.random() - 0.5) * 0.06;
      const sm = new THREE.Vector3(
        (Math.random() - 0.5) * 2.4,
        (Math.random() - 0.5) * 2.4,
        (Math.random() - 0.5) * 2.4,
      );
      sm.addScaledVector(n, 1.15 + Math.random() * 1.5);
      sm.normalize().multiplyScalar((3.2 + Math.random() * 9.5) * dv * 0.42);
      smokeVel[i * 3] = sm.x;
      smokeVel[i * 3 + 1] = sm.y;
      smokeVel[i * 3 + 2] = sm.z;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
    const smokeMat = new THREE.PointsMaterial({
      color: new THREE.Color().setHSL(smokeHue, 0.42 + intensity * 0.08, 0.38 + intensity * 0.04),
      size: (0.14 + intensity * 0.07) * (spec.sparkSize / 0.13),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.NormalBlending,
      sizeAttenuation: true,
    });
    const smoke = new THREE.Points(smokeGeo, smokeMat);
    this.scene.add(smoke);
    const smokeLife = 1.35 + intensity * 0.55 + Math.random() * 0.45;
    this.debris.push({
      mesh: smoke,
      velocity: new THREE.Vector3(),
      life: smokeLife,
      maxLife: smokeLife,
      spin: new THREE.Vector3(),
      sparkVel: smokeVel,
      isSmoke: true,
      smokeSize0: (0.14 + intensity * 0.07) * (spec.sparkSize / 0.13),
    });

    this._applyCraterDeformation(point, intensity, n, holeBoost);

    if (this.planetRoot) {
      const pulse = 1 + 0.055 + 0.12 * intensity;
      const base = this._planetIntegrityScale ?? 1;
      this._planetScalePulseActive = true;
      this.planetRoot.scale.setScalar(base * pulse);
      setTimeout(() => {
        this._planetScalePulseActive = false;
        if (this.planetRoot) this.planetRoot.scale.setScalar(this._planetIntegrityScale ?? 1);
      }, 360);
    }
  }

  _initPlanetDeformation() {
    this._planetDeformTargets = [];
    this._planetNormalsDirty = false;
    if (!this.planetRoot) return;
    this.planetRoot.updateMatrixWorld(true);
    for (const mesh of this._planetMeshes) {
      if (!mesh.geometry?.attributes?.position) continue;
      mesh.geometry = mesh.geometry.clone();
      const pos = mesh.geometry.attributes.position;
      const nV = pos.count;
      mesh.geometry.setAttribute("damageHeat", new THREE.BufferAttribute(new Float32Array(nV), 1));
      mesh.geometry.computeVertexNormals();
      this._planetDeformTargets.push({ mesh });
    }
  }

  /** Enables molten crater interior shading (see {@link patchPlanetCraterMagmaMaterial}). */
  _patchPlanetCraterMagmaMaterials() {
    for (const mesh of this._planetMeshes) {
      if (!mesh.material) continue;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) patchPlanetCraterMagmaMaterial(m);
    }
  }

  /** Capture tuned GLTF materials so damage lerps from a stable baseline (no cumulative drift). */
  _snapshotPlanetMaterialBaselines() {
    this._planetMatBaseline = new WeakMap();
    for (const c of this._planetMeshes) {
      if (!c.material) continue;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of mats) {
        if (!m || this._planetMatBaseline.has(m)) continue;
        this._planetMatBaseline.set(m, {
          color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
          emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
          emissiveIntensity: m.emissiveIntensity ?? 1,
          roughness: m.roughness ?? 1,
          metalness: m.metalness ?? 0,
          envMapIntensity: m.envMapIntensity,
        });
      }
    }
  }

  /**
   * Elliptical bowl + raised rim in world space; depth grows as global integrity falls.
   * Accumulates per-vertex `damageHeat` for molten rock shading inside the bowl and rim.
   * @param {THREE.Vector3} impactWorld surface hit (world)
   * @param {number} intensity
   * @param {THREE.Vector3} surfaceNormal outward unit normal at impact (world)
   * @param {number} [holeBoost] Multiplier for kinetic “punch” craters (orbit projectiles use &gt;1).
   */
  _applyCraterDeformation(impactWorld, intensity, surfaceNormal, holeBoost = 1) {
    if (!this._planetDeformTargets.length || !this.planetRoot) return;

    const hb = THREE.MathUtils.clamp(holeBoost, 1, 3.6);
    const radScale = 1 + 0.28 * (hb - 1);
    const depthScale = hb;

    const R = this.planetRadius;
    const t = Math.min(intensity, 3.8);
    const healthRatio = Math.max(0, Math.min(1, this.health / this.maxHealth));
    const structFail = 1 + (1 - healthRatio) * 0.96;

    const craterR =
      R * (0.088 + 0.058 * t) * (0.92 + structFail * 0.05) * radScale;
    const a = craterR * (0.86 + Math.random() * 0.32);
    const b = craterR * (0.86 + Math.random() * 0.32);
    /* Deep bowl (vertex → planet center); scaled for very visible mesh indents */
    const depth = R * (0.052 + 0.041 * t) * structFail * depthScale;
    const rimLift =
      depth * (0.14 + 0.035 * Math.min(1, t / 2.5)) * (1 + 0.06 * Math.min(1.8, hb - 1));
    const phi = Math.random() * Math.PI * 2;
    const cphi = Math.cos(phi);
    const sphi = Math.sin(phi);

    _crImpact.copy(impactWorld);
    _crN.copy(surfaceNormal);
    if (_crN.lengthSq() < 1e-12) _crN.copy(_crImpact).normalize();
    else _crN.normalize();

    _crE1.set(1, 0, 0);
    if (Math.abs(_crE1.dot(_crN)) > 0.88) _crE1.set(0, 1, 0);
    _crE1.sub(_vec2.copy(_crN).multiplyScalar(_crE1.dot(_crN))).normalize();
    _crE2.crossVectors(_crN, _crE1).normalize();
    _crTe1.copy(_crE1).multiplyScalar(cphi).addScaledVector(_crE2, sphi);
    _crTe2.copy(_crE1).multiplyScalar(-sphi).addScaledVector(_crE2, cphi);

    const cullR = Math.max(a, b) * 1.12;

    for (const { mesh } of this._planetDeformTargets) {
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      const heatAttr = geo.attributes.damageHeat;
      mesh.updateMatrixWorld(true);
      const mw = mesh.matrixWorld;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const bs = geo.boundingSphere;
      if (bs) {
        _crBS.copy(bs).applyMatrix4(mw);
        if (_crBS.center.distanceTo(_crImpact) > cullR + _crBS.radius) continue;
      }
      _crInvWorld.copy(mw).invert();
      let heatDirty = false;

      for (let i = 0; i < pos.count; i++) {
        _crVWorld.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mw);

        if (_crVWorld.distanceTo(_crImpact) > cullR) continue;

        _crDtan.copy(_crVWorld).sub(_crImpact);
        const along = _crDtan.dot(_crN);
        _crDtan.addScaledVector(_crN, -along);

        const u1 = _crDtan.dot(_crTe1);
        const u2 = _crDtan.dot(_crTe2);
        const ell = Math.sqrt((u1 / a) * (u1 / a) + (u2 / b) * (u2 / b));
        if (ell > 1 - 1e-6) continue;

        const edge = 1 - ell;
        const smoothBowl = edge * edge * (3 - 2 * edge);
        const micro =
          1 +
          0.065 * Math.sin(ell * 19.1 + u1 * 3.7) +
          0.035 * Math.sin(u2 * 5.2 - ell * 11);
        const asym = 1 + 0.11 * ell * (1 - ell) * Math.tanh(u2 / (b * 0.55));

        let disp = depth * smoothBowl * micro * asym;

        if (ell > 0.66) {
          const rimT = (ell - 0.66) / 0.34;
          const rim = rimLift * Math.sin(rimT * Math.PI) * rimT;
          disp -= rim;
        }

        if (heatAttr) {
          const bowlCore = smoothBowl * (1.0 - ell * 0.26);
          let heatAdd = bowlCore * (0.48 + t * 0.065) * (0.5 + 0.5 * (1.0 - ell));
          if (ell > 0.5 && ell < 0.97) {
            const rt = (ell - 0.5) / 0.47;
            heatAdd += Math.sin(rt * Math.PI) * 0.48 * (0.2 + smoothBowl * 0.8);
          }
          const depthFactor = Math.min(1, Math.abs(disp) / (depth * 1.06 + 1e-8));
          heatAdd *= 0.52 + 0.48 * depthFactor;
          heatAdd *= 1.0 + 0.18 * (hb - 1);
          heatAttr.array[i] = Math.min(1, heatAttr.array[i] + heatAdd * 0.52);
          heatDirty = true;
        }

        _crToOrigin.set(0, 0, 0).sub(_crVWorld);
        const len = _crToOrigin.length();
        if (len < 1e-8) continue;
        _crToOrigin.multiplyScalar(1 / len);

        _crVWorld.addScaledVector(_crToOrigin, disp);
        _crVWorld.applyMatrix4(_crInvWorld);
        pos.setXYZ(i, _crVWorld.x, _crVWorld.y, _crVWorld.z);
      }

      pos.needsUpdate = true;
      if (heatDirty && heatAttr) heatAttr.needsUpdate = true;
    }

    this._planetNormalsDirty = true;
  }

  _planetDamageVisual(ratio) {
    if (!this.planetRoot || this._planetMeshes.length === 0) return;
    const r = Math.max(0, Math.min(1, ratio));
    const wear = 1 - r;
    const scorch = wear * wear * (3 - 2 * wear);
    /** Keep world scale fixed; damage reads via materials / wobble / craters only */
    this._planetIntegrityScale = 1;

    const neoFlick =
      wear > 0.12
        ? wear *
          wear *
          (0.28 + 0.72 * Math.sin(this._visualTime.value * (6.5 + wear * 22)))
        : 0;

    const earth = this._earthClarity;
    _plScorchTint.setHex(earth ? 0x3a2a24 : 0x1a120e);
    if (wear > 0.45) {
      _plScorchTint.lerp(new THREE.Color(0x2a1038), (wear - 0.45) * 1.35);
    }
    _plScorchEm.setRGB(earth ? 0.14 : 0.42, earth ? 0.07 : 0.07, earth ? 0.05 : 0.04);
    if (neoFlick > 0.04) {
      _plScorchEm.r += neoFlick * 0.62;
      _plScorchEm.b += neoFlick * 0.55;
    }

    const kColor = earth ? 0.36 : 0.58;
    const kEm = earth ? 0.38 : 0.88;
    const emIntTarget = earth ? 0.52 : 0.95;
    const roughBump = earth ? 0.22 : 0.36;
    const metalMul = earth ? 0.62 : 0.42;
    const envMul = earth ? 0.72 : 0.52;

    for (const c of this._planetMeshes) {
      if (!c.material) continue;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of mats) {
        const b = this._planetMatBaseline.get(m);
        if (!b) continue;

        if (m.color) {
          m.color.copy(b.color).lerp(_plScorchTint, scorch * kColor);
        }
        if (m.emissive) {
          m.emissive.copy(b.emissive);
          m.emissive.r += (_plScorchEm.r - m.emissive.r) * scorch * kEm;
          m.emissive.g += (_plScorchEm.g - m.emissive.g) * scorch * kEm;
          m.emissive.b += (_plScorchEm.b - m.emissive.b) * scorch * kEm;
        }
        m.emissiveIntensity =
          THREE.MathUtils.lerp(b.emissiveIntensity, emIntTarget, scorch) + neoFlick * 1.25;

        if ("roughness" in m && m.roughness !== undefined) {
          const roughT = Math.min(1, b.roughness + roughBump);
          m.roughness = THREE.MathUtils.lerp(b.roughness, roughT, scorch);
        }
        if ("metalness" in m && m.metalness !== undefined) {
          m.metalness = THREE.MathUtils.lerp(b.metalness, b.metalness * metalMul, scorch);
        }
        if (
          b.envMapIntensity !== undefined &&
          "envMapIntensity" in m &&
          m.envMapIntensity !== undefined
        ) {
          m.envMapIntensity = THREE.MathUtils.lerp(
            b.envMapIntensity,
            b.envMapIntensity * envMul,
            scorch,
          );
        }
      }
    }

    if (this.planetRoot && !this._planetScalePulseActive) {
      this.planetRoot.scale.setScalar(this._planetIntegrityScale);
    }
  }

  /** Drop oldest solid debris so current + incoming stays under budget */
  _evictMeshDebris(incoming) {
    let solid = 0;
    for (const d of this.debris) {
      if (!d.isSparks && !d.isSmoke) solid += 1;
    }
    while (solid + incoming > MAX_DEBRIS_CHUNKS && this.debris.length) {
      const idx = this.debris.findIndex((d) => !d.isSparks && !d.isSmoke);
      if (idx === -1) break;
      const d = this.debris[idx];
      this.scene.remove(d.mesh);
      if (!d.usesSharedScrap) {
        d.mesh.geometry.dispose();
        const mat = d.mesh.material;
        if (mat && !Array.isArray(mat)) mat.dispose();
      }
      this.debris.splice(idx, 1);
      solid -= 1;
    }
  }

  _spawnFinalDebris() {
    const spec = explosionSpec("finale");
    const scrapMat = SCRAP_MAT.finale;
    const origin = new THREE.Vector3(0, 0, 0);
    this._shake = Math.min(5.2, this._shake + 4.45);
    this._exposurePulse = Math.min(3.15, this._exposurePulse + 2.85);
    this.renderer.toneMappingExposure = this._baseExposureValue() + this._exposurePulse;

    for (let k = 0; k < 4; k++) {
      const L = new THREE.PointLight(
        k % 2 === 0 ? spec.flashB : spec.flashA,
        168 - k * 22,
        118,
        1.72,
      );
      L.position.copy(origin);
      this.scene.add(L);
      this.flashes.push({ light: L, decay: 0.84 + k * 0.011 });
    }
    const nova = new THREE.PointLight(spec.flashA, 380, 138, 1.92);
    nova.position.copy(origin);
    this.scene.add(nova);
    this.flashes.push({ light: nova, decay: 0.818 });
    const core = new THREE.PointLight(0xffffff, 220, 95, 2.1);
    core.position.copy(origin);
    this.scene.add(core);
    this.flashes.push({ light: core, decay: 0.86 });

    for (let r = 0; r < 7; r++) {
      const inner = 0.1 + r * 0.095;
      const geo = new THREE.RingGeometry(inner, inner + 0.14 + Math.random() * 0.08, RING_SEGMENTS);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(
          (spec.ringH0 + r * spec.ringHSpread + Math.random() * 0.06) % 1,
          1,
          0.52 + Math.random() * 0.12,
        ),
        transparent: true,
        opacity: spec.ringOpacity,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      const ax = new THREE.Vector3(Math.random(), Math.random(), Math.random()).normalize();
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax);
      this.scene.add(ring);
      const maxLife = 1.72 + r * 0.22;
      const growth = (26 + maxLife * 7.5) * PACE.shockGrowth * spec.shockMag;
      this.shockwaves.push({ mesh: ring, life: maxLife, maxLife, growth });
    }

    const finaleMats = [
      SCRAP_MAT.finale_magenta,
      SCRAP_MAT.finale_cyan,
      SCRAP_MAT.finale_ember,
      scrapMat,
    ];
    const total = 248;
    this._evictMeshDebris(total);
    const dv = PACE.debrisVel * spec.vDebris;
    const sv = PACE.sparkVel * spec.vSpark;
    for (let i = 0; i < total; i++) {
      const geo = Math.random() < 0.5 ? SCRAP_ICO : SCRAP_TETRA;
      const chunkMat = finaleMats[(i + Math.floor(Math.random() * 3)) % finaleMats.length];
      const mesh = new THREE.Mesh(geo, chunkMat);
      mesh.position.set(
        (Math.random() - 0.5) * 3.15,
        (Math.random() - 0.5) * 3.15,
        (Math.random() - 0.5) * 3.15,
      );
      mesh.scale.setScalar(0.5 + Math.random() * 1.65);
      const v = mesh.position
        .clone()
        .normalize()
        .multiplyScalar((16 + Math.random() * 52) * dv);
      const spin = new THREE.Vector3(
        (Math.random() - 0.5) * 24 * spec.spin,
        (Math.random() - 0.5) * 24 * spec.spin,
        (Math.random() - 0.5) * 24 * spec.spin,
      );
      const life = 5.8 + Math.random() * 5.2;
      this.debris.push({
        mesh,
        velocity: v,
        life,
        maxLife: life,
        spin,
        usesSharedScrap: true,
      });
      this.scene.add(mesh);
    }

    const sparkN = 560;
    const sparkPos = new Float32Array(sparkN * 3);
    const sparkVel = new Float32Array(sparkN * 3);
    for (let i = 0; i < sparkN; i++) {
      sparkPos[i * 3 + 0] = (Math.random() - 0.5) * 0.4;
      sparkPos[i * 3 + 1] = (Math.random() - 0.5) * 0.4;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      const svec = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
      )
        .normalize()
        .multiplyScalar((25 + Math.random() * 80) * sv);
      sparkVel[i * 3] = svec.x;
      sparkVel[i * 3 + 1] = svec.y;
      sparkVel[i * 3 + 2] = svec.z;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sMat = new THREE.PointsMaterial({
      color: spec.sparkColor,
      size: 0.2 * (spec.sparkSize / 0.19),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const sparks = new THREE.Points(sGeo, sMat);
    this.scene.add(sparks);
    const sparkLifeA = 3.15;
    this.debris.push({
      mesh: sparks,
      velocity: new THREE.Vector3(),
      life: sparkLifeA,
      maxLife: sparkLifeA,
      spin: new THREE.Vector3(),
      sparkVel,
      isSparks: true,
    });

    const sparkN2 = 340;
    const sparkPos2 = new Float32Array(sparkN2 * 3);
    const sparkVel2 = new Float32Array(sparkN2 * 3);
    for (let i = 0; i < sparkN2; i++) {
      sparkPos2[i * 3 + 0] = (Math.random() - 0.5) * 0.35;
      sparkPos2[i * 3 + 1] = (Math.random() - 0.5) * 0.35;
      sparkPos2[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
      const svec = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
      )
        .normalize()
        .multiplyScalar((32 + Math.random() * 95) * sv * 1.08);
      sparkVel2[i * 3] = svec.x;
      sparkVel2[i * 3 + 1] = svec.y;
      sparkVel2[i * 3 + 2] = svec.z;
    }
    const sGeo2 = new THREE.BufferGeometry();
    sGeo2.setAttribute("position", new THREE.BufferAttribute(sparkPos2, 3));
    const sMat2 = new THREE.PointsMaterial({
      color: 0xff006e,
      size: 0.14 * (spec.sparkSize / 0.19),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const sparks2 = new THREE.Points(sGeo2, sMat2);
    this.scene.add(sparks2);
    const sparkLifeB = 2.45;
    this.debris.push({
      mesh: sparks2,
      velocity: new THREE.Vector3(),
      life: sparkLifeB,
      maxLife: sparkLifeB,
      spin: new THREE.Vector3(),
      sparkVel: sparkVel2,
      isSparks: true,
    });

    const sparkN3 = 220;
    const sparkPos3 = new Float32Array(sparkN3 * 3);
    const sparkVel3 = new Float32Array(sparkN3 * 3);
    for (let i = 0; i < sparkN3; i++) {
      sparkPos3[i * 3 + 0] = (Math.random() - 0.5) * 0.3;
      sparkPos3[i * 3 + 1] = (Math.random() - 0.5) * 0.3;
      sparkPos3[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
      const svec = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
      )
        .normalize()
        .multiplyScalar((28 + Math.random() * 72) * sv);
      sparkVel3[i * 3] = svec.x;
      sparkVel3[i * 3 + 1] = svec.y;
      sparkVel3[i * 3 + 2] = svec.z;
    }
    const sGeo3 = new THREE.BufferGeometry();
    sGeo3.setAttribute("position", new THREE.BufferAttribute(sparkPos3, 3));
    const sMat3 = new THREE.PointsMaterial({
      color: 0x00f5d4,
      size: 0.11 * (spec.sparkSize / 0.19),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const sparks3 = new THREE.Points(sGeo3, sMat3);
    this.scene.add(sparks3);
    const sparkLifeC = 2.15;
    this.debris.push({
      mesh: sparks3,
      velocity: new THREE.Vector3(),
      life: sparkLifeC,
      maxLife: sparkLifeC,
      spin: new THREE.Vector3(),
      sparkVel: sparkVel3,
      isSparks: true,
    });
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    if (this._paused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this._visualTime.value += dt;
    this._shipLaserCd = Math.max(0, this._shipLaserCd - dt);

    if (this.planetRoot && this.health > 0 && this._planetMeshes.length) {
      this._planetDamageVisual(this.health / this.maxHealth);
      const maxH = this.maxHealth || PLANET_MAX_HEALTH;
      const wear = 1 - this.health / maxH;
      if (wear > 0.07) {
        this._planetWobbleT += dt;
        const w = wear * wear;
        const amp = w * 0.125 * (1 + wear * 0.55);
        const f = 7 + wear * 24;
        const t = this._planetWobbleT;
        this.planetRoot.rotation.x = Math.sin(t * f) * amp;
        this.planetRoot.rotation.z = Math.cos(t * f * 0.81) * amp * 0.74;
        this.planetRoot.rotation.y = Math.sin(t * f * 0.29) * amp * 0.38;
      } else {
        this.planetRoot.rotation.set(0, 0, 0);
      }
    }

    if (this._creativeMoons.length) {
      for (const m of this._creativeMoons) {
        m.angle += dt * m.speed;
        m.mesh.position.set(
          Math.cos(m.angle) * m.orbitR,
          Math.sin(m.angle * 0.73) * m.orbitR * m.tilt,
          Math.sin(m.angle) * m.orbitR,
        );
      }
    }

    if (this._blackHole) this._updateBlackHole(dt);

    if (this.flightMode) {
      this._updateFlight(dt);
    } else {
      this.controls.update();
    }

    this._tickBhOrbitConsumeFov(dt);

    if (this._shake > 0.004) {
      const s = this._shake * 0.18;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
      this._shake *= 0.88;
    }

    const hyperEx =
      this.flightMode && this._hyperBlend > 0.04
        ? this._hyperBlend * this._hyperBlend * PACE.hyperExposureBoost
        : 0;
    if (this._exposurePulse > 0.004) {
      this._exposurePulse *= 0.91;
      this.renderer.toneMappingExposure = this._baseExposureValue() + this._exposurePulse + hyperEx;
    } else {
      this._exposurePulse = 0;
      this.renderer.toneMappingExposure = this._baseExposureValue() + hyperEx;
    }

    if (this._planetNormalsDirty && this._planetDeformTargets.length) {
      for (const { mesh } of this._planetDeformTargets) {
        const g = mesh.geometry;
        if (g) {
          g.computeVertexNormals();
          const na = g.attributes.normal;
          if (na) na.needsUpdate = true;
        }
      }
      this._planetNormalsDirty = false;
    }

    if (this.planetRoot && this.health > 0) {
      for (let i = this.monsters.length - 1; i >= 0; i--) {
        const m = this.monsters[i];
        m.life -= dt;
        if (m.life <= 0) {
          this.scene.remove(m.mesh);
          this.monsters.splice(i, 1);
          continue;
        }

        if (m.symbiote && m.t1) {
          m.symPhi += dt * m.symSpeed;
          m.wobble += dt * 1.15;
          const bob = Math.sin(m.wobble) * this.planetRadius * 0.02 * MONSTER_VISUAL_SCALE;
          const R = this.planetRadius;
          _tmpImpact
            .copy(m.attachN)
            .multiplyScalar(Math.cos(m.symPhi))
            .addScaledVector(m.t1, Math.sin(m.symPhi));
          _tmpImpact.normalize().multiplyScalar(R + m.hover + bob);
          m.mesh.position.copy(_tmpImpact);
          const inward = _vec.copy(m.mesh.position).normalize().negate();
          m.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), inward);
          m.mesh.rotateZ(m.symPhi * 0.88);
        } else {
          m.wobble += dt * 1.15;
          const bob = Math.sin(m.wobble) * this.planetRadius * 0.024 * MONSTER_VISUAL_SCALE;
          m.mesh.position.copy(m.attachN).multiplyScalar(this.planetRadius + m.hover + bob);
          const inward = _vec.copy(m.mesh.position).normalize().negate();
          m.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), inward);
        }

        m.tickAcc += dt;
        if (m.tickAcc < m.tickIv) continue;
        m.tickAcc -= m.tickIv;

        let impact;
        if (m.burrower) {
          _randomTangentInPlane(m.attachN, _forkTan);
          const j = this.planetRadius * (0.06 + Math.random() * 0.24);
          impact = _forkPoint
            .copy(m.attachN)
            .multiplyScalar(this.planetRadius)
            .addScaledVector(_forkTan, j)
            .normalize()
            .multiplyScalar(this.planetRadius);
        } else if (m.symbiote) {
          impact = _forkPoint.copy(m.mesh.position).normalize().multiplyScalar(this.planetRadius);
        } else {
          impact = _tmpImpact.copy(m.attachN).multiplyScalar(this.planetRadius);
        }
        const intensity = Math.min(3.4, 0.28 + m.damagePerTick / 3.8);
        this._impactFx(impact, intensity, "monster", m.weaponFile);

        this.health = Math.max(0, this.health - m.damagePerTick);
        this.callbacks.onHealthChange(this.health);
        this._planetDamageVisual(this.health / this.maxHealth);

        if (this.health <= 0 && this.planetRoot) {
          this.scene.remove(this.planetRoot);
          this.planetRoot = null;
          this._clearMonsters();
          this._clearSatellites();
          this._spawnFinalDebris();
          this.callbacks.onDestroyed();
          break;
        }
      }

      for (let i = this.satellites.length - 1; i >= 0; i--) {
        const s = this.satellites[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.scene.remove(s.mesh);
          this.satellites.splice(i, 1);
          continue;
        }
        s.phi += dt * s.speed;
        const R = this.planetRadius;
        const c = Math.cos(s.phi);
        const sn = Math.sin(s.phi);
        _tmpImpact.copy(s.attachN).multiplyScalar(c).addScaledVector(s.t1, sn);
        _tmpImpact.normalize().multiplyScalar(R + s.hover);
        s.mesh.position.copy(_tmpImpact);
        const inward = _vec.copy(_tmpImpact).normalize().negate();
        s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), inward);
        s.mesh.rotateZ(s.phi * 1.15);

        s.tickAcc += dt;
        if (s.tickAcc < s.tickIv) continue;
        s.tickAcc -= s.tickIv;

        const impact = _forkPoint.copy(_tmpImpact).normalize().multiplyScalar(R);
        const intensity = Math.min(3.2, 0.22 + s.damagePerTick / 3.5);
        this._impactFx(impact, intensity, "prototype", s.weaponFile);

        this.health = Math.max(0, this.health - s.damagePerTick);
        this.callbacks.onHealthChange(this.health);
        this._planetDamageVisual(this.health / this.maxHealth);

        if (this.health <= 0 && this.planetRoot) {
          this.scene.remove(this.planetRoot);
          this.planetRoot = null;
          this._clearMonsters();
          this._clearSatellites();
          this._spawnFinalDebris();
          this.callbacks.onDestroyed();
          break;
        }
      }

      for (let i = this.tetherMines.length - 1; i >= 0; i--) {
        const tm = this.tetherMines[i];
        tm.life -= dt;
        if (tm.life <= 0) {
          this.scene.remove(tm.mesh);
          this.tetherMines.splice(i, 1);
          continue;
        }
        tm.pulse += dt * 2.8;
        tm.mesh.scale.setScalar(1 + Math.sin(tm.pulse) * 0.09);
        tm.tickAcc += dt;
        if (tm.tickAcc < tm.tickIv) continue;
        tm.tickAcc -= tm.tickIv;
        const impact = tm.attachN.clone().multiplyScalar(this.planetRadius);
        const intensity = Math.min(2.9, 0.19 + tm.damagePerTick / 4.2);
        this._impactFx(impact, intensity, "prototype", tm.weaponFile);
        this.health = Math.max(0, this.health - tm.damagePerTick);
        this.callbacks.onHealthChange(this.health);
        this._planetDamageVisual(this.health / this.maxHealth);
        if (this.health <= 0 && this.planetRoot) {
          this.scene.remove(this.planetRoot);
          this.planetRoot = null;
          this._clearMonsters();
          this._clearSatellites();
          this._spawnFinalDebris();
          this.callbacks.onDestroyed();
          break;
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.ttl -= dt;
      if (p.ttl <= 0) {
        this.scene.remove(p.mesh);
        if (p.cometTrail) {
          this.scene.remove(p.cometTrail.line);
          p.cometTrail.line.geometry.dispose();
          p.cometTrail.line.material.dispose();
        }
        this.projectiles.splice(i, 1);
        continue;
      }
      _segA.copy(p.mesh.position);
      const pMul = p.planetGravMul ?? 1;
      this._spaceGravityAcceleration(_segA, _vec2, pMul);
      _vec2.multiplyScalar(GRAVITY.gravityProjectileVisualMul * (p.gravVisualMul ?? 1));
      p.velocity.addScaledVector(_vec2, dt);
      if (p.swirlStr) {
        _forkTan.copy(_segA).cross(p.velocity);
        if (_forkTan.lengthSq() > 1e-10) {
          _forkTan.normalize().multiplyScalar(p.swirlStr * dt);
          p.velocity.add(_forkTan);
        }
      }
      _projNext.copy(_segA).addScaledVector(p.velocity, dt);

      if (
        this._planetMeshesReadyForRaycast() &&
        this._segmentHitPlanetSurface(_segA, _projNext, _tmpImpact, _crImpact)
      ) {
        if ((p.ricochetLeft ?? 0) > 0) {
          p.velocity.addScaledVector(_crImpact, -2 * p.velocity.dot(_crImpact));
          p.mesh.position.copy(_tmpImpact).addScaledVector(_crImpact, 0.12 * PLANET_SCENE_MULT);
          p.ricochetLeft--;
          continue;
        }
        const intensity = Math.min(4.2, 0.35 + p.damage / 4.5);
        const holeBoost = 1.45 + Math.min(2.05, p.damage / 8.5);
        this._impactFx(
          _tmpImpact,
          intensity,
          p.explosionStyle ?? "default",
          p.weaponFile ?? "",
          holeBoost,
          _crImpact,
        );

        this.health = Math.max(0, this.health - p.damage);
        this.callbacks.onHealthChange(this.health);
        this._planetDamageVisual(this.health / this.maxHealth);

        const destroyed = this.health <= 0;

        this.scene.remove(p.mesh);
        if (p.cometTrail) {
          this.scene.remove(p.cometTrail.line);
          p.cometTrail.line.geometry.dispose();
          p.cometTrail.line.material.dispose();
        }
        this.projectiles.splice(i, 1);

        if (destroyed && this.planetRoot) {
          this.scene.remove(this.planetRoot);
          this.planetRoot = null;
          this._clearMonsters();
          this._clearSatellites();
          this._spawnFinalDebris();
          this.callbacks.onDestroyed();
        }
        continue;
      }

      p.mesh.position.copy(_projNext);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.isBhDust && d.dustVel && d.mesh.geometry?.attributes?.position) {
        const posAttr = d.mesh.geometry.attributes.position;
        const arr = posAttr.array;
        const v = d.dustVel;
        const stillBh = !!this._blackHole?.group;
        const epsBh = this.gravity.epsBlackHole();
        let muEff = this.gravity.muBlackHole(GRAVITY.gravityDebrisMul);
        if (stillBh) {
          const bhP = this._blackHole.group.position;
          for (let pi = 0, n = arr.length; pi < n; pi += 3) {
            _gravDelta.set(arr[pi] - bhP.x, arr[pi + 1] - bhP.y, arr[pi + 2] - bhP.z);
            const r2 = _gravDelta.lengthSq() + epsBh;
            const inv = muEff / (r2 * Math.sqrt(r2));
            v[pi] += _gravDelta.x * inv * dt;
            v[pi + 1] += _gravDelta.y * inv * dt;
            v[pi + 2] += _gravDelta.z * inv * dt;
            arr[pi] += v[pi] * dt;
            arr[pi + 1] += v[pi + 1] * dt;
            arr[pi + 2] += v[pi + 2] * dt;
          }
        } else {
          muEff = this.gravity.planetGm * GRAVITY.gravityDebrisMul;
          const epsP = this.gravity.eps2;
          for (let pi = 0, n = arr.length; pi < n; pi += 3) {
            _gravDelta.set(-arr[pi], -arr[pi + 1], -arr[pi + 2]);
            const r2 = _gravDelta.lengthSq() + epsP;
            const inv = muEff / (r2 * Math.sqrt(r2));
            v[pi] += _gravDelta.x * inv * dt;
            v[pi + 1] += _gravDelta.y * inv * dt;
            v[pi + 2] += _gravDelta.z * inv * dt;
            v[pi] *= 0.9985;
            v[pi + 1] *= 0.9985;
            v[pi + 2] *= 0.9985;
            arr[pi] += v[pi] * dt;
            arr[pi + 1] += v[pi + 1] * dt;
            arr[pi + 2] += v[pi + 2] * dt;
          }
        }
        posAttr.needsUpdate = true;
        const dm = /** @type {THREE.PointsMaterial} */ (d.mesh.material);
        const maxL = d.maxLife ?? 4;
        const lifeT = maxL > 0 ? Math.max(0, d.life / maxL) : 0;
        dm.opacity = 0.28 + lifeT * 0.62;
        dm.size = Math.max(0.018, (d.dustParticleSize ?? 0.07) * (0.55 + lifeT * 0.55));
        if (d.life <= 0) {
          this.scene.remove(d.mesh);
          d.mesh.geometry.dispose();
          dm.dispose();
          this.debris.splice(i, 1);
        }
        continue;
      }
      if (d.isSparks && d.sparkVel) {
        const posAttr = d.mesh.geometry.attributes.position;
        const arr = posAttr.array;
        const v = d.sparkVel;
        const drag = PACE.sparkDrag;
        for (let j = 0; j < arr.length; j++) {
          arr[j] += v[j] * dt;
          v[j] *= drag;
        }
        posAttr.needsUpdate = true;
        const m = /** @type {THREE.PointsMaterial} */ (d.mesh.material);
        m.opacity = Math.min(1, d.life * 2.5);
        m.size = Math.max(0.02, m.size * 0.992);
        if (d.life <= 0) {
          this.scene.remove(d.mesh);
          d.mesh.geometry.dispose();
          m.dispose();
          this.debris.splice(i, 1);
        }
        continue;
      }
      if (d.isSmoke && d.sparkVel) {
        const posAttr = d.mesh.geometry.attributes.position;
        const arr = posAttr.array;
        const v = d.sparkVel;
        const drag = PACE.smokeDrag;
        for (let j = 0; j < arr.length; j += 3) {
          arr[j] += v[j] * dt;
          arr[j + 1] += v[j + 1] * dt;
          arr[j + 2] += v[j + 2] * dt;
          v[j] *= drag;
          v[j + 1] *= drag;
          v[j + 2] *= drag;
        }
        posAttr.needsUpdate = true;
        const m = /** @type {THREE.PointsMaterial} */ (d.mesh.material);
        const maxL = d.maxLife ?? 1.6;
        const u = maxL > 0 ? Math.max(0, d.life / maxL) : 0;
        m.opacity = Math.min(0.78, u * 0.82);
        m.size = Math.max(0.04, (d.smokeSize0 ?? 0.14) * (0.62 + 0.55 * u));
        if (d.life <= 0) {
          this.scene.remove(d.mesh);
          d.mesh.geometry.dispose();
          m.dispose();
          this.debris.splice(i, 1);
        }
        continue;
      }
      if (
        d.bhAccretionOnly &&
        !d.isBhDust &&
        this._blackHole?.group
      ) {
        const muBh = this.gravity.muBlackHole(GRAVITY.gravityDebrisMul);
        _vec2.set(0, 0, 0);
        this.gravity.accumulatePlummer(
          d.mesh.position,
          this._blackHole.group.position,
          muBh,
          this.gravity.epsBlackHole(),
          _vec2,
        );
        d.velocity.addScaledVector(_vec2, dt);
      } else {
        if (d.bhAccretionOnly && !d.isBhDust) d.bhAccretionOnly = false;
        this._spaceGravityAcceleration(d.mesh.position, _vec2, GRAVITY.gravityDebrisMul);
        d.velocity.addScaledVector(_vec2, dt);
      }
      d.mesh.position.addScaledVector(d.velocity, dt);
      const sp = d.spin;
      if (sp) {
        d.mesh.rotation.x += dt * sp.x * PACE.spin;
        d.mesh.rotation.y += dt * sp.y * PACE.spin;
        d.mesh.rotation.z += dt * sp.z * PACE.spin;
      } else {
        d.mesh.rotation.x += dt * 3 * PACE.spin;
        d.mesh.rotation.y += dt * 2.5 * PACE.spin;
      }
      const maxL = d.maxLife ?? 3.2;
      const s = maxL > 0 ? Math.max(0, d.life / maxL) : 0;
      d.mesh.scale.setScalar(0.15 + 0.85 * s);
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        if (!d.usesSharedScrap) {
          d.mesh.geometry.dispose();
          const mat = d.mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        }
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = Math.max(0, sw.life / sw.maxLife);
      const mag = sw.growth ?? (20 + sw.maxLife * 6) * PACE.shockGrowth;
      const scale = 1 + (1 - t) * mag;
      sw.mesh.scale.setScalar(scale);
      if (sw.spinZ) sw.mesh.rotateZ(sw.spinZ * dt);
      if (sw.mesh.material && "opacity" in sw.mesh.material) {
        sw.mesh.material.opacity = t * 0.92;
      }
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const { light, decay } = this.flashes[i];
      light.intensity *= decay;
      if (light.intensity < 0.06) {
        this.scene.remove(light);
        this.flashes.splice(i, 1);
      }
    }

    this._updateLaserChargeFx(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * @param {number} dt
   */
  _updateLaserChargeFx(dt) {
    const fx = this._laserChargeFx;
    if (!fx || !this.planetRoot || this.health <= 0) {
      if (fx) fx.group.visible = false;
      return;
    }

    const now = performance.now();
    let hold = 0;
    /** @type {THREE.Vector3 | null} */
    let aimDir = null;

    if (this.flightMode && this._shipLaserHoldStart != null && this.playerShip) {
      hold = (now - this._shipLaserHoldStart) / 1000;
      const q = this.playerShip.quaternion;
      aimDir = _chargeDir.set(0, 0, -1).applyQuaternion(q).normalize();
    }

    const { group, rings, core, light } = fx;
    if (hold <= 0 || !aimDir) {
      group.visible = false;
      return;
    }

    const vis = Math.min(1, hold / LASER_CHARGE_MAX_S);
    const t = this._visualTime.value;
    const pulse = Math.sin(t * (9 + vis * 14)) * 0.035;
    const ready = vis >= 0.99;

    let base;
    let along;
    if (this.flightMode && this.playerShip) {
      base = _chargePos.copy(this.playerShip.position);
      along = (0.42 + vis * 0.55) * STARSHIP_VISUAL_SCALE;
    } else {
      base = _chargePos.copy(this.camera.position);
      along = 0.38 + vis * 0.72;
    }
    const dist = along * PLANET_SCENE_MULT;
    group.position.copy(base).addScaledVector(aimDir, dist);
    _chargeQuat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aimDir);
    group.quaternion.copy(_chargeQuat);

    const baseScale = 0.55 + vis * 1.35;
    for (let i = 0; i < rings.length; i++) {
      const m = rings[i];
      m.rotation.z += dt * (4 + i * 1.4 + vis * 6) * (i % 2 === 0 ? 1 : -1);
      m.material.opacity = 0.22 + vis * 0.58 + (ready ? 0.14 : 0) + pulse * (0.5 + i * 0.2);
      const sc = baseScale * (0.88 + i * 0.06) + pulse * (1.2 + i);
      m.scale.setScalar(sc);
    }

    core.rotation.x += dt * 3.1;
    core.rotation.y += dt * 2.4;
    core.rotation.z += dt * 1.2;
    core.scale.setScalar(0.4 + vis * 1.25 + pulse * 2.5 + (ready ? 0.15 : 0));
    core.material.opacity = 0.35 + vis * 0.6;

    light.intensity = 1.8 + vis * 42 + (ready ? 18 : 0);
    light.color.setHSL(0.53 - vis * 0.08, 0.9, 0.52 + vis * 0.22);

    group.visible = true;
  }

  dispose() {
    this._paused = false;
    this._clearPointerLockRetry();
    if (this.planetRoot) {
      this.scene.remove(this.planetRoot);
      this.planetRoot = null;
    }
    this._disposeCreativePlanetGpu();
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    window.removeEventListener("resize", this._onResize);
    this.canvas.removeEventListener("pointerdown", this._boundPointer);
    this.canvas.removeEventListener("pointerup", this._boundPointerUp);
    this.canvas.removeEventListener("pointerleave", this._boundPointerLeave);
    this.canvas.removeEventListener("pointermove", this._boundPointerMove);
    this.canvas.removeEventListener("pointercancel", this._boundPointerCancel);
    document.removeEventListener("mousemove", this._onMouseMove);
    document.removeEventListener("pointerlockchange", this._onPointerLockChange);
    if (this.flightMode) this._unbindFlightInput();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this._clearProjectiles();
    this._clearMonsters();
    this._clearSatellites();
    this._clearBlackHole();
    if (this._spaceBackdrop) {
      this.scene.remove(this._spaceBackdrop);
      this._spaceBackdrop.geometry.dispose();
      this._spaceBackdrop.material.dispose();
      this._spaceBackdrop = null;
    }
    if (this.starField) {
      this.scene.remove(this.starField);
      this.starField.geometry.dispose();
      this.starField.material.dispose();
      this.starField = null;
    }
    if (this._laserChargeFx) {
      this.scene.remove(this._laserChargeFx.group);
      for (const g of this._laserChargeFx._geos) g.dispose();
      for (const m of this._laserChargeFx._mats) m.dispose();
      this._laserChargeFx = null;
    }
    if (this._hyperFx) {
      this.camera.remove(this._hyperFx.group);
      this._hyperFx.geo.dispose();
      this._hyperFx.heatGeo.dispose();
      this._hyperFx.mat.dispose();
      this._hyperFx.heatMat.dispose();
      this._hyperFx.ringGeo.dispose();
      this._hyperFx.ringMat.dispose();
      this._hyperFx = null;
    }
    this.controls.dispose();
    this.renderer.dispose();
  }
}
