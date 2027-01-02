// Escena 3D: terreno GMRT, losa Slab2, sismos, volcanes, placas, corte y cámara.
// Unidades: km. x = este, y = arriba (0 = nivel del mar), z = sur.
import * as THREE from "../vendor/three.module.min.js";
import {
  HALF_X, HALF_Z, FLOOR, RELIEF, LIFT_MAX, KM_LON, xOf, zOf, lonOf, latOf,
  depthY, depthBreaks, magDiameter, cutNormal, cutExtent, cutLimit, cutGeometry, prettyVolcanoName,
  REGIONS, MECH_CODE,
} from "./data.js";
import { t, translateMapLabel } from "./i18n.js";
import { isVisible, depthClassAllowed, mechAllowed, regionAllowed } from "./visibility.js";

const FOV = 32;
const MAP_FOV = 4; // FOV mínimo en vistas cenitales: perspectiva casi ortográfica
const D2R = Math.PI / 180;
const UP_Y = new THREE.Vector3(0, 1, 0);
const UP_MAP = new THREE.Vector3(0, 0, -1);
const glFloat = (v) => Number(v).toFixed(1);
const [D1, D2, D3] = depthBreaks.slice(0, 3).map(glFloat);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;

const srgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);

// Rampas de color del terreno (sRGB 0-255): océano por profundidad, tierra por altura.
const OCEAN = [[-7000, [4, 14, 26]], [-4000, [8, 26, 44]], [-1500, [15, 44, 64]], [-200, [27, 68, 86]], [0, [44, 92, 104]]];
const LAND = [[0, [86, 97, 74]], [600, [116, 114, 84]], [1800, [154, 136, 100]], [3200, [188, 168, 132]], [5000, [224, 208, 180]]];

function rampColor(stops, v) {
  if (v <= stops[0][0]) v = stops[0][0];
  const last = stops[stops.length - 1];
  if (v >= last[0]) return srgb(...last[1]);
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i], [b, cb] = stops[i + 1];
    if (v <= b) {
      const k = (v - a) / (b - a);
      return srgb(mix(ca[0], cb[0], k), mix(ca[1], cb[1], k), mix(ca[2], cb[2], k));
    }
  }
  return srgb(...last[1]);
}

function terrainColor(h) {
  return h <= 0 ? rampColor(OCEAN, h) : rampColor(LAND, h);
}

const QUAKE_VERT = /* glsl */`
attribute float aDepth;
attribute float aMag;
attribute float aTime;
attribute float aIdx;
attribute float aMech;
uniform float uDepthScale;
uniform float uT0;
uniform float uT1;
uniform vec2 uCutN;
uniform float uCutC;
uniform float uCutOn;
uniform float uSelected;
uniform float uViewportH;
uniform float uGhost;
uniform float uMinMag;
uniform float uMinDepth;
uniform float uMaxDepth;
uniform float uPulseOn;
uniform float uPulseWin;
uniform float uSliceOn;
uniform vec4 uClassOn;
uniform vec4 uMechOn;
uniform float uRegionOn;
uniform vec4 uRegionBox;
uniform vec4 uRegionBoxes[6];
varying vec3 vColor;
varying float vAlpha;
varying float vSel;
varying float vPulse;
varying float vSlice;

float gDepth(float d) { return d < 100.0 ? d * d / 200.0 : d - 50.0; }

vec3 ramp(float d) {
  vec3 c = vec3(0.647, 0.247, 0.102);
  c = mix(c, vec3(0.800, 0.357, 0.133), clamp(d / 35.0, 0.0, 1.0));
  c = mix(c, vec3(0.925, 0.529, 0.204), clamp((d - 35.0) / 75.0, 0.0, 1.0));
  c = mix(c, vec3(0.984, 0.678, 0.345), clamp((d - 110.0) / 115.0, 0.0, 1.0));
  c = mix(c, vec3(1.000, 0.910, 0.741), clamp((d - 225.0) / 225.0, 0.0, 1.0));
  return c;
}

void main() {
  float side = dot(position.xz, uCutN) + uCutC;
  float cOn = aDepth < ${D1} ? uClassOn.x : aDepth < ${D2} ? uClassOn.y : aDepth < ${D3} ? uClassOn.z : uClassOn.w;
  float mOn = aMech < 0.5 ? uMechOn.x : aMech < 1.5 ? uMechOn.y : aMech < 2.5 ? uMechOn.z : uMechOn.w;
  bool outRegion = false;
  if (uRegionOn > 0.5) {
    if (uRegionOn < 1.5) {
      outRegion = position.x < uRegionBox.x || position.x >= uRegionBox.y || position.z < uRegionBox.z || position.z >= uRegionBox.w;
    } else {
      bool inAny = false;
      for (int i = 0; i < 6; i++) {
        vec4 b = uRegionBoxes[i];
        if (position.x >= b.x && position.x < b.y && position.z >= b.z && position.z < b.w) { inAny = true; break; }
      }
      outRegion = inAny;
    }
  }
  if (aTime < uT0 || aTime >= uT1 || aMag < uMinMag || aDepth < uMinDepth || aDepth > uMaxDepth || cOn < 0.5 || mOn < 0.5 || outRegion || (uCutOn > 0.5 && side < 0.0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  float mapped = aDepth + (uDepthScale - 1.0) * gDepth(aDepth);
  vec4 mv = modelViewMatrix * vec4(position.x, -mapped, position.z, 1.0);
  gl_Position = projectionMatrix * mv;
  bool sel = abs(aIdx - uSelected) < 0.5;
  float age = (uT1 - aTime) / max(uPulseWin, 1.0);
  float pulse = (uPulseOn > 0.5 && uGhost < 0.5 && age >= 0.0 && age <= 1.0) ? (1.0 - age) : 0.0;
  float diam = 16.0 + max(0.0, aMag - 4.5) * 12.0;
  if (sel) diam *= 1.5;
  float pulseScale = 1.0 + pulse * 1.35;
  diam *= pulseScale;
  float px = diam * projectionMatrix[1][1] * uViewportH * 0.5 / max(1.0, -mv.z);
  gl_PointSize = clamp(px, 2.0, 96.0);
  vColor = ramp(aDepth);
  float behind = uCutOn * step(150.0, side);
  float a = mix(1.0, 0.2, behind);
  float sBot = (uMaxDepth < 299.5) ? (1.0 - smoothstep(0.0, 12.0, abs(aDepth - uMaxDepth))) : 0.0;
  float sTop = (uMinDepth > 0.5) ? (1.0 - smoothstep(0.0, 10.0, abs(aDepth - uMinDepth))) * 0.65 : 0.0;
  float sEdge = (uSliceOn > 0.5 && uGhost < 0.5) ? max(sBot, sTop) : 0.0;
  if (sel || pulse > 0.05) a = max(a, pulse * 0.85);
  if (sEdge > 0.05) a = max(a, 0.88);
  if (sel) a = 1.0;
  vAlpha = a * mix(1.0, 0.26, uGhost);
  vSel = (sel && uGhost < 0.5) ? 1.0 : 0.0;
  vPulse = pulse;
  vSlice = sEdge;
}
`;

const QUAKE_FRAG = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
varying float vSel;
varying float vPulse;
varying float vSlice;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float coreScale = 1.0 + vPulse * 1.35;
  float rc = r * coreScale;
  float disc = 1.0 - smoothstep(0.88, 1.0, rc);
  vec3 dark = vec3(0.02, 0.035, 0.05);
  float rim = smoothstep(0.66, 0.88, rc);
  vec3 col = mix(vColor, dark, rim * 0.72);
  vec2 pc = p * coreScale;
  float hl = 1.0 - smoothstep(0.0, 0.8, length(pc - vec2(-0.28, -0.28)));
  col = mix(col, vec3(1.0), hl * 0.2);
  if (vSlice > 0.02) {
    float sRim = smoothstep(0.62, 0.90, rc) * vSlice;
    col = mix(col, vec3(1.0, 0.89, 0.62), sRim * 0.78 + vSlice * 0.18);
  }
  float a = disc * vAlpha;
  if (vSel > 0.5) {
    float ring = smoothstep(0.78, 0.86, rc) * (1.0 - smoothstep(0.94, 1.0, rc));
    col = mix(col, vec3(1.0), ring);
    a = max(a, ring);
  }
  if (vPulse > 0.01) {
    float pr = mix(0.42, 0.94, 1.0 - vPulse);
    float ringW = mix(0.11, 0.06, 1.0 - vPulse);
    float pRing = exp(-pow((r - pr) / ringW, 2.0)) * vPulse * vPulse;
    float pGlow = (1.0 - smoothstep(0.0, 0.98, r)) * vPulse * vPulse * 0.28;
    vec3 pCol = vec3(1.0, 0.90, 0.62);
    float pa = clamp(pRing * 0.95 + pGlow, 0.0, 1.0);
    col = mix(col, pCol, clamp(pa / max(a + pa, 0.001) + pRing * 0.4, 0.0, 1.0));
    a = max(a, pa);
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

const MECH_VERT = /* glsl */`
attribute float aDepth;
attribute float aMag;
attribute float aTime;
attribute float aMech;
attribute vec3 aM1;
attribute vec3 aM2;
uniform float uDepthScale;
uniform float uT0;
uniform float uT1;
uniform vec2 uCutN;
uniform float uCutC;
uniform float uCutOn;
uniform float uViewportH;
uniform float uGhost;
uniform float uMinMag;
uniform float uMinDepth;
uniform float uMaxDepth;
uniform vec4 uClassOn;
uniform vec4 uMechOn;
uniform float uRegionOn;
uniform vec4 uRegionBox;
uniform vec4 uRegionBoxes[6];
varying vec3 vM1;
varying vec3 vM2;
varying float vAlpha;

float gDepth(float d) { return d < 100.0 ? d * d / 200.0 : d - 50.0; }

void main() {
  float side = dot(position.xz, uCutN) + uCutC;
  float cOn = aDepth < ${D1} ? uClassOn.x : aDepth < ${D2} ? uClassOn.y : aDepth < ${D3} ? uClassOn.z : uClassOn.w;
  float mOn = aMech < 0.5 ? uMechOn.x : aMech < 1.5 ? uMechOn.y : aMech < 2.5 ? uMechOn.z : uMechOn.w;
  bool outRegion = false;
  if (uRegionOn > 0.5) {
    if (uRegionOn < 1.5) {
      outRegion = position.x < uRegionBox.x || position.x >= uRegionBox.y || position.z < uRegionBox.z || position.z >= uRegionBox.w;
    } else {
      bool inAny = false;
      for (int i = 0; i < 6; i++) {
        vec4 b = uRegionBoxes[i];
        if (position.x >= b.x && position.x < b.y && position.z >= b.z && position.z < b.w) { inAny = true; break; }
      }
      outRegion = inAny;
    }
  }
  vM1 = aM1; vM2 = aM2;
  if (aTime < uT0 || aTime >= uT1 || aMag < uMinMag || aDepth < uMinDepth || aDepth > uMaxDepth || cOn < 0.5 || mOn < 0.5 || outRegion || (uCutOn > 0.5 && side < 0.0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    return;
  }
  float mapped = aDepth + (uDepthScale - 1.0) * gDepth(aDepth);
  vec4 mv = modelViewMatrix * vec4(position.x, -mapped, position.z, 1.0);
  gl_Position = projectionMatrix * mv;
  float diam = 56.0 + max(0.0, aMag - 6.0) * 14.0;
  float px = diam * projectionMatrix[1][1] * uViewportH * 0.5 / max(1.0, -mv.z);
  gl_PointSize = clamp(px, 13.0, 76.0);
  float behind = uCutOn * step(150.0, side);
  vAlpha = mix(1.0, 0.22, behind) * mix(1.0, 0.34, uGhost);
}
`;

// Bola de playa de esfera completa: el cuadrante comprimido/dilatado se evalúa
// con el tensor de momento sobre la normal de la esfera que mira a la cámara.
const MECH_FRAG = /* glsl */`
varying vec3 vM1;
varying vec3 vM2;
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);
  vec3 nView = vec3(p.x, -p.y, sqrt(max(0.0, 1.0 - r2)));
  // mundo: x=este, y=arriba, z=sur; tensor en ejes (r=arriba, t=sur, p=este)
  vec3 nW = vec3(dot(viewMatrix[0].xyz, nView), dot(viewMatrix[1].xyz, nView), dot(viewMatrix[2].xyz, nView));
  vec3 u = vec3(nW.y, nW.z, nW.x);
  float q = dot(vM1, u * u) + 2.0 * dot(vM2, vec3(u.x * u.y, u.x * u.z, u.y * u.z));
  vec3 comp = vec3(0.976, 0.573, 0.310);
  vec3 dil = vec3(0.910, 0.937, 0.947);
  vec3 col = q > 0.0 ? comp : dil;
  vec3 lightDir = normalize(vec3(-0.38, 0.48, 0.82));
  float shade = 0.72 + 0.34 * max(dot(nView, lightDir), 0.0);
  col *= shade;
  float rim = smoothstep(0.84, 1.0, r);
  col = mix(col, vec3(0.045, 0.070, 0.095), rim * 0.82);
  float a = (1.0 - smoothstep(0.95, 1.0, r)) * vAlpha;
  if (a < 0.02) discard;
  gl_FragColor = vec4(col, a);
}
`;

const SLAB_VERT = /* glsl */`
#include <clipping_planes_pars_vertex>
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}
`;

const SLAB_FRAG = /* glsl */`
#include <clipping_planes_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
uniform float uHatch;
varying vec3 vW;
void main() {
  #include <clipping_planes_fragment>
  float t = (vW.x * 0.55 + vW.z * 0.55 + vW.y * 1.25) / 56.0;
  float stripe = smoothstep(0.17, 0.06, abs(fract(t) - 0.5));
  gl_FragColor = vec4(uColor, clamp(uOpacity + stripe * uHatch, 0.0, 1.0));
}
`;

const RUP_VERT = /* glsl */`
attribute float aDepth;
attribute float aSlip;
attribute float aT0;
attribute float aRise;
uniform float uDepthScale;
uniform float uNow;
uniform float uMaxSlip;
uniform vec2 uCutN;
uniform float uCutC;
uniform float uCutOn;
varying vec3 vColor;
varying float vAlpha;

float gDepth(float d) { return d < 100.0 ? d * d / 200.0 : d - 50.0; }

vec3 slipRamp(float s) {
  vec3 a = vec3(1.000, 0.880, 0.550);
  vec3 b = vec3(1.000, 0.500, 0.180);
  vec3 c = vec3(0.880, 0.110, 0.270);
  float x = clamp(s / uMaxSlip, 0.0, 1.0);
  return mix(mix(a, b, clamp(x / 0.35, 0.0, 1.0)), c, clamp((x - 0.35) / 0.65, 0.0, 1.0));
}

void main() {
  float side = dot(position.xz, uCutN) + uCutC;
  if (uCutOn > 0.5 && side < 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vAlpha = 0.0; vColor = vec3(0.0);
    return;
  }
  float mapped = aDepth + (uDepthScale - 1.0) * gDepth(aDepth);
  vec4 mv = modelViewMatrix * vec4(position.x, -mapped, position.z, 1.0);
  gl_Position = projectionMatrix * mv;
  float started = uNow - aT0;
  float vis = smoothstep(0.0, 0.35, started);
  vec3 base = slipRamp(aSlip);
  float glow = (1.0 - smoothstep(0.0, max(aRise, 0.5), started)) * step(0.0, started);
  vColor = mix(base, vec3(1.0, 0.97, 0.88), glow * 0.5);
  float behind = uCutOn * step(150.0, side);
  vAlpha = vis * mix(0.96, 0.25, behind);
}
`;

const RUP_FRAG = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  if (vAlpha < 0.02) discard;
  gl_FragColor = vec4(vColor, vAlpha);
}
`;

export function createScene({ canvas, stage, labelBox, data, onPick, onUserMove, onHover, onVolcanoHover, onVolcanoPick, onCutChange, onCutEnd }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 40000);
  scene.add(new THREE.HemisphereLight(0xcfe0ee, 0x0a1016, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
  sun.position.set(-1600, 2400, -1200);
  scene.add(sun);
  // luz tenue desde abajo para que el relieve se lea al orbitar por debajo del bloque
  const under = new THREE.DirectionalLight(0xa9c0cf, 1.25);
  under.position.set(700, -1400, 500);
  scene.add(under);

  // ------------------------------------------------------------------ estado
  const state = {
    depthScale: 1,
    lift: 0,
    cut: { on: false, az: 0, offset: -zOf(15.4) },
    layers: { terrain: true, slab: true, volcanoes: true, plates: true, labels: true, mechanisms: false, rupture: false, volcanoLabels: false, shaking: true },
    history: false,
    sep19: false,
    viewName: "3d",
    selected: -1,
    minMag: 4.5,
    minDepth: 0,
    maxDepth: 300,
    depthSliceOn: false,
    classOn: [1, 1, 1, 1],
    mechOn: [1, 1, 1],
    regionId: "all",
    regionBox: null,
    regionExclude: false,
    regionBoxes: null,
    t0: 0,
    t1: 1e9,
  };

  let needsRender = true, rafPending = false;
  function requestRender() {
    needsRender = true;
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(frame);
    }
  }
  // Si el celular le quita los gráficos a la página, Three.js los rehace cuando regresan, pero no vuelve a dibujar.
  canvas.addEventListener("webglcontextrestored", requestRender);

  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const clipPlanesOn = [clipPlane];
  const clippedMats = [];
  let clipState = null;
  function applyClipping() {
    const planes = state.cut.on ? clipPlanesOn : null;
    if (planes === clipState) return;
    clipState = planes;
    for (const m of clippedMats) {
      m.clippingPlanes = planes;
      m.needsUpdate = true;
    }
  }
  function updateClipPlane() {
    const c = state.cut;
    const [nx, nz] = cutNormal(c.az);
    clipPlane.set(new THREE.Vector3(nx, 0, nz), -c.offset);
  }
  function cutSideAt(c, x, z) {
    const [nx, nz] = cutNormal(c.az);
    return nx * x + nz * z - c.offset;
  }

  // ------------------------------------------------------------- terreno
  const terrainGroup = new THREE.Group();
  scene.add(terrainGroup);
  const tm = data.meta.terrain;
  const STRIDE = 2;
  const tCols = Math.floor((tm.cols - 1) / STRIDE) + 1;
  const tRows = Math.floor((tm.rows - 1) / STRIDE) + 1;
  const tPos = new Float32Array(tCols * tRows * 3);
  const tCol = new Float32Array(tCols * tRows * 3);
  const tLon = new Float32Array(tCols * tRows);
  const tLat = new Float32Array(tCols * tRows);
  const tLand = new Uint8Array(tCols * tRows);
  const elevToY = m => clamp(m, -11000, 6000) / 1000 * RELIEF;
  for (let j = 0; j < tRows; j++) {
    const gr = j * STRIDE;
    const lat = tm.lat0 - gr * tm.step;
    for (let i = 0; i < tCols; i++) {
      const gc = i * STRIDE;
      const lon = tm.lon0 + gc * tm.step;
      const h = data.terrain[gr * tm.cols + gc];
      const k = (j * tCols + i);
      tPos[k * 3] = xOf(lon);
      tPos[k * 3 + 1] = elevToY(h);
      tPos[k * 3 + 2] = zOf(lat);
      const c = terrainColor(h);
      tCol[k * 3] = c.r; tCol[k * 3 + 1] = c.g; tCol[k * 3 + 2] = c.b;
      tLon[k] = lon; tLat[k] = lat; tLand[k] = h > 0 ? 1 : 0;
    }
  }
  const tIdx = new Uint32Array((tCols - 1) * (tRows - 1) * 6);
  let ii = 0;
  for (let j = 0; j < tRows - 1; j++) {
    for (let i = 0; i < tCols - 1; i++) {
      const a = j * tCols + i, b = a + 1, c = a + tCols, d = c + 1;
      tIdx[ii++] = a; tIdx[ii++] = c; tIdx[ii++] = b;
      tIdx[ii++] = b; tIdx[ii++] = c; tIdx[ii++] = d;
    }
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute("color", new THREE.BufferAttribute(tCol, 3));
  tGeo.setIndex(new THREE.BufferAttribute(tIdx, 1));
  tGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  clippedMats.push(terrainMat);
  const terrainMesh = new THREE.Mesh(tGeo, terrainMat);
  terrainGroup.add(terrainMesh);

  // sacudida (ShakeMap): relleno de color sobre tierra + contornos finos sobre tierra y mar
  const MMI_BANDS = [
    [2.5, [191, 204, 255]], [3.5, [142, 232, 255]], [4.5, [122, 249, 192]], [5.5, [255, 255, 92]],
    [6.5, [255, 195, 0]], [7.5, [255, 122, 0]], [8.5, [255, 42, 42]], [9.5, [255, 64, 255]],
  ];
  const mmiColor = (m) => {
    let col = MMI_BANDS[0][1];
    for (const [th, rgb] of MMI_BANDS) if (m >= th) col = rgb;
    return col;
  };
  const mmiColorLinear = (m) => {
    const c = mmiColor(m);
    return new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
  };
  const shakeGeo = new THREE.BufferGeometry();
  shakeGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  const shakeAttr = new THREE.BufferAttribute(new Float32Array(tCols * tRows * 4), 4);
  shakeGeo.setAttribute("aShake", shakeAttr);
  shakeGeo.setIndex(new THREE.BufferAttribute(tIdx, 1));
  const shakeMat = new THREE.ShaderMaterial({
    vertexShader: `attribute vec4 aShake; varying vec4 vShake;
      void main() { vShake = aShake; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec4 vShake;
      void main() { if (vShake.a < 0.02) discard; gl_FragColor = vec4(vShake.rgb, vShake.a); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });
  clippedMats.push(shakeMat);
  const shakeMesh = new THREE.Mesh(shakeGeo, shakeMat);
  shakeMesh.visible = false;
  shakeMesh.renderOrder = 1;
  terrainGroup.add(shakeMesh);
  const shakeLineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false });
  clippedMats.push(shakeLineMat);
  const shakeLines = new THREE.LineSegments(new THREE.BufferGeometry(), shakeLineMat);
  shakeLines.visible = false;
  shakeLines.renderOrder = 1;
  terrainGroup.add(shakeLines);
  let shakeIdx = -1;
  function applyShake() {
    const ev = state.layers.shaking && shakeIdx >= 0 ? data.shakemaps?.events?.[String(shakeIdx)] : null;
    const grid = data.shakemaps?.grid;
    if (!ev || !grid) { shakeMesh.visible = false; shakeLines.visible = false; return; }
    const { offset, cols, rows, x0, y0, dx, dy } = ev;
    const sample = (lo, la) => {
      const fx = (lo - x0) / dx, fy = (la - y0) / dy;
      if (fx < 0 || fy < 0 || fx > cols - 1 || fy > rows - 1) return 0;
      const c0 = Math.min(cols - 2, Math.floor(fx)), r0 = Math.min(rows - 2, Math.floor(fy));
      const a = fx - c0, b = fy - r0, i00 = offset + r0 * cols + c0;
      return ((grid[i00] * (1 - a) + grid[i00 + 1] * a) * (1 - b)
        + (grid[i00 + cols] * (1 - a) + grid[i00 + cols + 1] * a) * b) / 10;
    };
    const arr = shakeAttr.array, nv = tCols * tRows;
    for (let k = 0; k < nv; k++) {
      const o = k * 4;
      if (!tLand[k]) { arr[o + 3] = 0; continue; }
      const m = sample(tLon[k], tLat[k]);
      if (m < 2.5) { arr[o + 3] = 0; continue; }
      const c = mmiColor(m);
      arr[o] = c[0] / 255; arr[o + 1] = c[1] / 255; arr[o + 2] = c[2] / 255; arr[o + 3] = 0.62;
    }
    shakeAttr.needsUpdate = true;
    shakeMesh.visible = true;
    const levels = data.shakemaps.contours?.[String(shakeIdx)] || [];
    const pos = [], col = [];
    for (const lev of levels) {
      const c = mmiColorLinear(lev.v);
      for (const line of lev.lines) {
        let prev = null;
        for (let p = 0; p < line.length; p += 2) {
          const lo = line[p], la = line[p + 1];
          const e = data.elevAt(lo, la) / 1000 * RELIEF;
          const v = [xOf(lo), (e > 0 ? e : 0) + 6, zOf(la)];
          if (prev) {
            pos.push(prev[0], prev[1], prev[2], v[0], v[1], v[2]);
            col.push(c.r, c.g, c.b, c.r, c.g, c.b);
          }
          prev = v;
        }
      }
    }
    if (pos.length) {
      shakeLines.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      shakeLines.geometry = g;
      shakeLines.visible = true;
    } else shakeLines.visible = false;
  }
  function setShake(i) {
    shakeIdx = i == null ? -1 : i;
    applyShake();
    requestRender();
  }

  // línea de costa (queda a nivel del mar cuando se levanta la superficie)
  const coastGroup = new THREE.Group();
  scene.add(coastGroup);
  {
    const pts = [];
    for (const line of data.coast) {
      for (let i = 0; i < line.length - 1; i++) {
        const [lo0, la0] = line[i], [lo1, la1] = line[i + 1];
        pts.push(xOf(lo0), 0.8, zOf(la0), xOf(lo1), 0.8, zOf(la1));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xd6e7ee, transparent: true, opacity: 0.48, depthWrite: false });
    clippedMats.push(m);
    coastGroup.add(new THREE.LineSegments(g, m));
  }

  // fronteras de placas, dibujadas sobre el relieve
  const plateGroup = new THREE.Group();
  terrainGroup.add(plateGroup);
  {
    const pts = [];
    for (const line of data.plates) {
      for (let i = 0; i < line.length - 1; i++) {
        const [lo0, la0] = line[i], [lo1, la1] = line[i + 1];
        pts.push(xOf(lo0), data.elevAt(lo0, la0) / 1000 * RELIEF + 3.2, zOf(la0),
          xOf(lo1), data.elevAt(lo1, la1) / 1000 * RELIEF + 3.2, zOf(la1));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xc6d3d9, transparent: true, opacity: 0.55, depthWrite: false });
    clippedMats.push(m);
    plateGroup.add(new THREE.LineSegments(g, m));
  }

  // volcanes: conos con relieve, cráter y brillo para los de erupción reciente
  const volcanoGroup = new THREE.Group();
  terrainGroup.add(volcanoGroup);
  const glowData = [];
  let glowGeo = null, glowPoints = null;
  {
    const buildVolcanoGeo = (rings, isCrater, base) => {
      const SEG = 16;
      const pos = [], col = [], idx = [];
      const c = new THREE.Color();
      for (let r = 0; r < rings.length; r++) {
        const [h, rad, tone] = rings[r];
        for (let s = 0; s < SEG; s++) {
          const a = (s / SEG) * Math.PI * 2;
          const k = isCrater ? 0.02 : (r === 0 ? 0.025 : 0.15);
          const ridge = Math.sin(a * 4 + r * 1.1) * 0.6 + Math.sin(a * 7 - r * 0.8 + 0.7) * 0.4;
          const rr = rad * (1 + k * ridge);
          const yy = h + (isCrater || r === 0 ? 0 : 0.03 * Math.sin(a * 3 + r));
          pos.push(Math.cos(a) * rr, yy, Math.sin(a) * rr);
          const shade = tone * (0.80 + 0.20 * ridge);
          c.setRGB(
            Math.min(1, Math.max(0, base[0] * shade / 255)),
            Math.min(1, Math.max(0, base[1] * shade / 255)),
            Math.min(1, Math.max(0, base[2] * shade / 255)),
            THREE.SRGBColorSpace,
          );
          col.push(c.r, c.g, c.b);
        }
      }
      for (let r = 0; r < rings.length - 1; r++) {
        for (let s = 0; s < SEG; s++) {
          const s2 = (s + 1) % SEG;
          const a = r * SEG + s, b = (r + 1) * SEG + s, c2 = r * SEG + s2, d = (r + 1) * SEG + s2;
          if (isCrater) idx.push(a, c2, b, c2, d, b);
          else idx.push(a, b, c2, c2, b, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };
    const rockRings = [
      [0.00, 1.00, 0.64], [0.14, 0.80, 0.78], [0.32, 0.59, 0.92], [0.52, 0.42, 1.02],
      [0.72, 0.285, 1.10], [0.86, 0.215, 1.14], [0.94, 0.19, 1.10],
    ];
    const craterRings = [
      [0.94, 0.195, 0.55], [0.965, 0.155, 1.0], [0.90, 0.095, 0.82], [0.87, 0.035, 0.62],
    ];
    const rockGeo = buildVolcanoGeo(rockRings, false, [150, 142, 131]);
    const craterGeo = buildVolcanoGeo(craterRings, true, [255, 255, 255]);
    const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const craterMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    clippedMats.push(rockMat, craterMat);
    const nV = data.volcanoes.length;
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, nV);
    const craterMesh = new THREE.InstancedMesh(craterGeo, craterMat, nV);
    const rockHot = new THREE.Color(0xffd2b8), rockWarm = new THREE.Color(0xffc49a), rockCold = new THREE.Color(0xffffff);
    const craterHot = new THREE.Color(0xff5a26), craterWarm = new THREE.Color(0xb9663f), craterCold = new THREE.Color(0x4a4441);
    const em = data.meta.eruptions;
    const hotSet = new Set(em?.hotIdx || data.volcanoes.flatMap((v, i) => (v.last != null && v.last >= 2024 ? [i] : [])));
    const warmSet = new Set(em?.warmIdx || data.volcanoes.flatMap((v, i) => (v.last != null && v.last >= 2000 && v.last < 2024 ? [i] : [])));
    const dummy = new THREE.Object3D();
    data.volcanoes.forEach((v, i) => {
      const surf = data.elevAt(v.lon, v.lat) / 1000 * RELIEF;
      const jitter = 0.5 + 0.5 * Math.abs(Math.sin(i * 12.9898));
      const hKm = 34 + 9 * jitter;
      const rKm = 15 + 3 * ((i * 7) % 5) / 4;
      dummy.position.set(xOf(v.lon), surf, zOf(v.lat));
      dummy.rotation.set(0, (i * 2.399963) % (Math.PI * 2), 0);
      dummy.scale.set(rKm, hKm, rKm);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      craterMesh.setMatrixAt(i, dummy.matrix);
      const hot = hotSet.has(i);
      const warm = warmSet.has(i);
      rockMesh.setColorAt(i, hot ? rockHot : warm ? rockWarm : rockCold);
      craterMesh.setColorAt(i, hot ? craterHot : warm ? craterWarm : craterCold);
      const ivs = data.eruptions?.byVolcano?.[i];
      if (ivs && ivs.length) glowData.push({ x: xOf(v.lon), y: surf + hKm * 0.95, z: zOf(v.lat), ivs });
    });
    rockMesh.instanceMatrix.needsUpdate = true;
    craterMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    if (craterMesh.instanceColor) craterMesh.instanceColor.needsUpdate = true;
    volcanoGroup.add(rockMesh, craterMesh);
    if (glowData.length) {
      const gc = document.createElement("canvas");
      gc.width = gc.height = 64;
      const g2 = gc.getContext("2d");
      const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,190,120,0.95)");
      gr.addColorStop(0.35, "rgba(255,105,50,0.55)");
      gr.addColorStop(1, "rgba(255,80,30,0)");
      g2.fillStyle = gr;
      g2.fillRect(0, 0, 64, 64);
      glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(glowData.length * 3), 3));
      const gm = new THREE.PointsMaterial({
        map: new THREE.CanvasTexture(gc), size: 30, sizeAttenuation: false, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff, opacity: 0.95,
      });
      clippedMats.push(gm);
      glowPoints = new THREE.Points(glowGeo, gm);
      glowPoints.frustumCulled = false;
      glowPoints.renderOrder = 2;
      volcanoGroup.add(glowPoints);
    }
  }
  // el brillo del cono sigue la fecha de la línea de tiempo (erupciones GVP)
  function updateVolcanoGlow() {
    if (!glowGeo) return;
    const t = state.t1;
    const pos = glowGeo.attributes.position.array;
    let c = 0;
    for (const g of glowData) {
      if (!g.ivs.some((e) => e.from <= t && t <= e.to)) continue;
      pos[c * 3] = g.x; pos[c * 3 + 1] = g.y; pos[c * 3 + 2] = g.z;
      c++;
    }
    glowGeo.setDrawRange(0, c);
    glowGeo.attributes.position.needsUpdate = true;
    glowPoints.visible = c > 0;
  }

  // ------------------------------------------------------------- losa Slab2
  const slabGroup = new THREE.Group();
  scene.add(slabGroup);
  let slabMesh = null, slabBottom = null, slabWall = null, slabContours = null, slabBoundary = null, slabProfile = null;
  function slabSkin(hex, opacity, hatch, clip = true) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(hex) }, uOpacity: { value: opacity }, uHatch: { value: hatch } },
      vertexShader: SLAB_VERT, fragmentShader: SLAB_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: clip,
    });
    if (clip) clippedMats.push(m);
    return m;
  }
  const slabMat = slabSkin(0x4e9fbe, 0.16, 0.0);
  const slabBottomMat = slabSkin(0x2c6b84, 0.24, 0.3);
  const slabWallMat = slabSkin(0x4f9bb8, 0.38, 0.46);
  const contourMat = new THREE.LineBasicMaterial({ color: 0x8fd3e8, transparent: true, opacity: 0.6, depthWrite: false });
  const slabEdgeMat = new THREE.LineBasicMaterial({ color: 0x9bd8ea, transparent: true, opacity: 0.4, depthWrite: false });
  const profileMat = slabSkin(0x86d0e6, 0.62, 0.38, false);
  clippedMats.push(contourMat, slabEdgeMat);

  function slabBilinear(arr, sm, lon, lat) {
    const fx = (lon - sm.lon0) / sm.step, fy = (sm.lat0 - lat) / sm.step;
    const c = Math.floor(fx), r = Math.floor(fy);
    if (r < 0 || r >= sm.rows - 1 || c < 0 || c >= sm.cols - 1) return null;
    const i00 = r * sm.cols + c, i10 = i00 + sm.cols;
    const v00 = arr[i00], v10 = arr[i10], v01 = arr[i00 + 1], v11 = arr[i10 + 1];
    if (v00 === -32768 || v10 === -32768 || v01 === -32768 || v11 === -32768) return null;
    const a = fx - c, b = fy - r;
    return ((v00 * (1 - a) + v01 * a) * (1 - b) + (v10 * (1 - a) + v11 * a) * b) / 10;
  }

  function buildSlabProfile() {
    if (slabProfile) { slabGroup.remove(slabProfile); slabProfile.geometry.dispose(); slabProfile = null; }
    if (!state.cut.on) return;
    const sm = data.meta.slab, k = state.depthScale, c = state.cut;
    const geo = cutGeometry(c.az, c.offset);
    if (!geo) return;
    const n = Math.max(2, Math.ceil(geo.len / 6));
    const pos = [];
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const s = geo.s0 + (geo.s1 - geo.s0) * i / n;
      const wx = geo.nx * c.offset + geo.tx * s, wz = geo.nz * c.offset + geo.tz * s;
      const dep = slabBilinear(data.slab, sm, lonOf(wx), latOf(wz));
      const th = slabBilinear(data.slabThk, sm, lonOf(wx), latOf(wz));
      if (dep == null || th == null) { prev = null; continue; }
      const cur = {
        x: wx - geo.nx * 0.9, z: wz - geo.nz * 0.9,
        yT: depthY(dep, k), yB: depthY(dep + Math.max(4, th), k),
      };
      if (prev) {
        pos.push(prev.x, prev.yT, prev.z, prev.x, prev.yB, prev.z, cur.x, cur.yB, cur.z);
        pos.push(prev.x, prev.yT, prev.z, cur.x, cur.yB, cur.z, cur.x, cur.yT, cur.z);
      }
      prev = cur;
    }
    if (!pos.length) return;
    const geoP = new THREE.BufferGeometry();
    geoP.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    slabProfile = new THREE.Mesh(geoP, profileMat);
    slabProfile.renderOrder = 1;
    slabGroup.add(slabProfile);
  }

  function applySlabVisibility() {
    const on = state.layers.slab;
    const section = state.viewName === "section" && state.cut.on;
    for (const o of [slabMesh, slabBottom, slabWall, slabContours, slabBoundary]) {
      if (o) o.visible = on && !section;
    }
    if (slabProfile) slabProfile.visible = on && state.cut.on;
  }

  function buildSlab() {
    for (const o of [slabMesh, slabBottom, slabWall, slabContours, slabBoundary]) if (o) { slabGroup.remove(o); o.geometry.dispose(); }
    const sm = data.meta.slab, g = data.slab, thk = data.slabThk, k = state.depthScale;
    const cols = sm.cols, rows = sm.rows, step = sm.step;
    const topPos = [], botPos = [], wallPos = [];
    const valid = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && g[r * cols + c] !== -32768;
    const thkValid = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && thk[r * cols + c] !== -32768;
    const at = (r, c) => g[r * cols + c] / 10;
    const thkAt = (r, c) => thk[r * cols + c] / 10;
    const lonAt = c => sm.lon0 + c * step;
    const latAt = r => sm.lat0 - r * step;
    const nb = [[r0 => r0 - 1, c0 => c0], [r0 => r0, c0 => c0 + 1], [r0 => r0 + 1, c0 => c0], [r0 => r0, c0 => c0 - 1]];

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        if (!(valid(r, c) && valid(r, c + 1) && valid(r + 1, c) && valid(r + 1, c + 1))) continue;
        const vs = [
          [lonAt(c), latAt(r), at(r, c), thkAt(r, c)],
          [lonAt(c + 1), latAt(r), at(r, c + 1), thkAt(r, c + 1)],
          [lonAt(c + 1), latAt(r + 1), at(r + 1, c + 1), thkAt(r + 1, c + 1)],
          [lonAt(c), latAt(r + 1), at(r + 1, c), thkAt(r + 1, c)],
        ];
        const pushTop = (v, dep) => topPos.push(xOf(v[0]), depthY(dep, k), zOf(v[1]));
        for (const [i, j, l] of [[0, 3, 1], [1, 3, 2]]) {
          pushTop(vs[i], vs[i][2]); pushTop(vs[j], vs[j][2]); pushTop(vs[l], vs[l][2]);
        }
        const hasThk = thkValid(r, c) && thkValid(r, c + 1) && thkValid(r + 1, c) && thkValid(r + 1, c + 1);
        if (hasThk) {
          const pushBot = (v) => botPos.push(xOf(v[0]), depthY(v[2] + v[3], k), zOf(v[1]));
          for (const [i, j, l] of [[0, 3, 1], [1, 3, 2]]) {
            pushBot(vs[i]); pushBot(vs[j]); pushBot(vs[l]);
          }
          for (let e = 0; e < 4; e++) {
            const nr = nb[e][0](r), nc = nb[e][1](c);
            if (valid(nr, nc) && thkValid(nr, nc)) continue;
            const a = vs[e], b = vs[(e + 1) % 4];
            const ax = xOf(a[0]), az = zOf(a[1]), bx = xOf(b[0]), bz = zOf(b[1]);
            const aT = depthY(a[2], k), aB = depthY(a[2] + a[3], k), bT = depthY(b[2], k), bB = depthY(b[2] + b[3], k);
            wallPos.push(ax, aT, az, ax, aB, az, bx, bB, bz, ax, aT, az, bx, bB, bz, bx, bT, bz);
          }
        }
      }
    }
    const mkSlabMesh = (arr, mat) => {
      if (!arr.length) return null;
      const bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
      const mesh = new THREE.Mesh(bg, mat);
      mesh.renderOrder = 0;
      slabGroup.add(mesh);
      return mesh;
    };
    slabMesh = mkSlabMesh(topPos, slabMat);
    slabBottom = mkSlabMesh(botPos, slabBottomMat);
    slabWall = mkSlabMesh(wallPos, slabWallMat);

    // contornos cada 50 km (marching squares sobre la rejilla)
    const levels = [];
    for (let d = 50; d <= 350; d += 50) levels.push(d);
    const cpos = [], epos = [];
    for (const L of levels) {
      const y = depthY(L, k) + 0.5;
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          if (!(valid(r, c) && valid(r, c + 1) && valid(r + 1, c) && valid(r + 1, c + 1))) continue;
          const lo0 = lonAt(c), lo1 = lonAt(c + 1), la0 = latAt(r), la1 = latAt(r + 1);
          const corners = [
            [lo0, la0, at(r, c)], [lo1, la0, at(r, c + 1)],
            [lo1, la1, at(r + 1, c + 1)], [lo0, la1, at(r + 1, c)],
          ];
          const cross = [];
          for (let e = 0; e < 4; e++) {
            const a = corners[e], b = corners[(e + 1) % 4];
            if (a[2] === b[2]) continue;
            if ((a[2] < L && b[2] > L) || (a[2] > L && b[2] < L)) {
              const t = (L - a[2]) / (b[2] - a[2]);
              cross.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]);
            }
          }
          if (cross.length >= 2) {
            for (let q = 0; q + 1 < cross.length; q += 2) {
              cpos.push(xOf(cross[q][0]), y, zOf(cross[q][1]), xOf(cross[q + 1][0]), y, zOf(cross[q + 1][1]));
            }
          }
          // borde del modelo (una sola vez, no por cada nivel de contorno)
          if (L === levels[0]) {
            const nb = [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]];
            for (let e = 0; e < 4; e++) {
              const [nr, nc] = nb[e];
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && valid(nr, nc)) continue;
              const a = corners[e], b = corners[(e + 1) % 4];
              epos.push(xOf(a[0]), depthY(a[2], k) + 0.8, zOf(a[1]), xOf(b[0]), depthY(b[2], k) + 0.8, zOf(b[1]));
            }
          }
        }
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.Float32BufferAttribute(cpos, 3));
    slabContours = new THREE.LineSegments(cg, contourMat);
    slabContours.renderOrder = 0;
    slabGroup.add(slabContours);

    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.Float32BufferAttribute(epos, 3));
    slabBoundary = new THREE.LineSegments(eg, slabEdgeMat);
    slabBoundary.renderOrder = 0;
    slabGroup.add(slabBoundary);
    buildSlabProfile();
    applySlabVisibility();
  }

  // ------------------------------------------------------------- marco del bloque
  const frameMat = new THREE.LineBasicMaterial({ color: 0x9db4be, transparent: true, opacity: 0.15, depthWrite: false });
  clippedMats.push(frameMat);
  const frameLines = new THREE.LineSegments(new THREE.BufferGeometry(), frameMat);
  scene.add(frameLines);
  function buildFrame() {
    const b = depthY(FLOOR, state.depthScale), X = HALF_X, Z = HALF_Z, top = 0.5;
    const corners = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]];
    const p = [];
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = corners[i], [x1, z1] = corners[(i + 1) % 4];
      p.push(x0, b, z0, x1, b, z1);
      p.push(x0, b, z0, x0, top, z0);
    }
    frameLines.geometry.dispose();
    frameLines.geometry = new THREE.BufferGeometry();
    frameLines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  }

  // ------------------------------------------------------------- rejilla del corte
  const cutGridMat = new THREE.LineBasicMaterial({ color: 0xd7e6ee, transparent: true, opacity: 0.17, depthWrite: false });
  const cutGrid = new THREE.LineSegments(new THREE.BufferGeometry(), cutGridMat);
  cutGrid.renderOrder = 1;
  cutGrid.visible = false;
  scene.add(cutGrid);
  function buildCutGrid() {
    if (!state.cut.on) { cutGrid.visible = false; return; }
    const c = state.cut, k = state.depthScale, b = depthY(FLOOR, k);
    const geo = cutGeometry(c.az, c.offset);
    if (!geo) { cutGrid.visible = false; return; }
    const p = [];
    const stepAlong = 200;
    const [ax, az] = geo.a, [bx, bz] = geo.b;
    for (let d = 0; d <= FLOOR; d += 100) {
      const y = depthY(d, k);
      p.push(ax, y, az, bx, y, bz);
    }
    const start = Math.ceil(geo.s0 / stepAlong) * stepAlong;
    for (let s = start; s <= geo.s1; s += stepAlong) {
      const x = geo.nx * c.offset + geo.tx * s, z = geo.nz * c.offset + geo.tz * s;
      p.push(x, 0, z, x, b, z);
    }
    cutGrid.geometry.dispose();
    cutGrid.geometry = new THREE.BufferGeometry();
    cutGrid.geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    cutGrid.visible = true;
  }

  // ------------------------------------------------------------- sismos
  const n = data.n;
  const qPos = new Float32Array(n * 3);
  const qDepth = new Float32Array(n), qMag = new Float32Array(n), qTime = new Float32Array(n), qIdx = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    qPos[i * 3] = xOf(data.lon[i]);
    qPos[i * 3 + 2] = zOf(data.lat[i]);
    qDepth[i] = data.depth[i];
    qMag[i] = data.mag[i];
    qTime[i] = data.time[i];
    qIdx[i] = i;
  }
  const qGeo = new THREE.BufferGeometry();
  qGeo.setAttribute("position", new THREE.BufferAttribute(qPos, 3));
  qGeo.setAttribute("aDepth", new THREE.BufferAttribute(qDepth, 1));
  qGeo.setAttribute("aMag", new THREE.BufferAttribute(qMag, 1));
  qGeo.setAttribute("aTime", new THREE.BufferAttribute(qTime, 1));
  qGeo.setAttribute("aIdx", new THREE.BufferAttribute(qIdx, 1));
  qGeo.setAttribute("aMech", new THREE.BufferAttribute(data.mech, 1));

  const shared = {
    uDepthScale: { value: 1 },
    uT0: { value: 0 },
    uT1: { value: 1e9 },
    uCutN: { value: new THREE.Vector2(0, -1) },
    uCutC: { value: 0 },
    uCutOn: { value: 0 },
    uSelected: { value: -1 },
    uViewportH: { value: 1 },
    uMinMag: { value: 4.5 },
    uMinDepth: { value: 0 },
    uMaxDepth: { value: 300 },
    uPulseOn: { value: 0 },
    uPulseWin: { value: 1 },
    uSliceOn: { value: 0 },
    uClassOn: { value: new THREE.Vector4(1, 1, 1, 1) },
    uMechOn: { value: new THREE.Vector4(1, 1, 1, 1) },
    uRegionOn: { value: 0 },
    uRegionBox: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRegionBoxes: { value: REGIONS.map(() => new THREE.Vector4()) },
  };
  const quakeMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uGhost: { value: 0 } },
    vertexShader: QUAKE_VERT, fragmentShader: QUAKE_FRAG,
    transparent: true, depthWrite: false, depthTest: true,
  });
  const ghostMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uGhost: { value: 1 } },
    vertexShader: QUAKE_VERT, fragmentShader: QUAKE_FRAG,
    transparent: true, depthWrite: false, depthTest: true, depthFunc: THREE.GreaterDepth,
  });
  const quakePoints = new THREE.Points(qGeo, quakeMat);
  const ghostPoints = new THREE.Points(qGeo, ghostMat);
  quakePoints.frustumCulled = false;
  ghostPoints.frustumCulled = false;
  quakePoints.renderOrder = 3;
  ghostPoints.renderOrder = 2;
  scene.add(ghostPoints, quakePoints);

  // serie histórica 1985 (se muestra en lugar del catálogo 2000–2025 en su capítulo)
  const hd = data.history;
  const hMech = hd.mech;
  const hPos = new Float32Array(hd.n * 3), hTime = new Float32Array(hd.n), hIdx = new Float32Array(hd.n);
  for (let i = 0; i < hd.n; i++) {
    hPos[i * 3] = xOf(hd.lon[i]);
    hPos[i * 3 + 2] = zOf(hd.lat[i]);
    hTime[i] = hd.time[i];
    hIdx[i] = i;
  }
  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute("position", new THREE.BufferAttribute(hPos, 3));
  hGeo.setAttribute("aDepth", new THREE.BufferAttribute(hd.depth, 1));
  hGeo.setAttribute("aMag", new THREE.BufferAttribute(hd.mag, 1));
  hGeo.setAttribute("aTime", new THREE.BufferAttribute(hTime, 1));
  hGeo.setAttribute("aIdx", new THREE.BufferAttribute(hIdx, 1));
  hGeo.setAttribute("aMech", new THREE.BufferAttribute(hMech, 1));
  const historyPoints = new THREE.Points(hGeo, quakeMat);
  const historyGhost = new THREE.Points(hGeo, ghostMat);
  historyPoints.frustumCulled = historyGhost.frustumCulled = false;
  historyPoints.renderOrder = 3;
  historyGhost.renderOrder = 2;
  historyPoints.visible = historyGhost.visible = false;
  scene.add(historyGhost, historyPoints);

  const datasets = {
    catalog: { pos: qPos, lon: data.lon, lat: data.lat, depth: data.depth, mag: data.mag, time: data.time, mech: data.mech, n },
    history: { pos: hPos, lon: hd.lon, lat: hd.lat, depth: hd.depth, mag: hd.mag, time: hd.time, mech: hMech, n: hd.n },
  };
  const activeDs = () => (state.history ? datasets.history : datasets.catalog);

  // brújula, barra de escala y pin de volcán seleccionado (overlays HTML)
  const compassEl = document.createElement("div");
  compassEl.id = "compass";
  compassEl.setAttribute("aria-hidden", "true");
  compassEl.innerHTML = '<svg viewBox="0 0 40 40" width="40" height="40"><path d="M20 5 27 31 20 26 13 31Z"/></svg><span>N</span>';
  stage.append(compassEl);
  const scaleEl = document.createElement("div");
  scaleEl.id = "scalebar";
  scaleEl.setAttribute("aria-hidden", "true");
  scaleEl.innerHTML = "<i><span></span></i>";
  scaleEl.hidden = true;
  stage.append(scaleEl);
  const vpin = document.createElement("div");
  vpin.id = "vpin";
  vpin.hidden = true;
  stage.append(vpin);

  // agarre del corte en la vista Mapa: arrastrar el tirador desplaza el plano
  const cutGrip = document.createElement("div");
  cutGrip.id = "cutgrip";
  cutGrip.hidden = true;
  cutGrip.innerHTML = '<svg aria-hidden="true"><title></title>'
    + '<line class="cut-grip-line" x1="0" y1="0" x2="0" y2="0"></line>'
    + '<g class="cut-grip-handle"><circle class="cut-grip-hit" r="20"></circle><circle r="12"></circle>'
    + '<path d="M-5 0H5M-5 0L-2 -3M-5 0L-2 3M5 0L2 -3M5 0L2 3"></path></g></svg>';
  stage.append(cutGrip);
  const cutGripLine = cutGrip.querySelector("line");
  const cutGripTitle = cutGrip.querySelector("title");
  cutGripTitle.textContent = t("scene.cutGripTitle");
  const cutGripHandle = cutGrip.querySelector(".cut-grip-handle");
  let gripPointer = null;
  const gripRay = new THREE.Raycaster();
  const gripNdc = new THREE.Vector2();
  const gripPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const gripHit = new THREE.Vector3();
  function moveCutFromPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    gripNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    gripRay.setFromCamera(gripNdc, camera);
    if (!gripRay.ray.intersectPlane(gripPlane, gripHit)) return;
    const [nx, nz] = cutNormal(state.cut.az);
    const ext = cutExtent(state.cut.az);
    setCut({ offset: clamp(nx * gripHit.x + nz * gripHit.z, -ext * 0.98, ext * 0.98) });
    onCutChange?.();
  }
  cutGripHandle.addEventListener("pointerdown", (e) => {
    e.preventDefault(); e.stopPropagation();
    gripPointer = e.pointerId;
    try { cutGripHandle.setPointerCapture?.(e.pointerId); } catch { /* puntero sintético */ }
    stage.classList.add("cut-dragging");
  });
  cutGripHandle.addEventListener("pointermove", (e) => {
    if (gripPointer !== e.pointerId) return;
    e.preventDefault(); e.stopPropagation();
    moveCutFromPointer(e.clientX, e.clientY);
  });
  const endGrip = (e) => {
    if (gripPointer !== e.pointerId) return;
    gripPointer = null;
    stage.classList.remove("cut-dragging");
    onCutEnd?.();
  };
  cutGripHandle.addEventListener("pointerup", endGrip);
  cutGripHandle.addEventListener("pointercancel", endGrip);

  // línea épicentro 1985 - Ciudad de México (solo en el capítulo especial)
  const cdmx = { lon: -99.1332, lat: 19.4326 };
  const main1985 = hd.featured.mainshock;
  const epi1985 = { lon: hd.lon[main1985], lat: hd.lat[main1985] };
  const mid1985 = { lon: (epi1985.lon + cdmx.lon) / 2 - 0.12, lat: (epi1985.lat + cdmx.lat) / 2 + 0.36 };
  let historyLine;
  {
    const pts = [];
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const lo = epi1985.lon + (cdmx.lon - epi1985.lon) * t;
      const la = epi1985.lat + (cdmx.lat - epi1985.lat) * t;
      pts.push(xOf(lo), data.elevAt(lo, la) / 1000 * RELIEF + 12, zOf(la));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.LineDashedMaterial({
      color: 0xffd07a, dashSize: 24, gapSize: 14, transparent: true, opacity: 0.9, depthWrite: false,
    });
    historyLine = new THREE.Line(g, m);
    historyLine.computeLineDistances();
    historyLine.renderOrder = 5;
    historyLine.visible = false;
    terrainGroup.add(historyLine);
  }

  // punto aislado del M 8.0 de 1985 para el capítulo de los 19 de septiembre
  const overlay1985 = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([xOf(epi1985.lon), 0, zOf(epi1985.lat)]), 3));
    g.setAttribute("aDepth", new THREE.BufferAttribute(new Float32Array([hd.depth[main1985]]), 1));
    g.setAttribute("aMag", new THREE.BufferAttribute(new Float32Array([hd.mag[main1985]]), 1));
    g.setAttribute("aTime", new THREE.BufferAttribute(new Float32Array([0]), 1));
    g.setAttribute("aIdx", new THREE.BufferAttribute(new Float32Array([0]), 1));
    g.setAttribute("aMech", new THREE.BufferAttribute(new Float32Array([hMech[main1985] || 0]), 1));
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...shared, uGhost: { value: 0 }, uSelected: { value: -1 },
        uT0: { value: -1e12 }, uT1: { value: 1e12 }, uMinMag: { value: 0 },
      },
      vertexShader: QUAKE_VERT, fragmentShader: QUAKE_FRAG,
      transparent: true, depthWrite: false, depthTest: true,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    pts.visible = false;
    scene.add(pts);
    return pts;
  })();

  // mecanismos focales (M>=6): bola de playa de esfera completa evaluada con el tensor
  const mechEntries = data.mechs?.entries || [];
  const mPos = new Float32Array(mechEntries.length * 3);
  const mDepth = new Float32Array(mechEntries.length), mMag = new Float32Array(mechEntries.length);
  const mTime = new Float32Array(mechEntries.length), mMech = new Float32Array(mechEntries.length);
  const mM1 = new Float32Array(mechEntries.length * 3), mM2 = new Float32Array(mechEntries.length * 3);
  mechEntries.forEach((e, k) => {
    const i = e.i, m = e.m || [0, 0, 0, 0, 0, 0];
    mPos[k * 3] = qPos[i * 3];
    mPos[k * 3 + 2] = qPos[i * 3 + 2];
    mDepth[k] = data.depth[i];
    mMag[k] = data.mag[i];
    mTime[k] = data.time[i];
    mMech[k] = MECH_CODE[e.type] || 0;
    mM1[k * 3] = m[0]; mM1[k * 3 + 1] = m[1]; mM1[k * 3 + 2] = m[2];
    mM2[k * 3] = m[3]; mM2[k * 3 + 1] = m[4]; mM2[k * 3 + 2] = m[5];
  });
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
  mGeo.setAttribute("aDepth", new THREE.BufferAttribute(mDepth, 1));
  mGeo.setAttribute("aMag", new THREE.BufferAttribute(mMag, 1));
  mGeo.setAttribute("aTime", new THREE.BufferAttribute(mTime, 1));
  mGeo.setAttribute("aMech", new THREE.BufferAttribute(mMech, 1));
  mGeo.setAttribute("aM1", new THREE.BufferAttribute(mM1, 3));
  mGeo.setAttribute("aM2", new THREE.BufferAttribute(mM2, 3));
  const mechUniforms = { ...shared, uGhost: { value: 0 } };
  const mechMat = new THREE.ShaderMaterial({
    uniforms: mechUniforms, vertexShader: MECH_VERT, fragmentShader: MECH_FRAG,
    transparent: true, depthWrite: false, depthTest: true,
  });
  const mechGhostMat = new THREE.ShaderMaterial({
    uniforms: { ...mechUniforms, uGhost: { value: 1 } },
    vertexShader: MECH_VERT, fragmentShader: MECH_FRAG,
    transparent: true, depthWrite: false, depthTest: true, depthFunc: THREE.GreaterDepth,
  });
  const mechPoints = new THREE.Points(mGeo, mechMat);
  const mechGhost = new THREE.Points(mGeo, mechGhostMat);
  mechPoints.frustumCulled = mechGhost.frustumCulled = false;
  mechPoints.renderOrder = 4;
  mechGhost.renderOrder = 1;
  scene.add(mechGhost, mechPoints);

  // ruptura finita (un modelo FFM a la vez; los parches se iluminan con uNow = segundos desde el origen)
  const rupUniforms = { ...shared, uNow: { value: 1e9 }, uMaxSlip: { value: 1 } };
  const ruptureMat = new THREE.ShaderMaterial({
    uniforms: rupUniforms, vertexShader: RUP_VERT, fragmentShader: RUP_FRAG,
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
  });
  const ruptureMesh = new THREE.Mesh(new THREE.BufferGeometry(), ruptureMat);
  ruptureMesh.frustumCulled = false;
  ruptureMesh.renderOrder = 1;
  ruptureMesh.visible = false;
  scene.add(ruptureMesh);
  let ruptureFocus = { x: 0, z: 0, radius: 120, midDepth: 30 };
  function buildRuptureGeometry(model) {
    const patches = model?.patches || [];
    const rPos = new Float32Array(patches.length * 18);
    const rDep = new Float32Array(patches.length * 6);
    const rSlip = new Float32Array(patches.length * 6);
    const rT0 = new Float32Array(patches.length * 6);
    const rRise = new Float32Array(patches.length * 6);
    const order = [0, 1, 2, 0, 2, 3];
    let k = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let minD = Infinity, maxD = -Infinity;
    for (const p of patches) {
      for (const ci of order) {
        const c = p.c[ci];
        const x = xOf(c[0]), z = zOf(c[1]);
        rPos[k * 3] = x; rPos[k * 3 + 1] = 0; rPos[k * 3 + 2] = z;
        rDep[k] = c[2]; rSlip[k] = p.s; rT0[k] = p.t; rRise[k] = p.r;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
        minD = Math.min(minD, c[2]); maxD = Math.max(maxD, c[2]);
        k++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    g.setAttribute("aDepth", new THREE.BufferAttribute(rDep, 1));
    g.setAttribute("aSlip", new THREE.BufferAttribute(rSlip, 1));
    g.setAttribute("aT0", new THREE.BufferAttribute(rT0, 1));
    g.setAttribute("aRise", new THREE.BufferAttribute(rRise, 1));
    ruptureMesh.geometry.dispose();
    ruptureMesh.geometry = g;
    rupUniforms.uMaxSlip.value = model?.maxSlip || 1;
    if (patches.length) {
      const rx = (maxX - minX) / 2, rz = (maxZ - minZ) / 2, rd = (maxD - minD) / 2;
      ruptureFocus = {
        x: (minX + maxX) / 2, z: (minZ + maxZ) / 2,
        radius: Math.max(20, Math.hypot(rx, rz, rd)),
        midDepth: (minD + maxD) / 2,
      };
    }
  }
  function setRuptureModel(model) {
    buildRuptureGeometry(model);
    rupUniforms.uNow.value = model ? model.duration + 2 : 1e9;
    requestRender();
  }
  setRuptureModel(data.rupture);

  // marcador y línea vertical del sismo seleccionado (siempre por encima del relieve)
  const selGeo = new THREE.BufferGeometry();
  const selPos = new Float32Array(3), selDepth = new Float32Array(1);
  const selMag = new Float32Array(1), selTime = new Float32Array(1);
  selGeo.setAttribute("position", new THREE.BufferAttribute(selPos, 3));
  selGeo.setAttribute("aDepth", new THREE.BufferAttribute(selDepth, 1));
  selGeo.setAttribute("aMag", new THREE.BufferAttribute(selMag, 1));
  selGeo.setAttribute("aTime", new THREE.BufferAttribute(selTime, 1));
  selGeo.setAttribute("aIdx", new THREE.BufferAttribute(new Float32Array([0]), 1));
  const selMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uGhost: { value: 0 }, uSelected: { value: 0 }, uPulseOn: { value: 0 }, uSliceOn: { value: 0 } },
    vertexShader: QUAKE_VERT, fragmentShader: QUAKE_FRAG,
    transparent: true, depthWrite: false, depthTest: false,
  });
  const selPoint = new THREE.Points(selGeo, selMat);
  selPoint.frustumCulled = false; selPoint.renderOrder = 10; selPoint.visible = false;
  scene.add(selPoint);

  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
  const stemMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
  const stemLine = new THREE.LineSegments(stemGeo, stemMat);
  stemLine.frustumCulled = false; stemLine.renderOrder = 9; stemLine.visible = false;
  scene.add(stemLine);

  const regionOutlineGroup = new THREE.Group();
  regionOutlineGroup.visible = false;
  const regTopGeo = new THREE.BufferGeometry();
  regTopGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24), 3));
  const regTopLine = new THREE.LineSegments(regTopGeo, new THREE.LineBasicMaterial({
    color: 0xffd07a, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false,
  }));
  regTopLine.renderOrder = 8;
  regTopLine.frustumCulled = false;
  const regCageGeo = new THREE.BufferGeometry();
  regCageGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(48), 3));
  const regCageLine = new THREE.LineSegments(regCageGeo, new THREE.LineBasicMaterial({
    color: 0xffd07a, transparent: true, opacity: 0.22, depthWrite: false,
  }));
  regCageLine.renderOrder = 5;
  regCageLine.frustumCulled = false;
  regionOutlineGroup.add(regCageLine, regTopLine);
  scene.add(regionOutlineGroup);

  function updateRegionOutline() {
    if (!state.regionBox) { regionOutlineGroup.visible = false; return; }
    const [x0, x1, z0, z1] = state.regionBox;
    const yTop = state.lift + 6;
    const yBot = depthY(FLOOR, state.depthScale);
    const t = regTopGeo.attributes.position.array;
    t.set([
      x0, yTop, z0, x1, yTop, z0,
      x1, yTop, z0, x1, yTop, z1,
      x1, yTop, z1, x0, yTop, z1,
      x0, yTop, z1, x0, yTop, z0,
    ]);
    regTopGeo.attributes.position.needsUpdate = true;
    const c = regCageGeo.attributes.position.array;
    c.set([
      x0, yBot, z0, x1, yBot, z0,
      x1, yBot, z0, x1, yBot, z1,
      x1, yBot, z1, x0, yBot, z1,
      x0, yBot, z1, x0, yBot, z0,
      x0, yTop, z0, x0, yBot, z0,
      x1, yTop, z0, x1, yBot, z0,
      x1, yTop, z1, x1, yBot, z1,
      x0, yTop, z1, x0, yBot, z1,
    ]);
    regCageGeo.attributes.position.needsUpdate = true;
    regionOutlineGroup.visible = true;
  }

  // planos horizontales guía para el barrido animado de profundidad
  const depthSliceGroup = new THREE.Group();
  depthSliceGroup.visible = false;
  const sliceQuadIdx = [0, 2, 1, 0, 3, 2];
  const makeSlicePlane = (fillColor, fillOpacity, edgeColor, edgeOpacity, withGrid) => {
    const fillGeo = new THREE.BufferGeometry();
    fillGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    fillGeo.setIndex(sliceQuadIdx);
    const fillMat = new THREE.MeshBasicMaterial({
      color: fillColor, transparent: true, opacity: fillOpacity,
      side: THREE.DoubleSide, depthWrite: false,
    });
    clippedMats.push(fillMat);
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.renderOrder = 1;
    fillMesh.frustumCulled = false;

    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24), 3));
    const edgeMat = new THREE.LineBasicMaterial({
      color: edgeColor, transparent: true, opacity: edgeOpacity, depthWrite: false,
    });
    clippedMats.push(edgeMat);
    const edgeLine = new THREE.LineSegments(edgeGeo, edgeMat);
    edgeLine.renderOrder = 4;
    edgeLine.frustumCulled = false;

    let gridGeo = null, gridLine = null;
    if (withGrid) {
      gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(36), 3));
      const gridMat = new THREE.LineBasicMaterial({
        color: edgeColor, transparent: true, opacity: 0.16, depthWrite: false,
      });
      clippedMats.push(gridMat);
      gridLine = new THREE.LineSegments(gridGeo, gridMat);
      gridLine.renderOrder = 2;
      gridLine.frustumCulled = false;
    }

    const group = new THREE.Group();
    group.add(fillMesh, edgeLine);
    if (gridLine) group.add(gridLine);
    depthSliceGroup.add(group);
    return { group, fillGeo, edgeGeo, gridGeo };
  };
  const sliceTopPlane = makeSlicePlane(0xd7e6ee, 0.045, 0xd7e6ee, 0.36, false);
  const sliceBotPlane = makeSlicePlane(0xffd07a, 0.085, 0xffd07a, 0.68, true);
  scene.add(depthSliceGroup);

  function setSlicePlaneRect(plane, x0, x1, z0, z1, y) {
    const f = plane.fillGeo.attributes.position.array;
    f.set([
      x0, y, z0,
      x1, y, z0,
      x1, y, z1,
      x0, y, z1,
    ]);
    plane.fillGeo.attributes.position.needsUpdate = true;
    const e = plane.edgeGeo.attributes.position.array;
    e.set([
      x0, y, z0, x1, y, z0,
      x1, y, z0, x1, y, z1,
      x1, y, z1, x0, y, z1,
      x0, y, z1, x0, y, z0,
    ]);
    plane.edgeGeo.attributes.position.needsUpdate = true;
    if (plane.gridGeo) {
      const g = plane.gridGeo.attributes.position.array;
      let o = 0;
      for (let s = 1; s <= 3; s++) {
        const fx = x0 + (x1 - x0) * (s / 4);
        g[o++] = fx; g[o++] = y; g[o++] = z0;
        g[o++] = fx; g[o++] = y; g[o++] = z1;
        const fz = z0 + (z1 - z0) * (s / 4);
        g[o++] = x0; g[o++] = y; g[o++] = fz;
        g[o++] = x1; g[o++] = y; g[o++] = fz;
      }
      plane.gridGeo.attributes.position.needsUpdate = true;
    }
  }
  function updateDepthSliceGuide() {
    if (!state.depthSliceOn) {
      depthSliceGroup.visible = false;
      shared.uSliceOn.value = 0;
      return;
    }
    const [x0, x1, z0, z1] = state.regionBox || [-HALF_X, HALF_X, -HALF_Z, HALF_Z];
    const lo = state.minDepth;
    const hi = state.maxDepth;
    const showTop = lo > 0.5;
    const showBot = hi < 299.5;
    sliceTopPlane.group.visible = showTop;
    sliceBotPlane.group.visible = showBot;
    if (showTop) setSlicePlaneRect(sliceTopPlane, x0, x1, z0, z1, depthY(lo, state.depthScale));
    if (showBot) setSlicePlaneRect(sliceBotPlane, x0, x1, z0, z1, depthY(hi, state.depthScale));
    depthSliceGroup.visible = showTop || showBot;
    shared.uSliceOn.value = (showTop || showBot) ? 1 : 0;
  }
  function setDepthSliceGuide(on, minD, maxD) {
    state.depthSliceOn = !!on;
    if (minD != null || maxD != null) {
      const loRaw = minD != null ? Number(minD) : state.minDepth;
      const hiRaw = maxD != null ? Number(maxD) : state.maxDepth;
      const lo = clamp(Number.isFinite(loRaw) ? loRaw : 0, 0, 290);
      const hi = clamp(Number.isFinite(hiRaw) ? hiRaw : 300, Math.min(300, lo + 10), 300);
      state.minDepth = lo;
      state.maxDepth = hi;
      shared.uMinDepth.value = lo;
      shared.uMaxDepth.value = hi;
      updateStem();
    }
    updateDepthSliceGuide();
    requestRender();
  }

  function updateStem() {
    const i = state.selected;
    if (i < 0) { stemLine.visible = false; return; }
    const overlay = state.sep19 && i === data.n;
    let ds, idx, x, z, lon, lat, depth;
    if (overlay) {
      ds = datasets.history;
      idx = main1985;
      x = xOf(epi1985.lon); z = zOf(epi1985.lat);
      lon = epi1985.lon; lat = epi1985.lat; depth = hd.depth[idx];
      if (hd.mag[idx] < state.minMag || depth < state.minDepth || depth > state.maxDepth || !depthClassAllowed(depth, state.classOn) || !mechAllowed(ds.mech[idx], state.mechOn) || !regionAllowed(lon, lat, state.regionId)) { stemLine.visible = false; return; }
    } else {
      ds = activeDs();
      idx = i;
      x = ds.pos[idx * 3]; z = ds.pos[idx * 3 + 2];
      lon = ds.lon[idx]; lat = ds.lat[idx]; depth = ds.depth[idx];
      if (!isVisible(ds, idx, state)) { stemLine.visible = false; return; }
    }
    const c = state.cut;
    if (c.on && cutSideAt(c, x, z) < 0) {
      stemLine.visible = false; return;
    }
    const surf = state.layers.terrain
      ? data.elevAt(lon, lat) / 1000 * RELIEF + state.lift + 2
      : Math.max(state.lift, 0) + 2;
    const y = depthY(depth, state.depthScale);
    const p = stemGeo.attributes.position.array;
    p[0] = x; p[1] = Math.max(surf, 2); p[2] = z;
    p[3] = x; p[4] = y; p[5] = z;
    stemGeo.attributes.position.needsUpdate = true;
    stemLine.visible = true;
  }

  // ------------------------------------------------------------- etiquetas HTML
  const labels = data.labels.map((l) => {
    const el = document.createElement("div");
    el.className = "lbl lbl-" + l.kind;
    el.textContent = translateMapLabel(l.t);
    labelBox.append(el);
    return { ...l, el, x: xOf(l.lon), z: zOf(l.lat), elev: data.elevAt(l.lon, l.lat) / 1000 * RELIEF };
  });
  // nombres de volcanes (capa opcional; se ordenan por altura y se evitan solapes)
  const volcanoLabelBox = document.createElement("div");
  volcanoLabelBox.className = "volcano-labels";
  stage.append(volcanoLabelBox);
  const volcanoLabels = data.volcanoes
    .map((v) => ({
      name: prettyVolcanoName(v.name), x: xOf(v.lon), z: zOf(v.lat),
      elev: data.elevAt(v.lon, v.lat) / 1000 * RELIEF, sortElev: v.elev ?? -9999,
    }))
    .sort((a, b) => b.sortElev - a.sortElev)
    .map((v) => {
      const el = document.createElement("div");
      el.className = "lbl lbl-volcano";
      el.textContent = v.name;
      volcanoLabelBox.append(el);
      const wpx = el.offsetWidth || 60;
      el.style.display = "none";
      return { ...v, el, w: wpx };
    });

  const histLabel = document.createElement("div");
  histLabel.className = "lbl lbl-hist";
  histLabel.textContent = t("scene.histLabel", { km: hd.cdmxKm });
  histLabel.style.display = "none";
  labelBox.append(histLabel);

  // escala de profundidad del corte (100–400 km), independiente de la capa de etiquetas
  const depthBox = document.createElement("div");
  depthBox.className = "depth-labels";
  stage.append(depthBox);
  const depthTicks = [100, 200, 300, 400];
  const depthEls = depthTicks.map((d) => {
    const el = document.createElement("div");
    el.className = "lbl lbl-depth";
    el.textContent = d + " km";
    el.style.display = "none";
    depthBox.append(el);
    return el;
  });

  // etiquetas de los tres M 7+ del 19 de septiembre (1985 + catálogo)
  const sep19Box = document.createElement("div");
  sep19Box.className = "sep19-labels";
  stage.append(sep19Box);
  const pueIdx = data.meta.featured.puebla, micIdx = data.meta.featured.michoacan;
  const sep19Items = [
    { year: 1985, mag: hd.mag[main1985], x: xOf(epi1985.lon), z: zOf(epi1985.lat), depth: hd.depth[main1985], dx: -78, dy: 40 },
    { year: 2017, mag: data.mag[pueIdx], x: xOf(data.lon[pueIdx]), z: zOf(data.lat[pueIdx]), depth: data.depth[pueIdx], dx: 26, dy: -44 },
    { year: 2022, mag: data.mag[micIdx], x: xOf(data.lon[micIdx]), z: zOf(data.lat[micIdx]), depth: data.depth[micIdx], dx: 84, dy: -36 },
  ].map((it) => {
    const el = document.createElement("div");
    el.className = "lbl lbl-sep19";
    el.textContent = t("scene.sep19Label", { year: it.year, mag: it.mag.toFixed(1) });
    el.style.display = "none";
    sep19Box.append(el);
    return { ...it, el };
  });

  function refreshLanguage() {
    for (const l of labels) { l.el.textContent = translateMapLabel(l.t); l.w = 0; }
    histLabel.textContent = t("scene.histLabel", { km: hd.cdmxKm });
    histLabel._w = 0;
    for (const it of sep19Items) {
      it.el.textContent = t("scene.sep19Label", { year: it.year, mag: it.mag.toFixed(1) });
      it.el._w = 0;
    }
    cutGripTitle.textContent = t("scene.cutGripTitle");
    requestRender();
  }

  // ------------------------------------------------------------- cámara
  const view = {
    target: new THREE.Vector3(0, -85, 40), dist: 5200, theta: -0.52, phi: 1.06, up: UP_Y.clone(), fov: FOV,
  };
  let tween = null;
  let dirtyView = false;

  function snapshot() {
    return {
      target: view.target.clone(), dist: view.dist, theta: view.theta, phi: view.phi, up: view.up.clone(), fov: view.fov,
    };
  }
  function applyPose(p) {
    view.target.copy(p.target);
    view.dist = p.dist;
    view.theta = p.theta;
    view.phi = p.phi;
    view.up.copy(p.up);
    view.fov = p.fov ?? FOV;
  }
  function updateCamera() {
    const sp = Math.sin(view.phi), cp = Math.cos(view.phi);
    camera.position.set(
      view.target.x + view.dist * sp * Math.sin(view.theta),
      view.target.y + view.dist * cp,
      view.target.z + view.dist * sp * Math.cos(view.theta),
    );
    camera.up.copy(view.up);
    camera.lookAt(view.target);
    camera.updateMatrixWorld();
    // FOV y planos near/far adaptados a la distancia (la vista Mapa usa FOV mínimo)
    const near = Math.max(1, view.dist * 0.03), far = view.dist * 4 + 9000;
    let dirtyProj = false;
    if (camera.fov !== view.fov) { camera.fov = view.fov; dirtyProj = true; }
    if (Math.abs(camera.near - near) > 0.01 || Math.abs(camera.far - far) > 1) {
      camera.near = near; camera.far = far; dirtyProj = true;
    }
    if (dirtyProj) camera.updateProjectionMatrix();
  }

  function pose3d() {
    const aspect = Math.max(0.4, camera.aspect);
    return {
      target: new THREE.Vector3(0, -80, 40),
      dist: Math.max(6376 / aspect, 4600),
      theta: -0.52, phi: 1.06, up: UP_Y.clone(), fov: FOV,
    };
  }
  function poseMap() {
    const aspect = Math.max(0.4, camera.aspect);
    const halfFov = Math.tan(MAP_FOV * D2R / 2);
    const dist = Math.max(HALF_X / (halfFov * aspect), HALF_Z / halfFov) * 1.16;
    return { target: new THREE.Vector3(0, 0, 0), dist, theta: 0, phi: 0.00015, up: UP_MAP.clone(), fov: MAP_FOV };
  }
  function poseSection() {
    const aspect = Math.max(0.4, camera.aspect);
    const halfFov = Math.tan(FOV * D2R / 2);
    const k = state.depthScale, c = state.cut;
    const floorY = depthY(FLOOR, k);
    const topY = 40;
    const yMid = (topY + floorY) / 2;
    const height = (topY - floorY) * 1.06;
    const geo = cutGeometry(c.az, c.offset);
    const width = Math.min(geo ? geo.len : 1900, 2100) * 1.05;
    const target = geo
      ? new THREE.Vector3(geo.mid[0], yMid, geo.mid[1])
      : new THREE.Vector3(0, yMid, 0);
    const dist = Math.max(height / 2 / halfFov, width / 2 / (halfFov * aspect)) * 1.06;
    const phi = Math.PI / 2 - 0.0015;
    const [nx, nz] = cutNormal(c.az);
    const theta = Math.atan2(-nx, -nz); // cámara del lado que quita el corte, mirando hacia la cara
    return { target, dist, theta, phi, up: UP_Y.clone(), fov: FOV };
  }
  function poseGulf() {
    // noroeste: península de Baja California y Golfo de California
    const aspect = Math.max(0.4, camera.aspect);
    return {
      target: new THREE.Vector3(xOf(-111.2), -40, zOf(28.2)),
      dist: Math.max(2350, 1900 / aspect),
      theta: -0.42, phi: 1.02, up: UP_Y.clone(), fov: FOV,
    };
  }
  function poseRupture() {
    // modelo de ruptura activo, visto desde el suroeste
    const aspect = Math.max(0.4, camera.aspect);
    const f = ruptureFocus;
    const halfFov = Math.tan(FOV * D2R / 2);
    return {
      target: new THREE.Vector3(f.x, depthY(f.midDepth, state.depthScale), f.z),
      dist: Math.max(480, f.radius * 1.65 / (halfFov * Math.min(1, aspect))),
      theta: -0.55, phi: 1.22, up: UP_Y.clone(), fov: FOV,
    };
  }
  function poseMap1985() {
    // mapa enfocado entre Michoacán y Ciudad de México (norte arriba)
    const aspect = Math.max(0.4, camera.aspect);
    const halfFov = Math.tan(MAP_FOV * D2R / 2);
    const lonA = -105.2, lonB = -97.9, latA = 16.3, latB = 20.4;
    const width = (lonB - lonA) * KM_LON * 1.08;
    const height = (latB - latA) * 111.195 * 1.08;
    const dist = Math.max(width / 2 / (halfFov * aspect), height / 2 / halfFov);
    return {
      target: new THREE.Vector3(xOf((lonA + lonB) / 2), 0, zOf((latA + latB) / 2)),
      dist, theta: 0, phi: 0.00015, up: UP_MAP.clone(), fov: MAP_FOV,
    };
  }
  function poseRegion(r) {
    const aspect = Math.max(0.4, camera.aspect);
    const x0 = xOf(r.west), x1 = xOf(r.east);
    const z0 = zOf(r.north), z1 = zOf(r.south);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const width = Math.max(220, x1 - x0);
    const height = Math.max(220, z1 - z0);
    if (state.viewName === "map" || state.viewName === "map1985") {
      const halfFov = Math.tan(MAP_FOV * D2R / 2);
      const dist = Math.max(width * 1.28 / 2 / (halfFov * aspect), height * 1.28 / 2 / halfFov);
      return { target: new THREE.Vector3(cx, 0, cz), dist, theta: 0, phi: 0.00015, up: UP_MAP.clone(), fov: MAP_FOV };
    }
    const halfFov = Math.tan(FOV * D2R / 2);
    const depthSpan = Math.abs(depthY(220, state.depthScale));
    const targetY = -depthSpan * 0.25;
    const radius = Math.hypot(width, height, depthSpan * 0.85) * 0.56;
    const dist = Math.max(780, radius * 1.55 / (halfFov * Math.min(1, aspect)));
    return {
      target: new THREE.Vector3(cx, targetY, cz),
      dist, theta: -0.48, phi: 1.04, up: UP_Y.clone(), fov: FOV,
    };
  }
  function presetPose(name) {
    if (name === "map") return poseMap();
    if (name === "map1985") return poseMap1985();
    if (name === "section") return poseSection();
    if (name === "gulf") return poseGulf();
    if (name === "rupture") return poseRupture();
    return pose3d();
  }

  function flyTo(to) {
    if (!matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      tween = null; applyPose(to); requestRender(); return;
    }
    tween = { from: snapshot(), to, t0: performance.now(), dur: 850 };
    requestRender();
  }

  function setView(name, { fly = true } = {}) {
    state.viewName = name;
    dirtyView = false;
    refreshVisibility();
    const to = presetPose(name);
    if (!fly) { tween = null; applyPose(to); requestRender(); return; }
    flyTo(to);
  }
  function restoreView(pose) {
    tween = null;
    dirtyView = true;
    applyPose(pose);
    requestRender();
  }

  // ------------------------------------------------------------- API de estado
  function refreshVisibility() {
    terrainMesh.visible = state.layers.terrain;
    plateGroup.visible = state.layers.plates;
    volcanoGroup.visible = state.layers.volcanoes;
    slabGroup.visible = state.layers.slab;
    labelBox.classList.toggle("off", !state.layers.labels);
    coastGroup.visible = true;
    const topdown = state.viewName === "map" || state.viewName === "map1985";
    quakeMat.depthTest = !topdown;
    quakePoints.visible = !state.history;
    ghostPoints.visible = !state.history && state.layers.terrain && state.lift < LIFT_MAX * 0.85 && !topdown;
    historyPoints.visible = state.history;
    historyGhost.visible = state.history && state.layers.terrain && state.lift < LIFT_MAX * 0.85 && !topdown;
    historyLine.visible = state.history;
    const mechOn = state.layers.mechanisms;
    mechPoints.visible = mechOn;
    mechMat.depthTest = !topdown;
    mechGhost.visible = mechOn && state.layers.terrain && state.lift < LIFT_MAX * 0.85 && !topdown;
    ruptureMesh.visible = !!state.layers.rupture;
    ruptureMat.depthTest = !topdown;
    overlay1985.visible = state.sep19;
    overlay1985.material.depthTest = !topdown;
    applySlabVisibility();
    updateStem();
    requestRender();
  }
  function setHistory(on) {
    state.history = !!on;
    setSelected(-1);
    refreshVisibility();
  }
  function setSep19(on) {
    state.sep19 = !!on;
    if (!state.sep19 && state.selected === data.n) setSelected(-1);
    refreshVisibility();
  }

  function setLayers(patch) {
    Object.assign(state.layers, patch);
    if ("shaking" in patch) applyShake();
    refreshVisibility();
  }
  function setLift(km) {
    state.lift = clamp(km, 0, LIFT_MAX);
    terrainGroup.position.y = state.lift;
    updateRegionOutline();
    refreshVisibility();
  }
  function setDepthScale(k) {
    k = k === 2 ? 2 : 1;
    if (state.depthScale === k) return;
    state.depthScale = k;
    shared.uDepthScale.value = k;
    buildSlab();
    buildCutGrid();
    buildFrame();
    updateRegionOutline();
    updateDepthSliceGuide();
    refreshVisibility();
    if (state.viewName === "section" && !dirtyView) setView("section", { fly: false });
    requestRender();
  }
  function setTime(t0, t1) {
    state.t0 = t0; state.t1 = t1;
    shared.uT0.value = t0; shared.uT1.value = t1;
    updateStem();
    updateVolcanoGlow();
    requestRender();
  }
  function setMinMag(m) {
    state.minMag = m;
    shared.uMinMag.value = m;
    updateStem();
    requestRender();
  }
  function setDepthRange(minD, maxD) {
    const loRaw = Number(minD), hiRaw = Number(maxD);
    const lo = clamp(Number.isFinite(loRaw) ? loRaw : 0, 0, 290);
    const hi = clamp(Number.isFinite(hiRaw) ? hiRaw : 300, Math.min(300, lo + 10), 300);
    state.minDepth = lo;
    state.maxDepth = hi;
    shared.uMinDepth.value = lo;
    shared.uMaxDepth.value = hi;
    if (state.depthSliceOn) updateDepthSliceGuide();
    updateStem();
    requestRender();
  }
  function setPulse(on, windowSec) {
    shared.uPulseOn.value = on ? 1 : 0;
    if (windowSec != null && windowSec > 0) shared.uPulseWin.value = windowSec;
    requestRender();
  }
  function setClassOn(arr) {
    state.classOn = [0, 1, 2, 3].map((k) => (arr[k] ? 1 : 0));
    shared.uClassOn.value.set(state.classOn[0], state.classOn[1], state.classOn[2], state.classOn[3]);
    updateStem();
    requestRender();
  }
  function setMechOn(arr) {
    state.mechOn = [0, 1, 2].map((k) => (arr[k] ? 1 : 0));
    const allOn = state.mechOn[0] && state.mechOn[1] && state.mechOn[2];
    shared.uMechOn.value.set(allOn ? 1 : 0, state.mechOn[0], state.mechOn[1], state.mechOn[2]);
    updateStem();
    requestRender();
  }
  function setRegion(region, { fly = true } = {}) {
    for (let i = 0; i < REGIONS.length; i++) {
      const r = REGIONS[i];
      shared.uRegionBoxes.value[i].set(xOf(r.west), xOf(r.east), zOf(r.north), zOf(r.south));
    }
    if (!region) {
      state.regionId = "all";
      state.regionBox = null;
      state.regionExclude = false;
      state.regionBoxes = null;
      shared.uRegionOn.value = 0;
    } else if (region.exclude) {
      state.regionId = region.id;
      state.regionBox = null;
      state.regionExclude = true;
      state.regionBoxes = REGIONS.map(r => [xOf(r.west), xOf(r.east), zOf(r.north), zOf(r.south)]);
      shared.uRegionOn.value = 2;
    } else {
      const box = [xOf(region.west), xOf(region.east), zOf(region.north), zOf(region.south)];
      state.regionId = region.id;
      state.regionBox = box;
      state.regionExclude = false;
      state.regionBoxes = null;
      shared.uRegionOn.value = 1;
      shared.uRegionBox.value.set(box[0], box[1], box[2], box[3]);
    }
    updateRegionOutline();
    updateDepthSliceGuide();
    updateStem();
    if (fly) {
      let to = null;
      if (!region) to = presetPose(state.viewName);
      else if (state.viewName === "section") to = null;
      else if (region.exclude) to = presetPose(state.viewName === "map" || state.viewName === "map1985" ? state.viewName : "3d");
      else to = poseRegion(region);
      if (to) flyTo(to); else requestRender();
    } else {
      requestRender();
    }
  }
  function setRuptureTime(t) {
    rupUniforms.uNow.value = t;
    requestRender();
  }
  function setSelected(i) {
    state.selected = i == null ? -1 : i;
    const overlay = state.sep19 && state.selected === data.n;
    shared.uSelected.value = overlay ? -1 : state.selected;
    overlay1985.material.uniforms.uSelected.value = overlay ? 0 : -1;
    if (state.selected >= 0 && !overlay) {
      const ds = activeDs();
      selPos[0] = ds.pos[state.selected * 3];
      selPos[2] = ds.pos[state.selected * 3 + 2];
      selDepth[0] = ds.depth[state.selected];
      selMag[0] = ds.mag[state.selected];
      selTime[0] = ds.time[state.selected];
      selGeo.attributes.position.needsUpdate = true;
      selGeo.attributes.aDepth.needsUpdate = true;
      selGeo.attributes.aMag.needsUpdate = true;
      selGeo.attributes.aTime.needsUpdate = true;
      selPoint.visible = true;
    } else {
      selPoint.visible = false;
    }
    updateStem();
    requestRender();
  }
  function updateCutUniforms() {
    const c = state.cut;
    const [nx, nz] = cutNormal(c.az);
    shared.uCutN.value.set(nx, nz);
    shared.uCutC.value = -c.offset;
    shared.uCutOn.value = c.on ? 1 : 0;
  }
  function setCut(patch) {
    const p = { ...patch };
    if (p.dir) {
      if (p.dir === "ew") { p.az = 0; if (p.lat != null) p.offset = -zOf(p.lat); }
      else if (p.dir === "ns") { p.az = 90; if (p.lon != null) p.offset = xOf(p.lon); }
      delete p.dir; delete p.lat; delete p.lon;
    }
    if (p.az != null) p.az = ((p.az % 360) + 360) % 360;
    if (p.offset != null) {
      const lim = cutLimit(p.az ?? state.cut.az);
      p.offset = clamp(p.offset, -lim, lim);
    }
    Object.assign(state.cut, p);
    updateClipPlane();
    updateCutUniforms();
    applyClipping();
    buildCutGrid();
    buildSlabProfile();
    applySlabVisibility();
    updateStem();
    if (state.cut.on && state.viewName === "section" && !dirtyView) setView("section", { fly: false });
    requestRender();
  }
  // ------------------------------------------------------------- controles
  const pointers = new Map();
  let dragMode = null, moved = 0, pinchDist = 0, downTime = 0;
  let hoverRaf = 0, hoverXY = null, hoverKind = null, volcanoSel = -1;

  function clearHover() {
    canvas.classList.remove("hovering");
    if (hoverKind === "quake") onHover?.(-1, 0, 0);
    else if (hoverKind === "volcano") onVolcanoHover?.(-1, 0, 0);
    hoverKind = null;
  }
  function updateHover() {
    hoverRaf = 0;
    if (!hoverXY || pointers.size > 0) return;
    const rect = canvas.getBoundingClientRect();
    const hit = nearestHit(hoverXY.x - rect.left, hoverXY.y - rect.top);
    if (!hit) { if (hoverKind) clearHover(); return; }
    canvas.classList.add("hovering");
    if (hit.kind === "quake") {
      if (hoverKind === "volcano") onVolcanoHover?.(-1, 0, 0);
      hoverKind = "quake";
      onHover?.(hit.i, hoverXY.x, hoverXY.y);
    } else {
      if (hoverKind === "quake") onHover?.(-1, 0, 0);
      hoverKind = "volcano";
      onVolcanoHover?.(hit.i, hoverXY.x, hoverXY.y);
    }
  }

  function panBy(dx, dy) {
    const h = canvas.clientHeight;
    const k = 2 * view.dist * Math.tan(camera.fov * D2R / 2) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    view.target.addScaledVector(right, -dx * k);
    view.target.addScaledVector(up, dy * k);
  }
  function beginFreeOrbit() {
    if (view.up.distanceTo(UP_Y) > 0.01) {
      // salir de la vista Mapa (FOV mínimo): conservar el tamaño aparente al volver al FOV normal
      if (camera.fov !== FOV) {
        view.dist = view.dist * Math.tan(camera.fov * D2R / 2) / Math.tan(FOV * D2R / 2);
        view.fov = FOV;
      }
      view.up.copy(UP_Y);
      view.phi = Math.max(view.phi, 0.22);
      view.theta = 0;
      state.viewName = "3d";
      dirtyView = true;
      refreshVisibility();
    }
  }
  function onPointerDown(e) {
    hoverXY = null;
    clearHover();
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* puntero sintético o ya liberado */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      moved = 0; downTime = performance.now();
      dragMode = (e.button === 2 || e.shiftKey) ? "pan" : "rotate";
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      dragMode = "pinch";
    }
  }
  function onPointerMove(e) {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== "touch") {
        hoverXY = { x: e.clientX, y: e.clientY };
        if (!hoverRaf) hoverRaf = requestAnimationFrame(updateHover);
      }
      return;
    }
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 3) return;
      tween = null; dirtyView = true;
      onUserMove?.();
      if (dragMode === "pan") {
        panBy(dx, dy);
      } else {
        beginFreeOrbit();
        view.theta -= dx * 0.0045;
        view.phi = clamp(view.phi + dy * 0.0042, 0.001, Math.PI - 0.03);
        if (view.phi > 0.04) view.up.copy(UP_Y);
      }
      requestRender();
    } else if (pointers.size === 2 && dragMode === "pinch") {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) view.dist = clamp(view.dist * pinchDist / Math.max(1, d), camera.fov < 10 ? 4000 : 300, camera.fov < 10 ? 300000 : 30000);
      pinchDist = d; tween = null; dirtyView = true; onUserMove?.(); requestRender();
    }
  }
  function onPointerUp(e) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      const wasClick = dragMode === "rotate" && moved < 6 && performance.now() - downTime < 450 && p;
      dragMode = null;
      if (wasClick) {
        const rect = canvas.getBoundingClientRect();
        const hit = nearestHit(e.clientX - rect.left, e.clientY - rect.top);
        if (!hit) onPick?.(-1);
        else if (hit.kind === "volcano") onVolcanoPick?.(hit.i);
        else onPick?.(hit.i);
      }
    } else if (pointers.size === 1) {
      dragMode = "rotate";
    }
  }
  function onWheel(e) {
    e.preventDefault();
    tween = null; dirtyView = true; onUserMove?.();
    view.dist = clamp(
      view.dist * Math.exp(e.deltaY * 0.0011),
      camera.fov < 10 ? 4000 : 250,
      camera.fov < 10 ? 300000 : 30000,
    );
    requestRender();
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerleave", () => { hoverXY = null; clearHover(); });

  // ------------------------------------------------------------- picking
  const tmpV = new THREE.Vector3();
  function eventWorldY(ds, i) {
    return depthY(ds.depth[i], state.depthScale);
  }
  function sizePx(ds, i, dist) {
    const focal = canvas.clientHeight / (2 * Math.tan(camera.fov * D2R / 2));
    return magDiameter(ds.mag[i]) * focal / Math.max(1, dist);
  }
  function pick(px, py) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const ds = activeDs();
    let best = -1, bestScore = Infinity;
    const c = state.cut;
    for (let i = 0; i < ds.n; i++) {
      if (!isVisible(ds, i, state)) continue;
      const x = ds.pos[i * 3], z = ds.pos[i * 3 + 2];
      const y = eventWorldY(ds, i);
      tmpV.set(x, y, z).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1) continue;
      const sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h;
      const d = Math.hypot(sx - px, sy - py);
      const dist = camera.position.distanceTo(new THREE.Vector3(x, y, z));
      const r = Math.max(9, sizePx(ds, i, dist) * 0.55);
      if (d <= r) {
        const score = d - ds.mag[i] * 0.6;
        if (score < bestScore) { bestScore = score; best = i; }
      }
    }
    // el M 8.0 de 1985 (punto overlay del capítulo 12) también se puede señalar/elegir
    if (state.sep19) {
      const x = xOf(epi1985.lon), z = zOf(epi1985.lat);
      const side = c.on ? cutSideAt(c, x, z) : 1;
      if (side >= 0 && regionAllowed(epi1985.lon, epi1985.lat, state.regionId) && hd.depth[main1985] >= state.minDepth && hd.depth[main1985] <= state.maxDepth && depthClassAllowed(hd.depth[main1985], state.classOn) && mechAllowed(hMech[main1985], state.mechOn)) {
        const y = depthY(hd.depth[main1985], state.depthScale);
        tmpV.set(x, y, z).project(camera);
        if (tmpV.z > -1 && tmpV.z < 1) {
          const sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h;
          const d = Math.hypot(sx - px, sy - py);
          const focal = h / (2 * Math.tan(camera.fov * D2R / 2));
          const dist = camera.position.distanceTo(new THREE.Vector3(x, y, z));
          const r = Math.max(9, magDiameter(hd.mag[main1985]) * focal / Math.max(1, dist) * 0.55);
          if (d <= r && d - hd.mag[main1985] * 0.6 < bestScore) best = n;
        }
      }
    }
    return best;
  }
  function screenOf(i) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (i === n && state.sep19) {
      tmpV.set(xOf(epi1985.lon), depthY(hd.depth[main1985], state.depthScale), zOf(epi1985.lat)).project(camera);
    } else {
      const ds = activeDs();
      tmpV.set(ds.pos[i * 3], eventWorldY(ds, i), ds.pos[i * 3 + 2]).project(camera);
    }
    return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, visible: tmpV.z > -1 && tmpV.z < 1 };
  }
  function volcanoWorld(v) {
    return [xOf(v.lon), data.elevAt(v.lon, v.lat) / 1000 * RELIEF + state.lift + 20, zOf(v.lat)];
  }
  function pickVolcano(px, py) {
    if (!state.layers.volcanoes) return -1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const c = state.cut;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < data.volcanoes.length; i++) {
      const v = data.volcanoes[i];
      const [x, y, z] = volcanoWorld(v);
      if (c.on && cutSideAt(c, x, z) < 0) continue;
      tmpV.set(x, y, z).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1) continue;
      const sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h;
      const d = Math.hypot(sx - px, sy - py);
      if (d <= 13 && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }
  function nearestHit(px, py) {
    const qi = pick(px, py), vi = pickVolcano(px, py);
    if (qi < 0 && vi < 0) return null;
    if (qi >= 0 && vi >= 0) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const ds = activeDs();
      const special = qi === n && state.sep19;
      tmpV.set(
        special ? xOf(epi1985.lon) : ds.pos[qi * 3],
        special ? depthY(hd.depth[main1985], state.depthScale) : eventWorldY(ds, qi),
        special ? zOf(epi1985.lat) : ds.pos[qi * 3 + 2],
      ).project(camera);
      const qd = Math.hypot((tmpV.x * 0.5 + 0.5) * w - px, (-tmpV.y * 0.5 + 0.5) * h - py);
      const vw = volcanoWorld(data.volcanoes[vi]);
      tmpV.set(vw[0], vw[1], vw[2]).project(camera);
      const vd = Math.hypot((tmpV.x * 0.5 + 0.5) * w - px, (-tmpV.y * 0.5 + 0.5) * h - py);
      return vd < qd ? { kind: "volcano", i: vi } : { kind: "quake", i: qi };
    }
    return qi >= 0 ? { kind: "quake", i: qi } : { kind: "volcano", i: vi };
  }
  function setSelectedVolcano(i) {
    volcanoSel = i == null ? -1 : i;
    requestRender();
  }
  function updateVolcanoPin() {
    if (volcanoSel < 0 || !state.layers.volcanoes) { vpin.hidden = true; return; }
    const v = data.volcanoes[volcanoSel];
    if (!v) { vpin.hidden = true; return; }
    const [x, y, z] = volcanoWorld(v);
    const c = state.cut;
    if (c.on && cutSideAt(c, x, z) < 0) { vpin.hidden = true; return; }
    tmpV.set(x, y, z).project(camera);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (tmpV.z < -1 || tmpV.z > 1 || Math.abs(tmpV.x) > 1.05 || Math.abs(tmpV.y) > 1.05) { vpin.hidden = true; return; }
    vpin.hidden = false;
    vpin.style.transform = `translate(${((tmpV.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-tmpV.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -50%)`;
  }
  function updateCutGrip() {
    const show = state.cut.on && (state.viewName === "map" || state.viewName === "map1985");
    const geo = show ? cutGeometry(state.cut.az, state.cut.offset) : null;
    if (!geo) { cutGrip.hidden = true; return; }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const proj = (x, z) => {
      tmpV.set(x, 0, z).project(camera);
      return [(tmpV.x * 0.5 + 0.5) * w, (-tmpV.y * 0.5 + 0.5) * h];
    };
    const a = proj(geo.a[0], geo.a[1]), b = proj(geo.b[0], geo.b[1]), m = proj(geo.mid[0], geo.mid[1]);
    cutGrip.hidden = false;
    cutGripLine.setAttribute("x1", a[0].toFixed(1)); cutGripLine.setAttribute("y1", a[1].toFixed(1));
    cutGripLine.setAttribute("x2", b[0].toFixed(1)); cutGripLine.setAttribute("y2", b[1].toFixed(1));
    cutGripHandle.setAttribute("transform", `translate(${m[0].toFixed(1)} ${m[1].toFixed(1)})`);
  }
  function updateCompassScale() {
    // brújula: dirección del norte en pantalla a partir de la cámara
    const compV = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const vx = -compV.z;
    compV.setFromMatrixColumn(camera.matrixWorld, 1);
    const vy = -compV.z;
    const mag = Math.hypot(vx, vy);
    const showCompass = mag > 0.18 && state.viewName !== "section";
    compassEl.style.display = showCompass ? "" : "none";
    if (showCompass) compassEl.querySelector("svg").style.transform = `rotate(${Math.atan2(vx, vy)}rad)`;
    const topdown = state.viewName === "map" || state.viewName === "map1985";
    scaleEl.hidden = !topdown;
    if (topdown) {
      const kmPerPx = 2 * view.dist * Math.tan(camera.fov * D2R / 2) / canvas.clientHeight;
      const nice = [2000, 1000, 500, 250, 200, 100, 50, 25, 10];
      const km = nice.find((d) => d / kmPerPx <= 140) || 10;
      scaleEl.style.width = (km / kmPerPx).toFixed(1) + "px";
      scaleEl.querySelector("span").textContent = km + " km";
    }
  }

  // ------------------------------------------------------------- etiquetas y bucle
  function updateLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const c = state.cut;
    const lift = state.lift;
    if (!state.layers.labels || !state.history) {
      histLabel.style.display = "none";
    } else {
      const y = data.elevAt(mid1985.lon, mid1985.lat) / 1000 * RELIEF + lift + 16;
      tmpV.set(xOf(mid1985.lon), y, zOf(mid1985.lat)).project(camera);
      if (tmpV.z > -1 && tmpV.z < 1) {
        histLabel.style.display = "";
        if (!histLabel._w) histLabel._w = histLabel.offsetWidth;
        const px = clamp((tmpV.x * 0.5 + 0.5) * w, histLabel._w / 2 + 4, w - histLabel._w / 2 - 4);
        const py = (-tmpV.y * 0.5 + 0.5) * h;
        histLabel.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
      } else histLabel.style.display = "none";
    }
    if (!state.layers.labels) return;
    for (const l of labels) {
      const side = c.on ? cutSideAt(c, l.x, l.z) : 1;
      if (side < 0) { l.el.style.display = "none"; continue; }
      const y = l.elev + lift + 14;
      tmpV.set(l.x, y, l.z).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1 || Math.abs(tmpV.x) > 1.05 || Math.abs(tmpV.y) > 1.05) {
        l.el.style.display = "none";
        continue;
      }
      l.el.style.display = "";
      if (!l.w) l.w = l.el.offsetWidth;
      if (l.w > w - 8) { l.el.style.display = "none"; continue; }
      const px = clamp((tmpV.x * 0.5 + 0.5) * w, l.w / 2 + 4, w - l.w / 2 - 4);
      const py = (-tmpV.y * 0.5 + 0.5) * h;
      l.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
      l.el.classList.toggle("dim", side > 150);
    }
  }

  function updateDepthLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const c = state.cut;
    const geo = c.on ? cutGeometry(c.az, c.offset) : null;
    for (let i = 0; i < depthTicks.length; i++) {
      const el = depthEls[i];
      if (!c.on || !geo) { el.style.display = "none"; continue; }
      const off = geo.len / 2 + 12;
      tmpV.set(
        geo.mid[0] + geo.tx * off,
        depthY(depthTicks[i], state.depthScale),
        geo.mid[1] + geo.tz * off,
      ).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1) { el.style.display = "none"; continue; }
      const py = (-tmpV.y * 0.5 + 0.5) * h;
      if (py < 8 || py > h - 8) { el.style.display = "none"; continue; }
      el.style.display = "";
      if (!el._w) el._w = el.offsetWidth;
      const px = clamp((tmpV.x * 0.5 + 0.5) * w, 4, Math.max(4, w - el._w - 4));
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(0, -50%)`;
    }
  }

  function captureBase() {
    // lienzo con el fondo de la escena y el render WebGL actual (para exportar PNG)
    renderer.render(scene, camera);
    const src = renderer.domElement;
    const c = document.createElement("canvas");
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(c.width * 0.55, c.height * 0.36, 0, c.width * 0.55, c.height * 0.36, Math.max(c.width, c.height) * 0.95);
    g.addColorStop(0, "#17262f");
    g.addColorStop(0.45, "#0d161d");
    g.addColorStop(1, "#080d12");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(src, 0, 0);
    return c;
  }

  function updateVolcanoLabels() {
    if (!state.layers.volcanoLabels || !state.layers.volcanoes) {
      for (const v of volcanoLabels) v.el.style.display = "none";
      return;
    }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const c = state.cut, lift = state.lift;
    const placed = [];
    // los rótulos de lugares visibles también ocupan espacio
    if (state.layers.labels) {
      for (const l of labels) {
        const side = c.on ? cutSideAt(c, l.x, l.z) : 1;
        if (side < 0) continue;
        tmpV.set(l.x, l.elev + lift + 14, l.z).project(camera);
        if (tmpV.z < -1 || tmpV.z > 1 || Math.abs(tmpV.x) > 1.05 || Math.abs(tmpV.y) > 1.05) continue;
        const lx = clamp((tmpV.x * 0.5 + 0.5) * w, (l.w || 50) / 2 + 4, w - (l.w || 50) / 2 - 4);
        const ly = (-tmpV.y * 0.5 + 0.5) * h;
        placed.push({ x: lx, y: ly, hw: (l.w || 50) / 2 + 4, hh: 9 });
      }
    }
    for (const v of volcanoLabels) {
      const side = c.on ? cutSideAt(c, v.x, v.z) : 1;
      if (side < 0) { v.el.style.display = "none"; continue; }
      tmpV.set(v.x, v.elev + lift + 52, v.z).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1) { v.el.style.display = "none"; continue; }
      const px = (tmpV.x * 0.5 + 0.5) * w;
      const py = (-tmpV.y * 0.5 + 0.5) * h - 9;
      if (px < -20 || px > w + 20 || py < 4 || py > h - 4) { v.el.style.display = "none"; continue; }
      const cx = clamp(px, v.w / 2 + 4, w - v.w / 2 - 4);
      const hw = v.w / 2 + 3, hh = 8;
      let hit = false;
      for (const r of placed) {
        if (Math.abs(cx - r.x) < hw + r.hw && Math.abs(py - r.y) < hh + r.hh) { hit = true; break; }
      }
      if (hit) { v.el.style.display = "none"; continue; }
      placed.push({ x: cx, y: py, hw, hh });
      v.el.style.display = "";
      v.el.style.transform = `translate(${cx.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
      v.el.classList.toggle("dim", side > 150);
    }
  }

  function updateSep19Labels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const it of sep19Items) {
      if (!state.sep19 || !depthClassAllowed(it.depth, state.classOn)) { it.el.style.display = "none"; continue; }
      tmpV.set(it.x, depthY(it.depth, state.depthScale), it.z).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1) { it.el.style.display = "none"; continue; }
      const px = (tmpV.x * 0.5 + 0.5) * w + it.dx;
      const py = (-tmpV.y * 0.5 + 0.5) * h + it.dy;
      if (px < -30 || px > w + 30 || py < -10 || py > h + 10) { it.el.style.display = "none"; continue; }
      it.el.style.display = "";
      if (!it.el._w) it.el._w = it.el.offsetWidth;
      it.el.style.transform = `translate(${clamp(px, it.el._w / 2 + 4, w - it.el._w / 2 - 4).toFixed(1)}px, ${clamp(py, 8, h - 8).toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    shared.uViewportH.value = renderer.domElement.height;
    if (!dirtyView) applyPose(presetPose(state.viewName));
    requestRender();
  }
  new ResizeObserver(resize).observe(stage);

  // ------------------------------------------------------------- inicialización
  updateClipPlane();
  updateCutUniforms();
  applyClipping();
  updateVolcanoGlow();
  buildSlab();
  buildCutGrid();
  buildFrame();
  refreshVisibility();
  resize();
  applyPose(presetPose("3d"));
  updateCamera();

  function frame(now) {
    rafPending = false;
    if (tween) {
      const k = clamp((now - tween.t0) / tween.dur, 0, 1);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      view.target.lerpVectors(tween.from.target, tween.to.target, e);
      view.dist = mix(tween.from.dist, tween.to.dist, e);
      view.fov = mix(tween.from.fov, tween.to.fov, e);
      view.theta = mix(tween.from.theta, tween.to.theta, e);
      view.phi = mix(tween.from.phi, tween.to.phi, e);
      view.up.copy(tween.from.up).lerp(tween.to.up, e).normalize();
      if (k >= 1) tween = null;
      needsRender = true;
    }
    if (needsRender) {
      needsRender = false;
      updateCamera();
      updateLabels();
      updateDepthLabels();
      updateSep19Labels();
      updateVolcanoLabels();
      updateVolcanoPin();
      updateCompassScale();
      updateCutGrip();
      renderer.render(scene, camera);
    }
    if (tween) requestRender();
  }
  requestRender();

  return {
    setLayers, setLift, setDepthScale, setTime, setMinMag, setDepthRange, setDepthSliceGuide, setPulse, setClassOn, setMechOn, setRegion, setRuptureTime, setRuptureModel,
    setSelected, setCut, setHistory, setSep19,
    setView, restoreView, pick, pickVolcano, screenOf, captureBase, setSelectedVolcano, setShake, refreshLanguage,
    state, view, LIFT_MAX,
  };
}
