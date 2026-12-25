import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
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
