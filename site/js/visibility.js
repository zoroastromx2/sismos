// Visibilidad de sismo: reglas compartidas por catálogo, gráficas, búsqueda y escena.
import { cutNormal, depthClass, inRegion, regionById, REGIONS, xOf, zOf } from "./data.js";

export function inWindow(time, { t0, t1 }) {
  return time >= t0 && time < t1;
}

export function depthClassAllowed(depth, classOn) {
  return !!classOn[depthClass(depth)];
}

export function mechAllowed(code, mechOn) {
  if (mechOn[0] && mechOn[1] && mechOn[2]) return true;
  return code >= 1 && code <= 3 && !!mechOn[code - 1];
}

export function regionAllowed(lon, lat, regionId) {
  const r = regionId && regionId !== "all" ? regionById(regionId) : null;
  return !r || inRegion(r, lon, lat);
}

export function cutHides(lon, lat, cut) {
  if (!cut || !cut.on) return false;
  const [nx, nz] = cutNormal(cut.az);
  return nx * xOf(lon) + nz * zOf(lat) - cut.offset < 0;
}

function baseAllowed(ds, i, f, window, withClass) {
  const d = ds.depth[i];
  if (!inWindow(ds.time[i], window || f) || ds.mag[i] < f.minMag || d < f.minDepth || d > f.maxDepth) return false;
  if (withClass && !depthClassAllowed(d, f.classOn)) return false;
  if (!mechAllowed(ds.mech[i], f.mechOn)) return false;
  if (!regionAllowed(ds.lon[i], ds.lat[i], f.regionId)) return false;
  return !cutHides(ds.lon[i], ds.lat[i], f.cut);
}

export function isVisible(ds, i, f, window = f) {
  return baseAllowed(ds, i, f, window, true);
}

// Para scatter y perfil: las clases de profundidad desactivadas se dibujan tenues.
export function isVisibleWithoutClass(ds, i, f, window = f) {
  return baseAllowed(ds, i, f, window, false);
}

export function visibilityFlags(ds, i, f, window = f) {
  const d = ds.depth[i];
  return {
    time: inWindow(ds.time[i], window),
    mag: ds.mag[i] >= f.minMag,
    depth: d >= f.minDepth && d <= f.maxDepth,
    depthClass: depthClassAllowed(d, f.classOn),
    mechanism: mechAllowed(ds.mech[i], f.mechOn),
    region: regionAllowed(ds.lon[i], ds.lat[i], f.regionId),
    cut: !cutHides(ds.lon[i], ds.lat[i], f.cut),
  };
}

export function timelineBins(ds, f, window, binCount) {
  const counts = new Array(binCount).fill(0);
  const span = window.t1 - window.t0;
  for (let i = 0; i < ds.n; i++) {
    if (!isVisible(ds, i, f, window)) continue;
    const b = Math.floor((ds.time[i] - window.t0) / span * binCount);
    counts[Math.max(0, Math.min(binCount - 1, b))]++;
  }
  return counts;
}

export function summarize(ds, f, { bins = 30, binStep = 10, window = f } = {}) {
  const classCounts = [0, 0, 0, 0];
  const mechCounts = [0, 0, 0];
  const regionCounts = new Array(REGIONS.length + 1).fill(0);
  const depthBins = new Array(bins).fill(0);
  let poolTotal = 0, total = 0, maxMag = -Infinity, depthSum = 0;
  for (let i = 0; i < ds.n; i++) {
    const d = ds.depth[i];
    if (!inWindow(ds.time[i], window) || ds.mag[i] < f.minMag || d < f.minDepth || d > f.maxDepth) continue;
    const lon = ds.lon[i], lat = ds.lat[i];
    const cls = depthClass(d);
    const inReg = regionAllowed(lon, lat, f.regionId);
    const okMech = mechAllowed(ds.mech[i], f.mechOn);
    const cutOk = !cutHides(lon, lat, f.cut);
    if (okMech && f.classOn[cls] && cutOk) {
      let matched = false;
      for (let r = 0; r < REGIONS.length; r++) {
        if (inRegion(REGIONS[r], lon, lat)) { regionCounts[r]++; matched = true; }
      }
      if (!matched) regionCounts[REGIONS.length]++;
    }
    if (!inReg || !cutOk) continue;
    const mc = ds.mech[i];
    if (mc >= 1 && mc <= 3 && f.classOn[cls]) mechCounts[mc - 1]++;
    if (!okMech) continue;
    classCounts[cls]++;
    poolTotal++;
    depthBins[Math.max(0, Math.min(bins - 1, Math.floor(d / binStep)))]++;
    if (f.classOn[cls]) {
      total++;
      if (ds.mag[i] > maxMag) maxMag = ds.mag[i];
      depthSum += d;
    }
  }
  return { classCounts, mechCounts, regionCounts, depthBins, poolTotal, total, maxMag, depthSum };
}
