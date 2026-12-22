/**
 * Keeps the screenshots on /websites in step with the live sites.
 *
 * For each site in src/lib/websites.ts it fingerprints the home page and the
 * CSS and JavaScript it loads. When that changes (or the picture is missing) it
 * takes a new 1200×750 screenshot in headless Chrome and records the new
 * fingerprint in src/lib/website-shots.json, whose version number also busts
 * image caches. Run by .github/workflows/website-shots.yml; locally:
 *
 *   node --experimental-strip-types scripts/website-shots.mjs [--force] [id…]
 *
 * Set CHROME to the browser's path if it is not found.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WEBSITES } from "../src/lib/websites.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SHOTS = join(ROOT, "src/lib/website-shots.json");
const args = process.argv.slice(2);
const force = args.includes("--force");
const only = args.filter((a) => !a.startsWith("--"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function text(url) {
  const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "Thankful website-shots" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

/** The page plus every same-site stylesheet and script it loads. */
async function fingerprint(url) {
  const html = await text(url);
  const hash = createHash("sha256").update(html);
  const refs = new Set();
  for (const m of html.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)=["']([^"'#]+)["'][^>]*>/gi)) {
    if (/<link/i.test(m[0]) && !/rel=["']?(?:stylesheet|modulepreload|preload)/i.test(m[0])) continue;
    const ref = new URL(m[1], url);
    if (ref.origin === new URL(url).origin) refs.add(ref.href);
  }
  for (const ref of [...refs].sort()) hash.update(ref).update(await text(ref).catch(() => "missing"));
  return hash.digest("hex");
}

function findChrome() {
  const list = [
    process.env.CHROME,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  const found = list.find((p) => p && existsSync(p));
  if (!found) throw new Error("Chrome not found: set CHROME");
  return found;
}

/** One browser for all the screenshots. */
async function openBrowser() {
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = mkdtempSync(join(tmpdir(), "shots-"));
  const proc = spawn(
    findChrome(),
    ["--headless=new", "--no-first-run", "--lang=th-TH", "--no-sandbox", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"],
    { stdio: "ignore" }
  );
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    } catch {}
  }
  if (!target) throw new Error("Chrome did not start");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  let id = 0;
  const waiting = new Map();
  const events = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) waiting.get(m.id)?.(m);
    else events.push(m.method);
  };
  const cmd = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  await cmd("Page.enable");
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1200, height: 750, deviceScaleFactor: 1, mobile: false });
  // as a Thai visitor sees it: some sites pick their language from the browser
  await cmd("Emulation.setLocaleOverride", { locale: "th-TH" });
  await cmd("Emulation.setTimezoneOverride", { timezoneId: "Asia/Bangkok" });
  await cmd("Network.setUserAgentOverride", {
    userAgent: (await cmd("Browser.getVersion")).userAgent.replace("HeadlessChrome", "Chrome"),
    acceptLanguage: "th-TH,th;q=0.9",
  });
  return {
    async shoot(url, file) {
      events.length = 0;
      await cmd("Page.navigate", { url });
      for (let i = 0; i < 100 && !events.includes("Page.loadEventFired"); i++) await sleep(100);
      // web fonts, entrance animations, lazy pictures and passing notices
      await cmd("Runtime.evaluate", { expression: "document.fonts && document.fonts.ready", awaitPromise: true }).catch(() => {});
      await sleep(7000);
      const { data } = await cmd("Page.captureScreenshot", { format: "webp", quality: 86 });
      writeFileSync(file, Buffer.from(data, "base64"));
    },
    close() {
      ws.close();
      proc.kill();
      setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500);
    },
  };
}

const shots = existsSync(SHOTS) ? JSON.parse(readFileSync(SHOTS, "utf8")) : {};
let browser;
let changed = 0;
for (const site of WEBSITES) {
  if (only.length && !only.includes(site.id)) continue;
  const file = join(ROOT, "public", site.image);
  try {
    const hash = await fingerprint(site.url);
    if (!force && shots[site.id]?.hash === hash && existsSync(file)) {
      console.log(`unchanged  ${site.id}`);
      continue;
    }
    browser ??= await openBrowser();
    await browser.shoot(site.url, file);
    const v = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 10);
    shots[site.id] = { hash, v, at: new Date().toISOString().slice(0, 10) };
    changed++;
    console.log(`new shot   ${site.id}`);
  } catch (e) {
    // one site being down must not stop the others
    console.error(`skipped    ${site.id}: ${e.message}`);
    process.exitCode = 1;
  }
}
browser?.close();
if (changed) writeFileSync(SHOTS, JSON.stringify(shots, null, 2) + "\n");
console.log(`${changed} screenshot(s) updated`);
