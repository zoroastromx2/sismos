// Lógica de la página: línea de tiempo, historia, controles, ficha y leyenda.
import {
  loadData, secs, toDate, fmtDate, fmtDateTime, fmtMonthYear, fmtInt, depthHex, depthClass, magDiameter, EPOCH,
  cutLimit, cutGeometry, lonOf, latOf, prettyVolcanoName,
  REGION_FILTERS, regionById, inRegion, MECH_KEYS,
} from "./data.js";
import {
  getLang, t, initLanguage, setLang, applyStatic, monthShort, COMPASS_NAMES,
} from "./i18n.js";
import { createScene } from "./scene.js";
import { CHAPTERS } from "./story.js";
import {
  isVisible, isVisibleWithoutClass, visibilityFlags, timelineBins, summarize,
  inWindow, mechAllowed, regionAllowed,
} from "./visibility.js";

const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const press = (b, on) => b.setAttribute("aria-pressed", String(on));
const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

initLanguage();
applyStatic();

const fmtLocal = {
  es: new Intl.DateTimeFormat("es-MX", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "America/Mexico_City",
  }),
  en: new Intl.DateTimeFormat("en-US", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "America/Mexico_City",
  }),
};
const dayMonth = (day, month) => getLang() === "en" ? monthShort(month) + " " + day : day + " " + monthShort(month);

const spans = {
  all: {
    t0: secs(2000), t1: secs(2026), steps: 312, seconds: 34,
    at: (k) => secs(2000) + k * (secs(2026) - secs(2000)) / 312,
    ticks: [2000, 2005, 2010, 2015, 2020, 2025].map((y) => [secs(y), String(y)]),
  },
  "2025": {
    t0: secs(2025), t1: secs(2026), steps: 365, seconds: 16,
    at: (k) => secs(2025) + k * 86400,
    ticks: [0, 2, 4, 6, 8, 10].map((m) => [secs(2025, m), () => monthShort(m)]),
  },
  sep2017: {
    t0: secs(2017, 8), t1: secs(2017, 9), steps: 120, seconds: 18,
    at: (k) => secs(2017, 8) + k * 21600,
    ticks: [[1, () => dayMonth(1, 8)], [8, "8"], [15, "15"], [22, "22"], [29, "29"]]
      .map(([d, s]) => [secs(2017, 8, d), s]),
  },
  abr2010: {
    t0: secs(2010, 3), t1: secs(2010, 4), steps: 120, seconds: 16,
    at: (k) => secs(2010, 3) + k * 21600,
    ticks: [[1, () => dayMonth(1, 3)], [8, "8"], [15, "15"], [22, "22"], [29, "29"]]
      .map(([d, s]) => [secs(2010, 3, d), s]),
  },
  sep1985: {
    t0: secs(1985, 8, 19), t1: secs(1985, 9, 19), steps: 120, seconds: 16,
    at: (k) => secs(1985, 8, 19) + k * 21600,
    ticks: [
      [secs(1985, 8, 19), () => dayMonth(19, 8)], [secs(1985, 8, 21), "21"], [secs(1985, 8, 24), "24"],
      [secs(1985, 8, 27), "27"], [secs(1985, 8, 30), "30"], [secs(1985, 9, 3), () => dayMonth(3, 9)],
      [secs(1985, 9, 9), "9"], [secs(1985, 9, 15), "15"],
    ],
  },
};

let data, scene;
let span, k = 0, playing = null, chapter = 0, selected = -1, volcanoSel = -1, rupturePlaying = null, ruptureModel = null;
let depthSweep = null, depthSweepMode = "60";
let ruptureLoadToken = 0;

const DHIST_BINS = 30;
const DHIST_STEP = 10;
let dhistScale = "sqrt";
let dhistHover = -1;
let dhistLast = { bins: new Array(DHIST_BINS).fill(0), poolTotal: 0 };
let dhistBars = [];

const DSCATTER_MIN_MAG = 4.4;
const DSCATTER_MAX_MAG = 8.4;
const DSCATTER_MAX_DEP = 300;
let dscatterPts = [];
let dscatterHover = -1;
let dscatterResizeObs = null;

const SPROFILE_BIN_STEP = 10;
const SPROFILE_MIN_OFF = -80;
const SPROFILE_MAX_OFF = 80;
const SPROFILE_BINS = (SPROFILE_MAX_OFF - SPROFILE_MIN_OFF) / SPROFILE_BIN_STEP; // 16 bins
let sprofileMode = "profile";
let sprofilePts = [];
let sprofileHover = -1;
let sprofileBinHover = -1;
let sprofileStats = { n: 0, near: 0, above: 0, below: 0, bins: new Array(SPROFILE_BINS).fill(0) };
let sprofileResizeObs = null;

// Las gráficas se redibujan como máximo ~10 veces por segundo durante reproducción/scrubbing.
const CHARTS_INTERVAL_MS = 100;
let chartsTimer = 0, chartsLast = 0, chartsPending = false;
function scheduleCharts() {
  chartsPending = true;
  if (chartsTimer) return;
  const wait = Math.max(0, CHARTS_INTERVAL_MS - (performance.now() - chartsLast));
  chartsTimer = setTimeout(() => {
    chartsTimer = 0;
    if (!chartsPending) return;
    chartsPending = false;
    chartsLast = performance.now();
    renderDepthHist();
    renderDepthScatter();
    renderSlabProfile();
  }, wait);
}

let cutRefreshTimer = 0;
function refreshVisibilityViews() {
  buildHistogram();
  buildBigMarks();
  updateStats();
}
function flushCutRefresh() {
  if (cutRefreshTimer) { clearTimeout(cutRefreshTimer); cutRefreshTimer = 0; }
  refreshVisibilityViews();
}
function scheduleCutRefresh() {
  if (cutRefreshTimer) return;
  cutRefreshTimer = setTimeout(() => {
    cutRefreshTimer = 0;
    refreshVisibilityViews();
  }, CHARTS_INTERVAL_MS);
}

let cmpA = -1;
let cmpB = -1;
let cmpInitialized = false;
let compareReturnFocus = null;

function isMechFiltered() {
  if (!scene) return false;
  const m = scene.state.mechOn;
  return !(m[0] && m[1] && m[2]);
}

let activeRegionId = "all";
let activeRegion = null;

// ------------------------------------------------------------------ timeline
function buildHistogram() {
  if (!span || !scene) return;
  const bins = span.key === "all" ? span.steps : 120;
  const ds = scene.state.history ? data.history : data;
  const counts = timelineBins(ds, scene.state, { t0: span.t0, t1: span.t1 }, bins);
  const top = Math.sqrt(Math.max(1, ...counts)), w = 1000 / bins;
  const d = counts.map((c, i) => c
    ? "M" + (i * w + w * 0.12).toFixed(2) + " 100V" + (100 - 100 * Math.sqrt(c) / top).toFixed(2)
      + "H" + ((i + 1) * w - w * 0.12).toFixed(2) + "V100Z"
    : "").join("");
  $("#hist-total").setAttribute("d", d);
  $("#hist-path").setAttribute("d", d);
}

function updateHistProgress() {
  const rect = $("#hist-clip-rect");
  if (!rect || !span) return;
  const now = span.at(k);
  const t1 = k >= span.steps ? span.t1 : Math.max(now, span.t0);
  const pct = Math.max(0, Math.min(1, (t1 - span.t0) / (span.t1 - span.t0)));
  rect.setAttribute("width", (pct * 1000).toFixed(1));
}

function dhistRange(b) {
  const lo = b * DHIST_STEP;
  return b === DHIST_BINS - 1 ? `${lo}–${lo + DHIST_STEP}+ km` : `${lo}–${lo + DHIST_STEP} km`;
}

function dhistBinLabel(b, count, poolTotal) {
  const pct = poolTotal > 0 ? (count / poolTotal * 100).toFixed(1) : "0.0";
  const cls = depthClass(b * DHIST_STEP);
  const hidden = scene && !scene.state.classOn[cls] ? t("dhist.hidden") : "";
  return t(count === 1 ? "dhist.binOne" : "dhist.binMany", {
    range: dhistRange(b), n: fmtInt(count), pct,
  }) + hidden;
}

function refreshDepthHistReadout() {
  const out = $("#dhist-readout");
  if (!out) return;
  if (dhistHover >= 0 && dhistHover < DHIST_BINS) {
    out.textContent = dhistBinLabel(dhistHover, dhistLast.bins[dhistHover] || 0, dhistLast.poolTotal);
    out.classList.add("active");
  } else if (dhistLast.poolTotal === 0) {
    out.textContent = t("dhist.empty");
    out.classList.remove("active");
  } else {
    out.textContent = t("dhist.hint");
    out.classList.remove("active");
  }
}

function renderDepthHist() {
  if (!dhistBars.length || !scene) return;
  const { bins, poolTotal } = dhistLast;
  const maxC = Math.max(1, ...bins);
  const scale = (c) => dhistScale === "sqrt" ? Math.sqrt(c / maxC) : c / maxC;
  for (let b = 0; b < DHIST_BINS; b++) {
    const btn = dhistBars[b];
    const bar = btn.firstChild;
    const c = bins[b] || 0;
    const cls = depthClass(b * DHIST_STEP);
    const on = !!scene.state.classOn[cls];
    const pctH = c > 0 ? Math.max(4, scale(c) * 100) : 0;
    bar.style.height = pctH.toFixed(1) + "%";
    btn.classList.toggle("off", !on);
    btn.classList.toggle("zero", c === 0);
    btn.setAttribute("aria-pressed", String(on));
    const lbl = dhistBinLabel(b, c, poolTotal);
    btn.setAttribute("aria-label", lbl);
    btn.title = lbl;
  }
  refreshDepthHistReadout();
}

function buildDepthHist() {
  const box = $("#depth-hist");
  if (!box) return;
  dhistBars = [];
  const kids = [];
  for (let b = 0; b < DHIST_BINS; b++) {
    const cls = depthClass(b * DHIST_STEP);
    const btn = el("button", { type: "button", className: "dhist-bar" + ((b === 6 || b === 14) ? " cls-end" : "") });
    btn.dataset.bin = String(b);
    btn.setAttribute("aria-pressed", "true");
    const fill = el("i");
    fill.style.background = depthHex[cls + 1] || depthHex[2];
    btn.append(fill);
    const enter = () => {
      dhistHover = b;
      btn.classList.add("hover-bg");
      refreshDepthHistReadout();
    };
    const leave = () => {
      btn.classList.remove("hover-bg");
      if (dhistHover === b) { dhistHover = -1; refreshDepthHistReadout(); }
    };
    btn.addEventListener("pointerenter", enter);
    btn.addEventListener("pointerleave", leave);
    btn.addEventListener("focus", enter);
    btn.addEventListener("blur", leave);
    btn.addEventListener("click", () => toggleDepthClass(cls));
    dhistBars.push(btn);
    kids.push(btn);
  }
  box.replaceChildren(...kids);
  renderDepthHist();
}

function updateStats() {
  if (!span || !scene) return;
  const f = scene.state;
  const ds = f.history ? data.history : data;
  const { minMag, minDepth, maxDepth, mechOn } = f;
  const stats = summarize(ds, f, { bins: DHIST_BINS, binStep: DHIST_STEP });
  const { classCounts: counts, mechCounts, regionCounts: regCounts, depthBins: bins, poolTotal, total, maxMag, depthSum } = stats;
  dhistLast = { bins, poolTotal };
  scheduleCharts();
  all("[data-class]").forEach((b) => {
    const c = +b.dataset.class;
    const on = f.classOn[c] ? "true" : "false";
    if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    setText(b.querySelector(".count"), fmtInt(counts[c]));
    b.classList.toggle("off", !f.classOn[c]);
  });
  const filtered = isMechFiltered();
  all("[data-mech]").forEach((b) => {
    const idx = MECH_KEYS.indexOf(b.dataset.mech);
    if (idx < 0) return;
    const active = filtered && !!mechOn[idx];
    press(b, active);
    b.classList.toggle("dim", filtered && !mechOn[idx]);
    b.classList.toggle("zero", mechCounts[idx] === 0);
    setText(b.querySelector(".count"), fmtInt(mechCounts[idx]));
  });
  const resetBtn = $("#mech-filter-all");
  if (resetBtn) resetBtn.hidden = !filtered;
  all("[data-region]").forEach((b) => {
    const idx = REGION_FILTERS.findIndex((r) => r.id === b.dataset.region);
    if (idx < 0) return;
    press(b, activeRegionId === b.dataset.region);
    b.classList.toggle("zero", regCounts[idx] === 0);
    setText(b.querySelector(".count"), fmtInt(regCounts[idx]));
  });
  const regReset = $("#region-filter-all");
  if (regReset) regReset.hidden = activeRegionId === "all";
  const totalTxt = fmtInt(total);
  const maxMagTxt = total > 0 ? "M " + maxMag.toFixed(1) : "—";
  const avgDepthTxt = total > 0 ? (depthSum / total).toFixed(1) + " km" : "—";
  setText($("#stat-total"), totalTxt);
  setText($("#stat-max-mag"), maxMagTxt);
  setText($("#stat-avg-depth"), avgDepthTxt);
  setText($("#kpi-total"), totalTxt);
  setText($("#kpi-max-mag"), maxMagTxt);
  setText($("#kpi-avg-depth"), avgDepthTxt);
  const kpiTag = $("#kpi-filter-tag");
  if (kpiTag) {
    const parts = [];
    if (activeRegionId !== "all") parts.push(t("region." + activeRegionId));
    if (minMag > 4.5) parts.push("M " + minMag + "+");
    if (depthSweep) parts.push(t("depth.sweepTag", { min: Math.round(minDepth), max: Math.round(maxDepth) }));
    else if (minDepth > 0 || maxDepth < 300) parts.push(depthRangeText(minDepth, maxDepth));
    if (filtered) {
      const mLabels = MECH_KEYS.filter((_, idx) => mechOn[idx]).map((k) => t("mechFilter." + k).split(" ")[0]);
      if (mLabels.length) parts.push(mLabels.join("/"));
    }
    kpiTag.hidden = parts.length === 0;
    if (parts.length) setText(kpiTag, parts.join(" · "));
  }
  const label = $("#count-label");
  if (label) {
    const text = t(total === 1 ? "count.one" : "count.many", { n: fmtInt(total), m: minMag });
    setText(label, text);
    const timeEl = $("#time");
    if (timeEl) {
      const aria = $("#time-label").textContent + " · " + text;
      if (timeEl.getAttribute("aria-valuetext") !== aria) timeEl.setAttribute("aria-valuetext", aria);
    }
  }
}

function toggleDepthClass(cls) {
  if (!scene) return;
  const next = scene.state.classOn.map((v) => !!v);
  next[cls] = !next[cls];
  if (!next.some(Boolean)) return;
  scene.setClassOn(next);
  buildHistogram();
  buildBigMarks();
  updateStats();
  scheduleURLSync();
}

function refreshDepthScatterReadout() {
  const out = $("#dscatter-readout");
  if (!out) return;
  if (dscatterHover >= 0 && data) {
    const pt = dscatterPts.find((p) => p.idx === dscatterHover);
    if (pt) {
      const ds = scene && scene.state.history ? data.history : data;
      const hidden = pt.on ? "" : t("dscatter.hidden");
      out.textContent = t("dscatter.point", {
        mag: pt.mag.toFixed(1),
        depth: pt.depth.toFixed(1),
        date: fmtDate(ds.time[pt.idx]),
      }) + hidden;
      out.classList.add("active");
      return;
    }
  }
  if (!dscatterPts.length) {
    out.textContent = t("dscatter.empty");
    out.classList.remove("active");
  } else {
    out.textContent = t("dscatter.hint");
    out.classList.remove("active");
  }
}

function renderDepthScatter() {
  const canvas = $("#depth-scatter");
  if (!canvas || !data || !scene) return;
  const wrap = canvas.parentElement;
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  if (w < 10 || h < 10) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const padL = 26, padR = 8, padT = 8, padB = 18;
  const plotW = Math.max(10, w - padL - padR);
  const plotH = Math.max(10, h - padT - padB);
  const xOf = (m) => padL + ((m - DSCATTER_MIN_MAG) / (DSCATTER_MAX_MAG - DSCATTER_MIN_MAG)) * plotW;
  const yOf = (d) => padT + (Math.min(DSCATTER_MAX_DEP, Math.max(0, d)) / DSCATTER_MAX_DEP) * plotH;

  // Gridlines (depth classes at 70 & 150 km; magnitude ticks 5, 6, 7, 8)
  ctx.font = "9.5px Inter, ui-sans-serif, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.lineWidth = 1;
  for (const dep of [0, 70, 150, 300]) {
    const y = Math.round(yOf(dep)) + 0.5;
    ctx.beginPath();
    if (dep === 70 || dep === 150) {
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = "#ffffff24";
    } else {
      ctx.setLineDash([]);
      ctx.strokeStyle = dep === 300 ? "#ffffff2b" : "#ffffff12";
    }
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = "#8d9ba2";
    ctx.fillText(String(dep), padL - 4, dep === 300 ? y - 2 : dep === 0 ? y + 2 : y);
  }
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const mag of [5, 6, 7, 8]) {
    const x = Math.round(xOf(mag)) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = "#ffffff10";
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = "#8d9ba2";
    ctx.fillText("M" + mag, x, padT + plotH + 4);
  }

  const hist = !!scene.state.history;
  const ds = hist ? data.history : data;
  const f = scene.state;
  const pts = [];
  const offPts = [];
  const onPts = [];
  let selPt = null;
  let hovPt = null;
  const selIdx = hist ? selected : (selected === data.n && scene.state.sep19 ? -1 : selected);

  for (let i = 0; i < ds.n; i++) {
    if (!isVisibleWithoutClass(ds, i, f)) continue;
    const depth = ds.depth[i];
    const mag = ds.mag[i];
    const cls = depthClass(depth);
    const on = !!f.classOn[cls];
    const x = xOf(mag);
    const y = yOf(depth);
    const r = 1.45 + Math.max(0, mag - 4.5) * 0.78;
    const pt = { idx: i, x, y, r, mag, depth, cls, on };
    pts.push(pt);
    if (on) onPts.push(pt);
    else offPts.push(pt);
    if (i === selIdx) selPt = pt;
    if (i === dscatterHover) hovPt = pt;
  }
  dscatterPts = pts;
  if (!selPt && !hist && scene.state.sep19 && selected === data.n) {
    const mi = data.history.featured.mainshock;
    const mag = data.history.mag[mi], depth = data.history.depth[mi];
    selPt = { x: xOf(mag), y: yOf(depth), r: 1.45 + Math.max(0, mag - 4.5) * 0.78 };
  }

  // Draw disabled depth classes faintly first
  for (const p of offPts) {
    ctx.fillStyle = depthHex[p.cls + 1] || depthHex[2];
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Draw active earthquakes
  for (const p of onPts) {
    ctx.fillStyle = depthHex[p.cls + 1] || depthHex[2];
    ctx.globalAlpha = p.mag >= 6 ? 0.9 : 0.42;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Highlight selected earthquake (synced with 3D scene)
  if (selPt) {
    ctx.beginPath();
    ctx.arc(selPt.x, selPt.y, selPt.r + 3, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffd07a";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(selPt.x, selPt.y, selPt.r + 0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
  }
  // Highlight hovered point
  if (hovPt) {
    ctx.beginPath();
    ctx.arc(hovPt.x, hovPt.y, hovPt.r + 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  refreshDepthScatterReadout();
}

function findScatterPoint(clientX, clientY) {
  const canvas = $("#depth-scatter");
  if (!canvas || !dscatterPts.length) return -1;
  const rect = canvas.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  let best = -1;
  let bestD2 = 100; // 10px radius
  for (let i = dscatterPts.length - 1; i >= 0; i--) {
    const p = dscatterPts[i];
    if (!p.on) continue;
    const dx = p.x - mx;
    const dy = p.y - my;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = p.idx;
    }
  }
  return best;
}

function wireDepthScatter() {
  const canvas = $("#depth-scatter");
  if (!canvas) return;
  canvas.addEventListener("pointermove", (e) => {
    const idx = findScatterPoint(e.clientX, e.clientY);
    canvas.classList.toggle("hovering", idx >= 0);
    if (idx !== dscatterHover) {
      dscatterHover = idx;
      renderDepthScatter();
    }
  });
  canvas.addEventListener("pointerleave", () => {
    canvas.classList.remove("hovering");
    if (dscatterHover >= 0) {
      dscatterHover = -1;
      renderDepthScatter();
    }
  });
  canvas.addEventListener("click", (e) => {
    const idx = findScatterPoint(e.clientX, e.clientY);
    if (idx < 0) return;
    stopPlay();
    selectEvent(idx);
  });
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    dscatterResizeObs?.disconnect();
    dscatterResizeObs = new ResizeObserver(() => renderDepthScatter());
    dscatterResizeObs.observe(canvas.parentElement);
  }
}

function fmtSlabOffset(diff) {
  const r = Math.round(diff);
  if (r === 0) return t("sprofile.atSlab");
  return (r > 0 ? "+" : "−") + Math.abs(r) + " km";
}

function sprofileBinRange(b) {
  const lo = SPROFILE_MIN_OFF + b * SPROFILE_BIN_STEP;
  const hi = lo + SPROFILE_BIN_STEP;
  const fmt = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v);
  if (b === 0) return `≤ ${fmt(hi)} km`;
  if (b === SPROFILE_BINS - 1) return `≥ ${fmt(lo)} km`;
  return `${fmt(lo)}–${fmt(hi)} km`;
}

function refreshSlabProfileReadout() {
  const out = $("#sprofile-readout");
  if (!out) return;
  if (sprofileMode === "profile" && sprofileHover >= 0 && data) {
    const pt = sprofilePts.find((p) => p.idx === sprofileHover);
    if (pt) {
      const hidden = pt.on ? "" : t("sprofile.hidden");
      out.textContent = t("sprofile.point", {
        mag: pt.mag.toFixed(1),
        depth: pt.depth.toFixed(0),
        slab: pt.slab.toFixed(0),
        diff: fmtSlabOffset(pt.diff),
      }) + hidden;
      out.classList.add("active");
      return;
    }
  }
  if (sprofileMode === "offset" && sprofileBinHover >= 0 && sprofileBinHover < SPROFILE_BINS) {
    const c = sprofileStats.bins[sprofileBinHover] || 0;
    const pct = sprofileStats.n > 0 ? (c / sprofileStats.n * 100).toFixed(1) : "0.0";
    out.textContent = t(c === 1 ? "sprofile.binOne" : "sprofile.binMany", {
      range: sprofileBinRange(sprofileBinHover),
      n: fmtInt(c),
      pct,
    });
    out.classList.add("active");
    return;
  }
  if (sprofileStats.n === 0) {
    out.textContent = t("sprofile.empty");
    out.classList.remove("active");
    return;
  }
  const pct = Math.round(sprofileStats.near / sprofileStats.n * 100);
  if (sprofileMode === "offset") {
    out.textContent = t("sprofile.summaryOffset", {
      pct,
      above: fmtInt(sprofileStats.above),
      below: fmtInt(sprofileStats.below),
    });
  } else {
    out.textContent = t("sprofile.summary", {
      pct,
      near: fmtInt(sprofileStats.near),
      n: fmtInt(sprofileStats.n),
    });
  }
  out.classList.remove("active");
}

function renderSlabProfile() {
  const canvas = $("#slab-profile");
  if (!canvas || !data || !scene) return;
  const wrap = canvas.parentElement;
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  if (w < 10 || h < 10) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const hist = !!scene.state.history;
  const ds = hist ? data.history : data;
  const f = scene.state;
  const pts = [];
  const bins = new Array(SPROFILE_BINS).fill(0);
  let activeN = 0, near = 0, above = 0, below = 0, rawMax = 0;

  for (let i = 0; i < ds.n; i++) {
    if (!isVisibleWithoutClass(ds, i, f)) continue;
    const depth = ds.depth[i];
    const sd = data.slabDepthAt ? data.slabDepthAt(ds.lon[i], ds.lat[i]) : null;
    if (sd == null) continue;
    const mag = ds.mag[i];
    const cls = depthClass(depth);
    const on = !!f.classOn[cls];
    const diff = depth - sd;
    pts.push({ idx: i, mag, depth, slab: sd, diff, cls, on });
    if (on) {
      activeN++;
      if (Math.abs(diff) <= 20) near++;
      else if (diff < 0) above++;
      else below++;
      const bi = Math.max(0, Math.min(SPROFILE_BINS - 1, Math.floor((diff - SPROFILE_MIN_OFF) / SPROFILE_BIN_STEP)));
      bins[bi]++;
      rawMax = Math.max(rawMax, depth, sd);
    }
  }
  sprofileStats = { n: activeN, near, above, below, bins };

  const padL = 26, padR = 10, padT = 10, padB = 19;
  const plotW = Math.max(10, w - padL - padR);
  const plotH = Math.max(10, h - padT - padB);
  ctx.font = "9.5px Inter, ui-sans-serif, system-ui, sans-serif";

  if (sprofileMode === "offset") {
    sprofilePts = [];
    const maxB = Math.max(1, ...bins);
    const bw = plotW / SPROFILE_BINS;
    const xOfOff = (off) => padL + ((off - SPROFILE_MIN_OFF) / (SPROFILE_MAX_OFF - SPROFILE_MIN_OFF)) * plotW;

    // Shaded ±20 km coupling band
    const bx0 = xOfOff(-20), bx1 = xOfOff(20);
    ctx.fillStyle = "rgba(255, 208, 122, 0.09)";
    ctx.fillRect(bx0, padT, bx1 - bx0, plotH);

    // Subtle horizontal gridlines
    ctx.strokeStyle = "#ffffff10";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH + 0.5);
    ctx.lineTo(w - padR, padT + plotH + 0.5);
    ctx.moveTo(padL, padT + Math.round(plotH * 0.5) + 0.5);
    ctx.lineTo(w - padR, padT + Math.round(plotH * 0.5) + 0.5);
    ctx.stroke();

    // Bars
    for (let b = 0; b < SPROFILE_BINS; b++) {
      const c = bins[b];
      const lo = SPROFILE_MIN_OFF + b * SPROFILE_BIN_STEP;
      const inBand = lo >= -20 && lo < 20;
      const hov = b === sprofileBinHover;
      const x = padL + b * bw + 1;
      const barW = Math.max(1.5, bw - 2);
      if (hov) {
        ctx.fillStyle = "#ffffff12";
        ctx.fillRect(padL + b * bw, padT, bw, plotH);
      }
      if (c > 0) {
        const bh = Math.max(2, (c / maxB) * (plotH - 4));
        const y = padT + plotH - bh;
        ctx.fillStyle = inBand
          ? (hov ? "#ffe0a3" : "#ec8734")
          : lo < 0
            ? (hov ? "#a6d8e6" : "#6ea8bd")
            : (hov ? "#df9e7d" : "#a86b4e");
        ctx.fillRect(x, y, barW, bh);
      }
    }

    // Center line at 0 km (Slab2 interface)
    const cx = Math.round(xOfOff(0)) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = "#ffd07a";
    ctx.lineWidth = 1.3;
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + plotH);
    ctx.stroke();

    // Side hints
    ctx.textBaseline = "top";
    ctx.fillStyle = "#8d9ba2";
    ctx.textAlign = "left";
    ctx.fillText("← " + t("sprofile.offsetNeg"), padL + 2, padT + 1);
    ctx.textAlign = "right";
    ctx.fillText(t("sprofile.offsetPos") + " →", w - padR - 2, padT + 1);

    // X-axis ticks
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of [-80, -40, -20, 0, 20, 40, 80]) {
      const tx = xOfOff(v);
      ctx.fillStyle = v === 0 ? "#ffd07a" : "#8d9ba2";
      const lbl = v === 0 ? "0" : (v > 0 ? "+" : "−") + Math.abs(v);
      ctx.fillText(lbl, tx, padT + plotH + 4);
    }

    refreshSlabProfileReadout();
    return;
  }

  // Profile mode: X = Slab2 depth, Y = Focal depth (downward)
  const axisMax = Math.max(100, Math.min(400, Math.ceil(((rawMax || 200) + 15) / 50) * 50));
  const tickStep = axisMax <= 150 ? 50 : 100;
  const xOf = (s) => padL + (Math.min(axisMax, Math.max(0, s)) / axisMax) * plotW;
  const yOf = (d) => padT + (Math.min(axisMax, Math.max(0, d)) / axisMax) * plotH;

  // Gridlines
  ctx.lineWidth = 1;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (let v = 0; v <= axisMax; v += tickStep) {
    const y = Math.round(yOf(v)) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = v === axisMax ? "#ffffff26" : "#ffffff10";
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = "#8d9ba2";
    ctx.fillText(String(v), padL - 4, v === 0 ? y + 2 : v === axisMax ? y - 2 : y);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let v = 0; v <= axisMax; v += tickStep) {
    const x = Math.round(xOf(v)) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = "#ffffff10";
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = "#8d9ba2";
    ctx.fillText(v === axisMax ? `${v} km` : String(v), v === axisMax ? Math.min(w - 18, x) : x, padT + plotH + 4);
  }

  // Shaded ±20 km slab coupling band clipped to plot area
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(-20));
  ctx.lineTo(xOf(axisMax), yOf(axisMax - 20));
  ctx.lineTo(xOf(axisMax), yOf(axisMax + 20));
  ctx.lineTo(xOf(0), yOf(20));
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 208, 122, 0.11)";
  ctx.fill();

  // ±40 km dashed reference lines
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = "#ffffff24";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(xOf(40), yOf(0));
  ctx.lineTo(xOf(axisMax), yOf(axisMax - 40));
  ctx.moveTo(xOf(0), yOf(40));
  ctx.lineTo(xOf(axisMax - 40), yOf(axisMax));
  ctx.stroke();
  ctx.setLineDash([]);

  // Slab2 interface line (y = x)
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(0));
  ctx.lineTo(xOf(axisMax), yOf(axisMax));
  ctx.strokeStyle = "#ffd07acc";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Subtle zone labels
  ctx.fillStyle = "#8d9ba2aa";
  ctx.font = "9px Inter, ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(t("sprofile.aboveLabel"), w - padR - 2, padT + 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(t("sprofile.belowLabel"), padL + 3, padT + plotH - 2);

  // Project points and draw
  const selIdx = hist ? selected : (selected === data.n && scene.state.sep19 ? -1 : selected);
  const offPts = [], onPts = [];
  let selPt = null, hovPt = null;
  for (const p of pts) {
    p.x = xOf(p.slab);
    p.y = yOf(p.depth);
    p.r = 1.4 + Math.max(0, p.mag - 4.5) * 0.72;
    if (p.on) onPts.push(p); else offPts.push(p);
    if (p.idx === selIdx) selPt = p;
    if (p.idx === sprofileHover) hovPt = p;
  }
  sprofilePts = pts;
  if (!selPt && !hist && scene.state.sep19 && selected === data.n) {
    const mi = data.history.featured.mainshock;
    const sd = data.slabDepthAt?.(data.history.lon[mi], data.history.lat[mi]);
    if (sd != null) {
      const mag = data.history.mag[mi], depth = data.history.depth[mi];
      selPt = { x: xOf(sd), y: yOf(depth), r: 1.4 + Math.max(0, mag - 4.5) * 0.72 };
    }
  }

  for (const p of offPts) {
    ctx.fillStyle = depthHex[p.cls + 1] || depthHex[2];
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of onPts) {
    ctx.fillStyle = depthHex[p.cls + 1] || depthHex[2];
    ctx.globalAlpha = p.mag >= 6 ? 0.92 : 0.44;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (selPt) {
    ctx.beginPath();
    ctx.arc(selPt.x, selPt.y, selPt.r + 3, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffd07a";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(selPt.x, selPt.y, selPt.r + 0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
  }
  if (hovPt) {
    ctx.beginPath();
    ctx.arc(hovPt.x, hovPt.y, hovPt.r + 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  refreshSlabProfileReadout();
}

function findSlabProfilePoint(clientX, clientY) {
  const canvas = $("#slab-profile");
  if (!canvas || !sprofilePts.length) return -1;
  const rect = canvas.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  let best = -1, bestD2 = 100;
  for (let i = sprofilePts.length - 1; i >= 0; i--) {
    const p = sprofilePts[i];
    if (!p.on) continue;
    const d2 = (p.x - mx) ** 2 + (p.y - my) ** 2;
    if (d2 < bestD2) { bestD2 = d2; best = p.idx; }
  }
  return best;
}

function findSlabProfileBin(clientX) {
  const canvas = $("#slab-profile");
  if (!canvas) return -1;
  const rect = canvas.getBoundingClientRect();
  const mx = clientX - rect.left;
  const padL = 26, padR = 10;
  const plotW = Math.max(10, rect.width - padL - padR);
  if (mx < padL || mx > padL + plotW) return -1;
  return Math.max(0, Math.min(SPROFILE_BINS - 1, Math.floor(((mx - padL) / plotW) * SPROFILE_BINS)));
}

function wireSlabProfile() {
  const canvas = $("#slab-profile");
  if (!canvas) return;
  canvas.addEventListener("pointermove", (e) => {
    if (sprofileMode === "offset") {
      const b = findSlabProfileBin(e.clientX);
      canvas.classList.remove("hovering");
      if (b !== sprofileBinHover || sprofileHover >= 0) {
        sprofileHover = -1;
        sprofileBinHover = b;
        renderSlabProfile();
      }
      return;
    }
    const idx = findSlabProfilePoint(e.clientX, e.clientY);
    canvas.classList.toggle("hovering", idx >= 0);
    if (idx !== sprofileHover || sprofileBinHover >= 0) {
      sprofileBinHover = -1;
      sprofileHover = idx;
      renderSlabProfile();
    }
  });
  canvas.addEventListener("pointerleave", () => {
    canvas.classList.remove("hovering");
    if (sprofileHover >= 0 || sprofileBinHover >= 0) {
      sprofileHover = -1;
      sprofileBinHover = -1;
      renderSlabProfile();
    }
  });
  canvas.addEventListener("click", (e) => {
    if (sprofileMode !== "profile") return;
    const idx = findSlabProfilePoint(e.clientX, e.clientY);
    if (idx < 0) return;
    stopPlay();
    selectEvent(idx);
  });
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    sprofileResizeObs?.disconnect();
    sprofileResizeObs = new ResizeObserver(() => renderSlabProfile());
    sprofileResizeObs.observe(canvas.parentElement);
  }
}

function buildEruptionMarks() {
  const box = $("#erupt-marks");
  if (!box || !span || !scene) return;
  const list = data.eruptions?.list || [];
  if (scene.state.history || !list.length) { box.replaceChildren(); return; }
  const marks = [];
  for (const e of list) {
    if (e.to < span.t0 || e.from > span.t1) continue;
    const v = data.volcanoes[e.v];
    if (!v) continue;
    const a = Math.max(e.from, span.t0), b = Math.min(e.to, span.t1);
    const pct = (a - span.t0) / (span.t1 - span.t0) * 100;
    const w = Math.max(0.35, (b - a) / (span.t1 - span.t0) * 100);
    const btn = el("button", { type: "button" });
    btn.className = "erupt-mark" + (e.ongoing ? " ongoing" : "");
    btn.style.left = pct.toFixed(3) + "%";
    btn.style.width = w.toFixed(3) + "%";
    btn.title = t("eruption.title", { volcano: prettyVolcanoName(v.name), text: eruptionText(e) });
    btn.setAttribute("aria-label", btn.title);
    btn.addEventListener("click", (ev) => { ev.stopPropagation(); selectVolcano(e.v); });
    marks.push(btn);
  }
  box.replaceChildren(...marks);
}

function buildTicks() {
  const box = $("#ticks");
  box.replaceChildren(...span.ticks.map(([time, label]) => {
    const s = el("span", { textContent: typeof label === "function" ? label() : label });
    const pct = Math.max(0, Math.min(1, (time - span.t0) / (span.t1 - span.t0))) * 100;
    s.style.left = `clamp(20px, ${pct}%, calc(100% - 20px))`;
    return s;
  }));
}

function buildBigMarks() {
  const box = $("#big");
  if (!box || !span || !scene) return;
  const f = scene.state;
  const ds = f.history ? data.history : data;
  const marks = [];
  const window = { t0: span.t0, t1: span.t1 };
  for (let i = 0; i < ds.n; i++) {
    if (ds.mag[i] < 7 || !isVisible(ds, i, f, window)) continue;
    const t = ds.time[i];
    const pct = (t - span.t0) / (span.t1 - span.t0) * 100;
    if (pct < 0 || pct > 100) continue;
    const b = el("button", { type: "button" });
    const sz = Math.round(9 + (ds.mag[i] - 7) * 4.5);
    b.style.cssText = `left:${pct.toFixed(2)}%;width:${sz}px;height:${sz}px`;
    b.title = "M " + ds.mag[i].toFixed(1) + " · " + fmtDate(ds.time[i]) + " · " + (ds.places[i] || "");
    b.setAttribute("aria-label", b.title);
    b.addEventListener("click", () => { stopPlay(); selectEvent(i); });
    marks.push(b);
  }
  box.replaceChildren(...marks);
}

function timeText(now) {
  if (span.key === "all") return k >= span.steps ? "2000 – 2025" : t("timeline.until", { date: fmtMonthYear(now) });
  if (span.key === "2025") return fmtDate(k >= span.steps ? span.t1 - 43200 : now);
  if (span.key === "sep1985") return k >= span.steps ? t("timeline.sep1985End") : fmtDateTime(now);
  return fmtDateTime(k >= span.steps ? span.t1 - 60 : now);
}

function syncSpanButtons() {
  const hist = !!(scene && scene.state.history);
  all("[data-span]").forEach((b) => {
    b.disabled = b.dataset.span === "sep1985" ? !hist : hist;
  });
}

function pulseWindowForSpan(key) {
  if (key === "all") return 150 * 86400;
  if (key === "2025") return 12 * 86400;
  return 2.5 * 86400;
}

function applyTime() {
  const now = span.at(k);
  const t1 = k >= span.steps ? span.t1 : Math.max(now, span.t0);
  scene.setTime(span.t0, t1);
  const reduced = matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pulseOn = !reduced && k < span.steps && k > 0;
  scene.setPulse(pulseOn, pulseWindowForSpan(span.key));
  setText($("#time-label"), timeText(now));
  updateHistProgress();
  updateStats();
}

function stopPlay() {
  if (!playing) return;
  cancelAnimationFrame(playing.raf);
  playing = null;
  press($("#play"), false);
  $("#play").textContent = t("play.play");
  if (span && k >= span.steps) scene?.setPulse(false);
}

function tickPlay(now) {
  if (!playing) return;
  const f = (now - playing.start) / 1000 / span.seconds;
  k = Math.min(span.steps, playing.from + f * span.steps);
  $("#time").value = Math.round(k);
  applyTime();
  if (k >= span.steps) {
    k = span.steps; $("#time").value = span.steps; applyTime(); stopPlay();
    return;
  }
  playing.raf = requestAnimationFrame(tickPlay);
}

function startPlay() {
  if (playing) return;
  stopDepthSweep();
  if (k >= span.steps) { k = 0; $("#time").value = 0; applyTime(); }
  playing = { from: k, start: performance.now(), raf: 0 };
  press($("#play"), true);
  $("#play").textContent = t("play.pause");
  playing.raf = requestAnimationFrame(tickPlay);
}

function setSpan(key, where = "end") {
  stopPlay();
  span = spans[key];
  span.key = key;
  all("[data-span]").forEach((b) => press(b, b.dataset.span === key));
  syncSpanButtons();
  $("#time").max = span.steps;
  buildHistogram();
  buildTicks();
  buildBigMarks();
  buildEruptionMarks();
  k = where === "start" ? 0 : span.steps;
  $("#time").value = k;
  applyTime();
}

// ------------------------------------------------------------------ ruptura finita
function patchCount(m) {
  return m.patchCount ?? m.patches?.length ?? 0;
}
function currentRupture() {
  return ruptureModel || data.rupture;
}
function ruptureLabel(m) {
  const year = new Date(m.time).getUTCFullYear();
  const place = (m.place || m.title || "")
    .replace(/^M\s+[\d.]+\s*-\s*/, "")
    .replace(/^(19|20)\d{2}\s+/, "")
    .replace(/ Earthquake$/i, "")
    .replace(/,\s*(Mexico|Guatemala|El Salvador|Honduras)$/i, "")
    .trim();
  return t("rupture.label", { year, mag: m.mag.toFixed(1), place, n: patchCount(m) });
}
function populateRuptureList() {
  const sel = $("#rupture-model");
  if (!sel) return;
  const models = data.ruptures?.models || [];
  sel.replaceChildren(...models.map((m) => el("option", { value: m.id, textContent: ruptureLabel(m) })));
  sel.value = currentRupture()?.id || "";
}
function ruptureIdleText() {
  const m = currentRupture();
  if (!m) return "";
  return t("rupture.idle", { n: patchCount(m), s: Math.round(m.duration), v: m.maxSlip.toFixed(1) });
}
function syncRuptureUI() {
  const m = currentRupture();
  const sel = $("#rupture-model");
  if (sel && m) sel.value = m.id;
  const cb = $('[data-layer="rupture"]');
  if (cb && scene) cb.checked = !!scene.state.layers.rupture;
}
function stopRupture() {
  if (!rupturePlaying) return;
  cancelAnimationFrame(rupturePlaying.raf);
  rupturePlaying = null;
  press($("#rupture-play"), false);
  $("#rupture-play").textContent = t("rupture.animate");
}
async function selectRuptureModel(id, { focus = true, fly = true } = {}) {
  const meta = (data.ruptures?.models || []).find((x) => x.id === id) || data.rupture;
  if (!meta) return;
  const token = ++ruptureLoadToken;
  stopRupture();
  let m = meta;
  if (data.ruptures?.loadModel) {
    try {
      m = await data.ruptures.loadModel(meta.id);
    } catch (err) {
      console.error(err);
      syncRuptureUI();
      return;
    }
  }
  if (token !== ruptureLoadToken) return;
  ruptureModel = m;
  scene.setRuptureModel(m);
  scene.setRuptureTime(m.duration + 2);
  scene.setLayers({ rupture: true });
  syncLayers();
  syncRuptureUI();
  if (focus) {
    scene.setView("rupture", { fly });
    markView("rupture");
  }
  $("#rupture-out").textContent = ruptureIdleText();
}
function startRupture() {
  const model = currentRupture();
  if (!model) return;
  stopRupture();
  scene.setLayers({ rupture: true });
  syncLayers();
  syncRuptureUI();
  const dur = model.duration, end = dur + 1.2;
  const realSec = Math.max(4, Math.min(9, dur * 0.1));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    scene.setRuptureTime(end);
    $("#rupture-out").textContent = t("rupture.complete", { s: Math.round(dur) });
    return;
  }
  scene.setRuptureTime(0);
  press($("#rupture-play"), true);
  $("#rupture-play").textContent = t("rupture.replay");
  $("#rupture-out").textContent = t("rupture.t0", { s: Math.round(dur) });
  const t0 = performance.now();
  const step = (now) => {
    if (!rupturePlaying) return;
    const tx = Math.min(end, (now - t0) / 1000 * end / realSec);
    scene.setRuptureTime(tx);
    $("#rupture-out").textContent = tx >= end
      ? t("rupture.complete", { s: Math.round(dur) })
      : t("rupture.t", { t: Math.round(tx), s: Math.round(dur) });
    if (tx >= end) { stopRupture(); return; }
    rupturePlaying.raf = requestAnimationFrame(step);
  };
  rupturePlaying = { raf: 0 };
  rupturePlaying.raf = requestAnimationFrame(step);
}

// ------------------------------------------------------------------ tooltip al pasar el cursor
function placeTip(tip, clientX, clientY) {
  const sr = $("#stage").getBoundingClientRect();
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = clientX - sr.left + 14, top = clientY - sr.top + 14;
  if (left + w > sr.width - 6) left = clientX - sr.left - w - 14;
  if (top + h > sr.height - 6) top = clientY - sr.top - h - 14;
  tip.style.left = Math.max(6, Math.min(left, sr.width - w - 6)) + "px";
  tip.style.top = Math.max(6, Math.min(top, sr.height - h - 6)) + "px";
}
function hideTip() {
  const tip = $("#tip");
  if (tip) tip.hidden = true;
}
function showTip(i, clientX, clientY) {
  const tip = $("#tip");
  const overlay = i === data.n && scene.state.sep19;
  const hist = overlay || !!scene.state.history;
  const idx = overlay ? data.history.featured.mainshock : i;
  const ds = hist ? data.history : data;
  const mt = ds.magTypes?.[idx];
  tip.replaceChildren(
    el("strong", { textContent: ds.places[idx] || t("tip.quake") }),
    el("span", { textContent: "M " + ds.mag[idx].toFixed(1) + (mt ? " · " + mt : "") + " · " + ds.depth[idx].toFixed(1) + " km" }),
    el("span", { textContent: fmtDateTime(ds.time[idx]) }),
    el("em", { textContent: t("tip.click") }),
  );
  tip.hidden = false;
  placeTip(tip, clientX, clientY);
}

// ------------------------------------------------------------------ volcanes
function lastEruptionText(y) {
  if (y == null) return t("volcano.noDate");
  return y <= 0 ? t("volcano.bc", { y: Math.abs(y) }) : String(y);
}
function eruptionYears(e) {
  const y0 = parseInt(e.start, 10);
  const y1 = toDate(e.to).getUTCFullYear();
  return e.ongoing ? y0 + "–" + t("volcano.ongoing") : (y0 === y1 ? String(y0) : y0 + "–" + y1);
}
function eruptionText(e) {
  return eruptionYears(e) + (e.vei != null ? t("eruption.vei", { vei: e.vei }) : "");
}
function volcanoActiveAt(i, time) {
  return (data.eruptions?.byVolcano?.[i] || []).some((e) => e.from <= time && time <= e.to);
}
function showVolcanoTip(i, clientX, clientY) {
  const tip = $("#tip");
  const v = data.volcanoes[i];
  const kids = [
    el("strong", { textContent: prettyVolcanoName(v.name) }),
    el("span", { textContent: (v.country || "") + (v.elev != null ? " · " + fmtInt(v.elev) + " m" : "") }),
    el("span", { textContent: t("volcano.lastPrefix") + lastEruptionText(v.last) }),
  ];
  if (scene && volcanoActiveAt(i, scene.state.t1)) {
    kids.push(el("span", { textContent: t("volcano.active") }));
  }
  kids.push(el("em", { textContent: t("tip.click") }));
  tip.replaceChildren(...kids);
  tip.hidden = false;
  placeTip(tip, clientX, clientY);
}
function populateVolcanoList() {
  const sel = $("#volcanolist");
  if (!sel) return;
  const vs = data.volcanoes.map((v, i) => ({ ...v, i, label: prettyVolcanoName(v.name) }));
  const isRecent = (v) => v.last != null && v.last >= 2000;
  const mk = (v) => el("option", { value: String(v.i), textContent: v.label });
  const recent = vs.filter(isRecent).sort((a, b) => a.label.localeCompare(b.label, getLang()));
  const others = vs.filter((v) => !isRecent(v)).sort((a, b) => a.label.localeCompare(b.label, getLang()));
  const placeholder = sel.querySelector('option[value=""]');
  const groups = [];
  if (recent.length) groups.push(el("optgroup", { label: t("volcano.groupRecent") }, ...recent.map(mk)));
  groups.push(el("optgroup", { label: t("volcano.groupOthers") }, ...others.map(mk)));
  sel.replaceChildren(...(placeholder ? [placeholder] : []), ...groups);
  sel.value = volcanoSel >= 0 ? String(volcanoSel) : "";
  const em = data.meta.eruptions;
  const hotN = em?.hotIdx ? em.hotIdx.length : vs.filter((v) => v.last != null && v.last >= 2024).length;
  const warmN = em?.warmIdx ? em.warmIdx.length : vs.filter((v) => v.last != null && v.last >= 2000 && v.last < 2024).length;
  if ($("#vstate-hot")) {
    $("#vstate-hot").textContent = hotN;
    $("#vstate-warm").textContent = warmN;
    $("#vstate-other").textContent = vs.length - hotN - warmN;
  }
}
function selectVolcano(i) {
  const idx = i == null ? -1 : i;
  volcanoSel = idx;
  scene.setSelectedVolcano(idx);
  const vc = $("#vcard");
  const list = $("#volcanolist");
  if (idx < 0) {
    vc.hidden = true;
    cardBack(false);
    if (list) list.value = "";
    return;
  }
  // cerrar la ficha de sismo si estaba abierta
  if (selected >= 0) {
    selected = -1;
    scene.setSelected(-1);
    scene.setShake(-1);
    $("#card").hidden = true;
    updateShakeUI();
    renderDepthScatter();
    renderSlabProfile();
  }
  hideTip();
  const v = data.volcanoes[idx];
  $("#vcard-title").textContent = prettyVolcanoName(v.name);
  $("#vcard-country").textContent = v.country || "—";
  $("#vcard-elev").textContent = v.elev != null ? fmtInt(v.elev) + " m" : "—";
  $("#vcard-last").textContent = lastEruptionText(v.last);
  $("#vcard-type").textContent = v.type ? t("volcano.type", { type: v.type }) : "";
  const erEl = $("#vcard-eruptions");
  if (erEl) {
    const erups = data.eruptions?.byVolcano?.[idx] || [];
    erEl.hidden = !erups.length;
    if (erups.length) erEl.textContent = t("volcano.eruptions", { list: erups.map(eruptionText).join(" · ") });
  }
  $("#vcard-link").href = "https://volcano.si.edu/volcano.cfm?vn=" + (v.num ?? "");
  if (list) list.value = String(idx);
  vc.hidden = false;
  cardBack(true);
}

// ------------------------------------------------------------------ selección
function fmtPop(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + " M";
  if (n >= 1e3) return Math.round(n / 1e3) + " " + (getLang() === "en" ? "K" : "mil");
  return fmtInt(Math.round(n));
}
function fillPager(box, pg) {
  if (!pg) { box.hidden = true; box.replaceChildren(); return; }
  const b = pg.mmi || [];
  const bands = [
    ["III–IV", (b[2] || 0) + (b[3] || 0), "MMI III–IV"],
    ["V–VI", (b[4] || 0) + (b[5] || 0), "MMI V–VI"],
    ["VII", b[6] || 0, "MMI VII"],
    ["VIII", b[7] || 0, "MMI VIII"],
    ["IX+", (b[8] || 0) + (b[9] || 0), getLang() === "en" ? "MMI IX or more" : "MMI IX o más"],
  ];
  const maxV = Math.max(1, ...bands.map(([, v]) => v));
  const head = el("div", { className: "pager-head" });
  head.append(el("b", { textContent: t("pager.head") }));
  const alertLevels = new Set(["green", "yellow", "orange", "red"]);
  if (pg.alert && alertLevels.has(pg.alert)) {
    head.append(el("span", { className: "pager-alert " + pg.alert, textContent: t("pager.alert." + pg.alert) }));
  }
  if (pg.maxMmi != null) head.append(el("span", { textContent: t("pager.maxMmi", { v: pg.maxMmi.toFixed(1) }) }));
  const kids = [head];
  for (const [label, v, title] of bands) {
    if (v <= 0) continue;
    const row = el("div", { className: "pager-row" });
    row.title = t("pager.rowTitle", { band: title, n: fmtInt(Math.round(v)) });
    const bar = el("span", { className: "pager-bar" });
    const fill = el("i");
    fill.style.width = (Math.sqrt(v / maxV) * 100).toFixed(1) + "%";
    bar.append(fill);
    row.append(el("span", { textContent: label }), bar, el("b", { textContent: fmtPop(v) }));
    kids.push(row);
  }
  if (pg.src === "xml") {
    kids.push(el("p", { className: "pager-note", textContent: t("pager.note") }));
  }
  box.replaceChildren(...kids);
  box.hidden = false;
}
function selectEvent(i) {
  if (volcanoSel >= 0 || !$("#vcard").hidden) {
    volcanoSel = -1;
    scene.setSelectedVolcano(-1);
    $("#vcard").hidden = true;
    const list = $("#volcanolist");
    if (list) list.value = "";
  }
  const overlay = i != null && i === data.n && scene.state.sep19;
  selected = i == null ? -1 : i;
  scene.setSelected(selected);
  const card = $("#card");
  if (selected < 0) { card.hidden = true; cardBack(false); scene.setShake(-1); updateShakeUI(); renderDepthScatter(); renderSlabProfile(); return; }
  const hist = overlay || !!scene.state.history;
  const idx = overlay ? data.history.featured.mainshock : selected;
  const ds = hist ? data.history : data;
  const shake = !hist ? data.shakemaps?.events?.[String(selected)] : null;
  scene.setShake(!hist ? selected : -1);
  if (shake && !data.shakemaps.grid) {
    const want = selected;
    data.shakemaps.load().then(() => {
      if (selected === want && !scene.state.history) scene.setShake(want);
    }).catch((err) => console.error(err));
  }
  const mt = ds.magTypes?.[idx];
  $("#card-title").textContent = ds.places[idx] || t("tip.quake");
  $("#card-mag").textContent = "M " + ds.mag[idx].toFixed(1) + (mt ? " · " + mt : "");
  $("#card-depth").textContent = ds.depth[idx].toFixed(1) + " km";
  $("#card-date").textContent = fmtDateTime(ds.time[idx]);
  $("#card-link").href = "https://earthquake.usgs.gov/earthquakes/eventpage/" + ds.ids[idx];
  let mechType = null;
  if (hist) mechType = ds.mechTypes?.[idx] || null;
  else {
    const mech = data.mechByEvent?.get(idx);
    if (mech) mechType = mech.type;
  }
  const mechEl = $("#card-mech");
  if (mechEl) {
    const names = { inversa: t("mech.inversa"), normal: t("mech.normal"), transcurrente: t("mech.transcurrente") };
    mechEl.hidden = !mechType;
    if (mechType) {
      mechEl.textContent = t("card.mechPrefix") + (names[mechType] || mechType)
        + (hist ? t("card.mechSuffixHist") : t("card.mechSuffixTensor"));
    }
  }
  // profundidad relativa al techo de la losa Slab2 (redondeada a 5 km)
  const slabEl = $("#card-slab");
  if (slabEl) {
    const sd = data.slabDepthAt ? data.slabDepthAt(ds.lon[idx], ds.lat[idx]) : null;
    if (sd != null) {
      const rel = Math.round((ds.depth[idx] - sd) / 5) * 5;
      slabEl.hidden = false;
      slabEl.textContent = rel === 0
        ? t("card.slabLevel")
        : t(rel > 0 ? "card.slabBelow" : "card.slabAbove", { n: Math.abs(rel) });
    } else slabEl.hidden = true;
  }
  // sacudida máxima en tierra (ShakeMap)
  const shakeEl = $("#card-shake");
  if (shakeEl) {
    if (shake) {
      shakeEl.hidden = false;
      shakeEl.textContent = t("card.shake", { v: (shake.maxLand ?? shake.maxGrid).toFixed(1) });
    } else if (!hist && data.mag[idx] >= 6) {
      shakeEl.hidden = false;
      shakeEl.textContent = t("card.noShake");
    } else shakeEl.hidden = true;
  }
  updateShakeUI();
  // población expuesta por nivel de sacudida (PAGER)
  const pagerEl = $("#card-pager");
  if (pagerEl) fillPager(pagerEl, !hist ? data.pager?.[String(idx)] : null);
  // hora local de Ciudad de México
  const locEl = $("#card-local");
  if (locEl) {
    locEl.hidden = false;
    locEl.textContent = t("card.local", { d: fmtLocal[getLang()].format(toDate(ds.time[idx])).replace(".", "") });
  }
  // bola de playa impresa (esfera inferior) para M 6+ del catálogo
  const beach = $("#card-beach");
  const kcell = hist ? null : data.mechCell?.get(idx);
  if (beach) {
    if (kcell != null) {
      const cols = data.mechs.cols, rows = data.mechs.rows;
      const col = kcell % cols, row = Math.floor(kcell / cols);
      beach.hidden = false;
      beach.style.backgroundImage = 'url("data/mechs.png")';
      beach.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
      beach.style.backgroundPosition = `${(col / (cols - 1)) * 100}% ${(row / (rows - 1)) * 100}%`;
    } else beach.hidden = true;
  }
  // modelo de ruptura finita disponible para este sismo
  const rupBtn = $("#card-rupture");
  if (rupBtn) {
    const rm = !hist ? data.ruptures?.byEvent?.get(idx) : null;
    rupBtn.hidden = !rm;
    if (rm) rupBtn.textContent = t("card.rupture", { n: patchCount(rm), s: Math.round(rm.duration) });
  }
  const cmpRow = $("#card-compare-row");
  if (cmpRow) {
    cmpRow.hidden = hist;
    if (!hist) syncCardCompareButtons(selected);
  }
  card.hidden = false;
  cardBack(true);
  renderDepthScatter();
  renderSlabProfile();
  scheduleURLSync();
}

// ------------------------------------------------------------------ comparador A vs B
function mmiSwatchColor(v) {
  if (v >= 9.5) return "#ff40ff";
  if (v >= 8.5) return "#ff2a2a";
  if (v >= 7.5) return "#ff7a00";
  if (v >= 6.5) return "#ffc300";
  if (v >= 5.5) return "#ffff5c";
  if (v >= 4.5) return "#7af9c0";
  if (v >= 3.5) return "#8ee8ff";
  return "#bfccff";
}
function compareOptionLabel(i) {
  const yr = toDate(data.time[i]).getUTCFullYear();
  return `${yr} · M ${data.mag[i].toFixed(1)} · ${data.places[i] || t("tip.quake")}`;
}
function syncCompareBadge() {
  const badge = $("#cmp-nav-badge");
  if (!badge) return;
  const count = (cmpA >= 0 ? 1 : 0) + (cmpB >= 0 ? 1 : 0);
  badge.hidden = count === 0;
  if (count > 0) badge.textContent = String(count);
}
function syncCardCompareButtons(idx = selected) {
  const pinA = $("#card-pin-a"), pinB = $("#card-pin-b");
  if (!pinA || !pinB) return;
  const isA = idx >= 0 && !scene?.state.history && !(idx === data.n && scene?.state.sep19) && idx === cmpA;
  const isB = idx >= 0 && !scene?.state.history && !(idx === data.n && scene?.state.sep19) && idx === cmpB;
  press(pinA, isA);
  press(pinB, isB);
  pinA.textContent = t(isA ? "cmp.pinnedA" : "cmp.pinA");
  pinB.textContent = t(isB ? "cmp.pinnedB" : "cmp.pinB");
}
function populateCompareSelects() {
  const selA = $("#cmp-sel-a"), selB = $("#cmp-sel-b");
  if (!selA || !selB || !data) return;
  const m6 = [];
  for (let i = 0; i < data.n; i++) {
    if (data.mag[i] >= 6) m6.push(i);
  }
  m6.sort((a, b) => data.time[b] - data.time[a]);
  const extra = [];
  for (const x of [cmpA, cmpB]) {
    if (x >= 0 && x < data.n && data.mag[x] < 6 && !extra.includes(x)) extra.push(x);
  }
  const build = (sel, val) => {
    const kids = [el("option", { value: "", textContent: t("cmp.choose") })];
    if (extra.length) {
      kids.push(el("optgroup", { label: t("cmp.groupSelected") },
        ...extra.map((i) => el("option", { value: String(i), textContent: compareOptionLabel(i) }))));
    }
    kids.push(el("optgroup", { label: t("cmp.groupM6") },
      ...m6.map((i) => el("option", { value: String(i), textContent: compareOptionLabel(i) }))));
    sel.replaceChildren(...kids);
    sel.value = val >= 0 ? String(val) : "";
  };
  build(selA, cmpA);
  build(selB, cmpB);
}
function slabTextFor(i) {
  const sd = data.slabDepthAt ? data.slabDepthAt(data.lon[i], data.lat[i]) : null;
  if (sd == null) return t("cmp.noSlab");
  const rel = Math.round((data.depth[i] - sd) / 5) * 5;
  return rel === 0
    ? t("card.slabLevel")
    : t(rel > 0 ? "card.slabBelow" : "card.slabAbove", { n: Math.abs(rel) });
}
function shakeMaxFor(i) {
  const sh = data.shakemaps?.events?.[String(i)];
  if (!sh) return null;
  return sh.maxLand ?? sh.maxGrid ?? null;
}
function pagerTotals(pg) {
  if (!pg || !pg.mmi) return null;
  const b = pg.mmi;
  const bands = [
    ["III–IV", (b[2] || 0) + (b[3] || 0)],
    ["V–VI", (b[4] || 0) + (b[5] || 0)],
    ["VII", b[6] || 0],
    ["VIII", b[7] || 0],
    ["IX+", (b[8] || 0) + (b[9] || 0)],
  ];
  const total3 = bands.reduce((s, [, v]) => s + v, 0);
  const severe7 = (b[6] || 0) + (b[7] || 0) + (b[8] || 0) + (b[9] || 0);
  return { bands, total3, severe7 };
}
function jumpToCompareEvent(idx) {
  if (idx < 0 || idx >= data.n) return;
  closeCompare();
  stopPlay();
  if (scene.state.history) ctrl.history(false);
  if (scene.state.sep19) scene.setSep19(false);
  if (scene.state.cut.on) {
    scene.setCut({ on: false });
    syncCutUI();
  }
  activeRegionId = "all";
  activeRegion = null;
  scene.setRegion(null, { fly: false });
  syncRegionFilter();
  if (span.key !== "all") setSpan("all", "end");
  else if (k < span.steps) { k = span.steps; $("#time").value = k; applyTime(); }
  if (scene.state.minMag > data.mag[idx]) {
    const nextMin = data.mag[idx] >= 6 ? 6 : data.mag[idx] >= 5 ? 5 : 4.5;
    scene.setMinMag(nextMin);
    syncMinMag();
  }
  const c = depthClass(data.depth[idx]);
  if (!scene.state.classOn[c]) {
    const next = scene.state.classOn.map((v) => !!v);
    next[c] = true;
    scene.setClassOn(next);
  }
  if (scene.state.minDepth > data.depth[idx] || scene.state.maxDepth < data.depth[idx]) {
    scene.setDepthRange(0, 300);
    syncMaxDepth();
  }
  if (!mechAllowed(data.mech[idx], scene.state.mechOn)) scene.setMechOn([1, 1, 1]);
  syncMechFilter();
  buildHistogram();
  buildBigMarks();
  updateStats();
  scene.setView("map", { fly: false });
  markView("map");
  selectEvent(idx);
}
function buildCompareIdCard(idx, slot) {
  if (idx < 0) return el("div", { className: "cmp-id-card empty", textContent: t("cmp.emptySlot") });
  const card = el("div", { className: "cmp-id-card" });
  const top = el("div", { className: "cmp-id-top" });
  const kcell = data.mechCell?.get(idx);
  if (kcell != null) {
    const cols = data.mechs.cols, rows = data.mechs.rows;
    const col = kcell % cols, row = Math.floor(kcell / cols);
    const b = el("div", { className: "cmp-beach" });
    b.style.backgroundImage = 'url("data/mechs.png")';
    b.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
    b.style.backgroundPosition = `${(col / (cols - 1)) * 100}% ${(row / (rows - 1)) * 100}%`;
    top.append(b);
  }
  const names = { inversa: t("mech.inversa"), normal: t("mech.normal"), transcurrente: t("mech.transcurrente") };
  const mech = data.mechByEvent?.get(idx);
  const info = el("div", { className: "cmp-id-info" });
  info.append(
    el("h3", { textContent: data.places[idx] || t("tip.quake") }),
    el("div", { className: "cmp-id-meta", textContent: fmtDateTime(data.time[idx]) + (mech ? " · " + (names[mech.type] || mech.type) : "") }),
  );
  top.append(info);
  const links = el("div", { className: "cmp-id-links" });
  const viewBtn = el("button", { type: "button", textContent: t("cmp.viewMap") });
  viewBtn.addEventListener("click", () => jumpToCompareEvent(idx));
  const usgsA = el("a", { href: "https://earthquake.usgs.gov/earthquakes/eventpage/" + data.ids[idx], target: "_blank", rel: "noopener", textContent: t("cmp.usgs") });
  links.append(
    el("span", { className: "cmp-tag cmp-tag-" + slot, textContent: slot.toUpperCase() }),
    viewBtn,
    usgsA,
  );
  card.append(top, links);
  return card;
}
function renderCompare() {
  const body = $("#cmp-body");
  if (!body || !data) return;
  syncCompareBadge();
  syncCardCompareButtons();
  populateCompareSelects();
  if (cmpA < 0 && cmpB < 0) {
    body.replaceChildren(el("p", { className: "cmp-empty", textContent: t("cmp.emptyBoth") }));
    return;
  }
  const kids = [el("div", { className: "cmp-id-grid" }, buildCompareIdCard(cmpA, "a"), buildCompareIdCard(cmpB, "b"))];

  // Magnitud
  const magSec = el("div", { className: "cmp-section" });
  const magHead = el("div", { className: "cmp-sec-head" }, el("h4", { textContent: t("cmp.magHeading") }));
  if (cmpA >= 0 && cmpB >= 0) {
    const dm = data.mag[cmpA] - data.mag[cmpB];
    if (Math.abs(dm) < 0.05) {
      magHead.append(el("span", { className: "cmp-delta", textContent: t("cmp.sameMag") }));
    } else {
      const ratio = Math.pow(10, 1.5 * Math.abs(dm));
      const xStr = ratio >= 10 ? fmtInt(Math.round(ratio)) : ratio.toFixed(1);
      magHead.append(el("span", { className: "cmp-delta", textContent: t("cmp.energyRatio", { winner: dm > 0 ? "A" : "B", x: xStr }) }));
    }
  }
  const magPair = el("div", { className: "cmp-pair" });
  for (const [idx, slot] of [[cmpA, "a"], [cmpB, "b"]]) {
    const cell = el("div", { className: "cmp-val" });
    if (idx < 0) {
      cell.append(el("div", { className: "cmp-val-num na", textContent: "—" }));
    } else {
      const mt = data.magTypes?.[idx];
      cell.append(el("div", { className: "cmp-val-num", textContent: "M " + data.mag[idx].toFixed(1) }));
      if (mt) cell.append(el("div", { className: "cmp-val-sub muted", textContent: mt }));
      const pct = Math.max(4, Math.min(100, ((data.mag[idx] - 4.0) / 4.5) * 100));
      const track = el("div", { className: "cmp-bar-track" });
      const bar = el("i", { className: "cmp-bar-" + slot });
      bar.style.width = pct.toFixed(1) + "%";
      track.append(bar);
      cell.append(track);
    }
    magPair.append(cell);
  }
  magSec.append(magHead, magPair);
  kids.push(magSec);

  // Profundidad y relación con Slab2
  const depSec = el("div", { className: "cmp-section" });
  const depHead = el("div", { className: "cmp-sec-head" }, el("h4", { textContent: t("cmp.depthHeading") }));
  if (cmpA >= 0 && cmpB >= 0) {
    const dd = Math.abs(data.depth[cmpA] - data.depth[cmpB]);
    depHead.append(el("span", { className: "cmp-delta", textContent: t("cmp.depthDiff", { n: dd.toFixed(1) }) }));
  }
  const maxDep = Math.max(100, cmpA >= 0 ? data.depth[cmpA] : 0, cmpB >= 0 ? data.depth[cmpB] : 0);
  const depPair = el("div", { className: "cmp-pair" });
  for (const [idx, slot] of [[cmpA, "a"], [cmpB, "b"]]) {
    const cell = el("div", { className: "cmp-val" });
    if (idx < 0) {
      cell.append(el("div", { className: "cmp-val-num na", textContent: "—" }));
    } else {
      cell.append(
        el("div", { className: "cmp-val-num", textContent: data.depth[idx].toFixed(1) + " km" }),
        el("div", { className: "cmp-val-sub", textContent: slabTextFor(idx) }),
      );
      const track = el("div", { className: "cmp-bar-track" });
      const bar = el("i", { className: "cmp-bar-" + slot });
      bar.style.width = Math.max(4, Math.min(100, (data.depth[idx] / maxDep) * 100)).toFixed(1) + "%";
      track.append(bar);
      cell.append(track);
    }
    depPair.append(cell);
  }
  depSec.append(depHead, depPair);
  kids.push(depSec);

  // Sacudida máxima (ShakeMap)
  const shA = cmpA >= 0 ? shakeMaxFor(cmpA) : null;
  const shB = cmpB >= 0 ? shakeMaxFor(cmpB) : null;
  const shSec = el("div", { className: "cmp-section" });
  const shHead = el("div", { className: "cmp-sec-head" }, el("h4", { textContent: t("cmp.shakeHeading") }));
  if (shA != null && shB != null) {
    const ds = shA - shB;
    shHead.append(el("span", {
      className: "cmp-delta",
      textContent: Math.abs(ds) < 0.05 ? t("cmp.sameMmi") : t("cmp.mmiDiff", { winner: ds > 0 ? "A" : "B", v: Math.abs(ds).toFixed(1) }),
    }));
  }
  const shPair = el("div", { className: "cmp-pair" });
  for (const [val, idx, slot] of [[shA, cmpA, "a"], [shB, cmpB, "b"]]) {
    const cell = el("div", { className: "cmp-val" });
    if (idx < 0) {
      cell.append(el("div", { className: "cmp-val-num na", textContent: "—" }));
    } else if (val == null) {
      cell.append(el("div", { className: "cmp-val-num na", textContent: t("cmp.noShake") }));
    } else {
      const dot = el("i", { className: "cmp-mmi-dot" });
      dot.style.background = mmiSwatchColor(val);
      cell.append(el("div", { className: "cmp-val-num" }, dot, document.createTextNode("MMI " + val.toFixed(1))));
      const track = el("div", { className: "cmp-bar-track" });
      const bar = el("i", { className: "cmp-bar-" + slot });
      bar.style.width = Math.max(4, Math.min(100, (val / 10) * 100)).toFixed(1) + "%";
      track.append(bar);
      cell.append(track);
    }
    shPair.append(cell);
  }
  shSec.append(shHead, shPair);
  kids.push(shSec);

  // Población expuesta (PAGER)
  const pgA = cmpA >= 0 ? data.pager?.[String(cmpA)] : null;
  const pgB = cmpB >= 0 ? data.pager?.[String(cmpB)] : null;
  const ptA = pagerTotals(pgA), ptB = pagerTotals(pgB);
  const pgSec = el("div", { className: "cmp-section" });
  const pgHead = el("div", { className: "cmp-sec-head" }, el("h4", { textContent: t("cmp.pagerHeading") }));
  pgSec.append(pgHead);
  const pgPair = el("div", { className: "cmp-pair" });
  const alertLevels = new Set(["green", "yellow", "orange", "red"]);
  for (const [pg, pt, idx] of [[pgA, ptA, cmpA], [pgB, ptB, cmpB]]) {
    const cell = el("div", { className: "cmp-val" });
    if (idx < 0) {
      cell.append(el("div", { className: "cmp-val-num na", textContent: "—" }));
    } else if (!pg || !pt) {
      cell.append(el("div", { className: "cmp-val-num na", textContent: t("cmp.noPager") }));
    } else {
      const top = el("div", { className: "cmp-val-num" });
      if (pg.alert && alertLevels.has(pg.alert)) {
        top.append(el("span", { className: "pager-alert " + pg.alert, textContent: t("pager.alert." + pg.alert) }));
      }
      cell.append(
        top,
        el("div", { className: "cmp-val-sub", textContent: t("cmp.pagerTotal", { n: fmtPop(pt.total3) }) }),
        el("div", { className: "cmp-val-sub muted", textContent: t("cmp.pagerSevere", { n: fmtPop(pt.severe7) }) }),
      );
    }
    pgPair.append(cell);
  }
  pgSec.append(pgPair);
  if (ptA || ptB) {
    const bandLabels = ["III–IV", "V–VI", "VII", "VIII", "IX+"];
    const maxBand = Math.max(1,
      ...(ptA ? ptA.bands.map(([, v]) => v) : [0]),
      ...(ptB ? ptB.bands.map(([, v]) => v) : [0]));
    const bandBox = el("div", { className: "cmp-pager-bands" });
    for (let bi = 0; bi < bandLabels.length; bi++) {
      const va = ptA ? ptA.bands[bi][1] : 0;
      const vb = ptB ? ptB.bands[bi][1] : 0;
      if (va <= 0 && vb <= 0) continue;
      const mkCell = (v, slot, hasPg) => {
        const c = el("div", { className: "cmp-band-cell" });
        const tr = el("div", { className: "cmp-bar-track" });
        if (hasPg && v > 0) {
          const fill = el("i", { className: "cmp-bar-" + slot });
          fill.style.width = (Math.sqrt(v / maxBand) * 100).toFixed(1) + "%";
          tr.append(fill);
        }
        c.append(tr, el("b", { textContent: hasPg ? (v > 0 ? fmtPop(v) : "0") : "—" }));
        return c;
      };
      bandBox.append(el("div", { className: "cmp-band-row" },
        el("span", { className: "cmp-band-label", textContent: bandLabels[bi] }),
        mkCell(va, "a", !!ptA),
        mkCell(vb, "b", !!ptB),
      ));
    }
    if (bandBox.childElementCount) pgSec.append(bandBox);
    if ((pgA && pgA.src === "xml") || (pgB && pgB.src === "xml")) {
      pgSec.append(el("p", { className: "cmp-note", textContent: t("cmp.pagerNoteXml") }));
    }
  }
  kids.push(pgSec);

  body.replaceChildren(...kids);
}
function syncModalInert() {
  const app = $("#app");
  if (!app) return;
  const open = !$("#compare-modal")?.hidden || !$("#chart-modal")?.hidden || !$("#ios-install-modal")?.hidden;
  app.inert = open;
}
function trapModalTab(e, modal) {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  const items = [...modal.querySelectorAll(selector)].filter((n) => !n.hidden && n.getClientRects().length > 0);
  if (!items.length) { e.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1];
  const active = document.activeElement;
  if (!modal.contains(active)) { e.preventDefault(); first.focus(); return; }
  if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
}
function openCompare() {
  const modal = $("#compare-modal");
  if (!modal || !data) return;
  const wasOpen = !modal.hidden;
  if (!wasOpen) compareReturnFocus = document.activeElement;
  if (!cmpInitialized && cmpA < 0 && cmpB < 0) {
    const iA = data.ids.indexOf("us2000ahv0"); // 2017 M 8.2 Tehuantepec
    const iB = data.ids.indexOf("us2000ar20"); // 2017 M 7.1 Puebla / Matzaco
    if (iA >= 0) cmpA = iA;
    if (iB >= 0) cmpB = iB;
  }
  cmpInitialized = true;
  renderCompare();
  modal.hidden = false;
  compareBack(true);
  syncModalInert();
  $("#cmp-close")?.focus();
}
function closeCompare() {
  const modal = $("#compare-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  compareBack(false);
  syncModalInert();
  const target = compareReturnFocus;
  compareReturnFocus = null;
  if (target && typeof target.focus === "function") target.focus();
}

// ------------------------------------------------------------------ gráficas ampliadas
const CHART_META = {
  dhist: { elId: "chart-dhist", titleKey: "dhist.title", render: () => renderDepthHist() },
  dscatter: { elId: "chart-dscatter", titleKey: "dscatter.title", render: () => renderDepthScatter() },
  sprofile: { elId: "chart-sprofile", titleKey: "sprofile.title", render: () => renderSlabProfile() },
};
let activeChartModal = null;
let chartPlaceholder = null;
let chartReturnFocus = null;

function syncChartModalHeader() {
  if (!activeChartModal) return;
  const meta = CHART_META[activeChartModal];
  const titleEl = $("#chart-modal-title");
  if (titleEl && meta) titleEl.textContent = t(meta.titleKey);
  all("[data-chart-tab]").forEach((b) => press(b, b.dataset.chartTab === activeChartModal));
}

function restoreActiveChart() {
  if (!activeChartModal) return null;
  const prevKey = activeChartModal;
  const meta = CHART_META[prevKey];
  const node = meta ? $("#" + meta.elId) : null;
  if (node && chartPlaceholder && chartPlaceholder.parentNode) {
    chartPlaceholder.replaceWith(node);
  }
  chartPlaceholder = null;
  activeChartModal = null;
  return meta;
}

function openChartModal(kind, triggerEl = null) {
  const modal = $("#chart-modal");
  const body = $("#chart-modal-body");
  const meta = CHART_META[kind];
  if (!modal || !body || !meta) return;
  const wasOpen = !modal.hidden;
  if (!wasOpen) chartReturnFocus = triggerEl || document.activeElement;
  if (activeChartModal === kind && wasOpen) {
    syncChartModalHeader();
    meta.render();
    return;
  }
  if (activeChartModal) {
    const prev = restoreActiveChart();
    if (prev) prev.render();
  }
  const node = $("#" + meta.elId);
  if (!node || !node.parentNode) return;
  chartPlaceholder = el("div", { className: "chart-placeholder", hidden: true });
  node.parentNode.insertBefore(chartPlaceholder, node);
  body.append(node);
  activeChartModal = kind;
  syncChartModalHeader();
  modal.hidden = false;
  chartBack(true);
  syncModalInert();
  meta.render();
  requestAnimationFrame(() => { if (activeChartModal === kind) meta.render(); });
  if (!wasOpen) $("#chart-modal-close")?.focus();
}

function closeChartModal() {
  const modal = $("#chart-modal");
  if (!modal || modal.hidden) return;
  const prev = restoreActiveChart();
  modal.hidden = true;
  chartBack(false);
  syncModalInert();
  if (prev) {
    prev.render();
    requestAnimationFrame(() => prev.render());
  }
  if (chartReturnFocus && typeof chartReturnFocus.focus === "function") {
    chartReturnFocus.focus();
  }
  chartReturnFocus = null;
}

// ------------------------------------------------------------------ botón Atrás
// Atrás cierra lo que está abierto en lugar de salir de la página. Cada cosa abierta tiene un paso en el historial.
// Es la versión de este atlas de un archivo que propuse para México 3D: https://github.com/CoyStan/mexico-3d/pull/50
const backStack = []; // lo que está abierto, de abajo hacia arriba
let backSteps = 0, backPending = false;
let backTo = -1, backURL = ""; // a cuántos pasos vamos a quedar si estamos quitando alguno, y con qué dirección

function syncBackSteps() {
  backPending = false;
  if (backTo >= 0) return;
  for (; backSteps < backStack.length; backSteps++) {
    // El paso actual anota cuántas cosas quedan abiertas al volver a él. Volver no debe mover la página.
    history.scrollRestoration = "manual";
    history.replaceState({ open: backSteps }, "");
    history.pushState(null, "");
    history.scrollRestoration = "auto";
  }
  if (backSteps > backStack.length) {
    backURL = location.href;
    backTo = backStack.length;
    history.go(backTo - backSteps);
  }
}
window.addEventListener("popstate", ({ state }) => {
  history.scrollRestoration = "auto";
  // Se cerró con su botón: la dirección se queda como estaba. Mientras tanto se pudo abrir otra cosa.
  if (backTo >= 0) {
    history.replaceState(state, "", backURL);
    backSteps = backTo;
    backTo = -1;
    syncBackSteps();
    return;
  }
  while (backStack.length > (state?.open ?? backStack.length)) backStack.pop()();
  backSteps = backStack.length;
});
// Regresa una función que se llama con true al mostrar algo y con false al esconderlo. Repetirla no hace nada, y lo que
// cambia en un mismo instante se cuenta junto: pasar de una ficha a otra no agrega pasos.
function closeWithBack(close, { under = false } = {}) {
  // La dirección del paso anterior es la de antes de abrir: se pone al día con los filtros y el capítulo de ahora.
  const closeAndSync = () => { close(); syncURLNow(); };
  return (open) => {
    const place = backStack.indexOf(closeAndSync);
    if (open === (place >= 0)) return;
    if (!open) backStack.splice(place, 1);
    else if (under) backStack.unshift(closeAndSync);
    else backStack.push(closeAndSync);
    if (!backPending) queueMicrotask(syncBackSteps);
    backPending = true;
  };
}
// La ficha queda debajo de la gráfica ampliada aunque se abra desde ella.
const cardBack = closeWithBack(() => selectEvent(null), { under: true });
const compareBack = closeWithBack(closeCompare);
const chartBack = closeWithBack(closeChartModal);
const iosBack = closeWithBack(closeIosInstall);

// ------------------------------------------------------------------ gráficos perdidos
// Con poca memoria, el celular le quita los gráficos a la página, casi siempre al cambiar de app. Cuando regresan, la
// escena se dibuja de nuevo. Si en cuatro segundos no regresan, la página se abre otra vez con la misma cámara.
function wireLostGraphics() {
  const KEY = "sismos.reopen";
  const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const write = (v) => { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* almacenamiento no disponible */ } };
  const { at, pose } = read();
  if (pose) { write({ at }); scene.restoreView(pose); }
  const reopen = () => {
    const now = Date.now();
    syncURLNow();
    write({ at: now, pose: scene.view });
    // Si ya pasó hace menos de cinco minutos, no alcanza la memoria. Abrirla sin preguntar sería no acabar nunca.
    if (read().at === now && !(now - at < 300000)) { location.reload(); return; }
    $("#error").textContent = t("load.error", { msg: "WebGL" });
    $("#error").hidden = false;
  };
  let lost = false, timer = 0;
  const check = () => {
    clearTimeout(timer);
    if (lost && !document.hidden) timer = setTimeout(reopen, 4000);
  };
  $("#canvas").addEventListener("webglcontextlost", () => { lost = true; check(); });
  $("#canvas").addEventListener("webglcontextrestored", () => { lost = false; $("#error").hidden = true; check(); });
  document.addEventListener("visibilitychange", check);
}

// ------------------------------------------------------------------ UI
function syncLayers() {
  for (const b of all("[data-layer]")) b.checked = !!scene.state.layers[b.dataset.layer];
}
function syncDepth() {
  all("[data-depth]").forEach((b) => press(b, +b.dataset.depth === scene.state.depthScale));
}
function syncMinMag() {
  all("[data-minmag]").forEach((b) => press(b, +b.dataset.minmag === scene.state.minMag));
}
function syncLift() {
  const v = scene.state.lift;
  $("#lift").value = v;
  const txt = v < 1 ? t("lift.out") : Math.round(v) + " km";
  $("#lift-out").textContent = txt;
  $("#lift").setAttribute("aria-valuetext", txt);
}
function azCompass(az) {
  return COMPASS_NAMES[getLang()][Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
}
function cutLabel(c) {
  const geo = cutGeometry(c.az, c.offset);
  if (!geo) return t("cut.outside");
  const lon = lonOf(geo.mid[0]), lat = latOf(geo.mid[1]);
  return t("cut.keeps", { dir: azCompass(c.az), lat: Math.abs(lat).toFixed(1), lon: Math.abs(lon).toFixed(1) });
}
function syncCutUI() {
  if (!scene) return;
  const c = scene.state.cut;
  $("#cut-on").checked = c.on;
  $("#cut-group").classList.toggle("off", !c.on);
  const az = $("#cut-az"), pos = $("#cut-pos");
  az.disabled = !c.on; pos.disabled = !c.on;
  const azTxt = azCompass(c.az) + " (" + Math.round(c.az) + "°)";
  az.value = String(Math.round(c.az));
  $("#cut-az-out").textContent = azTxt;
  az.setAttribute("aria-valuetext", azTxt);
  const lim = cutLimit(c.az);
  pos.min = String(-lim); pos.max = String(lim); pos.step = "1";
  pos.value = String(Math.round(c.offset));
  const txt = c.on ? cutLabel(c) : t("cut.off");
  $("#cut-out").textContent = txt;
  pos.setAttribute("aria-valuetext", txt);
}
function updateShakeUI() {
  const sg = $("#shake-group");
  if (!sg || !scene) return;
  const overlay = selected === data.n && scene.state.sep19;
  const ev = selected >= 0 && !scene.state.history && !overlay
    ? data.shakemaps?.events?.[String(selected)] : null;
  const show = !!(ev && scene.state.layers.shaking);
  sg.hidden = !show;
  if (show) $("#shake-max").textContent = "MMI " + (ev.maxLand ?? ev.maxGrid).toFixed(1);
}
function syncMechFilter() {
  if (!scene) return;
  const m = scene.state.mechOn;
  const filtered = !(m[0] && m[1] && m[2]);
  all("[data-mech]").forEach((b) => {
    const idx = MECH_KEYS.indexOf(b.dataset.mech);
    if (idx < 0) return;
    press(b, filtered && !!m[idx]);
    b.classList.toggle("dim", filtered && !m[idx]);
  });
  const resetBtn = $("#mech-filter-all");
  if (resetBtn) resetBtn.hidden = !filtered;
}
function buildRegionFilter() {
  const box = $("#region-filter-list");
  if (!box) return;
  box.replaceChildren(...REGION_FILTERS.map((r) => {
    const b = el("button", { type: "button" });
    b.dataset.region = r.id;
    press(b, activeRegionId === r.id);
    b.append(el("span", { textContent: t("region." + r.id) }), el("span", { className: "count", textContent: "0" }));
    b.addEventListener("click", () => {
      const next = activeRegionId === r.id ? "all" : r.id;
      setRegionFilter(next, { fly: true });
    });
    return b;
  }));
}
function syncRegionFilter() {
  all("[data-region]").forEach((b) => press(b, b.dataset.region === activeRegionId));
  const regReset = $("#region-filter-all");
  if (regReset) regReset.hidden = activeRegionId === "all";
}
function setRegionFilter(id, { fly = true } = {}) {
  const reg = id && id !== "all" ? regionById(id) : null;
  activeRegionId = reg ? reg.id : "all";
  activeRegion = reg;
  if (scene) {
    scene.setRegion(reg, { fly });
    if (selected >= 0 && reg) {
      const overlay = selected === data.n && scene.state.sep19;
      const mainIdx = data.history.featured.mainshock;
      const ds = scene.state.history ? data.history : data;
      if (!overlay && !regionAllowed(ds.lon[selected], ds.lat[selected], scene.state.regionId)) selectEvent(null);
      else if (overlay && !inRegion(reg, data.history.lon[mainIdx], data.history.lat[mainIdx])) selectEvent(null);
    }
    if (fly) markView(reg ? (scene.state.viewName === "map" || scene.state.viewName === "section" ? scene.state.viewName : "") : scene.state.viewName);
  }
  syncRegionFilter();
  buildHistogram();
  buildBigMarks();
  updateStats();
  scheduleURLSync();
}
function depthRangeText(lo, hi) {
  const minV = Math.round(lo), maxV = Math.round(hi);
  if (minV <= 0 && maxV >= 300) return t("depth.maxAll");
  if (minV > 0 && maxV >= 300) return t("depth.minLimit", { n: minV });
  if (minV <= 0 && maxV < 300) return t("depth.maxLimit", { n: maxV });
  return t("depth.rangeLimit", { min: minV, max: maxV });
}
function syncMaxDepth() {
  const minEl = $("#min-depth");
  const maxEl = $("#max-depth");
  const fill = $("#depth-fill");
  const out = $("#max-depth-out");
  const reset = $("#max-depth-reset");
  if (!maxEl || !scene) return;
  const lo = Math.round(scene.state.minDepth);
  const hi = Math.round(scene.state.maxDepth);
  if (minEl) minEl.value = String(lo);
  maxEl.value = String(hi);
  if (fill) {
    fill.style.left = (lo / 300 * 100).toFixed(2) + "%";
    fill.style.width = ((hi - lo) / 300 * 100).toFixed(2) + "%";
  }
  const allOn = lo <= 0 && hi >= 300;
  const txt = depthRangeText(lo, hi);
  if (out) out.textContent = txt;
  if (minEl) minEl.setAttribute("aria-valuetext", lo <= 0 ? t("depth.maxAll") : t("depth.minLimit", { n: lo }));
  maxEl.setAttribute("aria-valuetext", hi >= 300 ? t("depth.maxAll") : t("depth.maxLimit", { n: hi }));
  if (reset) reset.hidden = allOn;
}
function depthSweepText(lo, hi) {
  if (depthSweep) {
    return depthSweepMode === "cumul"
      ? t("depth.sweepActiveCumul", { max: Math.round(hi) })
      : t("depth.sweepActiveBand", { min: Math.round(lo), max: Math.round(hi) });
  }
  return depthSweepMode === "cumul"
    ? t("depth.sweepHintCumul")
    : t("depth.sweepHintBand", { w: depthSweepMode });
}
function syncDepthSweepUI() {
  const ctrl = $("#depth-sweep-ctrl");
  const playBtn = $("#depth-sweep-play");
  const status = $("#depth-sweep-status");
  const active = !!depthSweep;
  if (ctrl) ctrl.classList.toggle("playing", active);
  if (playBtn) {
    press(playBtn, active);
    playBtn.textContent = t(active ? "depth.sweepPause" : "depth.sweepPlay");
  }
  all("[data-sweep-mode]").forEach((b) => press(b, b.dataset.sweepMode === depthSweepMode));
  if (status) {
    const lo = scene ? scene.state.minDepth : 0;
    const hi = scene ? scene.state.maxDepth : 300;
    setText(status, depthSweepText(lo, hi));
  }
}
function stopDepthSweep({ silent = false } = {}) {
  if (!depthSweep) return;
  if (depthSweep.raf) cancelAnimationFrame(depthSweep.raf);
  if (depthSweep.timer) clearInterval(depthSweep.timer);
  depthSweep = null;
  scene?.setDepthSliceGuide(false);
  syncDepthSweepUI();
  if (!silent) {
    buildHistogram();
    buildBigMarks();
    updateStats();
    scheduleURLSync();
  }
}
function applyDepthSweepFrame(lo, hi, forceStats = false) {
  if (!scene) return;
  scene.setDepthSliceGuide(true, lo, hi);
  syncMaxDepth();
  syncDepthSweepUI();
  const rLo = Math.round(lo), rHi = Math.round(hi);
  if (forceStats || !depthSweep || depthSweep.lastLo !== rLo || depthSweep.lastHi !== rHi) {
    if (depthSweep) { depthSweep.lastLo = rLo; depthSweep.lastHi = rHi; }
    updateStats();
  }
}
function tickDepthSweep(now) {
  if (!depthSweep) return;
  const sweepMs = 10500;
  const isCumul = depthSweepMode === "cumul";
  const holdMs = isCumul ? 1000 : 800;
  const cycleMs = sweepMs + holdMs;
  const u = Math.min(1, ((now - depthSweep.start) % cycleMs) / sweepMs);
  const quad = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const e = u * 0.8 + quad * 0.2;
  let lo, hi;
  if (isCumul) {
    lo = 0;
    hi = 10 + e * 290;
  } else {
    const w = Math.max(10, Math.min(290, Number(depthSweepMode) || 60));
    lo = e * (300 - w);
    hi = lo + w;
  }
  applyDepthSweepFrame(lo, hi, false);
  depthSweep.raf = requestAnimationFrame(tickDepthSweep);
}
function startDepthSweep() {
  if (!scene) return;
  stopPlay();
  if (depthSweep) stopDepthSweep({ silent: true });
  const reduced = !!(matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  depthSweep = { raf: 0, timer: 0, start: performance.now(), lastLo: -1, lastHi: -1, step: 0 };
  if (reduced) {
    const isCumul = depthSweepMode === "cumul";
    const w = isCumul ? 60 : Math.max(30, Math.min(90, Number(depthSweepMode) || 60));
    const applyStep = () => {
      if (!depthSweep) return;
      const steps = [];
      if (isCumul) {
        for (let hi = 60; hi <= 300; hi += 60) steps.push([0, hi]);
      } else {
        for (let lo = 0; lo + w <= 300; lo += w) steps.push([lo, lo + w]);
        if (steps[steps.length - 1][1] < 300) steps.push([300 - w, 300]);
      }
      const [lo, hi] = steps[depthSweep.step % steps.length];
      depthSweep.step++;
      applyDepthSweepFrame(lo, hi, true);
      buildHistogram();
      buildBigMarks();
    };
    applyStep();
    depthSweep.timer = setInterval(applyStep, 1400);
    return;
  }
  const initHi = depthSweepMode === "cumul" ? 10 : Math.max(10, Math.min(290, Number(depthSweepMode) || 60));
  applyDepthSweepFrame(0, initHi, true);
  depthSweep.raf = requestAnimationFrame(tickDepthSweep);
}
function setDepthRangeFilter(lo, hi) {
  if (!scene) return;
  stopDepthSweep({ silent: true });
  scene.setDepthRange(lo, hi);
  syncMaxDepth();
  if (selected >= 0) {
    const overlay = selected === data.n && scene.state.sep19;
    const ds = overlay || scene.state.history ? data.history : data;
    const idx = overlay ? data.history.featured.mainshock : selected;
    if (ds.depth[idx] < scene.state.minDepth || ds.depth[idx] > scene.state.maxDepth) selectEvent(null);
  }
  buildHistogram();
  buildBigMarks();
  updateStats();
  scheduleURLSync();
}
function setMinDepthFilter(val) {
  if (!scene) return;
  const v = Number(val);
  const lo = Math.max(0, Math.min(290, Number.isFinite(v) ? v : 0));
  const hi = Math.max(lo + 10, scene.state.maxDepth);
  setDepthRangeFilter(lo, Math.min(300, hi));
}
function setMaxDepthFilter(val) {
  if (!scene) return;
  const v = Number(val);
  const hi = Math.max(10, Math.min(300, Number.isFinite(v) ? v : 300));
  const lo = Math.min(hi - 10, scene.state.minDepth);
  setDepthRangeFilter(Math.max(0, lo), hi);
}
function syncAll() {
  syncLayers(); syncDepth(); syncMaxDepth(); syncDepthSweepUI(); syncMinMag(); syncMechFilter(); syncRegionFilter(); syncLift(); syncCutUI(); syncSpanButtons(); updateShakeUI();
}
function markView(name) {
  all("[data-view]").forEach((b) => press(b, b.dataset.view === name));
}

function buildLegend() {
  const s = data.meta.facts.shallow;
  const rows = [
    [t("depth.0"), depthHex[1], s.lt70 === 0],
    [t("depth.1"), depthHex[2], s.d70_150 === 0],
    [t("depth.2"), depthHex[3], s.d150_300 === 0],
    [t("depth.3"), depthHex[4], s.ge300 === 0],
  ];
  $("#legend-depth").replaceChildren(...rows.map(([name, color, zero], k) => {
    const b = el("button", { type: "button" });
    b.dataset.class = String(k);
    b.setAttribute("aria-pressed", "true");
    b.title = t("legend.toggleTitle", { name });
    if (zero) b.classList.add("zero");
    const dot = el("i", { className: "dot" });
    dot.style.background = color;
    b.append(dot, el("span", { textContent: name }), el("span", { className: "count", textContent: "0" }));
    b.addEventListener("click", () => toggleDepthClass(k));
    return el("li", {}, b);
  }));
  $("#legend-mag").replaceChildren(...[4.5, 5, 6, 7].map((m) => {
    const dot = el("i");
    const d = Math.round(magDiameter(m) * 0.56);
    dot.style.width = dot.style.height = d + "px";
    return el("span", {}, dot, document.createTextNode("M " + m));
  }));
}

function buildDepthNote() {
  const box = $("#depth-note");
  if (!box) return;
  const at = (v) => {
    let n = 0, m6 = 0;
    for (let i = 0; i < data.n; i++) {
      if (Math.abs(data.depth[i] - v) < 0.05) { n++; if (data.mag[i] >= 6) m6++; }
    }
    return { n, m6 };
  };
  const a10 = at(10), a33 = at(33), a35 = at(35);
  const pct = Math.round(a10.n / data.n * 100);
  box.textContent = t("depth.note", {
    n10: fmtInt(a10.n), pct, m6: a10.m6 ? t("depth.noteM6", { n: a10.m6 }) : "",
    n33: fmtInt(a33.n), n35: fmtInt(a35.n),
  });
}

// ------------------------------------------------------------------ historia
const ctrl = {
  layers(patch) { scene.setLayers(patch); syncLayers(); },
  history(on) {
    scene.setHistory(on);
    syncSpanButtons();
    buildHistogram();
    buildBigMarks();
    buildEruptionMarks();
    updateStats();
  },
  get historyFeatured() { return data.history.featured; },
  sep19(on) { scene.setSep19(on); },
  cut(patch) { scene.setCut(patch); syncCutUI(); flushCutRefresh(); },
  depthScale(kk) { scene.setDepthScale(kk); syncDepth(); },
  minMag(m) { scene.setMinMag(m); syncMinMag(); buildHistogram(); updateStats(); },
  rupture() { startRupture(); },
  lift(km) { scene.setLift(km); syncLift(); },
  span(key) { setSpan(key, "end"); },
  playAll() {
    stopPlay();
    k = 0;
    $("#time").value = 0;
    applyTime();
    startPlay();
  },
  select(i) { selectEvent(i); },
  view(name) { scene.setView(name); markView(name); },
  get featured() { return data.meta.featured; },
};

function renderChapter() {
  const lang = getLang();
  const txt = CHAPTERS[chapter][lang] || CHAPTERS[chapter].es;
  $("#ch-kicker").textContent = txt.kicker;
  $("#ch-title").textContent = txt.title;
  $("#ch-body").textContent = txt.body;
  $("#ch-facts").replaceChildren(...txt.facts.map((fact) => el("li", { textContent: fact })));
  $("#prev").disabled = chapter === 0;
  $("#next").disabled = chapter === CHAPTERS.length - 1;
  $("#pips").replaceChildren(...CHAPTERS.map((ch, i) => {
    const title = (ch[lang] || ch.es).title;
    const label = t("chapter.title", { n: i + 1, title });
    const b = el("button", { type: "button", title: label });
    b.setAttribute("aria-label", label);
    b.setAttribute("aria-current", String(i === chapter));
    b.addEventListener("click", () => goChapter(i));
    return b;
  }));
}

function goChapter(i) {
  if (i < 0 || i >= CHAPTERS.length) return;
  chapter = i;
  // cada capítulo parte del catálogo completo y sin capas especiales; el capítulo las activa si las necesita
  stopRupture();
  stopDepthSweep({ silent: true });
  ruptureLoadToken++;
  selectEvent(null);
  selectVolcano(-1);
  scene.setLayers({ mechanisms: false, rupture: false });
  scene.setHistory(false);
  ruptureModel = data.rupture;
  scene.setRuptureModel(data.rupture);
  scene.setRuptureTime(data.rupture.duration + 2);
  scene.setMinMag(4.5);
  scene.setDepthRange(0, 300);
  scene.setClassOn([1, 1, 1, 1]);
  scene.setMechOn([1, 1, 1]);
  activeRegionId = "all";
  activeRegion = null;
  scene.setRegion(null, { fly: false });
  scene.setSep19(false);
  if ($("#rupture-out")) $("#rupture-out").textContent = ruptureIdleText();
  CHAPTERS[chapter].apply(ctrl);
  renderChapter();
  markView(scene.state.viewName);
  syncAll();
  updateStats();
  syncRuptureUI();
  try {
    const url = new URL(location.href);
    const keepLang = getLang() === "en" ? "?lang=en" : "";
    history.replaceState(null, "", url.pathname + keepLang + "#cap-" + (chapter + 1));
  } catch { /* sin historial */ }
}

// ------------------------------------------------------------------ búsqueda de sismos
let searchResults = [];
let searchActive = -1;
const normStr = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const isoDateOf = (sec) => toDate(sec).toISOString().slice(0, 10);
let searchIndexLang = null, searchIndexCatalog = null, searchIndexHistory = null;

function buildSearchIndex(ds) {
  const rows = new Array(ds.n);
  for (let i = 0; i < ds.n; i++) {
    rows[i] = {
      id: normStr(ds.ids[i]),
      place: normStr(ds.places[i]),
      iso: isoDateOf(ds.time[i]),
      fdate: normStr(fmtDate(ds.time[i])),
      mag: ds.mag[i].toFixed(1),
    };
  }
  return rows;
}
function getSearchIndex(isHistory, ds) {
  const lang = getLang();
  if (searchIndexLang !== lang) {
    searchIndexLang = lang;
    searchIndexCatalog = searchIndexHistory = null;
  }
  if (isHistory) return searchIndexHistory || (searchIndexHistory = buildSearchIndex(ds));
  return searchIndexCatalog || (searchIndexCatalog = buildSearchIndex(ds));
}
function isEventVisible(i, isHistory) {
  if (!scene) return true;
  const ds = isHistory ? data.history : data;
  return isVisible(ds, i, scene.state);
}

function searchQuakes(query) {
  const q = normStr(query).trim();
  if (!q || !data || !scene) return [];
  const hist = !!scene.state.history;
  const ds = hist ? data.history : data;
  const rows = getSearchIndex(hist, ds);
  const qMag = q.replace(/^m\s*/, "");
  const out = [];
  for (let i = 0; i < ds.n; i++) {
    if (hist && span && !inWindow(ds.time[i], span)) continue;
    const row = rows[i];
    let score = 0;
    if (row.id === q) score = 1000;
    else if (row.id.includes(q)) score = 600;
    else if (row.place.startsWith(q)) score = 400;
    else if (row.place.includes(q)) score = 260;
    else if (row.iso.includes(q) || row.fdate.includes(q)) score = 220;
    else if (qMag && /^\d+(\.\d+)?$/.test(qMag) && (row.mag === qMag || row.mag.startsWith(qMag))) score = 140;
    if (!score) continue;
    out.push({ idx: i, score, mag: ds.mag[i], time: ds.time[i], visible: isEventVisible(i, hist) });
  }
  out.sort((a, b) => (b.score - a.score) || (b.mag - a.mag) || (b.time - a.time));
  return out.slice(0, 8);
}

function closeSearchResults() {
  const box = $("#quake-search-results");
  const input = $("#quake-search");
  searchActive = -1;
  if (box) { box.hidden = true; box.replaceChildren(); }
  if (input) input.setAttribute("aria-expanded", "false");
}

function jumpToSearchEvent(idx) {
  if (idx < 0 || !data || !scene) return;
  closeSearchResults();
  stopPlay();
  stopDepthSweep({ silent: true });
  const hist = !!scene.state.history;
  const ds = hist ? data.history : data;
  if (idx >= ds.n) return;
  if (hist && span && !inWindow(ds.time[idx], span)) return;
  let dirty = false;
  if (!inWindow(ds.time[idx], span)) {
    if (!hist) { setSpan("all", "end"); dirty = true; }
  } else if (ds.time[idx] >= scene.state.t1) {
    k = span.steps; $("#time").value = k; applyTime();
  }
  const flags = visibilityFlags(ds, idx, scene.state);
  if (!flags.mag) {
    const nextMin = ds.mag[idx] >= 6 ? 6 : ds.mag[idx] >= 5 ? 5 : 4.5;
    scene.setMinMag(nextMin); syncMinMag(); dirty = true;
  }
  if (!flags.depth) {
    scene.setDepthRange(Math.min(scene.state.minDepth, Math.floor(ds.depth[idx] / 5) * 5),
      Math.max(scene.state.maxDepth, Math.ceil(ds.depth[idx] / 5) * 5));
    syncMaxDepth(); dirty = true;
  }
  const c = depthClass(ds.depth[idx]);
  if (!flags.depthClass) {
    const next = scene.state.classOn.map((v) => !!v);
    next[c] = true; scene.setClassOn(next); dirty = true;
  }
  if (!flags.mechanism) { scene.setMechOn([1, 1, 1]); syncMechFilter(); dirty = true; }
  if (!flags.region) {
    activeRegionId = "all"; activeRegion = null;
    scene.setRegion(null, { fly: false }); syncRegionFilter(); dirty = true;
  }
  if (!flags.cut) {
    scene.setCut({ on: false });
    syncCutUI();
    dirty = true;
  }
  if (scene.state.viewName !== "map") {
    scene.setView("map", { fly: false });
    markView("map");
    dirty = true;
  }
  if (dirty) { buildHistogram(); buildBigMarks(); updateStats(); }
  selectEvent(idx);
}

function renderSearchResults() {
  const input = $("#quake-search");
  const box = $("#quake-search-results");
  const clearBtn = $("#quake-search-clear");
  if (!input || !box || !data || !scene) return;
  const q = input.value;
  if (clearBtn) clearBtn.hidden = !q.length;
  if (!q.trim()) { searchResults = []; closeSearchResults(); return; }
  searchResults = searchQuakes(q);
  searchActive = -1;
  if (!searchResults.length) {
    box.replaceChildren(el("div", { className: "qsearch-empty", textContent: t("search.empty") }));
    box.hidden = false;
    input.setAttribute("aria-expanded", "true");
    return;
  }
  const hist = !!scene.state.history;
  const ds = hist ? data.history : data;
  box.replaceChildren(...searchResults.map((r, pos) => {
    const btn = el("button", { type: "button", className: "qsearch-item", role: "option" });
    btn.dataset.pos = String(pos);
    btn.setAttribute("aria-selected", "false");
    const magEl = el("span", { className: "qsearch-mag" + (r.mag >= 7 ? " hi" : ""), textContent: "M " + r.mag.toFixed(1) });
    const meta = el("span", { className: "qsearch-meta" });
    meta.append(el("span", { className: "qsearch-place", textContent: ds.places[r.idx] || ds.ids[r.idx] }));
    const sub = el("span", { className: "qsearch-sub" });
    sub.append(document.createTextNode(`${fmtDate(ds.time[r.idx])} · ${ds.depth[r.idx].toFixed(0)} km`));
    if (!r.visible) {
      sub.append(document.createTextNode(" · "), el("em", { textContent: t("search.filteredOut") }));
    }
    meta.append(sub);
    btn.append(magEl, meta);
    btn.addEventListener("click", () => jumpToSearchEvent(r.idx));
    return btn;
  }));
  box.hidden = false;
  input.setAttribute("aria-expanded", "true");
}

function wireSearch() {
  const input = $("#quake-search");
  const clearBtn = $("#quake-search-clear");
  const wrap = input?.closest(".qsearch-wrap");
  if (!input) return;
  input.addEventListener("input", renderSearchResults);
  input.addEventListener("focus", () => { if (input.value.trim()) renderSearchResults(); });
  input.addEventListener("keydown", (e) => {
    const box = $("#quake-search-results");
    if (e.key === "Escape") {
      if (input.value || (box && !box.hidden)) {
        e.preventDefault();
        input.value = "";
        if (clearBtn) clearBtn.hidden = true;
        closeSearchResults();
      }
      return;
    }
    if (!searchResults.length || !box || box.hidden) return;
    const items = [...box.querySelectorAll(".qsearch-item")];
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      searchActive = e.key === "ArrowDown"
        ? (searchActive + 1) % items.length
        : (searchActive <= 0 ? items.length - 1 : searchActive - 1);
      items.forEach((it, idx) => {
        it.classList.toggle("active", idx === searchActive);
        it.setAttribute("aria-selected", String(idx === searchActive));
      });
      items[searchActive]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && searchResults.length) {
      e.preventDefault();
      const pick = searchActive >= 0 ? searchResults[searchActive] : searchResults[0];
      if (pick) jumpToSearchEvent(pick.idx);
    }
  });
  clearBtn?.addEventListener("click", () => {
    input.value = "";
    clearBtn.hidden = true;
    closeSearchResults();
    input.focus();
  });
  document.addEventListener("pointerdown", (e) => {
    if (wrap && !wrap.contains(e.target)) closeSearchResults();
  });
}

// ------------------------------------------------------------------ URL compartible
let urlSyncTimer = 0;
let suppressURLSync = false;
function buildShareURL() {
  const url = new URL(location.href);
  const p = new URLSearchParams();
  if (getLang() === "en") p.set("lang", "en");
  if (scene) {
    const s = scene.state;
    if (activeRegionId !== "all") p.set("reg", activeRegionId);
    if (s.minMag !== 4.5) p.set("mag", String(s.minMag));
    if (s.minDepth > 0) p.set("dmin", String(Math.round(s.minDepth)));
    if (s.maxDepth < 300) p.set("dmax", String(Math.round(s.maxDepth)));
    if (isMechFiltered()) {
      p.set("mech", MECH_KEYS.filter((_, i) => s.mechOn[i]).join(","));
    }
    const clsStr = s.classOn.map((v) => (v ? "1" : "0")).join("");
    if (clsStr !== "1111") p.set("cls", clsStr);
    if (s.depthScale === 2) p.set("ds", "2");
    if (Math.round(s.lift) >= 1) p.set("lift", String(Math.round(s.lift)));
    if (s.viewName === "map" || s.viewName === "section") p.set("view", s.viewName);
    if (s.cut.on) p.set("cut", `${Math.round(s.cut.az)},${Math.round(s.cut.offset)}`);
    if (!s.history && span && span.key !== "all") p.set("span", span.key);
    const lyDiff = [];
    if (!s.layers.terrain) lyDiff.push("t0");
    if (!s.layers.slab) lyDiff.push("s0");
    if (!s.layers.volcanoes) lyDiff.push("v0");
    if (!s.layers.plates) lyDiff.push("p0");
    if (!s.layers.labels) lyDiff.push("l0");
    if (s.layers.mechanisms) lyDiff.push("m1");
    if (s.layers.volcanoLabels) lyDiff.push("vl1");
    if (!s.layers.shaking) lyDiff.push("sh0");
    if (lyDiff.length) p.set("ly", lyDiff.join(","));
    if (selected >= 0 && !s.history && !(selected === data.n && s.sep19) && data.ids[selected]) {
      p.set("ev", data.ids[selected]);
    }
  }
  const qs = p.toString();
  url.search = qs ? "?" + qs : "";
  url.hash = "#cap-" + (chapter + 1);
  return url;
}
function syncURLNow() {
  if (suppressURLSync || !scene) return;
  try {
    const url = buildShareURL();
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  } catch { /* sin historial */ }
}
function scheduleURLSync() {
  if (suppressURLSync || !scene) return;
  clearTimeout(urlSyncTimer);
  urlSyncTimer = setTimeout(syncURLNow, 180);
}
function applyURLState(params) {
  if (!params || !scene) return;
  const shareKeys = ["reg", "mag", "dmin", "dmax", "mech", "cls", "ds", "lift", "view", "cut", "span", "ly", "ev"];
  if (!shareKeys.some((k) => params.has(k))) return;
  suppressURLSync = true;
  try {
    if (params.has("span") && !scene.state.history) {
      const sp = params.get("span");
      if (sp && spans[sp] && sp !== "sep1985") setSpan(sp, "end");
    }
    if (params.has("ds")) {
      scene.setDepthScale(params.get("ds") === "2" ? 2 : 1);
    }
    if (params.has("lift")) {
      const lv = Number(params.get("lift"));
      if (Number.isFinite(lv)) scene.setLift(Math.max(0, Math.min(scene.LIFT_MAX, lv)));
    }
    if (params.has("ly")) {
      const tokens = new Set(params.get("ly").split(","));
      const patch = {};
      if (tokens.has("t0")) patch.terrain = false;
      if (tokens.has("s0")) patch.slab = false;
      if (tokens.has("v0")) patch.volcanoes = false;
      if (tokens.has("p0")) patch.plates = false;
      if (tokens.has("l0")) patch.labels = false;
      if (tokens.has("m1")) patch.mechanisms = true;
      if (tokens.has("vl1")) patch.volcanoLabels = true;
      if (tokens.has("sh0")) patch.shaking = false;
      if (Object.keys(patch).length) scene.setLayers(patch);
    }
    if (params.has("mag")) {
      const mv = Number(params.get("mag"));
      if ([4.5, 5, 6, 7].includes(mv)) scene.setMinMag(mv);
    }
    if (params.has("dmin") || params.has("dmax")) {
      const lo = params.has("dmin") ? Number(params.get("dmin")) : 0;
      const hi = params.has("dmax") ? Number(params.get("dmax")) : 300;
      scene.setDepthRange(Number.isFinite(lo) ? lo : 0, Number.isFinite(hi) ? hi : 300);
    }
    if (params.has("cls")) {
      const cs = params.get("cls");
      if (/^[01]{4}$/.test(cs) && cs.includes("1")) {
        scene.setClassOn(cs.split("").map((ch) => ch === "1"));
      }
    }
    if (params.has("mech")) {
      const mSet = new Set(params.get("mech").split(","));
      const next = MECH_KEYS.map((k) => (mSet.has(k) ? 1 : 0));
      if (next.some(Boolean)) scene.setMechOn(next);
    }
    if (params.has("cut")) {
      const [azRaw, offRaw] = params.get("cut").split(",");
      const az = Number(azRaw), off = Number(offRaw);
      if (Number.isFinite(az) && Number.isFinite(off)) scene.setCut({ on: true, az, offset: off });
    }
    if (params.has("reg")) {
      const r = regionById(params.get("reg"));
      if (r) {
        activeRegionId = r.id;
        activeRegion = r;
        scene.setRegion(r, { fly: false });
      }
    }
    if (params.has("view")) {
      const v = params.get("view");
      if (v === "map" || v === "section" || v === "3d") {
        scene.setView(v, { fly: false });
        markView(v);
      }
    } else if (activeRegion && !activeRegion.exclude) {
      scene.setRegion(activeRegion, { fly: false });
    }
    syncAll();
    buildHistogram();
    buildBigMarks();
    updateStats();
    if (params.has("ev") && !scene.state.history) {
      const ei = data.ids.indexOf(params.get("ev"));
      if (ei >= 0) selectEvent(ei);
    }
  } finally {
    suppressURLSync = false;
    syncURLNow();
  }
}
async function copyShareLink() {
  syncURLNow();
  const href = location.href;
  const btn = $("#share-link");
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(href);
      ok = true;
    }
  } catch { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement("textarea");
      ta.value = href;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch { ok = false; }
  }
  if (btn && ok) {
    btn.classList.add("copied");
    btn.textContent = t("nav.shareCopied");
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      btn.classList.remove("copied");
      btn.textContent = t("nav.share");
    }, 1800);
  }
}

// ------------------------------------------------------------------ PWA (offline & install)
let deferredInstallPrompt = null;
let iosReturnFocus = null;
function openIosInstall() {
  const modal = $("#ios-install-modal");
  if (!modal) return;
  iosReturnFocus = document.activeElement;
  modal.hidden = false;
  iosBack(true);
  syncModalInert();
  $("#ios-install-close")?.focus();
}
function closeIosInstall() {
  const modal = $("#ios-install-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  iosBack(false);
  syncModalInert();
  if (iosReturnFocus && typeof iosReturnFocus.focus === "function") iosReturnFocus.focus();
  iosReturnFocus = null;
}
function wirePWA() {
  const btn = $("#install-app");
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent || "");
  if (btn && !isStandalone) {
    if (isIOS) btn.hidden = false;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      btn.hidden = false;
    });
    window.addEventListener("appinstalled", () => {
      deferredInstallPrompt = null;
      btn.hidden = true;
    });
    btn.addEventListener("click", async () => {
      if (deferredInstallPrompt) {
        const promptEvent = deferredInstallPrompt;
        deferredInstallPrompt = null;
        try {
          await promptEvent.prompt();
          await promptEvent.userChoice;
        } catch { /* prompt unavailable */ }
        btn.hidden = true;
      } else if (isIOS) {
        openIosInstall();
      } else {
        btn.hidden = true;
      }
    });
  }
  all("[data-ios-close]").forEach((n) => n.addEventListener("click", closeIosInstall));

  const toast = $("#offline-toast");
  const syncOnline = () => {
    if (toast) toast.hidden = navigator.onLine !== false;
  };
  syncOnline();
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* sin service worker */ });
  }
}

// ------------------------------------------------------------------ exportar imagen
function retrievedDateText() {
  if (!data?.meta?.retrieved) return "";
  return fmtDate((Date.parse(data.meta.retrieved + "T00:00:00Z") - EPOCH) / 1000);
}
function buildExportCanvas() {
  const base = scene.captureBase();
  const ctx = base.getContext("2d");
  const stage = $("#stage");
  const sr = stage.getBoundingClientRect();
  const ratio = base.width / Math.max(1, stage.clientWidth);
  // etiquetas HTML visibles (proyección, profundidad, 1985, 19 sep, lugares)
  for (const el of stage.querySelectorAll(".lbl")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.right < sr.left || r.left > sr.right || r.bottom < sr.top || r.top > sr.bottom) continue;
    const x = (r.left - sr.left) * ratio, y = (r.top - sr.top) * ratio, w = r.width * ratio, h = r.height * ratio;
    const size = parseFloat(cs.fontSize) * ratio;
    const italic = cs.fontStyle === "italic" ? "italic " : "";
    ctx.font = `${italic}${cs.fontWeight} ${size}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const bg = cs.backgroundColor;
    if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
      const rad = (parseFloat(cs.borderRadius) || 0) * ratio;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad); else ctx.rect(x, y, w, h);
      ctx.fillStyle = bg;
      ctx.fill();
      if (cs.borderWidth && parseFloat(cs.borderWidth) > 0) {
        ctx.strokeStyle = cs.borderColor;
        ctx.lineWidth = parseFloat(cs.borderWidth) * ratio;
        ctx.stroke();
      }
      ctx.fillStyle = cs.color;
      ctx.textAlign = "center";
      ctx.fillText(el.textContent, x + w / 2, y + h / 2 + 0.5 * ratio);
    } else if (el.classList.contains("lbl-city")) {
      ctx.fillStyle = cs.color;
      ctx.beginPath();
      ctx.arc(x + 2.5 * ratio, y + h / 2, 2 * ratio, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillText(el.textContent, x + parseFloat(cs.paddingLeft) * ratio, y + h / 2);
    } else {
      ctx.fillStyle = cs.color;
      ctx.textAlign = "center";
      ctx.fillText(el.textContent, x + w / 2, y + h / 2);
    }
  }
  // pie en tres líneas: capítulo + URL, título, fuentes
  const stripH = Math.round(92 * ratio);
  const out = document.createElement("canvas");
  out.width = base.width;
  out.height = base.height + stripH;
  const o = out.getContext("2d");
  o.drawImage(base, 0, 0);
  o.fillStyle = "#080d12";
  o.fillRect(0, base.height, out.width, stripH);
  o.fillStyle = "#ffffff14";
  o.fillRect(0, base.height, out.width, Math.max(1, ratio));
  const padX = Math.round(22 * ratio);
  o.textBaseline = "alphabetic";
  o.textAlign = "left";
  o.fillStyle = "#ffd07a";
  o.font = `700 ${11 * ratio}px Inter, system-ui, sans-serif`;
  o.fillText(($("#ch-kicker").textContent || "Bajo México").toUpperCase(), padX, base.height + 24 * ratio);
  o.fillStyle = "#8d9ba2";
  o.font = `500 ${10.5 * ratio}px Inter, system-ui, sans-serif`;
  o.textAlign = "right";
  o.fillText("Bajo México · zoroastromx2.github.io/sismos", out.width - padX, base.height + 24 * ratio);
  o.textAlign = "left";
  o.fillStyle = "#f1f3ef";
  o.font = `650 ${17 * ratio}px Inter, system-ui, sans-serif`;
  o.fillText($("#ch-title").textContent || "Bajo México", padX, base.height + 52 * ratio);
  o.fillStyle = "#8d9ba2";
  o.font = `500 ${10 * ratio}px Inter, system-ui, sans-serif`;
  o.fillText(t("export.data", { date: retrievedDateText() }), padX, base.height + 75 * ratio);
  return out;
}
function exportImage() {
  const out = buildExportCanvas();
  out.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: "bajo-mexico-cap-" + String(chapter + 1).padStart(2, "0") + ".png" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }, "image/png");
}

// ------------------------------------------------------------------ idioma
function syncLanguageButtons() {
  all("[data-lang]").forEach((b) => press(b, b.dataset.lang === getLang()));
}
function updatePlayLabels() {
  const play = $("#play");
  if (play) play.textContent = t(playing ? "play.pause" : "play.play");
  const rplay = $("#rupture-play");
  if (rplay) rplay.textContent = t(rupturePlaying ? "rupture.replay" : "rupture.animate");
  syncDepthSweepUI();
}
function refreshLanguageUI() {
  applyStatic();
  syncLanguageButtons();
  const dateEl = $("#retrieved-date");
  if (dateEl) dateEl.textContent = retrievedDateText();
  renderChapter();
  buildTicks();
  buildBigMarks();
  buildEruptionMarks();
  buildLegend();
  buildRegionFilter();
  buildDepthNote();
  populateVolcanoList();
  populateRuptureList();
  if ($("#chart-modal") && !$("#chart-modal").hidden) syncChartModalHeader();
  if ($("#compare-modal") && !$("#compare-modal").hidden) renderCompare();
  else { populateCompareSelects(); syncCardCompareButtons(); syncCompareBadge(); }
  applyTime();
  syncAll();
  syncRuptureUI();
  updatePlayLabels();
  if (!rupturePlaying) {
    const out = $("#rupture-out");
    if (out) out.textContent = ruptureIdleText();
  }
  if (volcanoSel >= 0) selectVolcano(volcanoSel);
  else if (selected >= 0) selectEvent(selected);
  scene.refreshLanguage();
}

// ------------------------------------------------------------------ eventos de UI
function wireUI() {
  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const compareModal = $("#compare-modal"), chartModal = $("#chart-modal"), iosModal = $("#ios-install-modal");
    const openModal = compareModal && !compareModal.hidden ? compareModal
      : chartModal && !chartModal.hidden ? chartModal
      : iosModal && !iosModal.hidden ? iosModal : null;
    if (openModal) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (openModal === compareModal) closeCompare();
        else if (openModal === chartModal) closeChartModal();
        else closeIosInstall();
      } else if (e.key === "Tab") {
        trapModalTab(e, openModal);
      }
      return;
    }
    const target = e.target;
    if (target && target.closest && target.closest("input, button, select, textarea, summary, a")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); goChapter(chapter + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); goChapter(chapter - 1); }
    else if (e.key === "Escape") selectEvent(null);
  });
  const hideHint = () => $("#hint").classList.add("gone");
  $("#canvas").addEventListener("pointerdown", hideHint, { once: true });
  setTimeout(hideHint, 9000);

  all("[data-layer]").forEach((b) => b.addEventListener("change", () => {
    scene.setLayers({ [b.dataset.layer]: b.checked });
    if (b.dataset.layer === "shaking") updateShakeUI();
    scheduleURLSync();
  }));
  all("[data-depth]").forEach((b) => b.addEventListener("click", () => {
    scene.setDepthScale(+b.dataset.depth);
    syncDepth();
    scheduleURLSync();
  }));
  all("[data-dhist-scale]").forEach((b) => b.addEventListener("click", () => {
    dhistScale = b.dataset.dhistScale === "lin" ? "lin" : "sqrt";
    all("[data-dhist-scale]").forEach((btn) => press(btn, btn.dataset.dhistScale === dhistScale));
    renderDepthHist();
  }));
  all("[data-sprofile-mode]").forEach((b) => b.addEventListener("click", () => {
    sprofileMode = b.dataset.sprofileMode === "offset" ? "offset" : "profile";
    sprofileHover = -1;
    sprofileBinHover = -1;
    all("[data-sprofile-mode]").forEach((btn) => press(btn, btn.dataset.sprofileMode === sprofileMode));
    renderSlabProfile();
  }));
  all("[data-minmag]").forEach((b) => b.addEventListener("click", () => {
    const nextMag = +b.dataset.minmag;
    scene.setMinMag(nextMag);
    if (nextMag < 6 && isMechFiltered()) scene.setMechOn([1, 1, 1]);
    syncMinMag();
    syncMechFilter();
    buildHistogram();
    buildBigMarks();
    updateStats();
    scheduleURLSync();
  }));
  all("[data-mech]").forEach((b) => b.addEventListener("click", () => {
    const idx = MECH_KEYS.indexOf(b.dataset.mech);
    if (idx < 0) return;
    const cur = scene.state.mechOn;
    const filtered = !(cur[0] && cur[1] && cur[2]);
    let next;
    if (!filtered) {
      next = [0, 0, 0];
      next[idx] = 1;
    } else {
      next = cur.map((v) => (v ? 1 : 0));
      next[idx] = next[idx] ? 0 : 1;
      if (!next.some(Boolean) || (next[0] && next[1] && next[2])) next = [1, 1, 1];
    }
    scene.setMechOn(next);
    const nowFiltered = !(next[0] && next[1] && next[2]);
    if (nowFiltered) {
      if (scene.state.minMag < 6) {
        scene.setMinMag(6);
        syncMinMag();
      }
      if (!scene.state.layers.mechanisms && !scene.state.history) {
        scene.setLayers({ mechanisms: true });
        syncLayers();
      }
    }
    syncMechFilter();
    buildHistogram();
    buildBigMarks();
    updateStats();
    scheduleURLSync();
  }));
  const mechReset = $("#mech-filter-all");
  if (mechReset) mechReset.addEventListener("click", () => {
    scene.setMechOn([1, 1, 1]);
    syncMechFilter();
    buildHistogram();
    buildBigMarks();
    updateStats();
    scheduleURLSync();
  });
  const regReset = $("#region-filter-all");
  if (regReset) regReset.addEventListener("click", () => setRegionFilter("all", { fly: true }));
  const minDepthEl = $("#min-depth");
  if (minDepthEl) minDepthEl.addEventListener("input", (e) => setMinDepthFilter(+e.target.value));
  const maxDepthEl = $("#max-depth");
  if (maxDepthEl) maxDepthEl.addEventListener("input", (e) => setMaxDepthFilter(+e.target.value));
  const maxDepthReset = $("#max-depth-reset");
  if (maxDepthReset) maxDepthReset.addEventListener("click", () => setDepthRangeFilter(0, 300));
  const sweepPlay = $("#depth-sweep-play");
  if (sweepPlay) sweepPlay.addEventListener("click", () => { if (depthSweep) stopDepthSweep(); else startDepthSweep(); });
  all("[data-sweep-mode]").forEach((b) => b.addEventListener("click", () => {
    const nextMode = b.dataset.sweepMode;
    if (!nextMode) return;
    depthSweepMode = nextMode;
    syncDepthSweepUI();
    if (depthSweep) startDepthSweep();
  }));
  $("#lift").addEventListener("input", (e) => {
    scene.setLift(+e.target.value);
    syncLift();
    scheduleURLSync();
  });
  $("#cut-on").addEventListener("change", (e) => {
    scene.setCut({ on: e.target.checked });
    syncCutUI();
    flushCutRefresh();
    scheduleURLSync();
  });
  $("#cut-az").addEventListener("input", (e) => {
    scene.setCut({ az: +e.target.value });
    syncCutUI();
    scheduleCutRefresh();
    scheduleURLSync();
  });
  $("#cut-az").addEventListener("change", flushCutRefresh);
  $("#cut-pos").addEventListener("input", (e) => {
    scene.setCut({ offset: +e.target.value });
    syncCutUI();
    scheduleCutRefresh();
    scheduleURLSync();
  });
  $("#cut-pos").addEventListener("change", flushCutRefresh);
  all("[data-view]").forEach((b) => b.addEventListener("click", () => {
    const name = b.dataset.view;
    if (name === "section" && !scene.state.cut.on) {
      scene.setCut({ on: true });
      syncCutUI();
      flushCutRefresh();
    }
    scene.setView(name);
    markView(name);
    scheduleURLSync();
  }));
  $("#prev").addEventListener("click", () => goChapter(chapter - 1));
  $("#next").addEventListener("click", () => goChapter(chapter + 1));
  all("[data-span]").forEach((b) => b.addEventListener("click", () => { setSpan(b.dataset.span, "end"); scheduleURLSync(); }));
  $("#play").addEventListener("click", () => { if (playing) stopPlay(); else startPlay(); });
  $("#time").addEventListener("input", (e) => {
    stopPlay();
    k = +e.target.value;
    applyTime();
  });
  all("[data-lang]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.lang === getLang()) return;
    setLang(b.dataset.lang);
    refreshLanguageUI();
  }));
  $("#card-close").addEventListener("click", () => selectEvent(null));
  $("#vcard-close").addEventListener("click", () => selectVolcano(-1));
  $("#reset-map").addEventListener("click", () => goChapter(0));
  $("#share-link")?.addEventListener("click", copyShareLink);
  $("#volcanolist").addEventListener("change", (e) => {
    if (e.target.value === "") selectVolcano(-1);
    else selectVolcano(+e.target.value);
  });
  $("#export").addEventListener("click", exportImage);
  window.addEventListener("hashchange", () => {
    const m = /^#cap-(\d+)$/.exec(location.hash);
    if (!m) return;
    const idx = Math.max(0, Math.min(CHAPTERS.length - 1, +m[1] - 1));
    if (idx !== chapter) goChapter(idx);
  });
  $("#rupture-play").addEventListener("click", () => startRupture());
  $("#rupture-model").addEventListener("change", (e) => selectRuptureModel(e.target.value, { focus: true }));
  $("#card-rupture").addEventListener("click", () => {
    const m = selected >= 0 && !scene.state.history && !(selected === data.n && scene.state.sep19)
      ? data.ruptures?.byEvent?.get(selected) : null;
    if (!m) return;
    selectEvent(null);
    selectRuptureModel(m.id, { focus: true });
  });
  $("#open-compare")?.addEventListener("click", openCompare);
  all("[data-cmp-close]").forEach((el) => el.addEventListener("click", closeCompare));
  $("#cmp-swap")?.addEventListener("click", () => {
    const tmp = cmpA; cmpA = cmpB; cmpB = tmp;
    cmpInitialized = true;
    renderCompare();
  });
  $("#cmp-clear")?.addEventListener("click", () => {
    cmpA = -1; cmpB = -1; cmpInitialized = true;
    renderCompare();
  });
  $("#cmp-sel-a")?.addEventListener("change", (e) => {
    cmpA = e.target.value === "" ? -1 : +e.target.value;
    cmpInitialized = true;
    renderCompare();
  });
  $("#cmp-sel-b")?.addEventListener("change", (e) => {
    cmpB = e.target.value === "" ? -1 : +e.target.value;
    cmpInitialized = true;
    renderCompare();
  });
  $("#card-pin-a")?.addEventListener("click", () => {
    if (selected < 0 || scene.state.history || (selected === data.n && scene.state.sep19)) return;
    cmpA = cmpA === selected ? -1 : selected;
    cmpInitialized = true;
    syncCompareBadge();
    syncCardCompareButtons();
    if ($("#compare-modal") && !$("#compare-modal").hidden) renderCompare();
  });
  $("#card-pin-b")?.addEventListener("click", () => {
    if (selected < 0 || scene.state.history || (selected === data.n && scene.state.sep19)) return;
    cmpB = cmpB === selected ? -1 : selected;
    cmpInitialized = true;
    syncCompareBadge();
    syncCardCompareButtons();
    if ($("#compare-modal") && !$("#compare-modal").hidden) renderCompare();
  });
  $('[data-layer="rupture"]').addEventListener("change", (e) => {
    stopRupture();
    if (e.target.checked) {
      const m = currentRupture();
      scene.setRuptureModel(m);
      scene.setRuptureTime(m.duration + 2);
      $("#rupture-out").textContent = t("rupture.layerOn", { s: Math.round(m.duration) });
    } else {
      $("#rupture-out").textContent = ruptureIdleText();
    }
  });
  all("[data-chart-expand]").forEach((b) => b.addEventListener("click", () => {
    openChartModal(b.dataset.chartExpand, b);
  }));
  all("[data-chart-tab]").forEach((b) => b.addEventListener("click", () => {
    openChartModal(b.dataset.chartTab);
  }));
  all("[data-chart-close]").forEach((node) => node.addEventListener("click", closeChartModal));
  wireSearch();
  wirePanelSections();
  wirePWA();
}

function wirePanelSections() {
  const secs = all("#panel details.psec");
  if (!secs.length) return;
  const mq = window.matchMedia("(max-width: 900px)");
  const secStats = $("#sec-stats");
  const apply = () => {
    for (const d of secs) {
      d.open = mq.matches ? d.id === "sec-stats" : true;
    }
    if (secStats?.open) { renderDepthScatter(); renderSlabProfile(); }
  };
  apply();
  if (mq.addEventListener) mq.addEventListener("change", apply);
  else if (mq.addListener) mq.addListener(apply);
  secStats?.addEventListener("toggle", () => {
    if (secStats.open) { renderDepthScatter(); renderSlabProfile(); }
  });
}

// ------------------------------------------------------------------ arranque
loadData((p) => { $("#loadbar").style.width = Math.round(p * 100) + "%"; })
  .then((d) => {
    data = d;
    ruptureModel = data.rupture;
    applyStatic();
    syncLanguageButtons();
    const dateEl = $("#retrieved-date");
    if (dateEl) dateEl.textContent = retrievedDateText();
    buildLegend();
    buildRegionFilter();
    buildDepthHist();
    wireDepthScatter();
    wireSlabProfile();
    buildDepthNote();
    populateVolcanoList();
    populateRuptureList();
    scene = createScene({
      canvas: $("#canvas"), stage: $("#stage"), labelBox: $("#labels"), data,
      onPick: (i) => (i < 0 ? selectEvent(null) : selectEvent(i)),
      onHover: (i, x, y) => { if (i < 0) hideTip(); else showTip(i, x, y); },
      onVolcanoHover: (i, x, y) => { if (i < 0) hideTip(); else showVolcanoTip(i, x, y); },
      onVolcanoPick: (i) => selectVolcano(i),
      onUserMove: () => all("[data-view]").forEach((b) => press(b, false)),
      onCutChange: () => { syncCutUI(); scheduleCutRefresh(); },
      onCutEnd: flushCutRefresh,
    });
    const initialParams = new URLSearchParams(location.search);
    if (initialParams.has("debug")) window.__sismos = { scene, data, exportCanvas: buildExportCanvas };
    wireUI();
    const mCap = /^#cap-(\d+)$/.exec(location.hash);
    goChapter(mCap ? Math.max(0, Math.min(CHAPTERS.length - 1, +mCap[1] - 1)) : 0);
    applyURLState(initialParams);
    wireLostGraphics();
    $("#loading").hidden = true;
  })
  .catch((err) => {
    console.error(err);
    $("#loading").hidden = true;
    const box = $("#error");
    box.hidden = false;
    box.textContent = t("load.error", { msg: err.message });
  });
