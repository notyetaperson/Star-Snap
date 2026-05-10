import * as THREE from "three";

const BACKDROP_RADIUS = 1600;

const backdropVertex = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const backdropFragment = /* glsl */ `
uniform float uTime;
varying vec3 vWorldDir;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float s = 0.0;
  float a = 0.52;
  mat3 m = mat3(0.8, 0.6, 0.0, -0.6, 0.8, 0.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = m * p * 2.05;
    a *= 0.5;
  }
  return s;
}

float fbm4(vec3 p) {
  float s = 0.0;
  float a = 0.55;
  mat3 m = mat3(0.8, 0.6, 0.0, -0.6, 0.8, 0.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = m * p * 2.1;
    a *= 0.5;
  }
  return s;
}

// Tanner Helland-style blackbody (K / 100), compact for GPU
vec3 blackbodyApprox(float K100) {
  vec3 col = vec3(1.0);
  if (K100 <= 66.0) {
    col.r = 1.0;
    col.g = clamp(0.39008158 * log(K100) - 0.63184144, 0.0, 1.0);
    if (K100 <= 19.0) col.b = 0.0;
    else col.b = clamp(0.54320679 * log(K100 - 10.0) - 1.1962541, 0.0, 1.0);
  } else {
    col.r = clamp(1.29293696 * pow(K100 - 60.0, -0.13320476), 0.0, 1.0);
    col.g = clamp(1.1298909 * log(K100 - 60.0) - 0.66869375, 0.0, 1.0);
    col.b = 1.0;
  }
  return clamp(col, 0.0, 1.0);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float t = uTime * 0.032;

  vec3 warp = vec3(fbm4(dir * 1.8 + t * 0.08), fbm4(dir * 1.8 + vec3(19.0, 7.0, 3.0)), fbm4(dir * 1.8 - t * 0.06));
  vec3 p = dir * 2.95 + warp * 0.42 + vec3(t * 0.31, t * 0.19, t * -0.24);

  float n1 = fbm(p);
  float n2 = fbm(p * 1.72 + vec3(7.2, 2.1, -4.0));
  float n3 = fbm(p * 0.65 + vec3(-2.0, 8.0, 1.0) + t * 0.12);
  float n4 = fbm4(dir * 3.25 + t * 0.055);
  float neb = smoothstep(0.12, 0.96, n1 * n2 * 0.9 + n4 * 0.12);

  vec3 deep = vec3(0.0004, 0.0006, 0.0014);
  vec3 bandHalpha = vec3(0.85, 0.12, 0.1);
  vec3 bandHbeta = vec3(0.15, 0.35, 0.95);
  vec3 bandDustRose = vec3(0.55, 0.22, 0.18);
  vec3 bandOiii = vec3(0.2, 0.95, 0.55);

  vec3 col = mix(deep, bandDustRose * 0.35, pow(n1, 1.5) * 0.55);
  col += bandHalpha * pow(n2, 2.6) * 0.22 * neb;
  col += bandHbeta * pow(n2, 2.1) * 0.35 * neb;
  col += bandOiii * pow(n3, 3.4) * 0.18 * smoothstep(0.3, 0.9, n3);
  col += mix(bandHbeta, vec3(0.45, 0.2, 0.65), n4) * pow(n4, 4.2) * 0.12 * smoothstep(0.18, 0.94, n4);

  float aur = smoothstep(0.38, 0.98, fbm(dir * 5.1 + uTime * 0.042));
  col += vec3(0.02, 0.55, 0.42) * aur * 0.28;
  col += vec3(0.35, 0.08, 0.55) * smoothstep(0.55, 1.0, aur) * 0.18;

  vec3 coreDir = normalize(vec3(-0.35, 0.12, 0.93));
  float gc = cos(t * 0.04);
  float gs = sin(t * 0.04);
  mat3 slowGalRot = mat3(
    gc, 0.0, -gs,
    0.0, 1.0, 0.0,
    gs, 0.0, gc
  );
  vec3 dGal = normalize(slowGalRot * dir);
  vec3 up = abs(coreDir.y) < 0.88 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 ortho = normalize(cross(up, coreDir));
  float galCore = pow(max(dot(dGal, coreDir), 0.0), 26.0);
  float inPlane = abs(dot(dGal, ortho));
  float disk = pow(max(inPlane, 0.0), 4.2) * smoothstep(0.04, 0.55, abs(dot(dGal, coreDir)));
  float dustLane = smoothstep(0.08, 0.42, fbm(dGal * 14.2 + vec3(1.7, 0.0, -2.3)));
  float dustAbsorb = mix(0.35, 1.0, dustLane) * (0.55 + 0.45 * smoothstep(0.1, 0.7, inPlane));

  float milky = (galCore * 0.82 + disk * 0.16 * smoothstep(0.15, 0.95, n2)) * dustAbsorb;
  vec3 galTint = mix(vec3(0.42, 0.52, 0.95), vec3(0.92, 0.72, 0.62), n2 * 0.55);
  col += galTint * milky * 1.35;
  col += vec3(0.98, 0.96, 1.0) * galCore * 2.35;
  col += vec3(0.48, 0.62, 1.0) * pow(galCore, 2.0) * 4.2;

  vec3 clusterAxis = normalize(vec3(0.58, -0.18, 0.8));
  float cl = pow(max(dot(dir, clusterAxis), 0.0), 52.0);
  col += vec3(0.75, 0.92, 1.0) * cl * 3.1;
  col += vec3(1.0, 0.97, 0.9) * cl * cl * 8.5;

  float fil = pow(sin(dir.x * 7.0 + dir.z * 4.5 + t * 0.55) * 0.5 + 0.5, 12.0);
  col += vec3(0.08, 0.22, 0.65) * fil * fbm(dir * 11.0 + t * 0.03) * 0.1;

  float zod = pow(max(dot(dir, coreDir), 0.0), 96.0);
  col += vec3(1.0, 0.82, 0.62) * zod * 0.22;

  float dustFine = smoothstep(0.14, 0.62, fbm(dir * 9.0 + t * 0.02));
  col *= mix(0.72, 1.0, dustFine);

  float pulse = 0.5 + 0.5 * sin(t * 2.1 + n1 * 6.283);
  col += vec3(0.08, 0.22, 0.55) * pulse * pow(neb, 3.8) * 0.08;

  vec3 cell = floor(dir * 418.0);
  float h = hash(cell);
  float starProb = pow(h, 10.5);
  float star = smoothstep(0.985, 1.0, starProb) * (0.85 + 1.15 * hash(cell + 1.0));
  float tw = 0.88 + 0.12 * sin(uTime * (0.35 + h * 1.1) + h * 50.0);
  float Tnorm = hash(cell + vec3(3.1, 7.7, 2.2));
  float K = mix(3200.0, 14000.0, pow(Tnorm, 0.85));
  vec3 starCol = blackbodyApprox(K / 100.0);
  starCol = mix(starCol, vec3(0.75, 0.85, 1.0), smoothstep(11000.0, 14000.0, K) * 0.35);
  col += starCol * star * tw * 1.05;

  float vig = 1.0 - pow(1.0 - abs(dir.y), 3.2) * 0.38;
  col *= vig;

  vec3 g = vec3(hash(dir * 400.0 + uTime), hash(dir * 401.0 - uTime), hash(dir * 402.0)) - 0.5;
  col += g * 0.006;

  col = pow(max(col, vec3(0.0)), vec3(0.94));
  col = col / (col + vec3(0.32)) * 1.12;

  gl_FragColor = vec4(col, 1.0);
}
`;

const starVertex = /* glsl */ `
attribute float aPhase;
attribute float aSize;
attribute float aHue;
attribute float aSpike;
attribute float aTemp;
attribute float aBright;
uniform float uTime;
varying float vTw;
varying float vHue;
varying float vSpike;
varying float vTemp;
varying float vBright;
varying float vDistAtten;
void main() {
  vHue = aHue;
  vSpike = aSpike;
  vTemp = aTemp;
  vBright = aBright;
  vTw = 0.82 + 0.18 * sin(uTime * (0.55 + aPhase * 0.04) + aPhase);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float dist = max(10.0, -mvPosition.z);
  vDistAtten = clamp(420.0 / (dist * dist), 0.12, 1.85);
  gl_PointSize = clamp(aSize * (260.0 / dist), 1.2, 200.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const starFragment = /* glsl */ `
varying float vTw;
varying float vHue;
varying float vSpike;
varying float vTemp;
varying float vBright;
varying float vDistAtten;

vec3 blackbodyApprox(float K100) {
  vec3 col = vec3(1.0);
  if (K100 <= 66.0) {
    col.r = 1.0;
    col.g = clamp(0.39008158 * log(K100) - 0.63184144, 0.0, 1.0);
    if (K100 <= 19.0) col.b = 0.0;
    else col.b = clamp(0.54320679 * log(K100 - 10.0) - 1.1962541, 0.0, 1.0);
  } else {
    col.r = clamp(1.29293696 * pow(K100 - 60.0, -0.13320476), 0.0, 1.0);
    col.g = clamp(1.1298909 * log(K100 - 60.0) - 0.66869375, 0.0, 1.0);
    col.b = 1.0;
  }
  return clamp(col, 0.0, 1.0);
}

vec3 hue2rgb(float h) {
  vec3 c = vec3(abs(h * 6.0 - 3.0) - 1.0, 2.0 - abs(h * 6.0 - 2.0), 2.0 - abs(h * 6.0 - 4.0));
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r = length(c);
  float r2 = dot(c, c);
  if (r2 > 0.32) discard;

  float u = r / 0.505;
  float airy = pow(max(1.0 - u * u * 1.15, 0.0), 2.2);
  float core = exp(-r2 * 38.0) * 1.05 + airy * 0.55;
  float glow = exp(-r2 * 7.2) * 0.58;
  float halo = exp(-r2 * 2.4) * 0.22;

  float ang = atan(c.y, c.x);
  float sp = vSpike;
  float rays = pow(abs(cos(ang * 3.0 + vHue * 6.28)), 12.0) * sp;
  rays += pow(abs(sin(ang * 2.0 - vHue * 4.0)), 10.0) * sp * 0.55;
  rays += pow(abs(cos(ang * 6.0)), 20.0) * sp * 0.3;
  float spikeGlow = rays * exp(-r2 * 32.0) * 0.55;

  float K = mix(2800.0, 22000.0, clamp(vTemp, 0.0, 1.0));
  vec3 tint = blackbodyApprox(K / 100.0);
  tint = mix(tint, hue2rgb(vHue) * vec3(0.95, 0.9, 1.02), 0.12);
  tint = mix(tint, vec3(0.72, 0.88, 1.0), smoothstep(12000.0, 22000.0, K) * 0.28);

  float base = (core + glow + halo * 0.82 + spikeGlow) * vTw * vBright * vDistAtten;
  float a = clamp(base, 0.0, 1.0);

  vec3 col = tint * (core * 1.22 + glow * 0.88);
  col += vec3(1.0, 0.98, 1.0) * core * 0.38;
  col += tint * vec3(0.35, 0.55, 1.0) * glow * 0.22;
  col *= vBright * vDistAtten * vTw;

  gl_FragColor = vec4(col, a);
}
`;

/**
 * @param {{ value: number }} uTime
 * @returns {THREE.Mesh}
 */
export function createSpaceBackdrop(uTime) {
  const geo = new THREE.SphereGeometry(BACKDROP_RADIUS, 72, 54);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
    },
    vertexShader: backdropVertex,
    fragmentShader: backdropFragment,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -2000;
  mesh.frustumCulled = false;
  mesh.name = "spaceBackdrop";
  return mesh;
}

/**
 * @param {number} count
 * @param {{ value: number }} uTime
 * @returns {THREE.Points}
 */
export function createShaderStarfield(count, uTime) {
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const size = new Float32Array(count);
  const hue = new Float32Array(count);
  const spike = new Float32Array(count);
  const temp = new Float32Array(count);
  const bright = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 380 * Math.cbrt(Math.random());
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pos[i * 3 + 2] = r * Math.cos(phi);
    phase[i] = Math.random() * Math.PI * 2;
    const u = Math.random();
    size[i] = 0.42 + u * u * 1.65;
    hue[i] = Math.random() * 0.85 + 0.08;
    temp[i] = Math.pow(Math.random(), 0.55);
    const mag01 = Math.pow(Math.random(), 2.4);
    bright[i] = 0.2 + mag01 * 2.4;
    const isBright = mag01 > 0.72;
    spike[i] = isBright ? 0.65 + Math.random() * 0.5 : 0.04 + Math.random() * 0.16;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aHue", new THREE.BufferAttribute(hue, 1));
  geo.setAttribute("aSpike", new THREE.BufferAttribute(spike, 1));
  geo.setAttribute("aTemp", new THREE.BufferAttribute(temp, 1));
  geo.setAttribute("aBright", new THREE.BufferAttribute(bright, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime },
    vertexShader: starVertex,
    fragmentShader: starFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = -1990;
  pts.frustumCulled = false;
  pts.name = "starfield";
  return pts;
}
