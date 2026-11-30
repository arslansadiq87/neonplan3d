// Browser regression against the committed production card/viewer bundles and a read-only HA plan snapshot.
// Run after `npm run build`: node frontend/lighting-sync-browser.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { createRequire } from "node:module";

const root = resolve(import.meta.dirname, "..");
const dataDir = join(root, ".local/prod-repro");
const outDir = join(dataDir, "lighting-sync");
mkdirSync(outDir, { recursive: true });
const saved = JSON.parse(readFileSync(join(dataDir, "neonplan3d.building.json"), "utf8").replace(/^\uFEFF/, ""));
const building = saved.data.building;
const lamps = building.floors.flatMap((floor) => floor.furniture.filter((item) => item.entity?.startsWith("switch.4light_switch_1fan_switch_switch"))).map((item) => item.entity);
if (lamps.length !== 2) throw new Error(`Expected two production switch-bound ceiling lamps, found ${lamps.length}`);

const server = createServer((req, res) => {
  const relative = normalize(decodeURIComponent(new URL(req.url, "http://local").pathname)).replace(/^([/\\])+/, "");
  const file = join(root, relative);
  if (!file.startsWith(root) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": ({ ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json" })[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const require = createRequire(join(root, "frontend/package.json"));
const puppeteer = require("puppeteer-core");
const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].filter(Boolean).find(existsSync);
if (!executablePath) throw new Error("Chrome/Edge not found");
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}/preview/index.html?lang=en`, { waitUntil: "load" });
  await page.waitForFunction(() => window.fp3dPanel?.data?.building && window.fp3dPanel?.hass, { timeout: 30000 });
  await page.evaluate(async ({ building }) => {
    const panel = window.fp3dPanel;
    clearTimeout(panel.data.saveTimer);
    panel.data.pending = null;
    panel.data.building = structuredClone(building);
    panel._floorId = "floor_1";
    panel._roomId = null;
    panel._explode = false;
    panel.requestUpdate();
  }, { building });
  await page.waitForFunction(() => {
    const panel = window.fp3dPanel;
    const viewer = panel?.renderRoot?.querySelector("fp3d-view3d")?.viewer;
    return viewer?.floorMap?.has("floor_1");
  }, { timeout: 30000 });
  await page.evaluate((ids) => {
    const view = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d");
    const states = view.hass.states;
    for (const id of ids) states[id] = { entity_id: id, state: "off", last_changed: "2026-11-30T10:00:00Z", last_updated: "2026-11-30T10:00:00Z", attributes: {} };
    view.hass = { ...view.hass, states };
  }, lamps);
  await page.waitForFunction((ids) => {
    const view = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d");
    return ids.every((id) => view.hass.states[id]?.state === "off" && !view.viewer.devices.find((item) => item.id === id)?.glow);
  }, { timeout: 10000 }, lamps);
  await page.evaluate(() => {
    const view = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d");
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    viewer.setFloor("floor_1", false);
    viewer.controls.maxRadius = 100;
    viewer.controls.view.target.set(11.5, 0, 6.8);
    viewer.controls.view.radius = 13;
    viewer.controls.view.phi = 0.78;
    viewer.controls.view.theta = -0.75;
    const render = viewer.renderer.render.bind(viewer.renderer);
    viewer.renderer.render = (...args) => {
      if (args[0] === viewer.scene && args[1] === viewer.camera && viewer.__deviceUpdateRenderedAt === undefined && viewer.__setDevicesDuration !== undefined) {
        viewer.__deviceUpdateRenderedAt = performance.now();
      }
      return render(...args);
    };
    const measure = (object, key, durationKey) => {
      const original = object[key].bind(object);
      object[key] = (...args) => {
        const started = performance.now();
        if (key === "syncDevices") {
          object.__syncStartedAt = started;
          object.__cameraBusyAtSync = object.viewer?.cameraBusy?.() ?? null;
          object.__syncArgs = args;
        }
        const result = original(...args);
        object[durationKey] = performance.now() - started;
        return result;
      };
    };
    measure(view, "syncDevices", "__syncDuration");
    measure(viewer, "setDevices", "__setDevicesDuration");
    measure(viewer, "buildGlow", "__buildGlowDuration");
    measure(viewer, "buildLamps", "__buildLampsDuration");
    viewer.invalidate();
  });
  await new Promise((done) => setTimeout(done, 1000));

  const update = async (changes, label) => {
    const started = performance.now();
    await page.evaluate(({ changes }) => {
      const view = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d");
      view.__lightChangeStartedAt = performance.now();
      view.viewer.__setDevicesDuration = undefined;
      view.viewer.__deviceUpdateRenderedAt = undefined;
      const nextStates = view.hass.states;
      for (const [id, patch] of Object.entries(changes)) {
        const old = nextStates[id] ?? { entity_id: id, state: "off", attributes: {} };
        Object.assign(old, patch);
        old.attributes = Object.assign(old.attributes ?? {}, patch.attributes ?? {});
        nextStates[id] = old;
      }
      // Deliver the update through the same reactive property as Home Assistant.
      const panel = window.fp3dPanel;
      panel.hass = { ...panel.hass, states: nextStates };
    }, { changes });
    await page.waitForFunction(({ changes }) => {
        const view = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d");
        if (!view?.viewer) return false;
        const markerUpdated = Object.entries(changes).every(([id, patch]) => {
          const marker = view.viewer.devices.find((item) => item.id === id);
          const shouldGlow = patch.state === "on";
          return shouldGlow ? !!marker?.glow : !marker?.glow;
        });
        return markerUpdated && view.viewer.__deviceUpdateRenderedAt > view.__lightChangeStartedAt;
      }, { timeout: 2500 }, { changes });
    await new Promise((done) => setTimeout(done, 100));
    const file = join(outDir, `${label}.png`);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 1100, height: 760 } });
    const sample = await page.evaluate((ids) => {
      const panel = window.fp3dPanel;
      const view = panel.renderRoot.querySelector("fp3d-view3d");
      const viewer = view.viewer;
      const floor = viewer.floorMap.get("floor_1");
      const colors = floor?.glowMesh?.geometry?.getAttribute("color")?.array;
    return { watched: view.watched?.filter((id) => id.startsWith("switch.4light")) ?? [], glowIndices: floor.glowMesh.geometry.drawRange.count, colorVersion: floor.glowMesh.geometry.getAttribute("color").version, states: Object.fromEntries(ids.map((id) => [id, view.hass.states[id]?.state])), markerGlow: Object.fromEntries(ids.map((id) => [id, viewer.devices.find((item) => item.id === id)?.glow?.level ?? null])), markerStateMatches: ids.every((id) => (!!viewer.devices.find((item) => item.id === id)?.glow) === (view.hass.states[id]?.state === "on")), syncArgs: view.__syncArgs, glowEnergy: colors ? Array.from(colors).reduce((sum, v) => sum + Math.max(0, v), 0) : 0, updateToRenderedFrameMs: viewer.__deviceUpdateRenderedAt - view.__lightChangeStartedAt, eventToSyncStartMs: view.__syncStartedAt - view.__lightChangeStartedAt, cameraBusyAtSync: view.__cameraBusyAtSync, syncDurationMs: view.__syncDuration, setDevicesDurationMs: viewer.__setDevicesDuration, buildGlowDurationMs: viewer.__buildGlowDuration, buildLampsDurationMs: viewer.__buildLampsDuration };
    }, lamps);
    return { label, file, elapsedMs: Math.round(performance.now() - started), ...sample };
  };

  const ids = lamps;
  const series = [];
  series.push(await update({ [ids[0]]: { state: "on", last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), attributes: { brightness: 180 } } }, "first-on"));
  series.push(await update({ [ids[0]]: { state: "off", last_changed: new Date().toISOString(), last_updated: new Date().toISOString() } }, "first-off"));
  series.push(await update({ [ids[1]]: { state: "on", last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), attributes: { brightness: 210, rgb_color: [255, 120, 16], color_mode: "rgb" } } }, "second-rgb-on"));
  series.push(await update({ [ids[0]]: { state: "on", last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), attributes: { brightness: 120, rgb_color: [20, 80, 255], color_mode: "rgb" } } }, "both-on"));
  await page.evaluate(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    // Hold the production guard's reported condition without moving the camera.
    viewer.cameraBusy = () => true;
  });

  series.push(await update({ [ids[0]]: { state: "off", last_changed: new Date().toISOString(), last_updated: new Date().toISOString() } }, "first-off-second-on"));
  series.push(await update({ [ids[0]]: { state: "on" } }, "busy-first-back-on"));
  series.push(await update({ [ids[0]]: { state: "off" } }, "busy-first-back-off"));
  await page.evaluate(() => {
    delete window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.cameraBusy;
  });

  series.push(await update({ [ids[1]]: { state: "off", last_changed: new Date().toISOString(), last_updated: new Date().toISOString() } }, "both-off"));
  series.push(await update({ [ids[1]]: { state: "on", last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), attributes: { brightness: 64, color_temp_kelvin: 3000, color_mode: "color_temp" } } }, "brightness-temperature"));
  series.push(await update({ [ids[1]]: { state: "unavailable", last_changed: new Date().toISOString(), last_updated: new Date().toISOString() } }, "unavailable"));
  const byLabel = Object.fromEntries(series.map(sample => [sample.label, sample]));
  const both = byLabel["both-on"];
  const remaining = byLabel["first-off-second-on"];
  const second = byLabel["second-rgb-on"];
  assert.equal(remaining.markerGlow[ids[0]], null);
  assert.equal(remaining.markerGlow[ids[1]], second.markerGlow[ids[1]]);
  assert.ok(remaining.glowIndices > 0);
  assert.ok(remaining.colorVersion > both.colorVersion);
  assert.ok(both.glowEnergy > remaining.glowEnergy);
  assert.equal(remaining.glowEnergy, second.glowEnergy);
  assert.equal(byLabel["both-off"].glowIndices, 0);
  const changedPixels = await page.evaluate(async urls => {
    const canvas = document.createElement("canvas");
    canvas.width = 150;
    canvas.height = 70;
    const ctx = canvas.getContext("2d");
    const pixels = [];
    for (const url of urls) {
      const img = new Image();
      img.src = url;
      await img.decode();
      ctx.drawImage(img, 265, 175, 150, 70, 0, 0, 150, 70);
      pixels.push(ctx.getImageData(0, 0, 150, 70).data);
    }
    let count = 0;
    for (let i = 0; i < pixels[0].length; i += 4) {
      if ([0, 1, 2].some(c => Math.abs(pixels[0][i + c] - pixels[1][i + c]) > 8)) count++;
    }
    return count;
  }, [both.file, remaining.file].map(file => "data:image/png;base64," + readFileSync(file).toString("base64")));
  assert.ok(changedPixels > 100, `Expected visible room lighting change, got ${changedPixels} changed pixels`);

  if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
  writeFileSync(join(outDir, "results.json"), JSON.stringify({ planRevision: saved.data.revision, lights: ids, series, browserErrors: errors }, null, 2));
  console.log(JSON.stringify({ outDir, series }, null, 2));
} finally {
  await browser.close();
  server.close();
}
