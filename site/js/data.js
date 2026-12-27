// Carga de datos y matemática de la escena. Unidades del mundo: kilómetros.
// x corre al este, y hacia arriba (0 = nivel del mar), z hacia el sur.
import { getLang, t } from "./i18n.js";

const BOUNDS = { west: -118, east: -86, south: 14, north: 33 };
const LON0 = (BOUNDS.west + BOUNDS.east) / 2; // -102
const LAT0 = (BOUNDS.south + BOUNDS.north) / 2; // 23.5
const KM_LAT = 111.195;
export const KM_LON = KM_LAT * Math.cos(LAT0 * Math.PI / 180); // 101.97 km/grado
export const HALF_X = (BOUNDS.east - BOUNDS.west) / 2 * KM_LON; // ~1632 km
export const HALF_Z = (BOUNDS.north - BOUNDS.south) / 2 * KM_LAT; // ~1056 km
export const FLOOR = 400; // profundidad del fondo del bloque, en km
export const RELIEF = 6; // exageración del relieve
export const LIFT_MAX = 120; // km que se puede levantar la superficie

export const xOf = lon => (lon - LON0) * KM_LON;
export const zOf = lat => (LAT0 - lat) * KM_LAT;
export const lonOf = x => LON0 + x / KM_LON;
export const latOf = z => LAT0 - z / KM_LAT;

// Zonas sísmicas principales (disjuntas) y el resto del bloque como "otros".
export const REGIONS = [
  { id: "guerrero",  west: -102.2, east: -98.5,  south: 15.8, north: 18.2 },
  { id: "oaxaca",    west: -98.5,  east: -94.0,  south: 14.5, north: 18.2 },
  { id: "chiapas",   west: -94.0,  east: -90.2,  south: 14.0, north: 18.0 },
  { id: "central",   west: -101.2, east: -96.8,  south: 18.2, north: 21.0 },
  { id: "michoacan", west: -105.6, east: -102.2, south: 17.5, north: 20.5 },
  { id: "baja",      west: -118.0, east: -107.0, south: 21.0, north: 33.0 },
];
export const OTHER_REGION = { id: "otros", exclude: true };
export const REGION_FILTERS = [...REGIONS, OTHER_REGION];
const inBox = (r, lon, lat) => lon >= r.west && lon < r.east && lat >= r.south && lat < r.north;
export const regionById = id => (id === OTHER_REGION.id ? OTHER_REGION : REGIONS.find(r => r.id === id) || null);
export const inRegion = (r, lon, lat) => {
  if (!r) return true;
  if (r.exclude) return !REGIONS.some(x => inBox(x, lon, lat));
  return inBox(r, lon, lat);
};

export const MECH_KEYS = ["inversa", "normal", "transcurrente"];
export const MECH_CODE = { inversa: 1, normal: 2, transcurrente: 3 };

// Corte vertical arbitrario: azimut de la normal en grados desde el norte
// (sentido horario; 0 conserva el norte, 90 el este). `offset` en km.
export function cutNormal(azDeg) {
  const a = azDeg * Math.PI / 180;
  return [Math.sin(a), -Math.cos(a)];
}
export function cutExtent(azDeg) {
  const [nx, nz] = cutNormal(azDeg);
  return Math.abs(nx) * HALF_X + Math.abs(nz) * HALF_Z;
}
export function cutLimit(azDeg) {
  return Math.max(1, Math.floor(cutExtent(azDeg) - 5));
}
export function cutGeometry(azDeg, offset) {
  const [nx, nz] = cutNormal(azDeg);
  const tx = -nz, tz = nx;
  const px = nx * offset, pz = nz * offset;
  let s0 = -Infinity, s1 = Infinity;
  if (Math.abs(tx) > 1e-6) {
    const a = (-HALF_X - px) / tx, b = (HALF_X - px) / tx;
    s0 = Math.max(s0, Math.min(a, b));
    s1 = Math.min(s1, Math.max(a, b));
  } else if (Math.abs(px) > HALF_X) return null;
  if (Math.abs(tz) > 1e-6) {
    const a = (-HALF_Z - pz) / tz, b = (HALF_Z - pz) / tz;
    s0 = Math.max(s0, Math.min(a, b));
    s1 = Math.min(s1, Math.max(a, b));
  } else if (Math.abs(pz) > HALF_Z) return null;
  if (!(s1 > s0)) return null;
  const at = s => [px + tx * s, pz + tz * s];
  return {
    nx, nz, tx, tz, s0, s1, len: s1 - s0,
    a: at(s0), b: at(s1), mid: at((s0 + s1) / 2),
  };
}

export const EPOCH = Date.UTC(2000, 0, 1);
export const secs = (y, m = 0, d = 1, h = 0) => (Date.UTC(y, m, d, h) - EPOCH) / 1000;
export const toDate = t => new Date(EPOCH + t * 1000);

// Clases y rampa de profundidad (km). Los mismos cortes y colores se usan en el shader.
export const depthBreaks = [70, 150, 300, Infinity];
export const depthClass = d => depthBreaks.findIndex(b => d < b);
export const depthHex = ["#a53f1a", "#cc5b22", "#ec8734", "#fbad58", "#ffe8bd"];

// La profundidad se estira a ×2 con una transición suave en los primeros 100 km,
// para que los sismos someros sigan bajo el relieve exagerado.
const gDepth = d => (d < 100 ? d * d / 200 : d - 50);
export const depthY = (d, k) => -(d + (k - 1) * gDepth(d));

// Diámetro del símbolo en km (el shader lo convierte a píxeles con la perspectiva).
export const magDiameter = m => 16 + Math.max(0, m - 4.5) * 12;

const NF = {
  es: new Intl.NumberFormat("es-MX"),
  nhe: new Intl.NumberFormat("es-MX"),
  en: new Intl.NumberFormat("en-US"),
  pt: new Intl.NumberFormat("pt-BR"),
};
export const fmtInt = n => (NF[getLang()] || NF.es).format(n);

const DF_DATE = {
  es: new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
  nhe: new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
  en: new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
  pt: new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
};
const DF_DATE_TIME = {
  es: new Intl.DateTimeFormat("es-MX", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "UTC",
  }),
  nhe: new Intl.DateTimeFormat("es-MX", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "UTC",
  }),
  en: new Intl.DateTimeFormat("en-US", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "UTC",
  }),
  pt: new Intl.DateTimeFormat("pt-BR", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "UTC",
  }),
};
const DF_MONTH_YEAR = {
  es: new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" }),
  nhe: new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" }),
  en: new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
  pt: new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" }),
};
export const fmtDate = seconds => (DF_DATE[getLang()] || DF_DATE.es).format(toDate(seconds)).replace(".", "");
export const fmtDateTime = seconds => (DF_DATE_TIME[getLang()] || DF_DATE_TIME.es).format(toDate(seconds)).replace(".", "") + " UTC";
export const fmtMonthYear = seconds => (DF_MONTH_YEAR[getLang()] || DF_MONTH_YEAR.es).format(toDate(seconds)).replace(".", "");

export const prettyVolcanoName = n => {
  const k = n.indexOf(", ");
  return k > 0 ? n.slice(k + 2) + " " + n.slice(0, k) : n;
};

export async function loadData(progress) {
  const files = [
    ["scene.json", "json"], ["events.json", "json"], ["layers.json", "json"], ["mechs.json", "json"],
    ["ruptures.json", "json"], ["rupture_us2000ahv0.json", "json"], ["pager.json", "json"],
    ["history1985.json", "json"], ["eruptions.json", "json"], ["shakemaps.json", "json"],
    ["quakes.bin", "arrayBuffer"], ["slab.bin", "arrayBuffer"], ["slab_thk.bin", "arrayBuffer"],
    ["terrain.bin", "arrayBuffer"],
  ];
  let done = 0;
  const get = async (name, type) => {
    const res = await fetch("data/" + name);
    if (!res.ok) throw new Error(t("data.loadError", { name, status: res.status }));
    const value = await res[type]();
    progress(++done / files.length);
    return value;
  };
  const [meta, events, layers, mechs, rupMeta, tehuRup, pagerRaw, history, erupRaw, shakeMeta,
    qb, sb, thkb, tb] = await Promise.all(files.map(([n, t]) => get(n, t)));
  const n = meta.count;
  const q = new DataView(qb);
  const lon = new Float32Array(n), lat = new Float32Array(n), depth = new Float32Array(n);
  const mag = new Float32Array(n), time = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    lon[i] = q.getFloat32(i * 20, true);
    lat[i] = q.getFloat32(i * 20 + 4, true);
    depth[i] = q.getFloat32(i * 20 + 8, true);
    mag[i] = q.getFloat32(i * 20 + 12, true);
    time[i] = q.getUint32(i * 20 + 16, true);
  }
  const terrain = new Int16Array(tb);
  const tm = meta.terrain;
  // Elevación (m) interpolada bilinealmente desde la rejilla de terreno.
  const elevAt = (lo, la) => {
    const fx = (lo - tm.lon0) / tm.step;
    const fy = (tm.lat0 - la) / tm.step;
    const i = Math.max(0, Math.min(tm.cols - 2, Math.floor(fx)));
    const j = Math.max(0, Math.min(tm.rows - 2, Math.floor(fy)));
    const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fy - j));
    const v = terrain[j * tm.cols + i] * (1 - a) * (1 - b)
      + terrain[j * tm.cols + i + 1] * a * (1 - b)
      + terrain[(j + 1) * tm.cols + i] * (1 - a) * b
      + terrain[(j + 1) * tm.cols + i + 1] * a * b;
    return v;
  };
  const hn = history.count;
  const hLon = new Float32Array(hn), hLat = new Float32Array(hn), hDepth = new Float32Array(hn);
  const hMag = new Float32Array(hn), hTime = new Float32Array(hn);
  for (let i = 0; i < hn; i++) {
    hLon[i] = history.lon[i];
    hLat[i] = history.lat[i];
    hDepth[i] = history.depth[i];
    hMag[i] = history.mag[i];
    hTime[i] = (history.time[i] - EPOCH) / 1000;
  }
  const historyData = {
    n: hn, lon: hLon, lat: hLat, depth: hDepth, mag: hMag, time: hTime,
    ids: history.ids, places: history.places, magTypes: history.magTypes,
    mech: history.mech || {}, featured: history.featured,
    cdmxKm: history.cdmxKm,
  };
  const slabArr = new Int16Array(sb);
  const slabThk = new Int16Array(thkb);
  const sm = meta.slab;
  // Profundidad (km) del techo de la losa Slab2 en el punto más cercano, o null si no hay modelo.
  const slabDepthAt = (lo, la) => {
    const c = Math.round((lo - sm.lon0) / sm.step), r = Math.round((sm.lat0 - la) / sm.step);
    if (r < 0 || r >= sm.rows || c < 0 || c >= sm.cols) return null;
    const v = slabArr[r * sm.cols + c];
    return v === -32768 ? null : v / 10;
  };
  const erupList = erupRaw.list || [];
  const erupByVolcano = {};
  for (const e of erupList) (erupByVolcano[e.v] ||= []).push(e);
  const rupModels = rupMeta.models || [];
  const ruptureCache = new Map([[tehuRup.id, tehuRup]]);
  const loadRuptureModel = async (id) => {
    if (ruptureCache.has(id)) return ruptureCache.get(id);
    const res = await fetch("data/rupture_" + id + ".json");
    if (!res.ok) throw new Error(t("data.ruptureError", { id, status: res.status }));
    const model = await res.json();
    ruptureCache.set(id, model);
    return model;
  };
  const shakemaps = { events: shakeMeta.events, grid: null, contours: null };
  let shakePromise = null;
  shakemaps.load = () => {
    if (shakemaps.grid) return Promise.resolve(shakemaps);
    if (!shakePromise) {
      const getRes = async (name) => {
        const res = await fetch("data/" + name);
        if (!res.ok) throw new Error(t("data.loadError", { name, status: res.status }));
        return res;
      };
      shakePromise = Promise.all([
        getRes("shakemaps.bin").then((r) => r.arrayBuffer()),
        getRes("shakemaps_contours.json").then((r) => r.json()),
      ]).then(([buf, contours]) => {
        shakemaps.grid = new Int8Array(buf);
        shakemaps.contours = contours;
        return shakemaps;
      }).catch((err) => { shakePromise = null; throw err; });
    }
    return shakePromise;
  };
  return {
    meta, n, lon, lat, depth, mag, time,
    ids: events.ids, places: events.places, magTypes: events.magTypes,
    slab: slabArr, slabThk, terrain, elevAt, slabDepthAt,
    volcanoes: layers.volcanoes, plates: layers.plates, coast: layers.coast, labels: layers.labels,
    mechs, mechByEvent: new Map(mechs.entries.map((e) => [e.i, e])),
    mechCell: new Map(mechs.entries.map((e, k) => [e.i, k])), rupture: tehuRup,
    ruptures: { models: rupModels, byEvent: new Map(rupModels.map((m) => [m.i, m])), loadModel: loadRuptureModel },
    pager: pagerRaw.events || {},
    history: historyData,
    shakemaps,
    eruptions: { list: erupList, byVolcano: erupByVolcano },
  };
}
