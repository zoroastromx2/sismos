import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "site");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".css": "text/css; charset=utf-8", ".bin": "application/octet-stream",
  ".png": "image/png", ".woff2": "font/woff2",
};

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(c)) return c;
  for (const cmd of ["google-chrome", "chromium", "chrome", "msedge"]) {
    const r = spawnSync(cmd, ["--version"], { stdio: "ignore" });
    if (r.status === 0) return cmd;
  }
  return null;
}

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/") rel = "/index.html";
      const file = path.resolve(root, "." + rel);
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404); res.end("not found"); return;
      }
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function dump(browser, url, extra = []) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sismos-smoke-"));
  try {
    const out = await new Promise((resolve, reject) => {
      const child = spawn(browser, [
        "--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--no-first-run",
        "--no-default-browser-check", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1200,800",
        "--virtual-time-budget=6000", "--dump-dom", `--user-data-dir=${profile}`, ...extra, url,
      ]);
      let stdout = "", stderr = "";
      const timer = setTimeout(() => { child.kill(); reject(new Error("browser timeout")); }, 30000);
      child.stdout.on("data", (d) => { stdout += d; });
      child.stderr.on("data", (d) => { stderr += d; });
      child.on("error", (err) => { clearTimeout(timer); reject(err); });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code !== 0) reject(new Error(`browser failed (${code}): ${stderr.slice(0, 400)}`));
        else resolve(stdout);
      });
    });
    return out;
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

function textOf(dom, id) {
  const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(dom);
  return m ? m[1].trim() : "";
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Cliente WebSocket mínimo para CDP (sin depender de WebSocket global de Node).
function connectWs(wsUrl) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const req = http.request({
      hostname: u.hostname, port: u.port, path: u.pathname + u.search,
      headers: {
        Connection: "Upgrade", Upgrade: "websocket",
        "Sec-WebSocket-Key": crypto.randomBytes(16).toString("base64"),
        "Sec-WebSocket-Version": "13",
      },
    });
    req.on("error", reject);
    req.on("response", (res) => reject(new Error("websocket upgrade failed (" + res.statusCode + ")")));
    req.on("upgrade", (_res, socket, head) => {
      const handlers = [];
      const emit = (msg) => { for (const fn of handlers) fn(msg); };
      const sendFrame = (opcode, payload) => {
        const len = payload.length;
        let header;
        if (len < 126) {
          header = Buffer.from([0x80 | opcode, 0x80 | len]);
        } else if (len < 65536) {
          header = Buffer.alloc(4);
          header[0] = 0x80 | opcode; header[1] = 0x80 | 126; header.writeUInt16BE(len, 2);
        } else {
          header = Buffer.alloc(10);
          header[0] = 0x80 | opcode; header[1] = 0x80 | 127; header.writeBigUInt64BE(BigInt(len), 2);
        }
        const mask = crypto.randomBytes(4);
        const masked = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i & 3];
        socket.write(Buffer.concat([header, mask, masked]));
      };
      let buf = Buffer.alloc(0), frag = [];
      const feed = (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        for (;;) {
          if (buf.length < 2) return;
          const b0 = buf[0], b1 = buf[1], opcode = b0 & 0x0f, fin = !!(b0 & 0x80);
          let len = b1 & 0x7f, off = 2;
          if (len === 126) {
            if (buf.length < 4) return;
            len = buf.readUInt16BE(2); off = 4;
          } else if (len === 127) {
            if (buf.length < 10) return;
            len = Number(buf.readBigUInt64BE(2)); off = 10;
          }
          const masked = !!(b1 & 0x80);
          if (masked) off += 4;
          if (buf.length < off + len) return;
          let payload = buf.subarray(off, off + len);
          if (masked) {
            const mask = buf.subarray(off - 4, off);
            payload = Buffer.from(payload.map((v, i) => v ^ mask[i & 3]));
          }
          buf = buf.subarray(off + len);
          if (opcode === 0x8) { socket.end(); return; }
          if (opcode === 0x9) { sendFrame(0xA, payload); continue; }
          if (opcode === 0xA) continue;
          if (opcode === 0x1 || opcode === 0x0) {
            frag.push(payload);
            if (fin) {
              const text = Buffer.concat(frag).toString("utf8");
              frag = [];
              emit(JSON.parse(text));
            }
          }
        }
      };
      socket.on("error", () => {});
      socket.on("data", feed);
      if (head?.length) feed(head);
      resolve({
        send: (text) => sendFrame(0x1, Buffer.from(text)),
        onMessage: (fn) => handlers.push(fn),
        close: () => { try { socket.end(); } catch { /* ya cerrado */ } },
      });
    });
    req.end();
  });
}

async function launchCdp(browser, url, extra = []) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sismos-cdp-"));
  const child = spawn(browser, [
    "--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--no-first-run",
    "--no-default-browser-check", "--use-gl=angle", "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1200,800",
    "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${profile}`, ...extra, url,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d; });
  let ws;
  const cleanup = async () => {
    try { ws?.close(); } catch { /* ya cerrado */ }
    if (child.exitCode === null) {
      child.kill();
      await Promise.race([new Promise((resolve) => child.once("close", resolve)), sleep(2000)]);
    }
    for (let i = 0; i < 10; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(200); }
    }
  };
  try {
    const portFile = path.join(profile, "DevToolsActivePort");
    const deadline = Date.now() + 20000;
    while (!fs.existsSync(portFile)) {
      if (child.exitCode !== null) throw new Error("browser exited: " + stderr.slice(0, 400));
      if (Date.now() > deadline) throw new Error("devtools port timeout");
      await sleep(100);
    }
    const port = fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0].trim();
    let target = null;
    for (let i = 0; i < 100 && !target; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        target = list.find((x) => x.type === "page");
      } catch { /* aún arrancando */ }
      if (!target) await sleep(100);
    }
    if (!target) throw new Error("no page target");
    ws = await connectWs(target.webSocketDebuggerUrl);
    let seq = 0;
    const pending = new Map();
    ws.onMessage((msg) => {
      if (!msg.id || !pending.has(msg.id)) return;
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++seq;
      const finish = (fn) => (value) => { clearTimeout(timer); pending.delete(id); fn(value); };
      const timer = setTimeout(() => { pending.delete(id); reject(new Error("CDP timeout: " + method)); }, 30000);
      pending.set(id, { resolve: finish(resolve), reject: finish(reject) });
      ws.send(JSON.stringify({ id, method, params }));
    });
    await send("Page.enable").catch(() => {});
    const evaluate = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error("eval: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    };
    const waitFor = async (expression, timeout = 20000) => {
      const start = Date.now();
      for (;;) {
        let value = "";
        try { value = await evaluate(expression); } catch { value = ""; }
        if (value) return value;
        if (Date.now() - start > timeout) throw new Error("timeout waiting for " + expression);
        await sleep(100);
      }
    };
    const waitReady = async () => {
      const r = await waitFor(`(() => {
        const l = document.querySelector("#loading"), e = document.querySelector("#error");
        if (e && !e.hidden) return "error:" + e.textContent;
        return l && l.hidden && document.querySelector("#ch-title")?.textContent ? "ok" : "";
      })()`);
      if (r !== "ok") throw new Error(r);
    };
    return { evaluate, waitFor, waitReady, send, close: cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

const DOM_SNAPSHOT = `(() => {
  const q = (s) => document.querySelector(s);
  const text = (s) => q(s)?.textContent ?? "";
  const attr = (s, a) => q(s)?.getAttribute(a) ?? "";
  const texts = (s) => [...document.querySelectorAll(s)].map((n) => n.textContent);
  const press = (s) => attr(s, "aria-pressed");
  return {
    lang: document.documentElement.lang, title: document.title, metaDesc: attr('meta[name="description"]', "content"),
    stored: localStorage.getItem("sismos.lang"), search: location.search, hash: location.hash,
    brand: text(".brand"), h1: text("#story h1"), overline: text(".overline"), lede: text(".lede"),
    navLabel: attr(".top nav", "aria-label"), reset: text("#reset-map"), resetTitle: attr("#reset-map", "title"),
    sourcesLink: text('.top nav a[href="#fuentes"]'), exportText: text("#export"), exportTitle: attr("#export", "title"),
    langLabel: attr(".lang-switch", "aria-label"), esPressed: press('[data-lang="es"]'), enPressed: press('[data-lang="en"]'),
    storyLabel: attr("#story", "aria-label"), notesSummary: text(".notes summary"), notesP1: text(".notes p"),
    prevTitle: attr("#prev", "title"), prevAria: attr("#prev", "aria-label"),
    nextTitle: attr("#next", "title"), nextAria: attr("#next", "aria-label"),
    pipsLabel: attr("#pips", "aria-label"), pip5Title: attr("#pips button:nth-child(5)", "title"), pip5Aria: attr("#pips button:nth-child(5)", "aria-label"),
    chKicker: text("#ch-kicker"), chTitle: text("#ch-title"), chBody: text("#ch-body"), chFacts: texts("#ch-facts li"),
    stageLabel: attr("#stage", "aria-label"), canvasAria: attr("#canvas", "aria-label"), hint: text("#hint"),
    panelLabel: attr("#panel", "aria-label"),
    layerTerrain: text('[data-layer="terrain"] + span'), layerSlab: text('[data-layer="slab"] + span'),
    landLabel: text('[data-layer="terrain"] + span'), volcanoLabelsLabel: text('[data-layer="volcanoLabels"] + span'),
    mechTitle: attr('label[data-i18n-title="layer.mechanismsTitle"]', "title"),
    shakingTitle: attr('label[data-i18n-title="layer.shakingTitle"]', "title"),
    volcLabelTitle: attr('label[data-i18n-title="layer.volcanoLabelsTitle"]', "title"),
    volcanoSearch: text('label[for="volcanolist"]'), volcanoAria: attr("#volcanolist", "aria-label"),
    volcanoPlaceholder: text('#volcanolist option[value=""]'), vstates: texts(".vstates > span > span[data-i18n]"),
    volcanoNote: text(".vstates + .lg-note"),
    depthHeading: text('h3[data-i18n="depth.heading"]'), depthScaleAria: attr('.seg[data-i18n-aria-label="depth.scaleAria"]', "aria-label"),
    magHeading: text('h3[data-i18n="mag.heading"]'), magAria: attr('.seg[data-i18n-aria-label="mag.aria"]', "aria-label"),
    liftLabel: text('label[for="lift"]'), liftOut: text("#lift-out"),
    cutHeading: text("#cut-group h3"), cutOnLabel: text("#cut-group label.check span"),
    cutAzLabel: text('label[for="cut-az"]'), cutAzAria: attr("#cut-az", "aria-label"), cutAzTitle: attr("#cut-az", "title"), cutAzOut: text("#cut-az-out"),
    cutPosLabel: text('label[for="cut-pos"]'), cutPosAria: attr("#cut-pos", "aria-label"), cutOut: text("#cut-out"),
    viewsAria: attr(".views", "aria-label"), viewMap: text('[data-view="map"]'), viewSection: text('[data-view="section"]'),
    ruptureHeading: text("#rupture-group h3"), ruptureLayerLabel: text("#rupture-group label.check span"),
    ruptureSelectAria: attr("#rupture-model", "aria-label"), rupturePlay: text("#rupture-play"), ruptureOut: text("#rupture-out"),
    legendHeading: text(".legend h3"), legendColorTitle: text(".legend .lg-title"),
    legendClassNote: text(".legend .lg-note"), legendFirst: text("#legend-depth li:first-child button span:nth-of-type(1)"),
    legendFirstTitle: attr("#legend-depth li:first-child button", "title"), legendLast: text("#legend-depth li:last-child button span:nth-of-type(1)"),
    legendSizeTitle: texts(".legend .lg-title")[1], legendColorNote: texts(".legend .lg-note")[2],
    legendMech: text('[data-i18n="legend.mech"]'), legendRup: text('[data-i18n="legend.rupture"]'), depthNote: text("#depth-note"),
    timelineLabel: attr("#timeline", "aria-label"), spansLabel: attr(".spans", "aria-label"),
    spanSep2017: text('[data-span="sep2017"]'), spanAbr2010: text('[data-span="abr2010"]'), spanSep1985: text('[data-span="sep1985"]'),
    play: text("#play"), timeAria: attr("#time", "aria-label"), timeLabel: text("#time-label"), countLabel: text("#count-label"),
    ticks: text("#ticks"), retrieved: text("#retrieved-date"), footerStrong: text("#fuentes strong"), footerText: text("#fuentes p"),
    footerNote: text("#fuentes p:last-child"),
    cardHidden: q("#card").hidden, cardKicker: text("#card .kicker"), cardTitle: text("#card-title"),
    cardCloseAria: attr("#card-close", "aria-label"), cardDts: texts("#card dt"),
    cardMag: text("#card-mag"), cardDepth: text("#card-depth"), cardDate: text("#card-date"),
    cardMech: text("#card-mech"), cardSlab: text("#card-slab"), cardShake: text("#card-shake"), cardPager: text("#card-pager"),
    pagerHead: text("#card-pager .pager-head b"), pagerAlert: text("#card-pager .pager-alert"),
    pagerRowTitle: attr("#card-pager .pager-row", "title"),
    cardLocal: text("#card-local"), cardBeachAria: attr("#card-beach", "aria-label"), cardRupture: text("#card-rupture"), cardLink: text("#card-link"),
    labelTexts: texts("#labels .lbl"), cutGripTitle: text("#cutgrip title"),
  };
})()`;

const STATE_SNAPSHOT = `(() => {
  const { scene, data } = window.__sismos;
  const s = scene.state, v = scene.view;
  return {
    hash: location.hash, cardHidden: document.querySelector("#card").hidden, cardTitle: document.querySelector("#card-title").textContent,
    timeValue: document.querySelector("#time").value,
    layers: { ...s.layers }, cut: { ...s.cut }, depthScale: s.depthScale, minMag: s.minMag, lift: s.lift,
    viewName: s.viewName, dist: v.dist, theta: v.theta, phi: v.phi, target: [v.target.x, v.target.y, v.target.z],
    t0: s.t0, t1: s.t1, classOn: [...s.classOn], labelsData: data.labels.map((l) => l.t),
  };
})()`;

const EXPORT_TEXT = `(() => {
  const calls = [];
  const orig = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
    calls.push(String(text));
    return orig.call(this, text, ...rest);
  };
  try {
    const canvas = window.__sismos.exportCanvas();
    return { calls, width: canvas.width, height: canvas.height };
  } finally {
    CanvasRenderingContext2D.prototype.fillText = orig;
  }
})()`;

const browser = findBrowser();
test("app smoke: chapters, rupture status and reduced motion", { skip: browser ? false : "no Chrome/Chromium found" }, async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/?debug`;
  try {
    const cap1 = await dump(browser, `${base}#cap-1`);
    assert.match(cap1, /id="error"[^>]*hidden/, "page showed an error");
    assert.match(cap1, /Tres mil sismos en un bloque de corteza/, "chapter 1 did not render");
    assert.equal(textOf(cap1, "rupture-out"), "192 parches · 99 s · máx 17.3 m");

    const cap10 = await dump(browser, `${base}#cap-10`);
    assert.match(cap10, /id="error"[^>]*hidden/, "chapter 10 showed an error");
    assert.match(textOf(cap10, "rupture-out"), /^(t = \d+ s · dura 99 s|Ruptura completa · 99 s)$/);

    const reduced = await dump(browser, `${base}#cap-10`, ["--force-prefers-reduced-motion"]);
    assert.match(reduced, /id="error"[^>]*hidden/, "reduced-motion chapter 10 showed an error");
    assert.equal(textOf(reduced, "rupture-out"), "Ruptura completa · 99 s");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("app smoke: language toggle, state, ?lang=en, persistence and export", { skip: browser ? false : "no Chrome/Chromium found" }, async () => {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const app = await launchCdp(browser, `${origin}/?debug#cap-5`);
    try {
      await app.waitReady();
      await app.evaluate(`(() => {
        document.querySelector('[data-depth="2"]').click();
        const volc = document.querySelector('[data-layer="volcanoLabels"]');
        if (!volc.checked) volc.click();
        const lift = document.querySelector("#lift");
        lift.value = "30";
        lift.dispatchEvent(new Event("input", { bubbles: true }));
        const cut = document.querySelector("#cut-on");
        if (!cut.checked) cut.click();
        const az = document.querySelector("#cut-az");
        az.value = "45";
        az.dispatchEvent(new Event("input", { bubbles: true }));
        const pos = document.querySelector("#cut-pos");
        pos.value = "0";
        pos.dispatchEvent(new Event("input", { bubbles: true }));
      })()`);
      await sleep(100);

      const es = await app.evaluate(DOM_SNAPSHOT);
      const esState = await app.evaluate(STATE_SNAPSHOT);
      assert.equal(es.lang, "es");
      assert.equal(es.stored, null);
      assert.doesNotMatch(es.search, /lang=/);
      assert.equal(es.hash, "#cap-5");
      assert.equal(es.brand, "Bajo México");
      assert.equal(es.h1, "Bajo México");
      assert.equal(es.title, "Bajo México · Sismos y profundidad");
      assert.match(es.metaDesc, /^Sismos de magnitud/);
      assert.equal(es.overline, "Sismos de México · 2000–2025");
      assert.equal(es.navLabel, "Enlaces");
      assert.equal(es.reset, "Reiniciar");
      assert.equal(es.resetTitle, "Volver al inicio");
      assert.equal(es.sourcesLink, "Fuentes y método");
      assert.equal(es.exportText, "Descargar imagen");
      assert.equal(es.exportTitle, "Descargar la vista actual como PNG");
      assert.equal(es.langLabel, "Idioma");
      assert.equal(es.esPressed, "true");
      assert.equal(es.enPressed, "false");
      assert.equal(es.storyLabel, "Historia");
      assert.equal(es.notesSummary, "Cómo leer el mapa");
      assert.match(es.notesP1, /^Cada esfera marca/);
      assert.equal(es.prevTitle, "Capítulo anterior");
      assert.equal(es.prevAria, "Capítulo anterior");
      assert.equal(es.nextTitle, "Capítulo siguiente");
      assert.equal(es.nextAria, "Capítulo siguiente");
      assert.equal(es.pipsLabel, "Capítulos");
      assert.equal(es.pip5Title, "Capítulo 5: Dos terremotos en once días");
      assert.equal(es.pip5Aria, "Capítulo 5: Dos terremotos en once días");
      assert.equal(es.chKicker, "05 · 2017");
      assert.equal(es.chTitle, "Dos terremotos en once días");
      assert.match(es.chBody, /^2017 reúne 282 sismos/);
      assert.ok(es.chFacts.includes("282 sismos en 2017"));
      assert.equal(es.stageLabel, "Mapa 3D de sismos");
      assert.match(es.canvasAria, /^Bloque 3D de sismos/);
      assert.match(es.hint, /^Arrastra para girar/);
      assert.equal(es.panelLabel, "Capas y controles");
      assert.equal(es.layerTerrain, "Tierra");
      assert.equal(es.layerSlab, "Losa (Slab2)");
      assert.equal(es.volcanoLabelsLabel, "Nombres de volcanes");
      assert.equal(es.mechTitle, "Mecanismos focales del USGS para M 6 o más");
      assert.equal(es.shakingTitle, "Colorea la sacudida del USGS (ShakeMap) al seleccionar un sismo");
      assert.equal(es.volcLabelTitle, "Mostrar los nombres de los volcanes visibles");
      assert.equal(es.volcanoSearch, "Buscar volcán");
      assert.equal(es.volcanoAria, "Buscar un volcán");
      assert.equal(es.volcanoPlaceholder, "Elige un volcán…");
      assert.deepEqual(es.vstates, ["Reciente", "Desde 2000", "Otros"]);
      assert.match(es.volcanoNote, /^El brillo del cono/);
      assert.equal(es.depthHeading, "Profundidad");
      assert.equal(es.depthScaleAria, "Escala de profundidad");
      assert.equal(es.magHeading, "Mostrar magnitud");
      assert.equal(es.magAria, "Magnitud mínima");
      assert.equal(es.liftLabel, "Levantar superficie");
      assert.equal(es.liftOut, "30 km");
      assert.equal(es.cutHeading, "Corte");
      assert.equal(es.cutOnLabel, "Cortar el bloque");
      assert.equal(es.cutAzLabel, "Lado que conserva");
      assert.equal(es.cutAzAria, "Lado del bloque que conserva el corte");
      assert.equal(es.cutAzTitle, "Lado del bloque que se conserva; el corte es perpendicular");
      assert.equal(es.cutAzOut, "NE (45°)");
      assert.equal(es.cutPosLabel, "Posición");
      assert.equal(es.cutPosAria, "Posición del corte");
      assert.match(es.cutOut, /^Conserva NE · /);
      assert.equal(es.viewsAria, "Vista");
      assert.equal(es.viewMap, "Mapa");
      assert.equal(es.viewSection, "Sección");
      assert.equal(es.ruptureHeading, "Ruptura finita · USGS");
      assert.equal(es.ruptureLayerLabel, "Mostrar modelo de ruptura");
      assert.equal(es.ruptureSelectAria, "Modelo de ruptura finita");
      assert.equal(es.rupturePlay, "▶ Animar");
      assert.equal(es.ruptureOut, "192 parches · 99 s · máx 17.3 m");
      assert.equal(es.legendHeading, "Leyenda");
      assert.equal(es.legendColorTitle, "Color = profundidad bajo el nivel del mar (km)");
      assert.match(es.legendClassNote, /^Clic en una clase/);
      assert.equal(es.legendFirst, "0–70 km");
      assert.equal(es.legendFirstTitle, "Mostrar u ocultar sismos de 0–70 km");
      assert.equal(es.legendLast, "300 km o más");
      assert.equal(es.legendSizeTitle, "Tamaño = magnitud (no es intensidad)");
      assert.match(es.legendColorNote, /^El color cambia de forma continua/);
      assert.match(es.legendMech, /^Mecanismos \(capa\)/);
      assert.match(es.legendRup, /^Ruptura finita \(capa\)/);
      assert.match(es.depthNote, /^Aviso: el USGS redondea muchas profundidades\./);
      assert.equal(es.timelineLabel, "Línea de tiempo");
      assert.equal(es.spansLabel, "Periodo");
      assert.equal(es.spanSep2017, "sep 2017");
      assert.equal(es.spanAbr2010, "abr 2010");
      assert.equal(es.spanSep1985, "sep 1985");
      assert.equal(es.play, "▶ Reproducir");
      assert.equal(es.timeAria, "Momento de la línea de tiempo");
      assert.equal(es.timeLabel, "30 sep 2017, 23:59 UTC");
      assert.match(es.countLabel, /^\d[\d,]* sismos de magnitud ≥ M 4\.5$/);
      assert.match(es.ticks, /1 sep/);
      assert.equal(es.retrieved, "24 dic 2026");
      assert.equal(es.footerStrong, "Fuentes:");
      assert.match(es.footerText, /USGS ComCat, consultado el 24 dic 2026/);
      assert.match(es.footerNote, /^Proyección plana local/);
      assert.equal(es.cardHidden, false);
      assert.equal(es.cardKicker, "Sismo seleccionado");
      assert.equal(es.cardTitle, "2017 Tehuantepec, Mexico Earthquake");
      assert.equal(es.cardCloseAria, "Cerrar ficha");
      assert.deepEqual(es.cardDts, ["Magnitud", "Profundidad", "Fecha (UTC)"]);
      assert.equal(es.cardMag, "M 8.2 · mww");
      assert.match(es.cardDate, /^8 sep 2017, .* UTC$/);
      assert.match(es.pagerRowTitle, /^MMI [^:]+: [\d,]+ personas expuestas \(USGS PAGER\)$/);
      assert.match(es.cardLocal, /^Hora local \(CDMX\): \d{1,2} sep 2017, \d{2}:\d{2}$/);
      assert.match(es.cardMech, /^Mecanismo: falla .+ · tensor USGS$/);
      assert.match(es.cardSlab, /^≈ .*\(Slab2\)$/);
      assert.equal(es.cardShake, "Sacudida máxima en tierra: MMI 7.0 · USGS ShakeMap");
      assert.equal(es.pagerHead, "Población expuesta · PAGER");
      assert.equal(es.pagerAlert, "Alerta roja");
      assert.match(es.cardPager, /· MMI máx\. 8\.0/);

      assert.equal(es.cardBeachAria, "Mecanismo focal, esfera inferior");
      assert.equal(es.cardRupture, "Ver ruptura finita (192 parches · 99 s) →");
      assert.equal(es.cardLink, "Ver ficha en USGS →");
      assert.ok(es.labelTexts.includes("México"));
      assert.ok(es.labelTexts.includes("Ciudad de México"));
      assert.ok(es.labelTexts.includes("Golfo de México"));
      assert.ok(es.labelTexts.includes("Océano Pacífico"));
      assert.ok(es.labelTexts.includes("Fosa Mesoamericana"));
      assert.equal(es.cutGripTitle, "Arrastra para mover el corte");
      assert.equal(esState.cardHidden, false);
      assert.equal(esState.depthScale, 2);
      assert.equal(esState.lift, 30);
      assert.equal(esState.cut.on, true);
      assert.equal(esState.cut.az, 45);
      assert.equal(esState.cut.offset, 0);
      assert.equal(esState.layers.volcanoLabels, true);
      assert.ok(esState.labelsData.includes("México"));

      await app.evaluate(`document.querySelector('[data-lang="en"]').click()`);
      await sleep(100);
      const en = await app.evaluate(DOM_SNAPSHOT);
      const enState = await app.evaluate(STATE_SNAPSHOT);
      assert.deepEqual(enState, esState, "state changed on ES -> EN");
      assert.equal(en.lang, "en");
      assert.equal(en.stored, "en");
      assert.match(en.search, /[?&]lang=en(?:&|$)/);
      assert.equal(en.hash, "#cap-5");
      assert.equal(en.brand, "Bajo México");
      assert.equal(en.h1, "Bajo México");
      assert.equal(en.title, "Bajo México · Earthquakes and depth");
      assert.match(en.metaDesc, /^Earthquakes of magnitude/);
      assert.equal(en.overline, "Mexico earthquakes · 2000–2025");
      assert.equal(en.navLabel, "Links");
      assert.equal(en.reset, "Reset");
      assert.equal(en.resetTitle, "Back to start");
      assert.equal(en.sourcesLink, "Sources & method");
      assert.equal(en.exportText, "Download image");
      assert.equal(en.exportTitle, "Download the current view as PNG");
      assert.equal(en.langLabel, "Language");
      assert.equal(en.esPressed, "false");
      assert.equal(en.enPressed, "true");
      assert.equal(en.storyLabel, "Story");
      assert.equal(en.notesSummary, "How to read the map");
      assert.match(en.notesP1, /^Each sphere marks/);
      assert.equal(en.prevTitle, "Previous chapter");
      assert.equal(en.prevAria, "Previous chapter");
      assert.equal(en.nextTitle, "Next chapter");
      assert.equal(en.nextAria, "Next chapter");
      assert.equal(en.pipsLabel, "Chapters");
      assert.equal(en.pip5Title, "Chapter 5: Two earthquakes in eleven days");
      assert.equal(en.pip5Aria, "Chapter 5: Two earthquakes in eleven days");
      assert.equal(en.chKicker, "05 · 2017");
      assert.equal(en.chTitle, "Two earthquakes in eleven days");
      assert.match(en.chBody, /^2017 holds 282 earthquakes/);
      assert.ok(en.chFacts.includes("282 earthquakes in 2017"));
      assert.equal(en.stageLabel, "3D earthquake map");
      assert.match(en.canvasAria, /^3D block of earthquakes/);
      assert.match(en.hint, /^Drag to orbit/);
      assert.equal(en.panelLabel, "Layers and controls");
      assert.equal(en.layerTerrain, "Land");
      assert.equal(en.layerSlab, "Slab (Slab2)");
      assert.equal(en.volcanoLabelsLabel, "Volcano names");
      assert.equal(en.mechTitle, "USGS focal mechanisms for M 6 or more");
      assert.equal(en.shakingTitle, "Color the USGS ShakeMap when selecting an earthquake");
      assert.equal(en.volcLabelTitle, "Show the names of visible volcanoes");
      assert.equal(en.volcanoSearch, "Search volcano");
      assert.equal(en.volcanoAria, "Search for a volcano");
      assert.equal(en.volcanoPlaceholder, "Choose a volcano…");
      assert.deepEqual(en.vstates, ["Recent", "Since 2000", "Others"]);
      assert.match(en.volcanoNote, /^The cone glow marks/);
      assert.equal(en.depthHeading, "Depth");
      assert.equal(en.depthScaleAria, "Depth scale");
      assert.equal(en.magHeading, "Show magnitude");
      assert.equal(en.magAria, "Minimum magnitude");
      assert.equal(en.liftLabel, "Lift surface");
      assert.equal(en.liftOut, "30 km");
      assert.equal(en.cutHeading, "Cut");
      assert.equal(en.cutOnLabel, "Cut the block");
      assert.equal(en.cutAzLabel, "Side kept");
      assert.equal(en.cutAzAria, "Side of the block kept by the cut");
      assert.equal(en.cutAzTitle, "Side of the block that is kept; the cut is perpendicular");
      assert.equal(en.cutAzOut, "NE (45°)");
      assert.equal(en.cutPosLabel, "Position");
      assert.equal(en.cutPosAria, "Cut position");
      assert.match(en.cutOut, /^Keeps NE · /);
      assert.equal(en.viewsAria, "View");
      assert.equal(en.viewMap, "Map");
      assert.equal(en.viewSection, "Section");
      assert.equal(en.ruptureHeading, "Finite rupture · USGS");
      assert.equal(en.ruptureLayerLabel, "Show rupture model");
      assert.equal(en.ruptureSelectAria, "Finite-fault model");
      assert.equal(en.rupturePlay, "▶ Animate");
      assert.equal(en.ruptureOut, "192 patches · 99 s · max 17.3 m");
      assert.equal(en.legendHeading, "Legend");
      assert.equal(en.legendColorTitle, "Color = depth below sea level (km)");
      assert.match(en.legendClassNote, /^Click a class/);
      assert.equal(en.legendFirst, "0–70 km");
      assert.equal(en.legendFirstTitle, "Show or hide earthquakes of 0–70 km");
      assert.equal(en.legendLast, "300 km or more");
      assert.equal(en.legendSizeTitle, "Size = magnitude (not intensity)");
      assert.match(en.legendColorNote, /^Color changes continuously/);
      assert.match(en.legendMech, /^Mechanisms \(layer\)/);
      assert.match(en.legendRup, /^Finite rupture \(layer\)/);
      assert.match(en.depthNote, /^Note: the USGS rounds many depths\./);
      assert.equal(en.timelineLabel, "Timeline");
      assert.equal(en.spansLabel, "Period");
      assert.equal(en.spanSep2017, "Sep 2017");
      assert.equal(en.spanAbr2010, "Apr 2010");
      assert.equal(en.spanSep1985, "Sep 1985");
      assert.equal(en.play, "▶ Play");
      assert.equal(en.timeAria, "Timeline date");
      assert.equal(en.timeLabel, "Sep 30, 2017, 23:59 UTC");
      assert.match(en.countLabel, /^\d[\d,]* earthquakes? of magnitude ≥ M 4\.5$/);
      assert.match(en.ticks, /Sep 1/);
      assert.equal(en.retrieved, "Dec 24, 2026");
      assert.equal(en.footerStrong, "Sources:");
      assert.match(en.footerText, /USGS ComCat, retrieved on Dec 24, 2026/);
      assert.match(en.footerNote, /^Local planar projection/);
      assert.equal(en.cardHidden, false);
      assert.equal(en.cardKicker, "Selected earthquake");
      assert.equal(en.cardTitle, es.cardTitle);
      assert.equal(en.cardCloseAria, "Close details");
      assert.deepEqual(en.cardDts, ["Magnitude", "Depth", "Date (UTC)"]);
      assert.equal(en.cardMag, "M 8.2 · mww");
      assert.match(en.cardDate, /^Sep 8, 2017, .* UTC$/);
      assert.match(en.cardLocal, /^Local time \(Mexico City\): Sep \d{1,2}, 2017, \d{2}:\d{2}$/);
      assert.match(en.cardMech, /^Mechanism: .+ · USGS tensor$/);
      assert.match(en.cardSlab, /^≈ (?:at slab level|\d+ km (?:below|above) the slab) \(Slab2\)$/);
      assert.equal(en.cardShake, "Maximum shaking on land: MMI 7.0 · USGS ShakeMap");
      assert.equal(en.pagerHead, "Exposed population · PAGER");
      assert.equal(en.pagerAlert, "Red alert");
      assert.match(en.cardPager, /· max MMI 8\.0/);
      assert.match(en.pagerRowTitle, /^MMI [^:]+: [\d,]+ people exposed \(USGS PAGER\)$/);
      assert.equal(en.cardBeachAria, "Focal mechanism, lower hemisphere");
      assert.equal(en.cardRupture, "View finite rupture (192 patches · 99 s) →");
      assert.equal(en.cardLink, "View on USGS →");
      assert.ok(en.labelTexts.includes("Mexico"));
      assert.ok(en.labelTexts.includes("Mexico City"));
      assert.ok(en.labelTexts.includes("Gulf of Mexico"));
      assert.ok(en.labelTexts.includes("Pacific Ocean"));
      assert.ok(en.labelTexts.includes("Middle America Trench"));
      assert.ok(!en.labelTexts.includes("México"));
      assert.ok(!en.labelTexts.includes("Ciudad de México"));
      assert.equal(en.cutGripTitle, "Drag to move the cut");
      assert.ok(enState.labelsData.includes("México"), "source map labels data was modified");

      const enExport = await app.evaluate(EXPORT_TEXT);
      assert.ok(enExport.width > 0 && enExport.height > 0);
      assert.ok(enExport.calls.includes("05 · 2017"));
      assert.ok(enExport.calls.includes("Two earthquakes in eleven days"));
      assert.ok(enExport.calls.includes("Bajo México · zoroastromx2.github.io/sismos"));
      assert.ok(enExport.calls.includes("Data: USGS ComCat, retrieved on Dec 24, 2026 · Slab2 (Hayes et al., 2018) · GMRT · GVP Smithsonian · PB2002 (Bird, 2003) · Natural Earth"));
      assert.ok(!enExport.calls.some((s) => s.startsWith("Datos:")));

      await app.evaluate(`document.querySelector('[data-lang="es"]').click()`);
      await sleep(100);
      const back = await app.evaluate(DOM_SNAPSHOT);
      const backState = await app.evaluate(STATE_SNAPSHOT);
      assert.deepEqual(backState, esState, "state changed on EN -> ES");
      assert.equal(back.lang, "es");
      assert.equal(back.stored, "es");
      assert.doesNotMatch(back.search, /lang=/);
      assert.equal(back.hash, "#cap-5");
      assert.equal(back.title, "Bajo México · Sismos y profundidad");
      assert.equal(back.chTitle, "Dos terremotos en once días");
      assert.equal(back.retrieved, "24 dic 2026");
      assert.match(back.cutOut, /^Conserva NE · /);
      assert.equal(back.footerStrong, "Fuentes:");
      assert.equal(back.cardKicker, "Sismo seleccionado");
      assert.match(back.cardLocal, /^Hora local \(CDMX\): /);
      assert.ok(back.labelTexts.includes("México"));
      assert.ok(back.labelTexts.includes("Ciudad de México"));
      assert.ok(!back.labelTexts.includes("Mexico City"));
      assert.deepEqual(back.chFacts, es.chFacts);

      const esExport = await app.evaluate(EXPORT_TEXT);
      assert.ok(esExport.calls.includes("Dos terremotos en once días"));
      assert.ok(esExport.calls.includes("Datos: USGS ComCat, consultado el 24 dic 2026 · Slab2 (Hayes et al., 2018) · GMRT · GVP Smithsonian · PB2002 (Bird, 2003) · Natural Earth"));
      assert.ok(!esExport.calls.some((s) => s.startsWith("Data:")));

      // Persistencia sin ?lang en la URL y conservación del hash.
      await app.evaluate(`document.querySelector('[data-lang="en"]').click()`);
      await sleep(50);
      await app.send("Page.navigate", { url: `${origin}/?debug#cap-2` });
      await app.waitFor(`location.hash === "#cap-2" && /[?&]lang=en(?:&|$)/.test(location.search) && document.querySelector("#ch-kicker")?.textContent.startsWith("02 · The") && document.querySelector("#loading").hidden`);
      const persisted = await app.evaluate(DOM_SNAPSHOT);
      assert.equal(persisted.lang, "en");
      assert.equal(persisted.stored, "en");
      assert.equal(persisted.hash, "#cap-2");
      assert.match(persisted.search, /[?&]lang=en(?:&|$)/);
      assert.equal(persisted.brand, "Bajo México");
      assert.equal(persisted.chKicker, "02 · The shallow ones");
      assert.equal(persisted.chTitle, "Eight in ten, close to the surface");
      assert.equal(persisted.retrieved, "Dec 24, 2026");
      assert.match(persisted.notesSummary, /^How to read the map$/);
      const cap2Export = await app.evaluate(EXPORT_TEXT);
      for (const label of ["Mexico", "Mexico City", "Gulf of Mexico", "Pacific Ocean", "Middle America Trench"]) {
        assert.ok(cap2Export.calls.includes(label), `export missing English map label ${label}`);
      }
      assert.ok(!cap2Export.calls.includes("México"));

      // Ficha de volcán y lista de volcanes en ambos idiomas.
      const VCARD = `(() => {
        const q = (s) => document.querySelector(s);
        return {
          hidden: q("#vcard").hidden, kicker: q("#vcard .kicker").textContent,
          dts: [...document.querySelectorAll("#vcard dt")].map((n) => n.textContent),
          title: q("#vcard-title").textContent, country: q("#vcard-country").textContent,
          elev: q("#vcard-elev").textContent, last: q("#vcard-last").textContent,
          type: q("#vcard-type").textContent, eruptions: q("#vcard-eruptions").textContent,
          link: q("#vcard-link").textContent, closeAria: q("#vcard-close").getAttribute("aria-label"),
          groups: [...document.querySelectorAll("#volcanolist optgroup")].map((n) => n.label),
          selectedLabel: q("#volcanolist").selectedOptions[0]?.textContent ?? "",
        };
      })()`;
      await app.evaluate(`(() => {
        const sel = document.querySelector("#volcanolist");
        const opt = (sel.querySelector("optgroup") || sel).querySelector('option[value]:not([value=""])');
        sel.value = opt.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      })()`);
      await sleep(100);
      const vcardEn = await app.evaluate(VCARD);
      assert.equal(vcardEn.hidden, false);
      assert.equal(vcardEn.kicker, "Selected volcano");
      assert.deepEqual(vcardEn.dts, ["Country", "Elevation", "Last eruption"]);
      assert.equal(vcardEn.title, "Colima");
      assert.equal(vcardEn.country, "Mexico");
      assert.equal(vcardEn.elev, "3,850 m");
      assert.equal(vcardEn.last, "2019");
      assert.equal(vcardEn.type, "Type: Stratovolcano(es)");
      assert.equal(vcardEn.eruptions, "GVP eruptions: 1997–2011 (VEI 3) · 2013–2017 (VEI 3) · 2019 (VEI 1)");
      assert.equal(vcardEn.link, "View on GVP →");
      assert.equal(vcardEn.closeAria, "Close details");
      assert.ok(vcardEn.groups.includes("Erupted since 2000"));
      assert.equal(vcardEn.selectedLabel, "Colima");
      await app.evaluate(`document.querySelector('[data-lang="es"]').click()`);
      await sleep(100);
      const vcardEs = await app.evaluate(VCARD);
      assert.equal(vcardEs.hidden, false);
      assert.equal(vcardEs.kicker, "Volcán seleccionado");
      assert.deepEqual(vcardEs.dts, ["País", "Elevación", "Última erupción"]);
      assert.equal(vcardEs.title, "Colima");
      assert.equal(vcardEs.country, "Mexico");
      assert.equal(vcardEs.elev, "3,850 m");
      assert.equal(vcardEs.last, "2019");
      assert.equal(vcardEs.type, "Tipo: Stratovolcano(es)");
      assert.equal(vcardEs.eruptions, "Erupciones GVP: 1997–2011 (VEI 3) · 2013–2017 (VEI 3) · 2019 (VEI 1)");
      assert.equal(vcardEs.link, "Ver ficha en GVP →");
      assert.equal(vcardEs.closeAria, "Cerrar ficha");
      assert.ok(vcardEs.groups.includes("Con erupción desde 2000"));
      assert.equal(vcardEs.selectedLabel, "Colima");
    } finally {
      await app.close();
    }

    // ?lang=en tiene prioridad y se sincroniza con la URL; ?lang=es vuelve a español.
    const app2 = await launchCdp(browser, `${origin}/?lang=en&debug#cap-9`);
    try {
      await app2.waitReady();
      const enq = await app2.evaluate(DOM_SNAPSHOT);
      assert.equal(enq.lang, "en");
      assert.equal(enq.stored, "en");
      assert.equal(enq.hash, "#cap-9");
      assert.match(enq.search, /[?&]lang=en(?:&|$)/);
      assert.equal(enq.brand, "Bajo México");
      assert.equal(enq.chKicker, "09 · Focal mechanisms");
      assert.equal(enq.chTitle, "Reverse, normal and strike-slip");
      assert.ok(enq.cardDts.includes("Magnitude"));
      assert.match(enq.cardMech, /^Mechanism: /);
      assert.match(enq.cardMech, / · USGS tensor$/);
      assert.ok(enq.labelTexts.includes("Mexico"));
      const enqState = await app2.evaluate(STATE_SNAPSHOT);
      assert.ok(enqState.labelsData.includes("México"));

      await app2.send("Page.navigate", { url: `${origin}/?lang=es&debug#cap-9` });
      await app2.waitFor(`location.hash === "#cap-9" && !/lang=/.test(location.search) && document.querySelector("#ch-title")?.textContent === "Inversas, normales y transcurrentes" && document.querySelector("#loading").hidden`);
      const esq = await app2.evaluate(DOM_SNAPSHOT);
      assert.equal(esq.lang, "es");
      assert.equal(esq.stored, "es");
      assert.equal(esq.hash, "#cap-9");
      assert.doesNotMatch(esq.search, /lang=/);
      assert.equal(esq.chKicker, "09 · Mecanismos focales");
      assert.equal(esq.chTitle, "Inversas, normales y transcurrentes");
      assert.match(esq.cardMech, /^Mecanismo: falla /);
      assert.ok(esq.labelTexts.includes("México"));
    } finally {
      await app2.close();
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

const LAYOUT_SNAPSHOT = `(() => {
  const rect = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height }; };
  const stage = rect("#stage"), card = rect("#card");
  const cardEl = document.querySelector("#card"), panel = document.querySelector("#panel"), story = document.querySelector("#story"), footer = document.querySelector("#fuentes");
  const offscreen = (root) => [...root.querySelectorAll("*")].filter((e) => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return cs.display !== "none" && r.width > 0 && (r.right > innerWidth + 1 || r.left < -1);
  }).map((e) => e.tagName + "." + e.className);
  const langRects = [...document.querySelectorAll("[data-lang]")].map((e) => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return { left: r.left, right: r.right, display: cs.display };
  });
  return {
    innerWidth, innerHeight, scrollWidth: document.documentElement.scrollWidth,
    card: { hidden: cardEl.hidden, overflowY: getComputedStyle(cardEl).overflowY },
    cardWithinStage: card.left >= stage.left - 1 && card.right <= stage.right + 1 && card.top >= stage.top - 1 && card.bottom <= stage.bottom + 1,
    cardBelowStage: card.top >= stage.bottom - 1 && card.left >= -1 && card.right <= innerWidth + 1,
    langRects, badTop: offscreen(document.querySelector(".top")), badPanel: offscreen(panel),
    panelOverflow: panel.scrollWidth - panel.clientWidth,
    storyOverflow: story.scrollWidth - story.clientWidth,
    footerOverflow: footer.scrollWidth - footer.clientWidth,
  };
})()`;

test("app smoke: English layout fits desktop and mobile", { skip: browser ? false : "no Chrome/Chromium found" }, async () => {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const app = await launchCdp(browser, `${origin}/?lang=en&debug#cap-5`);
  const check = async (label) => {
    const m = await app.evaluate(LAYOUT_SNAPSHOT);
    assert.equal(m.scrollWidth, m.innerWidth, `${label}: horizontal overflow`);
    assert.deepEqual(m.badTop, [], `${label}: header overflows`);
    assert.deepEqual(m.badPanel, [], `${label}: panel overflows`);
    assert.ok(m.panelOverflow <= 1, `${label}: panel horizontal overflow ${m.panelOverflow}`);
    assert.ok(m.storyOverflow <= 1, `${label}: story horizontal overflow ${m.storyOverflow}`);
    assert.ok(m.footerOverflow <= 1, `${label}: footer horizontal overflow ${m.footerOverflow}`);
    for (const r of m.langRects) {
      assert.ok(r.display !== "none" && r.left >= 0 && r.right <= m.innerWidth, `${label}: language button offscreen`);
    }
    assert.equal(m.card.hidden, false, `${label}: card hidden`);
    if (m.innerWidth <= 900) {
      assert.ok(m.cardBelowStage, `${label}: card overlaps map on mobile`);
    } else {
      assert.ok(m.cardWithinStage, `${label}: card clipped by stage`);
      assert.ok(["auto", "scroll"].includes(m.card.overflowY), `${label}: card not scrollable`);
    }
  };
  try {
    await app.waitReady();
    await app.send("Emulation.setDeviceMetricsOverride", { width: 1154, height: 803, deviceScaleFactor: 1, mobile: false });
    await sleep(250);
    await check("desktop EN 1154x803");
    await app.evaluate(`document.querySelector('[data-lang="es"]').click()`);
    await sleep(150);
    await check("desktop ES 1154x803");
    await app.evaluate(`document.querySelector('[data-lang="en"]').click()`);
    await sleep(150);
    await app.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(300);
    await check("mobile EN 390x844");
    await app.evaluate(`document.querySelector('[data-lang="es"]').click()`);
    await sleep(150);
    await check("mobile ES 390x844");
  } finally {
    await app.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("app smoke: region, compare, modal, chart and mechanism fixes", { skip: browser ? false : "no Chrome/Chromium found" }, async () => {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const app = await launchCdp(browser, `${origin}/?debug#cap-3`);
  try {
    await app.waitReady();
    await sleep(1000);
    const sceneState = () => app.evaluate(`(() => {
      const s = window.__sismos.scene.state;
      return {
        viewName: s.viewName, regionId: s.regionId, regionExclude: s.regionExclude,
        regionBoxes: s.regionBoxes && s.regionBoxes.length, sep19: s.sep19, cutOn: s.cut.on,
        minMag: s.minMag, maxDepth: s.maxDepth, mechOn: [...s.mechOn], classOn: [...s.classOn], selected: s.selected,
        activeViews: [...document.querySelectorAll("[data-view]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.view),
        activeRegions: [...document.querySelectorAll("[data-region]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.region),
        cardHidden: document.querySelector("#card").hidden,
        compareHidden: document.querySelector("#compare-modal").hidden,
        chartHidden: document.querySelector("#chart-modal").hidden,
        hashCode: location.hash,
      };
    })()`);

    // Region filtering must keep section view and its pressed button.
    await app.evaluate(`document.querySelector('[data-region="oaxaca"]').click()`);
    await sleep(250);
    let st = await sceneState();
    assert.equal(st.regionId, "oaxaca");
    assert.equal(st.viewName, "section");
    assert.deepEqual(st.activeViews, ["section"]);
    await app.evaluate(`document.querySelector('[data-region="oaxaca"]').click()`);
    await sleep(200);
    st = await sceneState();
    assert.equal(st.regionId, "all");
    assert.equal(st.viewName, "section");
    assert.deepEqual(st.activeViews, ["section"]);
    // "Otros" is a real inverse filter and counts partition the catalog.
    await app.evaluate(`document.querySelector('[data-region="otros"]').click()`);
    await sleep(200);
    st = await sceneState();
    assert.equal(st.regionId, "otros");
    assert.equal(st.regionExclude, true);
    assert.equal(st.regionBoxes, 6);
    assert.equal(st.viewName, "section");
    assert.deepEqual(st.activeViews, ["section"]);
    const regionInfo = await app.evaluate(`(() => {
      const btns = [...document.querySelectorAll("[data-region]")];
      return {
        labels: btns.map((b) => b.querySelector("span").textContent),
        counts: btns.map((b) => Number(b.querySelector(".count").textContent.replace(/,/g, ""))),
      };
    })()`);
    assert.equal(regionInfo.labels.length, 7);
    assert.ok(regionInfo.labels.includes("Otros"));
    // Chapter 3 has the cut active, so pools count only the kept side.
    const cutCounts = regionInfo.counts.reduce((a, b) => a + b, 0);
    assert.ok(cutCounts > 0 && cutCounts < 3015);
    await app.evaluate(`document.querySelector("#cut-on").click()`);
    await sleep(250);
    const regionAll = await app.evaluate(`(() => [...document.querySelectorAll("[data-region]")].map((b) => Number(b.querySelector(".count").textContent.replace(/,/g, ""))))()`);
    assert.equal(regionAll.reduce((a, b) => a + b, 0), 3015);
    await app.evaluate(`document.querySelector("#cut-on").click()`);
    await sleep(250);
    await app.evaluate(`document.querySelector('[data-region="otros"]').click()`);
    await sleep(150);

    // Comparator modal blocks shortcuts, makes the background inert and restores focus.
    await app.evaluate(`(() => { const b = document.querySelector("#open-compare"); b.focus(); b.click(); })()`);
    await sleep(100);
    let modal = await app.evaluate(`({ inert: document.querySelector("#app").inert, active: document.activeElement?.id, open: !document.querySelector("#compare-modal").hidden })`);
    assert.equal(modal.open, true);
    assert.equal(modal.inert, true);
    assert.equal(modal.active, "cmp-close");
    await app.evaluate(`document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))`);
    await sleep(100);
    st = await sceneState();
    assert.equal(st.hashCode, "#cap-3");
    assert.match(await app.evaluate(`document.querySelector("#ch-kicker").textContent`), /^03 ·/);
    await app.evaluate(`(() => {
      const modal = document.querySelector("#compare-modal");
      const items = [...modal.querySelectorAll('a[href], button:not([disabled]), select:not([disabled])')];
      items[items.length - 1].focus();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    })()`);
    assert.equal(await app.evaluate(`document.activeElement?.id`), "cmp-swap", "Tab did not wrap inside modal");
    await app.evaluate(`document.querySelector("#cmp-close").click()`);
    await sleep(100);
    modal = await app.evaluate(`({ inert: document.querySelector("#app").inert, active: document.activeElement?.id, open: !document.querySelector("#compare-modal").hidden })`);
    assert.equal(modal.open, false);
    assert.equal(modal.inert, false);
    assert.equal(modal.active, "open-compare");

    // "View on map" from chapter 12 with a region active must reveal the event.
    await app.send("Page.navigate", { url: `${origin}/?debug#cap-12` });
    await app.waitFor(`location.hash === "#cap-12" && document.querySelector("#ch-kicker")?.textContent.startsWith("12 ·") && document.querySelector("#loading")?.hidden`);
    await app.waitReady();
    await sleep(300);
    await app.evaluate(`(() => { const el = document.querySelector("#max-depth"); el.value = "10"; el.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await sleep(150);
    await app.evaluate(`document.querySelector('[data-region="guerrero"]').click()`);
    await sleep(300);
    await app.evaluate(`(() => { const b = document.querySelector("#open-compare"); b.focus(); b.click(); })()`);
    await sleep(100);
    await app.evaluate(`document.querySelector("#cmp-body .cmp-id-links button").click()`);
    await sleep(350);
    st = await sceneState();
    assert.equal(st.compareHidden, true);
    assert.equal(st.regionId, "all");
    assert.equal(st.sep19, false);
    assert.equal(st.cutOn, false);
    assert.equal(st.maxDepth, 300);
    assert.equal(st.viewName, "map");
    assert.deepEqual(st.activeViews, ["map"]);
    assert.equal(await app.evaluate(`document.querySelector("#max-depth-out").textContent`), "Todas");
    assert.equal(st.cardHidden, false);
    assert.match(await app.evaluate(`document.querySelector("#card-title").textContent`), /Tehuantepec/);

    // Mechanism filter and chart clicks on disabled depth classes.
    await app.send("Page.navigate", { url: `${origin}/?debug#cap-1` });
    await app.waitFor(`location.hash === "#cap-1" && document.querySelector("#ch-kicker")?.textContent.startsWith("01 ·") && document.querySelector("#loading")?.hidden`);
    await app.waitReady();
    await sleep(900);
    await app.evaluate(`(() => { const el = document.querySelector("#max-depth"); el.value = "70"; el.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await sleep(150);
    st = await sceneState();
    assert.equal(st.maxDepth, 70);
    let md = await app.evaluate(`({
      out: document.querySelector("#max-depth-out").textContent,
      resetHidden: document.querySelector("#max-depth-reset").hidden,
      count: document.querySelector("#count-label").textContent,
    })`);
    assert.equal(md.out, "≤ 70 km");
    assert.equal(md.resetHidden, false);
    const count70 = Number(md.count.match(/^[\d,]+/)[0].replace(/,/g, ""));
    assert.ok(count70 > 0 && count70 < 3015, `unexpected count at 70 km: ${md.count}`);
    await app.evaluate(`document.querySelector("#max-depth-reset").click()`);
    await sleep(150);
    st = await sceneState();
    assert.equal(st.maxDepth, 300);
    md = await app.evaluate(`({
      out: document.querySelector("#max-depth-out").textContent,
      resetHidden: document.querySelector("#max-depth-reset").hidden,
    })`);
    assert.equal(md.out, "Todas");
    assert.equal(md.resetHidden, true);
    await app.evaluate(`document.querySelector('[data-mech="inversa"]').click()`);
    await sleep(150);
    st = await sceneState();
    assert.equal(st.minMag, 6);
    assert.deepEqual(st.mechOn, [1, 0, 0]);
    assert.equal(await app.evaluate(`document.querySelector('[data-layer="mechanisms"]').checked`), true);
    assert.equal(await app.evaluate(`document.querySelector("#count-label").textContent`), "30 sismos de magnitud ≥ M 6");
    await app.evaluate(`document.querySelector("#reset-map").click()`);
    await sleep(900);
    await app.evaluate(`(() => { for (let i = 0; i < 3; i++) document.querySelectorAll("#legend-depth li button")[i].click(); })()`);
    await sleep(250);
    st = await sceneState();
    assert.deepEqual(st.classOn, [0, 0, 0, 1]);
    await app.evaluate(`(() => {
      const d = window.__sismos.data, canvas = document.querySelector("#depth-scatter");
      const wrap = canvas.parentElement, w = wrap.clientWidth, h = wrap.clientHeight, r = canvas.getBoundingClientRect();
      const padL = 26, padR = 8, padT = 8, padB = 18, plotW = w - padL - padR, plotH = h - padT - padB;
      const x = padL + ((d.mag[0] - 4.4) / 4) * plotW;
      const y = padT + (Math.min(300, Math.max(0, d.depth[0])) / 300) * plotH;
      canvas.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + x, clientY: r.top + y }));
    })()`);
    await sleep(100);
    st = await sceneState();
    assert.equal(st.selected, -1);
    assert.equal(st.cardHidden, true);
  } finally {
    await app.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("app smoke: share URL, search visibility, depth range and install prompt", { skip: browser ? false : "no Chrome/Chromium found" }, async () => {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const app = await launchCdp(browser, `${origin}/?debug#cap-1`);
  const state = () => app.evaluate(`(() => {
    const s = window.__sismos.scene.state;
    return { lang: document.documentElement.lang, search: location.search, hash: location.hash,
      reg: s.regionId, minMag: s.minMag, minDepth: s.minDepth, maxDepth: s.maxDepth,
      depthScale: s.depthScale, lift: s.lift, viewName: s.viewName, cutOn: s.cut.on,
      cutAz: s.cut.az, cutOffset: s.cut.offset, selected: s.selected,
      cardHidden: document.querySelector("#card").hidden };
  })()`);
  try {
    await app.waitReady();
    await sleep(400);
    // Max depth 0 clamps to 10 (slider min and URL edge).
    await app.evaluate(`(() => { const el = document.querySelector("#max-depth"); el.value = "0"; el.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await sleep(120);
    let st = await state();
    assert.equal(st.maxDepth, 10);
    const depthUi = await app.evaluate(`({
      out: document.querySelector("#max-depth-out").textContent,
      minAria: document.querySelector("#min-depth").getAttribute("aria-valuetext"),
      maxAria: document.querySelector("#max-depth").getAttribute("aria-valuetext"),
      minVal: document.querySelector("#min-depth").value,
      maxVal: document.querySelector("#max-depth").value,
    })`);
    assert.equal(depthUi.out, "≤ 10 km");
    assert.equal(depthUi.minAria, "Todas");
    assert.equal(depthUi.maxAria, "≤ 10 km");
    assert.equal(depthUi.minVal, "0");
    assert.equal(depthUi.maxVal, "10");
    const rangeZero = await app.evaluate(`(() => { window.__sismos.scene.setDepthRange(0, 0); return { min: window.__sismos.scene.state.minDepth, max: window.__sismos.scene.state.maxDepth }; })()`);
    assert.deepEqual(rangeZero, { min: 0, max: 10 });

    // Search a cut-hidden event: it is labeled filtered out, and jumping turns cut off and frames it.
    await app.send("Page.navigate", { url: `${origin}/?debug#cap-3` });
    await app.waitFor(`location.hash === "#cap-3" && document.querySelector("#ch-kicker")?.textContent.startsWith("03 ·") && document.querySelector("#loading")?.hidden`);
    await app.waitReady();
    await sleep(1000);
    const cutInfo = await app.evaluate(`(() => {
      const d = window.__sismos.data;
      let idx = -1;
      for (let i = 0; i < d.n; i++) if (d.lat[i] < 15 && d.lon[i] > -94 && d.lon[i] < -91) { idx = i; break; }
      const input = document.querySelector("#quake-search");
      input.value = d.ids[idx]; input.dispatchEvent(new Event("input", { bubbles: true }));
      return { idx, text: document.querySelector("#quake-search-results").textContent };
    })()`);
    assert.match(cutInfo.text, /fuera de filtro/);
    await app.evaluate(`document.querySelector(".qsearch-item").click()`);
    await sleep(250);
    st = await state();
    assert.equal(st.cutOn, false);
    assert.equal(st.viewName, "map");
    assert.equal(st.cardHidden, false);
    assert.equal(st.selected, cutInfo.idx);

    // History search omits events outside the fixed sep1985 timeline window.
    await app.send("Page.navigate", { url: `${origin}/?debug#cap-11` });
    await app.waitFor(`location.hash === "#cap-11" && document.querySelector("#ch-kicker")?.textContent.startsWith("Especial") && document.querySelector("#loading")?.hidden`);
    await app.waitReady();
    await sleep(300);
    const histInfo = await app.evaluate(`(() => {
      const h = window.__sismos.data.history;
      const lim = (Date.UTC(1985, 9, 19) - Date.UTC(2000, 0, 1)) / 1000;
      let later = -1;
      for (let i = 0; i < h.n; i++) if (h.time[i] > lim) { later = i; break; }
      const input = document.querySelector("#quake-search");
      input.value = h.ids[later]; input.dispatchEvent(new Event("input", { bubbles: true }));
      return { count: document.querySelectorAll(".qsearch-item").length, text: document.querySelector("#quake-search-results").textContent };
    })()`);
    assert.equal(histInfo.count, 0);
    assert.match(histInfo.text, /Sin coincidencias/);

    // Shared URL applies and keeps its parameters through a reload.
    const share = "?lang=en&reg=oaxaca&mag=6&dmin=70&dmax=150&mech=inversa&cls=0111&ds=2&lift=30&view=map&cut=45,0&span=2025&ly=t0,s0,v0,p0,l0,m1,vl1,sh0&debug#cap-2";
    await app.send("Page.navigate", { url: `${origin}/${share}` });
    await app.waitFor(`location.hash === "#cap-2" && document.querySelector("#ch-kicker")?.textContent.startsWith("02 · The") && document.querySelector("#loading")?.hidden`);
    await app.waitReady();
    await sleep(500);
    const shared = await app.evaluate(`(() => {
      const p = new URLSearchParams(location.search);
      return {
        lang: document.documentElement.lang, hash: location.hash,
        params: ["reg", "mag", "dmin", "dmax", "mech", "cls", "ds", "lift", "view", "cut", "span", "ly"].map((k) => [k, p.get(k)]),
        regions: [...document.querySelectorAll("[data-region]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.region),
        views: [...document.querySelectorAll("[data-view]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.view),
        mags: [...document.querySelectorAll("[data-minmag]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.minmag),
        spans: [...document.querySelectorAll("[data-span]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.span),
        mechs: [...document.querySelectorAll("[data-mech]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.mech),
        depthScale: [...document.querySelectorAll("[data-depth]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.depth),
        cutOn: document.querySelector("#cut-on").checked, cutAz: document.querySelector("#cut-az").value, cutPos: document.querySelector("#cut-pos").value,
        minDepth: document.querySelector("#min-depth").value, maxDepth: document.querySelector("#max-depth").value,
        lift: document.querySelector("#lift").value,
        layers: Object.fromEntries([...document.querySelectorAll("[data-layer]")].map((b) => [b.dataset.layer, b.checked])),
      };
    })()`);
    assert.equal(shared.lang, "en");
    assert.equal(shared.hash, "#cap-2");
    assert.deepEqual(Object.fromEntries(shared.params), {
      reg: "oaxaca", mag: "6", dmin: "70", dmax: "150", mech: "inversa", cls: "0111",
      ds: "2", lift: "30", view: "map", cut: "45,0", span: "2025", ly: "t0,s0,v0,p0,l0,m1,vl1,sh0",
    });
    assert.deepEqual(shared.regions, ["oaxaca"]);
    assert.deepEqual(shared.views, ["map"]);
    assert.deepEqual(shared.mags, ["6"]);
    assert.deepEqual(shared.spans, ["2025"]);
    assert.deepEqual(shared.mechs, ["inversa"]);
    assert.deepEqual(shared.depthScale, ["2"]);
    assert.equal(shared.cutOn, true);
    assert.equal(shared.cutAz, "45");
    assert.equal(shared.cutPos, "0");
    assert.equal(shared.minDepth, "70");
    assert.equal(shared.maxDepth, "150");
    assert.equal(shared.lift, "30");
    assert.deepEqual(shared.layers, {
      terrain: false, slab: false, volcanoes: false, plates: false, labels: false,
      mechanisms: true, shaking: false, volcanoLabels: true, rupture: false,
    });
    await app.evaluate(`window.__beforeReload = 1`);
    await app.send("Page.reload", { ignoreCache: true });
    await app.waitFor(`!window.__beforeReload && location.hash === "#cap-2" && document.querySelector("#loading")?.hidden && document.querySelector("#min-depth")?.value === "70"`);
    await app.waitReady();
    const reloaded = await app.evaluate(`(() => {
      const p = new URLSearchParams(location.search);
      return {
        lang: document.documentElement.lang,
        reg: p.get("reg"), dmin: p.get("dmin"), dmax: p.get("dmax"), view: p.get("view"), span: p.get("span"),
        regionPressed: [...document.querySelectorAll("[data-region]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.region),
        viewPressed: [...document.querySelectorAll("[data-view]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.view),
        minDepth: document.querySelector("#min-depth").value, maxDepth: document.querySelector("#max-depth").value,
      };
    })()`);
    assert.equal(reloaded.lang, "en");
    assert.equal(reloaded.reg, "oaxaca");
    assert.equal(reloaded.dmin, "70");
    assert.equal(reloaded.dmax, "150");
    assert.equal(reloaded.view, "map");
    assert.equal(reloaded.span, "2025");
    assert.deepEqual(reloaded.regionPressed, ["oaxaca"]);
    assert.deepEqual(reloaded.viewPressed, ["map"]);
    assert.equal(reloaded.minDepth, "70");
    assert.equal(reloaded.maxDepth, "150");

    // Dismissing the install prompt must not leave a clickable dead button.
    const install = await app.evaluate(`(async () => {
      const btn = document.querySelector("#install-app");
      const ev = new Event("beforeinstallprompt", { cancelable: true });
      ev.prompt = async () => {};
      ev.userChoice = Promise.resolve({ outcome: "dismissed" });
      window.dispatchEvent(ev);
      const shown = !btn.hidden;
      btn.click();
      await new Promise((r) => setTimeout(r, 40));
      return { shown, hiddenAfter: btn.hidden };
    })()`);
    assert.equal(install.shown, true);
    assert.equal(install.hiddenAfter, true);
  } finally {
    await app.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("app smoke: Back closes what is open and the scene returns after losing graphics", { skip: browser ? false : "no Chrome/Chromium found" }, async () => {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const app = await launchCdp(browser, `${origin}/?debug#cap-4`);
  const step = async () => (await app.send("Page.getNavigationHistory")).currentIndex;
  const click = (selector) => app.evaluate(`document.querySelector('${selector}').click()`);
  const back = () => app.evaluate("history.back()");
  try {
    await app.waitReady();
    const first = await step();
    // Qué está abierto y cuántos pasos agregó al historial. El navegador tarda un momento en cambiar de paso.
    const check = async (open, steps) => {
      let now;
      for (let i = 0; i < 50; i++) {
        now = {
          open: await app.evaluate(`["card", "vcard", "compare-modal", "chart-modal"].filter((id) => !document.getElementById(id).hidden).join()`),
          steps: await step() - first,
        };
        if (now.open === open && now.steps === steps) break;
        await sleep(100);
      }
      assert.deepEqual(now, { open, steps });
      assert.equal(await app.evaluate("location.hash"), "#cap-6");
    };

    // El capítulo 5 abre una ficha y el 6 la cambia por otra: un solo paso, y Atrás no cambia de capítulo.
    await click("#next");
    await click("#next");
    await check("card", 1);
    await back();
    await check("", 0);

    // Cerrar con el botón no deja un paso de más.
    await click("#open-compare");
    await check("compare-modal", 1);
    await click("#cmp-close");
    await check("", 0);

    // Lo que se abre mientras el navegador quita ese paso se queda abierto.
    await click("#open-compare");
    await check("compare-modal", 1);
    await app.evaluate(`(async () => {
      document.querySelector("#cmp-close").click();
      await Promise.resolve();
      document.querySelector('[data-chart-expand="dscatter"]').click();
    })()`);
    await sleep(300);
    await check("chart-modal", 1);
    await back();
    await check("", 0);

    // Una ficha que se abre desde la gráfica ampliada queda debajo: primero se cierra la gráfica.
    await click('[data-chart-expand="dscatter"]');
    await click("#big button");
    await check("card,chart-modal", 2);
    await back();
    await check("card", 1);
    await back();
    await check("", 0);
    assert.doesNotMatch(await app.evaluate("location.search"), /ev=/);

    // Con la escena quieta, al perder y recuperar los gráficos se dibuja lo mismo.
    await app.waitFor(`(() => {
      const last = window.__still;
      window.__still = document.querySelector("#canvas").toDataURL();
      return window.__still === last;
    })()`);
    await app.evaluate(`(() => {
      window.__graphics = document.querySelector("#canvas").getContext("webgl2").getExtension("WEBGL_lose_context");
      window.__graphics.loseContext();
    })()`);
    await app.waitFor(`document.querySelector("#canvas").toDataURL() !== window.__still`);
    await sleep(200);
    await app.evaluate("window.__graphics.restoreContext()");
    await app.waitFor(`document.querySelector("#canvas").toDataURL() === window.__still`);
  } finally {
    await app.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
