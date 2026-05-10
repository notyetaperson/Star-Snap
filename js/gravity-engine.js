/**
 * Space gravity: multi-layer Plummer softening, oblate J₂, near-surface boost,
 * black-hole Plummer + optional frame-dragging-style sideways tug.
 * All forces are accelerations in world units / s² (game time).
 */
import * as THREE from "three";

/** Central tuning — tweak here only. */
export const GRAVITY = Object.freeze({
  /** μ ∝ R² for the primary (planet at world origin) */
  planetMuScale: 24,
  /** ε = R × this (Plummer soft length) */
  softeningFrac: 0.12,

  /** Smoothstep blend: inner ε = innerSofteningMul × base ε when r < R × softBlendOuterRFrac */
  softBlendOuterRFrac: 2.8,
  innerSofteningMul: 0.42,

  /** Extra Newtonian skin when r < R × nearSkinRFrac (stacked Plummer, tighter core) */
  nearSkinRFrac: 1.22,
  nearSkinMuBoost: 0.55,
  nearSkinEpsMul: 0.55,

  /**
   * Oblate J₂-style correction (spin axis +world Y). Negative ≈ oblate planet.
   * Adds radial term ∝ μ R² / r⁴ × 1.5 × (1 − 3 cos²θ).
   */
  j2Strength: -0.022,

  blackHoleMuFrac: 16,
  blackHolePullMul: 2.4,
  /** BH ε² = planet ε² × this */
  blackHoleSofteningFrac: 0.34,

  gravityProjectileVisualMul: 1.75,
  gravityDebrisMul: 2.35,
  gravityFlightMul: 2.55,
  gravityMaxSpeedMul: 2.35,

  /** v × r̂ kick toward BH, scales with μ / r³ · dt (flight only) */
  lenseThirringStrength: 0.11,
});

const _d = new THREE.Vector3();
const _rad = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _tmp = new THREE.Vector3();

export class SpaceGravityEngine {
  /**
   * @param {number} planetSceneMult World scale (e.g. PLANET_SCENE_MULT).
   */
  constructor(planetSceneMult = 5) {
    this.sceneMult = planetSceneMult;
    /** Planet mean radius (game units) */
    this.R = 1;
    /** Gravitational parameter μ for planet */
    this.planetGm = 0;
    /** Base ε² (planet Plummer) */
    this.eps2 = 0.04;
  }

  /**
   * Call after planet load / radius change.
   * @param {number} planetRadius
   */
  recompute(planetRadius) {
    this.R = Math.max(planetRadius, 0.35);
    const k = GRAVITY.planetMuScale;
    this.planetGm = k * this.R * this.R * this.sceneMult;
    const soft = this.R * GRAVITY.softeningFrac;
    this.eps2 = soft * soft;
  }

  /** Black-hole μ from planet μ × category knobs × optional multiplier. */
  muBlackHole(bhMul = 1) {
    return this.planetGm * GRAVITY.blackHoleMuFrac * GRAVITY.blackHolePullMul * bhMul;
  }

  epsBlackHole() {
    return this.eps2 * GRAVITY.blackHoleSofteningFrac;
  }

  /**
   * Classic Plummer: a += μ Δ / (|Δ|² + ε²)^{3/2}, Δ = body − worldPos.
   */
  accumulatePlummer(worldPos, bodyPos, mu, eps2, out) {
    _d.subVectors(bodyPos, worldPos);
    const r2 = _d.lengthSq() + eps2;
    const inv = mu / (r2 * Math.sqrt(r2));
    out.addScaledVector(_d, inv);
  }

  /**
   * Planet fixed at origin: blended softening + optional near-skin + J₂ (spin +Y).
   * @param {THREE.Vector3} worldPos
   * @param {number} planetMul
   * @param {THREE.Vector3} out
   */
  accumulatePlanet(worldPos, planetMul, out) {
    const mu = this.planetGm * planetMul;
    const r = worldPos.length();
    if (r < 1e-6) return;

    _rad.copy(worldPos).multiplyScalar(1 / r);

    const t = THREE.MathUtils.smoothstep(r / (this.R * GRAVITY.softBlendOuterRFrac), 0, 1);
    const epsBlend = THREE.MathUtils.lerp(GRAVITY.innerSofteningMul * this.eps2, this.eps2, t);

    _d.copy(worldPos).negate();
    let r2 = _d.lengthSq() + epsBlend;
    let inv = mu / (r2 * Math.sqrt(r2));
    out.addScaledVector(_d, inv);

    if (r < this.R * GRAVITY.nearSkinRFrac) {
      const skinT = 1 - r / (this.R * GRAVITY.nearSkinRFrac);
      const extra = GRAVITY.nearSkinMuBoost * skinT * skinT;
      r2 = _d.lengthSq() + this.eps2 * GRAVITY.nearSkinEpsMul;
      inv = (mu * extra) / (r2 * Math.sqrt(r2));
      out.addScaledVector(_d, inv);
    }

    if (GRAVITY.j2Strength !== 0) {
      const cosθ = worldPos.y / r;
      const r4 = r * r * r * r;
      if (r4 > 1e-10) {
        const j2term =
          GRAVITY.j2Strength * mu * (this.R * this.R) * (1.5 * (1 - 3 * cosθ * cosθ)) / r4;
        out.addScaledVector(_rad, j2term);
      }
    }
  }

  /**
   * Full sample: planet (composite) + optional black hole (Plummer).
   * @param {THREE.Vector3} worldPos
   * @param {THREE.Vector3} out
   * @param {{
   *   planetMul?: number,
   *   blackHoleMul?: number,
   *   blackHolePos?: THREE.Vector3 | null,
   * }} opts
   */
  sample(worldPos, out, opts = {}) {
    out.set(0, 0, 0);
    const planetMul = opts.planetMul ?? 1;
    this.accumulatePlanet(worldPos, planetMul, out);

    const bhPos = opts.blackHolePos;
    if (bhPos) {
      const bhM = opts.blackHoleMul === undefined ? planetMul : opts.blackHoleMul;
      this.accumulatePlummer(worldPos, bhPos, this.muBlackHole(bhM), this.epsBlackHole(), out);
    }
    return out;
  }

  /**
   * Lightweight “frame dragging”: Δv += k · (v × r̂) · μ dt / r^{3/2} with softening.
   * Adds sideways swirl when flying fast near the hole.
   * @param {THREE.Vector3} worldPos
   * @param {THREE.Vector3} velocity
   * @param {THREE.Vector3} bhPos
   * @param {number} muBh
   * @param {number} dt
   * @param {THREE.Vector3} outDelta velocity increment (not acceleration)
   */
  appendLenseThirring(worldPos, velocity, bhPos, muBh, dt, outDelta) {
    outDelta.set(0, 0, 0);
    if (GRAVITY.lenseThirringStrength <= 0 || muBh <= 0) return outDelta;

    _d.subVectors(bhPos, worldPos);
    const r2 = _d.lengthSq() + this.epsBlackHole();
    if (r2 < 1e-8) return outDelta;

    const rm = Math.sqrt(r2);
    const scale =
      (GRAVITY.lenseThirringStrength * muBh * dt) / (r2 * rm + this.epsBlackHole() * rm * 0.5);

    _axis.copy(_d).normalize();
    _tmp.crossVectors(velocity, _axis).multiplyScalar(scale);
    outDelta.copy(_tmp);
    return outDelta;
  }

  /**
   * Scalar weight μ / (r² + ε²)^{3/2} for custom loops (e.g. dust vertices).
   */
  plummerWeightFromDeltaSq(deltaLenSq, mu, eps2) {
    const s = deltaLenSq + eps2;
    return mu / (s * Math.sqrt(s));
  }
}
