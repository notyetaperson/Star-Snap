/** @typedef {{ id: string, name: string, file: string }} PlanetDef */
/** @typedef {{ id: string, name: string, file: string, damage: number }} WeaponDef */

/** Virtual paths — procedural meshes in game.js (no GLB). */
export const TORPEDO_SPREAD = "__builtin/torpedo_spread";
export const TWIN_SHOT = "__builtin/twin_shot";
export const HEAVY_SLUG = "__builtin/heavy_slug";
export const NEEDLE_VOLLEY = "__builtin/needle_volley";
export const KINETIC_RAM = "__builtin/kinetic_ram";
export const PULSE_ORB = "__builtin/pulse_orb";
export const TRI_BOLT = "__builtin/tri_bolt";
export const RICOCHET_CHIP = "__builtin/ricochet_chip";
export const METEOR_SPLIT = "__builtin/meteor_split";
export const GRAV_WELL = "__builtin/grav_well";
export const SNIPER_SPIKE = "__builtin/sniper_spike";
export const ECHO_PAIR = "__builtin/echo_pair";
export const QUAD_FAN = "__builtin/quad_fan";
export const SWIRL_DART = "__builtin/swirl_dart";
export const BUCKSHOT_BURST = "__builtin/buckshot_burst";
export const MAG_BRAKE = "__builtin/mag_brake";
export const PENTA_RING = "__builtin/penta_ring";
export const SKIMMER_DISK = "__builtin/skimmer_disk";
export const WILD_COMET = "__builtin/wild_comet";
export const FLAK_CLOUD = "__builtin/flak_cloud";
export const GYRO_BALL = "__builtin/gyro_ball";
export const HEX_BLOOM = "__builtin/hex_bloom";
export const RUBY_CHIP = "__builtin/ruby_chip";
export const VOID_SPIKE = "__builtin/void_spike";
export const SALVO_LINE = "__builtin/salvo_line";
export const MOLTEN_BLOB = "__builtin/molten_blob";

/** True for weapons that spawn a persistent attacker (see game `spawnMonster`). */
export function isMonsterWeaponFile(file) {
  return file.replace(/\\/g, "/").includes("/Monster/");
}

/** Orbit / ship bolts: hold-to-charge (see `laserCharge01FromHold` in game.js). */
export function isLaserWeaponFile(file) {
  return file.replace(/\\/g, "/").includes("/Lasers/");
}

/** Black hole weapon (see `spawnBlackHole` in game.js). */
export function isBlackHoleWeaponFile(file) {
  const n = file.replace(/\\/g, "/").toLowerCase();
  return (
    n.includes("black_hole") ||
    n.includes("blackhole") ||
    /(^|\/)bh\.glb$/i.test(n)
  );
}

export function isBuiltinWeaponFile(file) {
  return typeof file === "string" && file.startsWith("__builtin/");
}

/** @type {PlanetDef[]} */
export const PLANETS = [
  { id: "earth", name: "Earth", file: "Planets/Earth.glb" },
  { id: "cloudy", name: "Cloudy", file: "Planets/Cloudy.glb" },
  { id: "crystal", name: "Crystal", file: "Planets/Crystal.glb" },
  { id: "jupiter", name: "Jupiter", file: "Planets/Jupiter.glb" },
  { id: "lava", name: "Lava", file: "Planets/Lava.glb" },
  { id: "mars", name: "Mars", file: "Planets/Mars.glb" },
  { id: "mercury", name: "Mercury", file: "Planets/Mecrury.glb" },
  { id: "moon", name: "Moon", file: "Planets/Moon.glb" },
  { id: "ocean", name: "Ocean", file: "Planets/Ocean.glb" },
  { id: "purple", name: "Purple", file: "Planets/Purple.glb" },
  { id: "saturn", name: "Saturn", file: "Planets/Saturn.glb" },
  { id: "shattered", name: "Shattered", file: "Planets/Shattered.glb" },
  { id: "uranus", name: "Uranus", file: "Planets/Uranus.glb" },
  { id: "venus", name: "Venus", file: "Planets/Venus.glb" },
];

/** @type {Record<string, { label: string, weapons: WeaponDef[], flight?: boolean }>} */
export const WEAPON_CATEGORIES = {
  planet_shots: {
    label: "Planets",
    weapons: [
      { id: "wp_cloudy", name: "Cloudy", file: "Weapons/Planets/Cloudy.glb", damage: 11 },
      { id: "wp_crystal", name: "Crystal", file: "Weapons/Planets/Crystal.glb", damage: 11 },
      { id: "wp_earth", name: "Earth", file: "Weapons/Planets/Earth.glb", damage: 12 },
      { id: "wp_jupiter", name: "Jupiter", file: "Weapons/Planets/Jupiter.glb", damage: 14 },
      { id: "wp_lava", name: "Lava", file: "Weapons/Planets/Lava.glb", damage: 13 },
      { id: "wp_mars", name: "Mars", file: "Weapons/Planets/Mars.glb", damage: 12 },
      { id: "wp_mercury", name: "Mercury", file: "Weapons/Planets/Mecrury.glb", damage: 11 },
      { id: "wp_moon", name: "Moon", file: "Weapons/Planets/Moon.glb", damage: 10 },
      { id: "wp_ocean", name: "Ocean", file: "Weapons/Planets/Ocean.glb", damage: 11 },
      { id: "wp_purple", name: "Purple", file: "Weapons/Planets/Purple.glb", damage: 11 },
      { id: "wp_saturn", name: "Saturn", file: "Weapons/Planets/Saturn.glb", damage: 13 },
      { id: "wp_shattered", name: "Shattered", file: "Weapons/Planets/Shattered.glb", damage: 15 },
      { id: "wp_uranus", name: "Uranus", file: "Weapons/Planets/Uranus.glb", damage: 12 },
      { id: "wp_venus", name: "Venus", file: "Weapons/Planets/Venus.glb", damage: 11 },
      {
        id: "wp_bh",
        name: "Black hole",
        file: "Weapons/BH.glb",
        damage: 28,
      },
    ],
  },
  arsenal: {
    label: "Arsenal",
    weapons: [
      { id: "wp_twin", name: "Twin burst", file: TWIN_SHOT, damage: 12 },
      { id: "wp_slug", name: "Heavy slug", file: HEAVY_SLUG, damage: 16 },
      { id: "wp_needles", name: "Needle volley", file: NEEDLE_VOLLEY, damage: 10 },
      { id: "wp_ram", name: "Kinetic ram", file: KINETIC_RAM, damage: 13 },
      { id: "wp_pulse", name: "Pulse orb", file: PULSE_ORB, damage: 11 },
      { id: "wp_tri", name: "Tri bolt", file: TRI_BOLT, damage: 12 },
      { id: "wp_rico", name: "Ricochet chip", file: RICOCHET_CHIP, damage: 11 },
      { id: "wp_meteor", name: "Meteor split", file: METEOR_SPLIT, damage: 10 },
      { id: "wp_grav", name: "Grav well", file: GRAV_WELL, damage: 14 },
      { id: "wp_sniper", name: "Sniper spike", file: SNIPER_SPIKE, damage: 15 },
      { id: "wp_echo", name: "Echo pair", file: ECHO_PAIR, damage: 12 },
      { id: "wp_quad", name: "Quad fan", file: QUAD_FAN, damage: 11 },
      { id: "wp_swirl", name: "Swirl dart", file: SWIRL_DART, damage: 12 },
      { id: "wp_buck", name: "Buckshot burst", file: BUCKSHOT_BURST, damage: 9 },
      { id: "wp_mbrk", name: "Mag brake", file: MAG_BRAKE, damage: 14 },
      { id: "wp_penta", name: "Penta ring", file: PENTA_RING, damage: 11 },
      { id: "wp_skim", name: "Skimmer disk", file: SKIMMER_DISK, damage: 12 },
      { id: "wp_wcom", name: "Wild comet", file: WILD_COMET, damage: 12 },
      { id: "wp_flak", name: "Flak cloud", file: FLAK_CLOUD, damage: 8 },
      { id: "wp_gyro", name: "Gyro ball", file: GYRO_BALL, damage: 13 },
      { id: "wp_hex", name: "Hex bloom", file: HEX_BLOOM, damage: 11 },
      { id: "wp_ruby", name: "Ruby chip", file: RUBY_CHIP, damage: 12 },
      { id: "wp_void", name: "Void spike", file: VOID_SPIKE, damage: 16 },
      { id: "wp_salvo", name: "Salvo line", file: SALVO_LINE, damage: 11 },
      { id: "wp_molt", name: "Molten blob", file: MOLTEN_BLOB, damage: 14 },
    ],
  },
  /** Pilot a hull + accessories; see STARSHIP */
  starship: {
    label: "Starships",
    flight: true,
    weapons: [],
  },
};

/** @typedef {{ id: string, name: string, file: string, damage: number }} StarshipPartDef */
/** @typedef {StarshipPartDef & { weaponFile: string }} StarshipAccessoryDef */

/** @type {{ hulls: StarshipPartDef[], accessories: StarshipAccessoryDef[] }} */
export const STARSHIP = {
  hulls: [
    { id: "cargo", name: "Cargo", file: "Weapons/Starship/Ships/Cargo.glb", damage: 13 },
    { id: "heavy", name: "Heavy", file: "Weapons/Starship/Ships/Heavy.glb", damage: 16 },
    { id: "sleek", name: "Sleek", file: "Weapons/Starship/Ships/Sleek.glb", damage: 12 },
    { id: "stealth", name: "Stealth", file: "Weapons/Starship/Ships/Stealth.glb", damage: 14 },
    { id: "ufo", name: "UFO", file: "Weapons/Starship/Ships/UFO.glb", damage: 15 },
  ],
  accessories: [
    {
      id: "thruster",
      name: "Thruster",
      file: "Weapons/Starship/Accesories/Thruster.glb",
      damage: 7,
      weaponFile: "Weapons/Lasers/Laser_bullet (1).glb",
    },
    {
      id: "dual_barrel",
      name: "Dual barrel",
      file: "Weapons/Starship/Accesories/Dual_barrel.glb",
      damage: 9,
      weaponFile: "Weapons/Lasers/Laser (2).glb",
    },
    {
      id: "laser_cannon",
      name: "Laser cannon",
      file: "Weapons/Starship/Accesories/Laser_cannon.glb",
      damage: 11,
      weaponFile: "Weapons/Lasers/Laser (1).glb",
    },
    {
      id: "supercomputer",
      name: "Supercomputer",
      file: "Weapons/Starship/Supercomputer.glb",
      damage: 14,
      weaponFile: "Weapons/Planets/Crystal.glb",
    },
    {
      id: "torpedo_rack",
      name: "Torpedo rack",
      file: "Weapons/Starship/Accesories/Thruster.glb",
      damage: 5,
      weaponFile: TORPEDO_SPREAD,
    },
  ],
};

/** Local attach pose on the hull (ship forward −Z). */
export const STARSHIP_ACCESSORY_LAYOUT = {
  "Weapons/Starship/Accesories/Thruster.glb": {
    pos: [0, 0, 0.68],
    rot: [Math.PI, 0, 0],
    scale: 0.62,
  },
  "Weapons/Starship/Accesories/Dual_barrel.glb": {
    pos: [0, -0.02, -0.44],
    rot: [0, Math.PI, 0],
    scale: 0.5,
  },
  "Weapons/Starship/Accesories/Laser_cannon.glb": {
    pos: [0, 0.1, -0.5],
    rot: [0, 0, 0],
    scale: 0.52,
  },
  "Weapons/Starship/Supercomputer.glb": {
    pos: [0, 0.3, 0.06],
    rot: [0, 0, 0],
    scale: 0.44,
  },
};

/** Mount order when multiple accessories fight for the same nose stack */
export const STARSHIP_ACCESSORY_PRIORITY = [
  "Weapons/Starship/Accesories/Thruster.glb",
  "Weapons/Starship/Accesories/Dual_barrel.glb",
  "Weapons/Starship/Accesories/Laser_cannon.glb",
  "Weapons/Starship/Supercomputer.glb",
];
