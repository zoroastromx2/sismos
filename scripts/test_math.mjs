import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HALF_X, HALF_Z, zOf, cutNormal, cutExtent, cutLimit, cutGeometry, depthClass, depthY,
  secs, fmtInt, fmtDate, fmtDateTime, fmtMonthYear, REGIONS, REGION_FILTERS, inRegion,
} from "../site/js/data.js";
import {
  STRINGS, t, setLang, getLang, getLocale, translateMapLabel, monthShort,
} from "../site/js/i18n.js";
import { CHAPTERS } from "../site/js/story.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("cutNormal keeps the expected side per azimuth", () => {
  assert.deepEqual(cutNormal(0).map((v) => Math.round(v) || 0), [0, -1]); // keeps north
  assert.deepEqual(cutNormal(90).map((v) => Math.round(v) || 0), [1, 0]); // keeps east
  for (const az of [0, 45, 120, 175]) near(Math.hypot(...cutNormal(az)), 1, 1e-12);
  near(cutExtent(0), HALF_Z);
  near(cutExtent(90), HALF_X);
  near(cutExtent(45), (HALF_X + HALF_Z) * Math.SQRT1_2);
});

test("cutGeometry returns a valid chord inside the block", () => {
  const lat = 15.4, offset = -zOf(lat);
  const g = cutGeometry(0, offset);
  assert.ok(g);
  near(g.a[1], zOf(lat)); near(g.b[1], zOf(lat));
  near(g.len, 2 * HALF_X);
  near(g.mid[0], 0);
  for (const [az, off] of [[45, 0], [120, 300], [175, -200]]) {
    const [nx, nz] = cutNormal(az);
    const c = cutGeometry(az, off);
    assert.ok(c);
    near(nx * c.a[0] + nz * c.a[1], off);
    near(nx * c.b[0] + nz * c.b[1], off);
    near(nx * c.mid[0] + nz * c.mid[1], off);
    for (const p of [c.a, c.b, c.mid]) {
      assert.ok(Math.abs(p[0]) <= HALF_X + 1e-6 && Math.abs(p[1]) <= HALF_Z + 1e-6);
    }
    assert.ok(c.len > 0);
  }
  assert.equal(cutGeometry(0, HALF_Z + 1), null);
  assert.ok(cutGeometry(0, HALF_Z - 1));
  for (const az of [0, 45, 120, 175]) {
    assert.ok(cutLimit(az) < cutExtent(az));
    assert.ok(cutGeometry(az, cutLimit(az)));
    assert.ok(cutGeometry(az, -cutLimit(az)));
  }
});

test("depth classes and x1/x2 mapping", () => {
  assert.deepEqual([0, 69.9, 70, 149.9, 150, 299.9, 300, 400].map(depthClass), [0, 0, 1, 1, 2, 2, 3, 3]);
  near(depthY(50, 1), -50);
  near(depthY(50, 2), -62.5);
  near(depthY(150, 2), -250);
  near(depthY(0, 2), 0);
  near(depthY(99.999, 2), depthY(100, 2), 0.02);
});

test("i18n dictionaries have matching non-empty keys and placeholders", () => {
  const esKeys = Object.keys(STRINGS.es).sort();
  const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const lang of ["nhe", "en", "pt"]) {
    const keys = Object.keys(STRINGS[lang]).sort();
    assert.deepEqual(keys, esKeys, `key mismatch for ${lang}`);
    for (const key of esKeys) {
      assert.ok(STRINGS.es[key].trim(), `empty es.${key}`);
      assert.ok(STRINGS[lang][key].trim(), `empty ${lang}.${key}`);
      assert.deepEqual(vars(STRINGS[lang][key]), vars(STRINGS.es[key]), `placeholder mismatch in ${lang}.${key}`);
    }
  }
  try {
    setLang("es", { persist: false, updateURL: false });
    assert.equal(t("count.many", { n: "3,015", m: 4.5 }), "3,015 sismos de magnitud ≥ M 4.5");
    assert.equal(t("rupture.complete", { s: 99 }), "Ruptura completa · 99 s");
    setLang("en", { persist: false, updateURL: false });
    assert.equal(t("count.many", { n: "3,015", m: 4.5 }), "3,015 earthquakes of magnitude ≥ M 4.5");
    assert.equal(t("rupture.complete", { s: 99 }), "Rupture complete · 99 s");
    assert.equal(t("depth.noteM6", { n: 12 }), " (12 of them M 6+)");
    setLang("nhe", { persist: false, updateURL: false });
    assert.ok(t("count.many", { n: "3,015", m: 4.5 }).includes("3,015"));
    assert.ok(t("meta.title").startsWith("Bajo México"));
    setLang("pt", { persist: false, updateURL: false });
    assert.ok(t("count.many", { n: "3.015", m: 4.5 }).includes("3.015"));
    assert.ok(t("meta.title").startsWith("Bajo México"));
  } finally {
    setLang("es", { persist: false, updateURL: false });
  }
});

test("i18n locales format dates, numbers, map labels and months", () => {
  try {
    setLang("es", { persist: false, updateURL: false });
    assert.equal(getLang(), "es");
    assert.equal(getLocale(), "es-MX");
    assert.equal(fmtInt(3015), "3,015");
    assert.equal(fmtDate(secs(2026, 11, 24)), "24 dic 2026");
    assert.equal(fmtDateTime(secs(1985, 8, 19, 13)), "19 sep 1985, 13:00 UTC");
    assert.equal(fmtMonthYear(secs(2017, 8)), "sep 2017");
    assert.equal(monthShort(0), "ene");
    assert.equal(translateMapLabel("Ciudad de México"), "Ciudad de México");
    assert.equal(translateMapLabel("Fosa Mesoamericana"), "Fosa Mesoamericana");

    setLang("nhe", { persist: false, updateURL: false });
    assert.equal(getLang(), "nhe");
    assert.equal(getLocale(), "es-MX");
    assert.equal(fmtInt(3015), "3,015");
    assert.equal(fmtDate(secs(2026, 11, 24)), "24 dic 2026");
    assert.equal(monthShort(0), "ene");
    assert.equal(translateMapLabel("Ciudad de México"), "Altepetl México");
    assert.equal(translateMapLabel("Guatemala"), "Guatemala");

    setLang("en", { persist: false, updateURL: false });
    assert.equal(getLang(), "en");
    assert.equal(getLocale(), "en-US");
    assert.equal(fmtInt(3015), "3,015");
    assert.equal(fmtDate(secs(2026, 11, 24)), "Dec 24, 2026");
    assert.equal(fmtDateTime(secs(1985, 8, 19, 13)), "Sep 19, 1985, 13:00 UTC");
    assert.equal(fmtMonthYear(secs(2017, 8)), "Sep 2017");
    assert.equal(monthShort(0), "Jan");
    assert.equal(translateMapLabel("México"), "Mexico");
    assert.equal(translateMapLabel("Ciudad de México"), "Mexico City");
    assert.equal(translateMapLabel("Golfo de México"), "Gulf of Mexico");
    assert.equal(translateMapLabel("Océano Pacífico"), "Pacific Ocean");
    assert.equal(translateMapLabel("Fosa Mesoamericana"), "Middle America Trench");
    assert.equal(translateMapLabel("Guatemala"), "Guatemala");

    setLang("pt", { persist: false, updateURL: false });
    assert.equal(getLang(), "pt");
    assert.equal(getLocale(), "pt-BR");
    assert.equal(fmtInt(3015), "3.015");
    assert.match(fmtDate(secs(2026, 11, 24)), /24.*dez.*2026/i);
    assert.equal(monthShort(0), "jan");
    assert.equal(translateMapLabel("Ciudad de México"), "Cidade do México");
    assert.equal(translateMapLabel("Golfo de México"), "Golfo do México");
    assert.equal(translateMapLabel("Océano Pacífico"), "Oceano Pacífico");
    assert.equal(translateMapLabel("Fosa Mesoamericana"), "Fossa Mesoamericana");
  } finally {
    setLang("es", { persist: false, updateURL: false });
  }
});

test("region filters are a disjoint partition of the catalog", () => {
  const buf = readFileSync(new URL("../site/data/quakes.bin", import.meta.url));
  const n = buf.length / 20;
  const counts = new Array(REGION_FILTERS.length).fill(0);
  for (let i = 0; i < n; i++) {
    const lon = buf.readFloatLE(i * 20), lat = buf.readFloatLE(i * 20 + 4);
    const hits = REGION_FILTERS.map((r, k) => (inRegion(r, lon, lat) ? k : -1)).filter((k) => k >= 0);
    assert.equal(hits.length, 1, `event ${i} matched ${hits.length} regions`);
    counts[hits[0]]++;
  }
  assert.equal(counts.reduce((a, b) => a + b, 0), n);
  assert.ok(counts[REGIONS.length] > 0, "there should be events in Otros");
});

test("all 13 story chapters have matching ES/NHE/EN/PT copy", () => {
  assert.equal(CHAPTERS.length, 13);
  for (const [i, chapter] of CHAPTERS.entries()) {
    assert.equal(typeof chapter.apply, "function", `chapter ${i + 1} apply`);
    for (const lang of ["es", "nhe", "en", "pt"]) {
      const c = chapter[lang];
      assert.ok(c, `chapter ${i + 1} ${lang}`);
      for (const key of ["kicker", "title", "body"]) {
        assert.equal(typeof c[key], "string", `chapter ${i + 1} ${lang}.${key}`);
        assert.ok(c[key].trim(), `chapter ${i + 1} ${lang}.${key} empty`);
      }
      assert.ok(Array.isArray(c.facts) && c.facts.length > 0, `chapter ${i + 1} ${lang}.facts`);
      for (const fact of c.facts) assert.ok(typeof fact === "string" && fact.trim());
      assert.equal(c.facts.length, chapter.es.facts.length, `chapter ${i + 1} ${lang} facts length`);
    }
  }
});
