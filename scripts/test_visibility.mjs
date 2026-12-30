import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { zOf } from "../site/js/data.js";
import {
  inWindow, isVisible, isVisibleWithoutClass, visibilityFlags, depthClassAllowed,
  mechAllowed, regionAllowed, cutHides, timelineBins, summarize,
} from "../site/js/visibility.js";

const dsOf = (rows) => ({
  n: rows.length,
  lon: Float32Array.from(rows, (r) => r.lon ?? -100),
  lat: Float32Array.from(rows, (r) => r.lat ?? 17),
  depth: Float32Array.from(rows, (r) => r.depth ?? 10),
  mag: Float32Array.from(rows, (r) => r.mag ?? 5),
  time: Float32Array.from(rows, (r) => r.time ?? 10),
  mech: Float32Array.from(rows, (r) => r.mech ?? 0),
});

const baseFilter = (patch = {}) => ({
  minMag: 4.5, minDepth: 0, maxDepth: 300,
  classOn: [1, 1, 1, 1], mechOn: [1, 1, 1],
  regionId: "all", cut: { on: false, az: 0, offset: 0 },
  t0: 0, t1: 100,
  ...patch,
});

test("inWindow and visibility use half-open [t0, t1)", () => {
  assert.equal(inWindow(0, { t0: 0, t1: 100 }), true);
  assert.equal(inWindow(99.999, { t0: 0, t1: 100 }), true);
  assert.equal(inWindow(100, { t0: 0, t1: 100 }), false);
  assert.equal(inWindow(-0.001, { t0: 0, t1: 100 }), false);
  const ds = dsOf([{ time: 0 }, { time: 100 }]);
  const f = baseFilter();
  assert.equal(isVisible(ds, 0, f), true);
  assert.equal(isVisible(ds, 1, f), false);
  assert.equal(isVisible(ds, 1, f, { t0: 0, t1: 101 }), true);
});

test("magnitude, depth and depth-class boundaries", () => {
  const ds = dsOf([
    { mag: 4.5, depth: 0, time: 10 },
    { mag: 4.49, depth: 10, time: 10 },
    { mag: 5, depth: 300, time: 10 },
    { mag: 5, depth: 300.1, time: 10 },
    { mag: 5, depth: 69.9, time: 10 },
    { mag: 5, depth: 70, time: 10 },
  ]);
  const f = baseFilter();
  assert.equal(isVisible(ds, 0, f), true);
  assert.equal(isVisible(ds, 1, f), false);
  assert.equal(isVisible(ds, 2, f), true);
  assert.equal(isVisible(ds, 3, f), false);
  assert.equal(isVisible(ds, 2, baseFilter({ maxDepth: 299 })), false);
  assert.equal(isVisible(ds, 5, f), true);
  assert.equal(isVisible(ds, 5, baseFilter({ classOn: [1, 0, 1, 1] })), false);
  assert.equal(isVisibleWithoutClass(ds, 5, baseFilter({ classOn: [1, 0, 1, 1] })), true);
  assert.equal(depthClassAllowed(70, [1, 0, 1, 1]), false);
  assert.equal(depthClassAllowed(150, [1, 0, 1, 1]), true);
});

test("mechanism filter passes all when unfiltered and only active codes otherwise", () => {
  const ds = dsOf([
    { mech: 0, time: 10 }, { mech: 1, time: 10 }, { mech: 2, time: 10 }, { mech: 3, time: 10 },
  ]);
  for (let i = 0; i < 4; i++) assert.equal(isVisible(ds, i, baseFilter()), true);
  const f = baseFilter({ mechOn: [1, 0, 0] });
  assert.equal(mechAllowed(1, f.mechOn), true);
  assert.equal(mechAllowed(0, f.mechOn), false);
  assert.deepEqual([0, 1, 2, 3].map((i) => isVisible(ds, i, f)), [false, true, false, false]);
  assert.deepEqual([0, 1, 2, 3].map((i) => isVisible(ds, i, baseFilter({ mechOn: [1, 1, 0] }))), [false, true, true, false]);
});

test("region filter supports named zones and Otros inverse selection", () => {
  const ds = dsOf([
    { lon: -100, lat: 17, time: 10 }, // Guerrero
    { lon: -96, lat: 16.5, time: 10 }, // Oaxaca
    { lon: -106, lat: 22, time: 10 }, // Otros
  ]);
  assert.deepEqual([0, 1, 2].map((i) => isVisible(ds, i, baseFilter({ regionId: "guerrero" }))), [true, false, false]);
  assert.deepEqual([0, 1, 2].map((i) => isVisible(ds, i, baseFilter({ regionId: "oaxaca" }))), [false, true, false]);
  assert.deepEqual([0, 1, 2].map((i) => isVisible(ds, i, baseFilter({ regionId: "otros" }))), [false, false, true]);
  assert.equal(regionAllowed(-100, 17, "guerrero"), true);
  assert.equal(regionAllowed(-100, 17, "all"), true);
});

test("cut hides only the discarded side and affects charts' visibility too", () => {
  const cut = { on: true, az: 0, offset: -zOf(15.4) };
  const ds = dsOf([
    { lon: -100, lat: 17, depth: 100, time: 10 },
    { lon: -100, lat: 15, depth: 100, time: 10 },
  ]);
  const f = baseFilter({ cut, classOn: [1, 0, 1, 1] });
  assert.equal(cutHides(-100, 17, cut), false);
  assert.equal(cutHides(-100, 15, cut), true);
  assert.equal(isVisible(ds, 0, baseFilter({ cut })), true);
  assert.equal(isVisible(ds, 1, baseFilter({ cut })), false);
  assert.equal(isVisibleWithoutClass(ds, 0, f), true);
  assert.equal(isVisibleWithoutClass(ds, 1, f), false);
});

test("visibilityFlags reports every failing dimension", () => {
  const cut = { on: true, az: 0, offset: -zOf(17.5) };
  const ds = dsOf([{ lon: -100, lat: 16.5, depth: 100, mag: 5, time: 100, mech: 2 }]);
  const f = baseFilter({
    minMag: 6, minDepth: 0, maxDepth: 50,
    classOn: [1, 0, 1, 1], mechOn: [1, 0, 0],
    regionId: "guerrero", cut,
  });
  assert.deepEqual(visibilityFlags(ds, 0, f), {
    time: false, mag: false, depth: false, depthClass: false,
    mechanism: false, region: true, cut: false,
  });
  assert.equal(isVisible(ds, 0, f), false);
});

test("timelineBins uses the explicit window and strict visibility", () => {
  const ds = dsOf([
    { time: 0, depth: 10 }, { time: 25, depth: 100 }, { time: 50, depth: 200 }, { time: 75, depth: 10 }, { time: 100, depth: 10 },
  ]);
  const f = baseFilter({ classOn: [1, 0, 1, 1] });
  const bins = timelineBins(ds, f, { t0: 0, t1: 100 }, 4);
  assert.deepEqual(bins, [1, 0, 1, 1]);
  assert.equal(timelineBins(ds, baseFilter(), { t0: 0, t1: 100 }, 4).reduce((a, b) => a + b, 0), 4);
});

test("summarize keeps pool semantics and applies cut everywhere", () => {
  const ds = dsOf([
    { lon: -100, lat: 17, depth: 5, time: 10, mag: 5, mech: 1 },   // E0 Guerrero, class 0, inversa
    { lon: -96, lat: 16.5, depth: 105, time: 20, mag: 5, mech: 2 }, // E1 Oaxaca, class 1, normal
    { lon: -92, lat: 16, depth: 205, time: 30, mag: 5, mech: 3 },   // E2 Chiapas, class 2, transcurrente
    { lon: -106, lat: 22, depth: 5, time: 40, mag: 5, mech: 0 },    // E3 Otros, class 0, sin mecanismo
    { lon: -100, lat: 17, depth: 200, time: 50, mag: 5, mech: 1 },  // E4 Guerrero, class 2, inversa
    { lon: -100, lat: 17, depth: 100, time: 60, mag: 5, mech: 1 },  // E5 Guerrero, class 1 (off), inversa
    { lon: -96, lat: 16.5, depth: 5, time: 70, mag: 5, mech: 1 },   // E6 Oaxaca, class 0, inversa
    { lon: -100, lat: 17, depth: 5, time: 80, mag: 5, mech: 2 },    // E7 Guerrero, class 0, normal
  ]);
  const f = baseFilter({
    regionId: "guerrero", mechOn: [1, 0, 0], classOn: [1, 0, 1, 1],
  });
  const s = summarize(ds, f, { bins: 30, binStep: 10 });
  assert.equal(s.total, 2); // E0 + E4
  assert.deepEqual(s.classCounts, [1, 1, 1, 0]); // E0, E5 (off), E4
  assert.deepEqual(s.mechCounts, [2, 1, 0]); // E0/E4 inversa, E7 normal
  assert.equal(s.regionCounts[0], 2); // Guerrero: E0 + E4
  assert.equal(s.regionCounts[1], 1); // Oaxaca: E6
  assert.equal(s.regionCounts.reduce((a, b) => a + b, 0), 3); // only region pool events
  assert.equal(s.poolTotal, 3);
  assert.equal(s.depthBins[0], 1);
  assert.equal(s.depthBins[10], 1);
  assert.equal(s.depthBins[20], 1);
  assert.equal(s.maxMag, 5);
  assert.equal(s.depthSum, 205);

  const cut = { on: true, az: 0, offset: -zOf(16.8) };
  const hidden = dsOf([
    { lon: -100, lat: 17, depth: 5, time: 10, mag: 5, mech: 1 },
    { lon: -100, lat: 15.5, depth: 5, time: 10, mag: 5, mech: 1 },
  ]);
  const sc = summarize(hidden, baseFilter({ cut }), { bins: 30, binStep: 10 });
  assert.equal(sc.total, 1);
  assert.equal(sc.poolTotal, 1);
  assert.equal(sc.regionCounts.reduce((a, b) => a + b, 0), 1);
  assert.equal(sc.depthBins.reduce((a, b) => a + b, 0), 1);
});

test("summarize over the real catalog covers all 3,015 events by default", () => {
  const buf = readFileSync(new URL("../site/data/quakes.bin", import.meta.url));
  const n = buf.length / 20;
  const lon = new Float32Array(n), lat = new Float32Array(n), depth = new Float32Array(n);
  const mag = new Float32Array(n), time = new Float32Array(n), mech = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    lon[i] = buf.readFloatLE(i * 20);
    lat[i] = buf.readFloatLE(i * 20 + 4);
    depth[i] = buf.readFloatLE(i * 20 + 8);
    mag[i] = buf.readFloatLE(i * 20 + 12);
    time[i] = buf.readUInt32LE(i * 20 + 16);
  }
  const f = baseFilter({ t0: 0, t1: 1e9 });
  const s = summarize({ n, lon, lat, depth, mag, time, mech }, f, { bins: 30, binStep: 10 });
  assert.equal(n, 3015);
  assert.equal(s.total, n);
  assert.equal(s.poolTotal, n);
  assert.equal(s.depthBins.reduce((a, b) => a + b, 0), n);
  assert.equal(s.regionCounts.reduce((a, b) => a + b, 0), n);
});

test("shader source shares depth breaks and uniform unpacking with the adapter", () => {
  const scene = readFileSync(new URL("../site/js/scene.js", import.meta.url), "utf8");
  assert.match(scene, /depthBreaks/);
  assert.match(scene, /const \[D1, D2, D3\] = depthBreaks\.slice\(0, 3\)\.map\(glFloat\)/);
  assert.doesNotMatch(scene, /aDepth < 70\.0/);
  const classExpr = "aDepth < ${D1} ? uClassOn.x : aDepth < ${D2} ? uClassOn.y : aDepth < ${D3} ? uClassOn.z : uClassOn.w";
  assert.equal(scene.split(classExpr).length - 1, 2);
  const mechExpr = "aMech < 0.5 ? uMechOn.x : aMech < 1.5 ? uMechOn.y : aMech < 2.5 ? uMechOn.z : uMechOn.w";
  assert.equal(scene.split(mechExpr).length - 1, 2);
  assert.equal(scene.split("aTime < uT0 || aTime >= uT1").length - 1, 2);
  const shaders = [
    scene.slice(scene.indexOf("const QUAKE_VERT"), scene.indexOf("const QUAKE_FRAG")),
    scene.slice(scene.indexOf("const MECH_VERT"), scene.indexOf("const MECH_FRAG")),
  ].join("\n");
  const uniforms = [...new Set([...shaders.matchAll(/^uniform\s+(?:float|vec2|vec4)\s+(\w+)/gm)].map((m) => m[1]))];
  for (const name of uniforms) {
    assert.ok(scene.includes(`${name}: { value`), `${name} missing from uniform adapter`);
    if (name !== "uGhost") assert.match(scene, new RegExp(`${name}\\.value`), `${name} is never updated`);
  }
  for (const line of [
    "shared.uT0.value = t0; shared.uT1.value = t1;",
    "shared.uMinMag.value = m;",
    "shared.uMinDepth.value = lo;",
    "shared.uMaxDepth.value = hi;",
    "shared.uClassOn.value.set(state.classOn[0], state.classOn[1], state.classOn[2], state.classOn[3]);",
    "shared.uMechOn.value.set(allOn ? 1 : 0, state.mechOn[0], state.mechOn[1], state.mechOn[2]);",
    "shared.uRegionOn.value = 1;",
    "shared.uCutOn.value = c.on ? 1 : 0;",
  ]) {
    assert.ok(scene.includes(line), `missing uniform assignment: ${line}`);
  }
});
