// Lógica de la página: línea de tiempo, historia, controles, ficha y leyenda.
import {
  loadData, secs, toDate, fmtDate, fmtDateTime, fmtInt, depthHex, depthClass, magDiameter, EPOCH,
  cutLimit, cutGeometry, lonOf, latOf, prettyVolcanoName,
} from "./data.js";
import { createScene } from "./scene.js";
import { CHAPTERS } from "./story.js";

const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const press = (b, on) => b.setAttribute("aria-pressed", String(on));
const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

const spans = {
  all: {
    t0: secs(2000), t1: secs(2026), steps: 312, seconds: 34,
    at: (k) => secs(2000) + k * (secs(2026) - secs(2000)) / 312,
    ticks: [2000, 2005, 2010, 2015, 2020, 2025].map((y) => [secs(y), String(y)]),
  },
  "2025": {
    t0: secs(2025), t1: secs(2026), steps: 365, seconds: 16,
    at: (k) => secs(2025) + k * 86400,
    ticks: ["ene", "mar", "may", "jul", "sep", "nov"].map((s, i) => [secs(2025, i * 2), s]),
  },
  sep2017: {
    t0: secs(2017, 8), t1: secs(2017, 9), steps: 120, seconds: 18,
    at: (k) => secs(2017, 8) + k * 21600,
    ticks: [[1, "1 sep"], [8, "8"], [15, "15"], [22, "22"], [29, "29"]].map(([d, s]) => [secs(2017, 8, d), s]),
  },
  abr2010: {
    t0: secs(2010, 3), t1: secs(2010, 4), steps: 120, seconds: 16,
    at: (k) => secs(2010, 3) + k * 21600,
    ticks: [[1, "1 abr"], [8, "8"], [15, "15"], [22, "22"], [29, "29"]].map(([d, s]) => [secs(2010, 3, d), s]),
  },
  sep1985: {
    t0: secs(1985, 8, 19), t1: secs(1985, 9, 19), steps: 120, seconds: 16,
    at: (k) => secs(1985, 8, 19) + k * 21600,
    ticks: [[19, "19 sep"], [21, "21"], [24, "24"], [27, "27"], [30, "30"], [3, "3 oct"], [9, "9"], [15, "15"]]
      .map(([d, s]) => [d <= 30 ? secs(1985, 8, d) : secs(1985, 9, d), s]),
  },
};

const fmtMonthYear = new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" });

const fmtLocal = new Intl.DateTimeFormat("es-MX", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "America/Mexico_City",
});

let data, scene;
let span, k = 0, playing = null, chapter = 0, selected = -1, volcanoSel = -1, rupturePlaying = null, ruptureModel = null;
let ruptureLoadToken = 0;

// ------------------------------------------------------------------ timeline
function buildHistogram() {
  if (!span) return;
  const bins = span.key === "all" ? span.steps : 120;
  const counts = new Array(bins).fill(0);
  const minMag = scene ? scene.state.minMag : 4.5;
  const classOn = scene ? scene.state.classOn : [1, 1, 1, 1];
  const ds = scene && scene.state.history ? data.history : data;
  for (let i = 0; i < ds.n; i++) {
    const t = ds.time[i];
    if (t < span.t0 || t >= span.t1 || ds.mag[i] < minMag || !classOn[depthClass(ds.depth[i])]) continue;
    counts[Math.min(bins - 1, Math.floor((t - span.t0) / (span.t1 - span.t0) * bins))]++;
  }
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

function updateStats() {
  if (!span || !scene) return;
  const ds = scene.state.history ? data.history : data;
  const { minMag, classOn, t0, t1 } = scene.state;
  const counts = [0, 0, 0, 0];
  let total = 0;
  for (let i = 0; i < ds.n; i++) {
    const t = ds.time[i];
    if (t < t0 || t > t1 || ds.mag[i] < minMag) continue;
    const c = depthClass(ds.depth[i]);
    counts[c]++;
    if (classOn[c]) total++;
  }
  all("[data-class]").forEach((b) => {
    const c = +b.dataset.class;
    const on = classOn[c] ? "true" : "false";
    if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    setText(b.querySelector(".count"), fmtInt(counts[c]));
    b.classList.toggle("off", !classOn[c]);
  });
  const label = $("#count-label");
  if (label) {
    const text = fmtInt(total) + " sismos de magnitud ≥ M " + minMag;
    setText(label, text);
    const timeEl = $("#time");
    if (timeEl) {
      const aria = $("#time-label").textContent + " · " + text;
      if (timeEl.getAttribute("aria-valuetext") !== aria) timeEl.setAttribute("aria-valuetext", aria);
    }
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
    btn.title = prettyVolcanoName(v.name) + " · erupción " + eruptionText(e) + " (GVP)";
    btn.setAttribute("aria-label", btn.title);
    btn.addEventListener("click", (ev) => { ev.stopPropagation(); selectVolcano(e.v); });
    marks.push(btn);
  }
  box.replaceChildren(...marks);
}

function buildTicks() {
  const box = $("#ticks");
  box.replaceChildren(...span.ticks.map(([t, text]) => {
    const s = el("span", { textContent: text });
    const pct = Math.max(0, Math.min(1, (t - span.t0) / (span.t1 - span.t0))) * 100;
    s.style.left = `clamp(20px, ${pct}%, calc(100% - 20px))`;
    return s;
  }));
}

function buildBigMarks() {
  const box = $("#big");
  if (!box || !span || !scene) return;
  const hist = !!scene.state.history;
  const ds = hist ? data.history : data;
  const marks = [];
  for (let i = 0; i < ds.n; i++) {
    if (ds.mag[i] < 7 || !scene.state.classOn[depthClass(ds.depth[i])]) continue;
    const t = ds.time[i];
    if (t < span.t0 || t > span.t1) continue;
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
  if (span.key === "all") return k >= span.steps ? "2000 – 2025" : "hasta " + fmtMonthYear.format(toDate(now)).replace(".", "");
  if (span.key === "2025") return fmtDate(k >= span.steps ? span.t1 - 43200 : now);
  if (span.key === "sep1985") return k >= span.steps ? "19 sep – 18 oct 1985" : fmtDateTime(now);
  return fmtDateTime(k >= span.steps ? span.t1 - 60 : now);
}

function syncSpanButtons() {
  const hist = !!(scene && scene.state.history);
  all("[data-span]").forEach((b) => {
    b.disabled = b.dataset.span === "sep1985" ? !hist : hist;
  });
}

function applyTime() {
  const now = span.at(k);
  const t1 = k >= span.steps ? span.t1 : Math.max(now, span.t0);
  scene.setTime(span.t0, t1);
  setText($("#time-label"), timeText(now));
  updateHistProgress();
  updateStats();
}

function stopPlay() {
  if (!playing) return;
  cancelAnimationFrame(playing.raf);
  playing = null;
  press($("#play"), false);
  $("#play").textContent = "▶ Reproducir";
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
  if (k >= span.steps) { k = 0; $("#time").value = 0; applyTime(); }
  playing = { from: k, start: performance.now(), raf: 0 };
  press($("#play"), true);
  $("#play").textContent = "❚❚ Pausa";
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
  return year + " · M " + m.mag.toFixed(1) + " · " + place + " (" + patchCount(m) + " parches)";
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
  return patchCount(m) + " parches · " + Math.round(m.duration) + " s · máx " + m.maxSlip.toFixed(1) + " m";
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
  $("#rupture-play").textContent = "▶ Animar";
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
    $("#rupture-out").textContent = "Ruptura completa · " + Math.round(dur) + " s";
    return;
  }
  scene.setRuptureTime(0);
  press($("#rupture-play"), true);
  $("#rupture-play").textContent = "↻ Repetir";
  $("#rupture-out").textContent = "t = 0 s · dura " + Math.round(dur) + " s";
  const t0 = performance.now();
  const step = (now) => {
    if (!rupturePlaying) return;
    const t = Math.min(end, (now - t0) / 1000 * end / realSec);
    scene.setRuptureTime(t);
    $("#rupture-out").textContent = t >= end
      ? "Ruptura completa · " + Math.round(dur) + " s"
      : "t = " + Math.round(t) + " s · dura " + Math.round(dur) + " s";
    if (t >= end) { stopRupture(); return; }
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
    el("strong", { textContent: ds.places[idx] || "Sismo" }),
    el("span", { textContent: "M " + ds.mag[idx].toFixed(1) + (mt ? " · " + mt : "") + " · " + ds.depth[idx].toFixed(1) + " km" }),
    el("span", { textContent: fmtDateTime(ds.time[idx]) }),
    el("em", { textContent: "Clic para ver la ficha" }),
  );
  tip.hidden = false;
  placeTip(tip, clientX, clientY);
}

// ------------------------------------------------------------------ volcanes
function lastEruptionText(y) {
  if (y == null) return "Sin fecha";
  return y <= 0 ? "≈ " + Math.abs(y) + " a. C." : String(y);
}
function eruptionYears(e) {
  const y0 = parseInt(e.start, 10);
  const y1 = toDate(e.to).getUTCFullYear();
  return e.ongoing ? y0 + "–en curso" : (y0 === y1 ? String(y0) : y0 + "–" + y1);
}
function eruptionText(e) {
  return eruptionYears(e) + (e.vei != null ? " (VEI " + e.vei + ")" : "");
}
function volcanoActiveAt(i, t) {
  return (data.eruptions?.byVolcano?.[i] || []).some((e) => e.from <= t && t <= e.to);
}
function showVolcanoTip(i, clientX, clientY) {
  const tip = $("#tip");
  const v = data.volcanoes[i];
  const kids = [
    el("strong", { textContent: prettyVolcanoName(v.name) }),
    el("span", { textContent: (v.country || "") + (v.elev != null ? " · " + fmtInt(v.elev) + " m" : "") }),
    el("span", { textContent: "Última erupción: " + lastEruptionText(v.last) }),
  ];
  if (scene && volcanoActiveAt(i, scene.state.t1)) {
    kids.push(el("span", { textContent: "En erupción en la fecha de la línea de tiempo" }));
  }
  kids.push(el("em", { textContent: "Clic para ver la ficha" }));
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
  const recent = vs.filter(isRecent).sort((a, b) => a.label.localeCompare(b.label, "es"));
  const others = vs.filter((v) => !isRecent(v)).sort((a, b) => a.label.localeCompare(b.label, "es"));
  if (recent.length) sel.append(el("optgroup", { label: "Con erupción desde 2000" }, ...recent.map(mk)));
  sel.append(el("optgroup", { label: "Otros" }, ...others.map(mk)));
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
  }
  hideTip();
  const v = data.volcanoes[idx];
  $("#vcard-title").textContent = prettyVolcanoName(v.name);
  $("#vcard-country").textContent = v.country || "—";
  $("#vcard-elev").textContent = v.elev != null ? fmtInt(v.elev) + " m" : "—";
  $("#vcard-last").textContent = lastEruptionText(v.last);
  $("#vcard-type").textContent = v.type ? "Tipo: " + v.type : "";
  const erEl = $("#vcard-eruptions");
  if (erEl) {
    const list = data.eruptions?.byVolcano?.[idx] || [];
    erEl.hidden = !list.length;
    if (list.length) erEl.textContent = "Erupciones GVP: " + list.map(eruptionText).join(" · ");
  }
  $("#vcard-link").href = "https://volcano.si.edu/volcano.cfm?vn=" + (v.num ?? "");
  if (list) list.value = String(idx);
  vc.hidden = false;
}

// ------------------------------------------------------------------ selección
function fmtPop(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + " M";
  if (n >= 1e3) return Math.round(n / 1e3) + " mil";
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
    ["IX+", (b[8] || 0) + (b[9] || 0), "MMI IX o más"],
  ];
  const maxV = Math.max(1, ...bands.map(([, v]) => v));
  const head = el("div", { className: "pager-head" });
  head.append(el("b", { textContent: "Población expuesta · PAGER" }));
  const alertNames = { green: "verde", yellow: "amarilla", orange: "naranja", red: "roja" };
  if (pg.alert && alertNames[pg.alert]) {
    head.append(el("span", { className: "pager-alert " + pg.alert, textContent: "Alerta " + alertNames[pg.alert] }));
  }
  if (pg.maxMmi != null) head.append(el("span", { textContent: "· MMI máx. " + pg.maxMmi.toFixed(1) }));
  const kids = [head];
  for (const [label, v, title] of bands) {
    if (v <= 0) continue;
    const row = el("div", { className: "pager-row" });
    row.title = title + ": " + fmtInt(Math.round(v)) + " personas expuestas (USGS PAGER)";
    const bar = el("span", { className: "pager-bar" });
    const fill = el("i");
    fill.style.width = (Math.sqrt(v / maxV) * 100).toFixed(1) + "%";
    bar.append(fill);
    row.append(el("span", { textContent: label }), bar, el("b", { textContent: fmtPop(v) }));
    kids.push(row);
  }
  if (pg.src === "xml") {
    kids.push(el("p", { className: "pager-note", textContent: "Evento antiguo: estimación agrupando ciudades por piso de MMI." }));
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
  if (selected < 0) { card.hidden = true; scene.setShake(-1); updateShakeUI(); return; }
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
  $("#card-title").textContent = ds.places[idx] || "Sismo";
  $("#card-mag").textContent = "M " + ds.mag[idx].toFixed(1) + (mt ? " · " + mt : "");
  $("#card-depth").textContent = ds.depth[idx].toFixed(1) + " km";
  $("#card-date").textContent = fmtDateTime(ds.time[idx]);
  $("#card-link").href = "https://earthquake.usgs.gov/earthquakes/eventpage/" + ds.ids[idx];
  let mechType = null;
  if (hist) mechType = ds.mech?.[idx] || null;
  else {
    const mech = data.mechByEvent?.get(idx);
    if (mech) mechType = mech.type;
  }
  const mechEl = $("#card-mech");
  if (mechEl) {
    const names = { inversa: "inversa (compresión)", normal: "normal (extensión)", transcurrente: "transcurrente (rumbo)" };
    mechEl.hidden = !mechType;
    if (mechType) mechEl.textContent = "Mecanismo: falla " + (names[mechType] || mechType) + (hist ? " · GCMT-USGS" : " · tensor USGS");
  }
  // profundidad relativa al techo de la losa Slab2 (redondeada a 5 km)
  const slabEl = $("#card-slab");
  if (slabEl) {
    const sd = data.slabDepthAt ? data.slabDepthAt(ds.lon[idx], ds.lat[idx]) : null;
    if (sd != null) {
      const rel = Math.round((ds.depth[idx] - sd) / 5) * 5;
      slabEl.hidden = false;
      slabEl.textContent = rel === 0
        ? "≈ al nivel de la losa (Slab2)"
        : "≈ " + Math.abs(rel) + " km " + (rel > 0 ? "por debajo" : "por encima") + " de la losa (Slab2)";
    } else slabEl.hidden = true;
  }
  // sacudida máxima en tierra (ShakeMap)
  const shakeEl = $("#card-shake");
  if (shakeEl) {
    if (shake) {
      shakeEl.hidden = false;
      shakeEl.textContent = "Sacudida máxima en tierra: MMI " + (shake.maxLand ?? shake.maxGrid).toFixed(1) + " · USGS ShakeMap";
    } else if (!hist && data.mag[idx] >= 6) {
      shakeEl.hidden = false;
      shakeEl.textContent = "Sin ShakeMap del USGS para este sismo";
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
    locEl.textContent = "Hora local (CDMX): " + fmtLocal.format(toDate(ds.time[idx])).replace(".", "");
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
    if (rm) rupBtn.textContent = "Ver ruptura finita (" + patchCount(rm) + " parches · " + Math.round(rm.duration) + " s) →";
  }
  card.hidden = false;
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
  const txt = v < 1 ? "En su sitio" : Math.round(v) + " km";
  $("#lift-out").textContent = txt;
  $("#lift").setAttribute("aria-valuetext", txt);
}
const AZ_NAMES = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
function azCompass(az) {
  return AZ_NAMES[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
}
function cutLabel(c) {
  const geo = cutGeometry(c.az, c.offset);
  if (!geo) return "Corte fuera del bloque";
  const lon = lonOf(geo.mid[0]), lat = latOf(geo.mid[1]);
  return "Conserva " + azCompass(c.az) + " · " + Math.abs(lat).toFixed(1) + "°N, " + Math.abs(lon).toFixed(1) + "°O";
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
  const txt = c.on ? cutLabel(c) : "Corte desactivado";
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
function syncAll() {
  syncLayers(); syncDepth(); syncMinMag(); syncLift(); syncCutUI(); syncSpanButtons(); updateShakeUI();
}
function markView(name) {
  all("[data-view]").forEach((b) => press(b, b.dataset.view === name));
}

function buildLegend() {
  const s = data.meta.facts.shallow;
  const rows = [
    ["0–70 km", depthHex[1], s.lt70 === 0],
    ["70–150 km", depthHex[2], s.d70_150 === 0],
    ["150–300 km", depthHex[3], s.d150_300 === 0],
    ["300 km o más", depthHex[4], s.ge300 === 0],
  ];
  $("#legend-depth").replaceChildren(...rows.map(([name, color, zero], k) => {
    const b = el("button", { type: "button" });
    b.dataset.class = String(k);
    b.setAttribute("aria-pressed", "true");
    b.title = "Mostrar u ocultar sismos de " + name;
    if (zero) b.classList.add("zero");
    const dot = el("i", { className: "dot" });
    dot.style.background = color;
    b.append(dot, el("span", { textContent: name }), el("span", { className: "count", textContent: "0" }));
    b.addEventListener("click", () => {
      if (!scene) return;
      const next = scene.state.classOn.map((v) => !!v);
      next[k] = !next[k];
      if (!next.some(Boolean)) return;
      scene.setClassOn(next);
      buildHistogram();
      buildBigMarks();
      updateStats();
    });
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
  box.textContent = "Aviso: el USGS redondea muchas profundidades. " + fmtInt(a10.n) + " sismos (" + pct + " %) figuran exactamente a 10 km"
    + (a10.m6 ? " (" + a10.m6 + " de ellos M 6+)" : "")
    + "; " + fmtInt(a33.n) + " a 33 km y " + fmtInt(a35.n) + " a 35 km.";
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
  cut(patch) { scene.setCut(patch); syncCutUI(); },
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
  const ch = CHAPTERS[chapter];
  $("#ch-kicker").textContent = ch.kicker;
  $("#ch-title").textContent = ch.title;
  $("#ch-body").textContent = ch.body;
  $("#ch-facts").replaceChildren(...ch.facts.map((t) => el("li", { textContent: t })));
  $("#prev").disabled = chapter === 0;
  $("#next").disabled = chapter === CHAPTERS.length - 1;
  $("#pips").replaceChildren(...CHAPTERS.map((ch, i) => {
    const b = el("button", { type: "button", title: "Capítulo " + (i + 1) + ": " + ch.title });
    b.setAttribute("aria-label", "Capítulo " + (i + 1) + ": " + ch.title);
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
  ruptureLoadToken++;
  selectEvent(null);
  selectVolcano(-1);
  scene.setLayers({ mechanisms: false, rupture: false });
  scene.setHistory(false);
  ruptureModel = data.rupture;
  scene.setRuptureModel(data.rupture);
  scene.setRuptureTime(data.rupture.duration + 2);
  scene.setMinMag(4.5);
  scene.setClassOn([1, 1, 1, 1]);
  scene.setSep19(false);
  if ($("#rupture-out")) $("#rupture-out").textContent = ruptureIdleText();
  CHAPTERS[chapter].apply(ctrl);
  renderChapter();
  markView(scene.state.viewName);
  syncAll();
  syncRuptureUI();
  try { history.replaceState(null, "", "#cap-" + (chapter + 1)); } catch { /* sin historial */ }
}

// ------------------------------------------------------------------ exportar imagen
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
  o.fillText("Datos: USGS ComCat · Slab2 (Hayes et al., 2018) · GMRT · GVP Smithsonian · PB2002 (Bird, 2003) · Natural Earth", padX, base.height + 75 * ratio);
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

// ------------------------------------------------------------------ eventos de UI
function wireUI() {
  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && t.closest && t.closest("input, button, select, textarea, summary, a")) return;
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
  }));
  all("[data-depth]").forEach((b) => b.addEventListener("click", () => {
    scene.setDepthScale(+b.dataset.depth);
    syncDepth();
  }));
  all("[data-minmag]").forEach((b) => b.addEventListener("click", () => {
    scene.setMinMag(+b.dataset.minmag);
    syncMinMag();
    buildHistogram();
    updateStats();
  }));
  $("#lift").addEventListener("input", (e) => {
    scene.setLift(+e.target.value);
    syncLift();
  });
  $("#cut-on").addEventListener("change", (e) => {
    scene.setCut({ on: e.target.checked });
    syncCutUI();
  });
  $("#cut-az").addEventListener("input", (e) => {
    scene.setCut({ az: +e.target.value });
    syncCutUI();
  });
  $("#cut-pos").addEventListener("input", (e) => {
    scene.setCut({ offset: +e.target.value });
    syncCutUI();
  });
  all("[data-view]").forEach((b) => b.addEventListener("click", () => {
    const name = b.dataset.view;
    if (name === "section" && !scene.state.cut.on) {
      scene.setCut({ on: true });
      syncCutUI();
    }
    scene.setView(name);
    markView(name);
  }));
  $("#prev").addEventListener("click", () => goChapter(chapter - 1));
  $("#next").addEventListener("click", () => goChapter(chapter + 1));
  all("[data-span]").forEach((b) => b.addEventListener("click", () => setSpan(b.dataset.span, "end")));
  $("#play").addEventListener("click", () => { if (playing) stopPlay(); else startPlay(); });
  $("#time").addEventListener("input", (e) => {
    stopPlay();
    k = +e.target.value;
    applyTime();
  });
  $("#card-close").addEventListener("click", () => selectEvent(null));
  $("#vcard-close").addEventListener("click", () => selectVolcano(-1));
  $("#reset-map").addEventListener("click", () => goChapter(0));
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
  $('[data-layer="rupture"]').addEventListener("change", (e) => {
    stopRupture();
    if (e.target.checked) {
      const m = currentRupture();
      scene.setRuptureModel(m);
      scene.setRuptureTime(m.duration + 2);
      $("#rupture-out").textContent = "Modelo completo · " + Math.round(m.duration) + " s";
    } else {
      $("#rupture-out").textContent = ruptureIdleText();
    }
  });
}

// ------------------------------------------------------------------ arranque
loadData((p) => { $("#loadbar").style.width = Math.round(p * 100) + "%"; })
  .then((d) => {
    data = d;
    ruptureModel = data.rupture;
    const dateEl = $("#retrieved-date");
    if (dateEl && data.meta.retrieved) {
      dateEl.textContent = fmtDate((Date.parse(data.meta.retrieved + "T00:00:00Z") - EPOCH) / 1000);
    }
    buildLegend();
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
      onCutChange: () => syncCutUI(),
    });
    if (new URLSearchParams(location.search).has("debug")) window.__sismos = { scene, data, exportCanvas: buildExportCanvas };
    wireUI();
    const mCap = /^#cap-(\d+)$/.exec(location.hash);
    goChapter(mCap ? Math.max(0, Math.min(CHAPTERS.length - 1, +mCap[1] - 1)) : 0);
    $("#loading").hidden = true;
  })
  .catch((err) => {
    console.error(err);
    $("#loading").hidden = true;
    const box = $("#error");
    box.hidden = false;
    box.textContent = "No se pudo cargar el mapa: " + err.message;
  });
