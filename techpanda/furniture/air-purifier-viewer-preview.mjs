import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { createRequire } from "node:module";

const root = resolve(import.meta.dirname, "../..");
const signedPackPath = resolve(root, process.argv[2] ?? "techpanda/dist/techpanda-air-devices-v1.fp3dpack");
const output = resolve(root, process.argv[3] ?? "techpanda/furniture/dist/air-purifier-production-viewer-previews");
const signedPack = JSON.parse(readFileSync(signedPackPath, "utf8"));
const pack = signedPack.payload;
const packType = `pack:${pack.id}:custom_air_purifier`;
const fanPackType = `pack:${pack.id}:wall_exhaust_fan`;
if (pack.release !== 4 || !pack.items.some((item) => item.id === "wall_exhaust_fan")) throw new Error(`Expected signed Air Devices Pack release 4 with wall_exhaust_fan: ${signedPackPath}`);
mkdirSync(output, { recursive: true });

const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://local").pathname)).replace(/^([/\\])+/, "");
  const file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file)) return res.writeHead(404).end();
  const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json" };
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const puppeteer = createRequire(resolve(root, "frontend/package.json"))("puppeteer-core");
const candidates = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].filter(Boolean);
const executablePath = candidates.find(existsSync);
if (!executablePath) throw new Error("Set CHROME_PATH to Chrome or Edge for the production viewer check");
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

function state(id, value, attributes = {}) { return { entity_id: id, state: value, attributes, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), context: { id: "" } }; }
const initialStates = {
  "switch.air_purifier_power": state("switch.air_purifier_power", "on"),
  "sensor.air_purifier_status": state("sensor.air_purifier_status", "running", { fan_on: true, auto_mode: true, fan_speed_pct: 42, fan_rpm: 840, pms_powered: true, pms_warm: true, sensor_online: true, pm25: 7, aq: 3, wifi_connected: true, ip: "192.0.2.20", firmware: "1.2.3", mdns_host: "purifier-a.local", physical_switch_on: true, remote_override: false, remote_power_on: true, web_ota_error: "" }),
  "binary_sensor.air_purifier_sensor_online": state("binary_sensor.air_purifier_sensor_online", "on"),
  "binary_sensor.air_purifier_wifi_connected": state("binary_sensor.air_purifier_wifi_connected", "on"),
  "sensor.air_purifier_pm25_live": state("sensor.air_purifier_pm25_live", "7", { unit_of_measurement: "µg/m³" }),
  "sensor.air_purifier_rpm_live": state("sensor.air_purifier_rpm_live", "840", { unit_of_measurement: "rpm" }),
  "sensor.air_purifier_fan_speed_live": state("sensor.air_purifier_fan_speed_live", "42", { unit_of_measurement: "%" }),
  "sensor.air_purifier_aq_live": state("sensor.air_purifier_aq_live", "3"),
  "sensor.air_purifier_mode": state("sensor.air_purifier_mode", "Auto"),
  "sensor.air_purifier_physical_switch": state("sensor.air_purifier_physical_switch", "on"),
  "sensor.air_purifier_ip": state("sensor.air_purifier_ip", "192.0.2.20"),
  "sensor.air_purifier_firmware": state("sensor.air_purifier_firmware", "1.2.3"),
  "sensor.air_purifier_mdns_host": state("sensor.air_purifier_mdns_host", "purifier-a.local"),
  "switch.air_purifier_power_2": state("switch.air_purifier_power_2", "off"),
  "sensor.air_purifier_status_2": state("sensor.air_purifier_status_2", "running", { fan_on: true, sensor_online: true, wifi_connected: false, pm25: 18, aq: 5, fan_speed_pct: 0, fan_rpm: 940, auto_mode: false, ip: "192.0.2.21", firmware: "1.2.3", mdns_host: "purifier-b.local" }),
  "binary_sensor.air_purifier_sensor_online_2": state("binary_sensor.air_purifier_sensor_online_2", "on"),
  "binary_sensor.air_purifier_wifi_connected_2": state("binary_sensor.air_purifier_wifi_connected_2", "off"),
  "sensor.air_purifier_pm25_live_2": state("sensor.air_purifier_pm25_live_2", "18", { unit_of_measurement: "µg/m³" }),
  "sensor.air_purifier_rpm_live_2": state("sensor.air_purifier_rpm_live_2", "940", { unit_of_measurement: "rpm" }),
  "sensor.air_purifier_fan_speed_live_2": state("sensor.air_purifier_fan_speed_live_2", "0", { unit_of_measurement: "%" }),
  "sensor.air_purifier_aq_live_2": state("sensor.air_purifier_aq_live_2", "5"),
  "sensor.air_purifier_mode_2": state("sensor.air_purifier_mode_2", "Manual"),
  "sensor.air_purifier_status_2_alt": state("sensor.air_purifier_status_2_alt", "running", { fan_on: true, wifi_connected: false, pm25: 18 }),
  "switch.air_purifier_power_3": state("switch.air_purifier_power_3", "unavailable"),
  "sensor.air_purifier_status_3": state("sensor.air_purifier_status_3", "unavailable"),
  "binary_sensor.air_purifier_sensor_online_3": state("binary_sensor.air_purifier_sensor_online_3", "unknown"),
  "binary_sensor.air_purifier_wifi_connected_3": state("binary_sensor.air_purifier_wifi_connected_3", "unavailable"),
  "sensor.air_purifier_pm25_live_3": state("sensor.air_purifier_pm25_live_3", "unavailable"),
  "sensor.air_purifier_rpm_live_3": state("sensor.air_purifier_rpm_live_3", "unavailable"),
  "sensor.air_purifier_fan_speed_live_3": state("sensor.air_purifier_fan_speed_live_3", "unavailable"),
  "sensor.air_purifier_aq_live_3": state("sensor.air_purifier_aq_live_3", "unavailable"),
  "sensor.air_purifier_mode_3": state("sensor.air_purifier_mode_3", "unavailable"),
  "sensor.air_purifier_physical_switch_3": state("sensor.air_purifier_physical_switch_3", "unavailable"),
  "sensor.air_purifier_ip_3": state("sensor.air_purifier_ip_3", "unavailable"),
  "sensor.air_purifier_firmware_3": state("sensor.air_purifier_firmware_3", "unavailable"),
  "sensor.air_purifier_mdns_host_3": state("sensor.air_purifier_mdns_host_3", "unavailable"),
  "fan.neon_exhaust": state("fan.neon_exhaust", "on", { percentage: 55 }),
  "switch.neon_exhaust": state("switch.neon_exhaust", "on"),
  "switch.neon_exhaust_off": state("switch.neon_exhaust_off", "off"),
  "fan.neon_exhaust_unavailable": state("fan.neon_exhaust_unavailable", "unavailable", { percentage: 80 }),
};

const onNewDocument = (payload, states) => {
  sessionStorage.setItem("tp.airpack", JSON.stringify(payload));
  sessionStorage.setItem("tp.airstates", JSON.stringify(states));
  let panelValue;
  Object.defineProperty(window, "fp3dPanel", {
    configurable: true,
    get() { return panelValue; },
    set(panel) {
      panelValue = panel;
      const base = panel.hass;
      const original = base.callWS.bind(base);
      window.__airCalls = [];
      panel.hass = {
        ...base,
        states: { ...base.states, ...JSON.parse(sessionStorage.getItem("tp.airstates") ?? "{}") },
        callService: async (domain, service, data) => { window.__airCalls.push({ domain, service, data }); },
        callWS: async (msg) => {
          if (msg.type === "neonplan3d/packs/list") {
            const result = await original(msg);
            const item = JSON.parse(sessionStorage.getItem("tp.airpack") ?? "null");
            return { ...result, packs: [...result.packs.filter((entry) => entry.id !== item?.id), ...(item ? [item] : [])] };
          }
          if (msg.type === "neonplan3d/building/get" && (!msg.plan || msg.plan === "main")) {
            const building = sessionStorage.getItem("tp.airbuilding");
            if (building) return { building: JSON.parse(building), revision: Number(sessionStorage.getItem("tp.airrevision") ?? 2) };
          }
          if (msg.type === "neonplan3d/building/save" && (!msg.plan || msg.plan === "main")) {
            sessionStorage.setItem("tp.airbuilding", JSON.stringify(msg.building));
            const revision = Number(sessionStorage.getItem("tp.airrevision") ?? 1) + 1;
            sessionStorage.setItem("tp.airrevision", String(revision));
            await original(msg);
            return { revision };
          }
          return original(msg);
        },
      };
    },
  });
};

const errors = [];
const failed = [];
const requested = new Set();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(onNewDocument, { id: pack.id, name: pack.name, publisher: pack.publisher, licensee: null, release: pack.release, items: pack.items }, initialStates);
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem("neonplan3d.news.fun_gifts_winter_2026", "never");
    localStorage.setItem("neonplan3d.explode", "1");
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("requestfailed", (request) => failed.push({ url: request.url(), error: request.failure()?.errorText }));
  page.on("request", (request) => { if (request.url().includes("neonplan3d")) requested.add(new URL(request.url()).pathname); });
  const url = `http://127.0.0.1:${server.address().port}/preview/index.html?lang=en`;
  await page.goto(url, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => window.fp3dPanel?.data?.building && window.fp3dPanel.data.packsLoaded, { timeout: 30000 });
  await page.evaluate(() => [...window.fp3dPanel.renderRoot.querySelectorAll("button")].find((button) => /not now/i.test(button.textContent))?.click());

  const prepared = await page.evaluate(async ({ type, fanType }) => {
    const panel = window.fp3dPanel;
    await panel.data.reloadPacks();
    const building = structuredClone(panel.data.building);
    const floors = building.floors.slice(0, 2);
    const make = (id, x, z, binds = null) => ({ id, name: id, type, x, z, rotation: 0, w: 0.32, d: 0.32, h: 0.7, variant: null, binds });
    const makeFan = (id, x, z, rotation, mount_y, entity = undefined) => ({ id, name: id, type: fanType, x, z, rotation, w: 0.36, d: 0.10, h: 0.36, mount_y, variant: null, entity });
    for (const [index, floor] of floors.entries()) {
      floor.id = index ? "air-upper" : "air-ground";
      floor.name = index ? "Air Purifier Upper Floor" : "Air Purifier Ground Floor";
      floor.elevation = index ? 3.0 : 0;
      floor.height = 2.7;
      floor.cut_height = 1.3;
      floor.rooms = [{ id: `air-room-${index}`, name: "Purifier Test Room", area_id: null, points: [[0, 0], [5, 0], [5, 4], [0, 4]], floor_material: "concrete" }];
      floor.openings = [];
      floor.placements = [];
      floor.furniture = [];
      floor.outdoor = [];
    }
    building.floors = floors;
    building.settings.roof = { type: "none", pitch: 35, overhang: 0.4 };
    building.settings.sun_shadow = false;
    const activeBinds = {
      power: "switch.air_purifier_power", status: "sensor.air_purifier_status", online: "binary_sensor.air_purifier_sensor_online", wifi: "binary_sensor.air_purifier_wifi_connected", pm25: "sensor.air_purifier_pm25_live", rpm: "sensor.air_purifier_rpm_live", fan_speed: "sensor.air_purifier_fan_speed_live", aq: "sensor.air_purifier_aq_live", mode: "sensor.air_purifier_mode", physical_switch: "sensor.air_purifier_physical_switch", ip: "sensor.air_purifier_ip", firmware: "sensor.air_purifier_firmware", mdns_host: "sensor.air_purifier_mdns_host",
    };
    const offBinds = Object.fromEntries(Object.entries(activeBinds).map(([slot, id]) => [slot, id.endsWith("_2") ? id : `${id}_2`]));
    // use explicit, distinct entities for every placed unit
    offBinds.power = "switch.air_purifier_power_2"; offBinds.status = "sensor.air_purifier_status_2";
    const unavailableBinds = Object.fromEntries(Object.entries(activeBinds).map(([slot, id]) => [slot, `${id}_3`]));
    unavailableBinds.power = "switch.air_purifier_power_3"; unavailableBinds.status = "sensor.air_purifier_status_3";
    floors[0].furniture.push(make("purifier-active", 1.2, 1.1, activeBinds), make("purifier-off", 3.2, 1.1, offBinds));
    floors[1].furniture.push(make("purifier-unavailable", 2.2, 2.0, unavailableBinds));
    // Face each room wall with the normal +z front axis, rotating around y in quarter turns.
    floors[0].furniture.push(
      makeFan("fan-wall-0", 2.5, 0.02, 0, 1.25, "fan.neon_exhaust"),
      makeFan("fan-wall-90", 4.98, 2.0, 90, 1.45, "switch.neon_exhaust"),
      makeFan("fan-wall-180", 2.5, 3.98, 180, 1.65, "switch.neon_exhaust_off"),
      makeFan("fan-wall-270", 0.02, 2.0, 270, 1.85, "fan.neon_exhaust_unavailable"),
      makeFan("fan-unbound", 4.55, 3.5, 0, 2.05),
    );
    floors[1].furniture.push(makeFan("fan-upper", 2.5, 0.02, 180, 2.15, "fan.neon_exhaust"));
    panel._mode = "view"; panel._floorId = null; panel._roomId = null; panel._explode = true;
    panel.data.edit(building);
    await panel.data.flush();
    await panel.data.reload();
    return { building: structuredClone(panel.data.building), powers: [activeBinds.power, offBinds.power, unavailableBinds.power] };
  }, { type: packType, fanType: fanPackType });
  if (!prepared.building.floors.flatMap((floor) => floor.furniture).every((item) => [packType, fanPackType].includes(item.type))) throw new Error("Synthetic signed-pack plan did not load all expected pack instances");
  await page.waitForFunction(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer;
    return viewer?.floorMap?.has("air-ground") && viewer?.floorMap?.has("air-upper") && viewer.packLive.has("purifier-active|rpm|spin||y|") && ["fan-wall-0", "fan-wall-90", "fan-wall-180", "fan-wall-270", "fan-unbound", "fan-upper"].every((id) => viewer.packSpins.has(id));
  }, { timeout: 30000 });

  const fanGeometry = await page.evaluate(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    const expected = { "fan-wall-0": [0, 0, 1], "fan-wall-90": [-1, 0, 0], "fan-wall-180": [0, 0, -1], "fan-wall-270": [1, 0, 0], "fan-unbound": [0, 0, 1], "fan-upper": [0, 0, -1] };
    const fans = Object.entries(expected).map(([id, normal]) => {
      const spin = viewer.packSpins.get(id);
      const furniture = viewer.floorMap.get(id === "fan-upper" ? "air-upper" : "air-ground").floor.furniture.find((item) => item.id === id);
      const angle = spin.group.rotation.y;
      const actual = [Math.sin(angle), 0, Math.cos(angle)];
      const baseY = spin.group.position.y;
      const expectedY = furniture.mount_y;
      return { id, axis: spin.axis, angle, actual, normal, baseY, expectedY, speed: spin.speed, aligned: spin.axis === "z" && actual.every((value, index) => Math.abs(value - normal[index]) < 1e-6), elevationMatches: Math.abs(baseY - expectedY) < 1e-6 };
    });
    const lights = []; viewer.scene.traverse((object) => { if (object.isLight) lights.push(object.type); });
    return { fans, lights, theme: viewer.style.id };
  });
  if (!fanGeometry.fans.every((fan) => fan.aligned && fan.elevationMatches) || fanGeometry.fans.some((fan) => fan.axis !== "z")) throw new Error(`Wall fan direction, axis, or mounting height mismatch: ${JSON.stringify(fanGeometry)}`);
  if (fanGeometry.theme !== "neon") throw new Error(`Production fan was not rendered in NeonPlan's native Neon theme: ${JSON.stringify(fanGeometry.theme)}`);
  for (const [id, expected] of [["fan-wall-0", 0.55], ["fan-wall-90", 0.6], ["fan-wall-180", 0], ["fan-wall-270", 0], ["fan-unbound", 0], ["fan-upper", 0.55]]) {
    const fan = fanGeometry.fans.find((entry) => entry.id === id);
    if (!fan || Math.abs(fan.speed - expected) > 0.001) throw new Error(`Fan entity speed mismatch for ${id}: ${JSON.stringify(fan)}`);
  }
  if (fanGeometry.lights.length !== 0) throw new Error(`Wall fan unexpectedly created room lighting: ${JSON.stringify(fanGeometry.lights)}`);
  const fanRotationBefore = await page.evaluate(() => Object.fromEntries(["fan-wall-0", "fan-wall-90", "fan-wall-180", "fan-wall-270", "fan-unbound"].map((id) => [id, window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packSpins.get(id).spinner.rotation.z])));
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
  const fanRotationAfter = await page.evaluate(() => Object.fromEntries(["fan-wall-0", "fan-wall-90", "fan-wall-180", "fan-wall-270", "fan-unbound"].map((id) => [id, window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packSpins.get(id).spinner.rotation.z])));
  if (!(Math.abs(fanRotationAfter["fan-wall-0"] - fanRotationBefore["fan-wall-0"]) > 0.01 && Math.abs(fanRotationAfter["fan-wall-90"] - fanRotationBefore["fan-wall-90"]) > 0.01) || ["fan-wall-180", "fan-wall-270", "fan-unbound"].some((id) => Math.abs(fanRotationAfter[id] - fanRotationBefore[id]) > 0.001)) throw new Error(`Fan animation/stationary states failed: ${JSON.stringify({ fanRotationBefore, fanRotationAfter })}`);

  // Exercise the actual production editor's library-add handler: a newly placed item must not inherit bindings.
  await page.evaluate(() => { const panel = window.fp3dPanel; panel._mode = "editor"; panel._floorId = "air-ground"; panel.requestUpdate(); });
  await page.waitForFunction(() => !!window.fp3dPanel.renderRoot.querySelector("fp3d-editor"), { timeout: 15000 });
  const newItem = await page.evaluate(async (type) => {
    const panel = window.fp3dPanel;
    const editor = panel.renderRoot.querySelector("fp3d-editor");
    await editor.updateComplete;
    editor._floorId = "air-ground";
    editor._tool = "furniture";
    editor.requestUpdate();
    await editor.updateComplete;
    const library = editor.renderRoot.querySelector("fp3d-library");
    await library?.updateComplete;
    const entry = library?.entries?.find((candidate) => candidate.type === type);
    if (!entry) return { error: "purifier library entry missing", floorId: editor._floorId, documentFloors: editor._doc?.floors?.map((floor) => floor.id), packs: editor.packs?.map((entry) => entry.id), panelPacks: panel.data.packs?.map((entry) => entry.id) };
    library.pick(entry);
    const item = panel.data.building.floors.find((floor) => floor.id === "air-ground")?.furniture.find((furniture) => furniture.type === type && furniture.id !== "purifier-active" && furniture.id !== "purifier-off");
    if (!item) return { error: "library click did not add furniture", floorId: editor._floorId, editorIds: editor._doc?.floors?.find((floor) => floor.id === "air-ground")?.furniture?.map((furniture) => furniture.id), panelIds: panel.data.building.floors.find((floor) => floor.id === "air-ground")?.furniture?.map((furniture) => furniture.id) };
    return { id: item.id, binds: item.binds ?? null, entity: item.entity ?? null, power: item.power ?? null };
  }, packType);
  if (!newItem || newItem.binds || newItem.entity || newItem.power) throw new Error(`Actual editor placement inherited entity bindings: ${JSON.stringify(newItem)}`);
  const savedNewItem = await page.evaluate(async (id) => { const panel = window.fp3dPanel; await panel.data.flush(); return panel.data.building.floors.flatMap((floor) => floor.furniture).find((item) => item.id === id) ?? null; }, newItem.id);
  if (!savedNewItem) throw new Error(`New item disappeared after saving: ${JSON.stringify({ newItem, building: await page.evaluate(() => window.fp3dPanel.data.building.floors.map((floor) => ({ id: floor.id, furniture: floor.furniture.map((item) => item.id) }))) })}`);

  const fanDuplicate = await page.evaluate(async (id) => {
    const panel = window.fp3dPanel;
    const editor = panel.renderRoot.querySelector("fp3d-editor");
    editor.selectItem("furniture", id);
    editor.duplicateFurniture();
    await panel.data.flush();
    const floor = panel.data.building.floors.find((entry) => entry.id === "air-ground");
    const original = floor.furniture.find((item) => item.id === id);
    const copy = floor.furniture.find((item) => item.type === original.type && item.id !== id && item.entity === original.entity && Math.abs(item.x - (original.x + 0.3)) < 1e-6 && Math.abs(item.z - (original.z + 0.3)) < 1e-6);
    return { original: structuredClone(original), copy: copy ? structuredClone(copy) : null };
  }, "fan-wall-90");
  if (!fanDuplicate.copy || fanDuplicate.copy.id === fanDuplicate.original.id || fanDuplicate.copy.rotation !== fanDuplicate.original.rotation || fanDuplicate.copy.mount_y !== fanDuplicate.original.mount_y || fanDuplicate.copy.entity !== "switch.neon_exhaust") throw new Error(`Production editor duplication lost fan location/rotation/elevation/binding: ${JSON.stringify(fanDuplicate)}`);
  const fanAfterReload = await page.evaluate(async (id) => {
    const panel = window.fp3dPanel;
    await panel.data.flush(); await panel.data.reload();
    const floor = panel.data.building.floors.find((entry) => entry.id === "air-ground");
    return floor.furniture.find((item) => item.id === id) ?? null;
  }, fanDuplicate.copy.id);
  if (!fanAfterReload || fanAfterReload.rotation !== fanDuplicate.original.rotation || fanAfterReload.mount_y !== fanDuplicate.original.mount_y || fanAfterReload.entity !== fanDuplicate.original.entity) throw new Error(`Duplicated fan placement or binding did not survive plan reload: ${JSON.stringify({ fanDuplicate, fanAfterReload })}`);

  await page.evaluate(() => { const panel = window.fp3dPanel; panel._mode = "view"; panel._floorId = null; panel._explode = true; panel.requestUpdate(); });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer?.floorMap?.get("air-ground")?.group?.visible, { timeout: 20000 });
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));

  const productionBundleProof = await page.evaluate((freshId) => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    const active = viewer.packLive.get("purifier-active|rpm|spin||y|");
    const off = viewer.packLive.get("purifier-off|rpm|spin||y|");
    const unavailable = viewer.packLive.get("purifier-unavailable|rpm|spin||y|");
    let lights = 0; viewer.scene.traverse((object) => { if (object.isLight) lights += 1; });
    return {
      liveKeys: [...viewer.packLive.keys()],
      active: active && { target: active.target, value: active.value, rotation: active.mesh.rotation.y },
      off: off && { target: off.target, value: off.value, rotation: off.mesh.rotation.y },
      unavailable: unavailable && { target: unavailable.target, value: unavailable.value, rotation: unavailable.mesh.rotation.y },
      activeDisplay: viewer.purifierDisplays.get("purifier-active") && { visible: viewer.purifierDisplays.get("purifier-active").group.visible, signature: viewer.purifierDisplays.get("purifier-active").signature },
      activeDisplayPixels: (() => { const c = viewer.purifierDisplays.get("purifier-active")?.canvas.getContext("2d"); if (!c) return 0; const d = c.getImageData(0, 0, 256, 144).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] * 1.25 && d[i + 1] > d[i + 2] * 1.05) n++; return n; })(),
      offDisplay: viewer.purifierDisplays.get("purifier-off") && { visible: viewer.purifierDisplays.get("purifier-off").group.visible },
      unavailableDisplay: viewer.purifierDisplays.get("purifier-unavailable") && { visible: viewer.purifierDisplays.get("purifier-unavailable").group.visible },
      freshDisplay: viewer.purifierDisplays.get(freshId) && { visible: viewer.purifierDisplays.get(freshId).group.visible },
      activeBladeCount: active?.mesh.geometry.attributes.position.count,
      displayCount: viewer.purifierDisplays.size,
      sceneLights: lights,
      floors: [...viewer.floorMap.keys()],
      apart: [...viewer.floorMap].map(([id, floor]) => ({ id, y: floor.y, target: floor.ty, elevation: floor.floor.elevation })),
    };
  }, newItem.id);
  // The request set is tracked from the browser's actual bundle requests, including the production viewer entry.
  const productionRequests = [...requested];
  if (!productionRequests.some((path) => path.endsWith("/neonplan3d.js")) || !productionRequests.some((path) => path.endsWith("/neonplan3d-3d.js"))) throw new Error(`Production integration/viewer bundles were not loaded: ${productionRequests.join(", ")}`);
  if (!productionBundleProof.active || productionBundleProof.active.target !== 168 || !productionBundleProof.off || productionBundleProof.off.target !== 0 || !productionBundleProof.unavailable || productionBundleProof.unavailable.target !== 0) throw new Error(`Live rendering values did not follow confirmed fan state and scaled RPM: ${JSON.stringify(productionBundleProof)}`);
  if (productionBundleProof.activeDisplay?.signature !== "7.0|#45c878" || !productionBundleProof.activeDisplay.visible || productionBundleProof.offDisplay.visible || productionBundleProof.unavailableDisplay.visible || productionBundleProof.freshDisplay.visible) throw new Error(`PM2.5 display did not follow bound, powered, valid readings: ${JSON.stringify(productionBundleProof)}`);
  if (productionBundleProof.activeDisplayPixels < 50) throw new Error(`Production PM2.5 canvas did not render visible band-colored digits: ${JSON.stringify(productionBundleProof)}`);
  if (!productionBundleProof.activeBladeCount || productionBundleProof.activeBladeCount < 60) throw new Error(`Five-blade fan geometry missing from production viewer: ${JSON.stringify(productionBundleProof)}`);
  if (productionBundleProof.displayCount !== 4) throw new Error(`Furniture rebuild created duplicate or missing purifier displays: ${JSON.stringify(productionBundleProof)}`);
  if (productionBundleProof.sceneLights !== 0) throw new Error(`Purifier unexpectedly created conventional room lighting: ${productionBundleProof.sceneLights} Three.js light objects`);

  // Spinner changes while confirmed on; it remains fixed for off/unavailable and when status reports fan_off.
  const activeRotation = productionBundleProof.active.rotation;
  const offRotation = productionBundleProof.off.rotation;
  const unavailableRotation = productionBundleProof.unavailable.rotation;
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 350)));
  const stillness = await page.evaluate(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    return ["purifier-active", "purifier-off", "purifier-unavailable"].map((id) => ({ id, rotation: viewer.packLive.get(`${id}|rpm|spin||y|`)?.mesh.rotation.y, target: viewer.packLive.get(`${id}|rpm|spin||y|`)?.target }));
  });
  if (Math.abs(stillness[0].rotation - activeRotation) < 0.01 || Math.abs(stillness[1].rotation - offRotation) > 0.001 || Math.abs(stillness[2].rotation - unavailableRotation) > 0.001) throw new Error(`Fan animation did not track confirmed operation: ${JSON.stringify(stillness)}`);

  const rpmScaling = [];
  for (const rpm of [420, 9999, 840]) {
    await page.evaluate((value) => {
      const panel = window.fp3dPanel, states = { ...panel.hass.states, "sensor.air_purifier_rpm_live": { ...panel.hass.states["sensor.air_purifier_rpm_live"], state: String(value) } };
      panel.hass = { ...panel.hass, states };
      panel.renderRoot.querySelector("fp3d-view3d").viewer.setLiveStates(states, () => null);
    }, rpm);
    await page.waitForFunction((value) => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packLive.get("purifier-active|rpm|spin||y|")?.target === (value === 9999 ? 180 : value / 5), {}, rpm, { timeout: 5000 });
    rpmScaling.push(await page.evaluate(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packLive.get("purifier-active|rpm|spin||y|").target));
  }
  if (JSON.stringify(rpmScaling) !== JSON.stringify([84, 180, 168])) throw new Error(`Fan visual RPM scaling/cap failed: ${JSON.stringify(rpmScaling)}`);

  const bandChecks = [];
  for (const [pm, color] of [[9, "#45c878"], [9.1, "#e7c84b"], [35.5, "#f39a42"], [55.5, "#e7514d"], [125.5, "#a45bd5"], [225.5, "#a45bd5"], [7, "#45c878"]]) {
    await page.evaluate((value) => {
      const panel = window.fp3dPanel, states = { ...panel.hass.states, "sensor.air_purifier_pm25_live": { ...panel.hass.states["sensor.air_purifier_pm25_live"], state: String(value) } };
      panel.hass = { ...panel.hass, states };
      panel.renderRoot.querySelector("fp3d-view3d").viewer.setLiveStates(states, () => null);
    }, pm);
    const signature = await page.evaluate(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.purifierDisplays.get("purifier-active").signature);
    if (!signature.endsWith(`|${color}`)) throw new Error(`PM2.5 production color band failed for ${pm}: ${signature}`);
    bandChecks.push({ pm, signature });
  }

  const payloadFallback = await page.evaluate(() => {
    const panel = window.fp3dPanel, viewer = panel.renderRoot.querySelector("fp3d-view3d").viewer;
    const purifier = viewer.floorMap.get("air-ground").floor.furniture.find((item) => item.id === "purifier-active");
    const originalBinds = { ...purifier.binds }, originalStatus = panel.hass.states["sensor.air_purifier_status"];
    delete purifier.binds.pm25;
    const states = { ...panel.hass.states, "sensor.air_purifier_status": { ...originalStatus, attributes: { ...originalStatus.attributes, pm25: 18 } } };
    viewer.setLiveStates(states, () => null);
    const signature = viewer.purifierDisplays.get("purifier-active").signature;
    purifier.binds = originalBinds;
    viewer.setLiveStates(panel.hass.states, () => null);
    return signature;
  });
  if (payloadFallback !== "18.0|#e7c84b") throw new Error(`Explicit status-payload fallback failed: ${payloadFallback}`);

  await page.evaluate(() => {
    const panel = window.fp3dPanel, states = { ...panel.hass.states, "sensor.air_purifier_status": { ...panel.hass.states["sensor.air_purifier_status"], attributes: { ...panel.hass.states["sensor.air_purifier_status"].attributes, pms_warm: false } } };
    panel.hass = { ...panel.hass, states };
    panel.renderRoot.querySelector("fp3d-view3d").viewer.setLiveStates(states, () => null);
  });
  const warmingDisplay = await page.evaluate(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.purifierDisplays.get("purifier-active").signature);
  if (warmingDisplay !== "--|#71808a") throw new Error(`Sensor warm-up did not suppress an unverified PM2.5 reading: ${warmingDisplay}`);
  await page.evaluate(() => {
    const panel = window.fp3dPanel, states = { ...panel.hass.states, "sensor.air_purifier_status": { ...panel.hass.states["sensor.air_purifier_status"], attributes: { ...panel.hass.states["sensor.air_purifier_status"].attributes, pms_warm: true } } };
    panel.hass = { ...panel.hass, states };
    panel.renderRoot.querySelector("fp3d-view3d").viewer.setLiveStates(states, () => null);
  });

  await page.evaluate(() => {
    const panel = window.fp3dPanel, v = panel.renderRoot.querySelector("fp3d-view3d").viewer;
    const states = { ...panel.hass.states, "sensor.air_purifier_status": { ...panel.hass.states["sensor.air_purifier_status"], state: "unavailable" } };
    panel.hass = { ...panel.hass, states };
    panel.requestUpdate();
    const view = panel.renderRoot.querySelector("fp3d-view3d");
    view.hass = panel.hass;
    view.requestUpdate();
    return Promise.all([panel.updateComplete, view.updateComplete]);
  });
  await page.evaluate(() => {
    const panel = window.fp3dPanel, view = panel.renderRoot.querySelector("fp3d-view3d");
    // Invoke the same production viewer state pass used by view3d.updated, so this assertion observes the rendered bundle.
    view.viewer.setLiveStates(view.hass.states, () => null);
  });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer?.packLive.get("purifier-active|rpm|spin||y|")?.target === 0, { timeout: 5000 });
  const unavailableAtStop = await page.evaluate(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packLive.get("purifier-active|rpm|spin||y|").mesh.rotation.y);
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));
  const unavailableStopped = await page.evaluate((before) => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    const spin = viewer.packLive.get("purifier-active|rpm|spin||y|");
    const status = viewer.packLive.get("purifier-active|status|blink|||");
    const display = viewer.purifierDisplays.get("purifier-active");
    return { spinTarget: spin?.target, spinRotation: spin?.mesh.rotation.y, before, statusTarget: status?.target, statusColor: status?.mat?.color.getHexString(), displayVisible: display?.group.visible, display: display?.signature };
  }, unavailableAtStop);
  if (unavailableStopped.spinTarget !== 0 || unavailableStopped.statusTarget !== -1 || unavailableStopped.statusColor !== "b88755" || Math.abs(unavailableStopped.spinRotation - unavailableStopped.before) > 0.001 || !unavailableStopped.displayVisible || unavailableStopped.display !== "--|#71808a") throw new Error(`Unavailable state did not stop the fan, suppress PM2.5 and retain a static muted warning: ${JSON.stringify(unavailableStopped)}`);

  await page.evaluate(() => {
    const panel = window.fp3dPanel, states = { ...panel.hass.states };
    states["sensor.air_purifier_status"] = { ...states["sensor.air_purifier_status"], state: "error" };
    states["sensor.air_purifier_rpm_live"] = { ...states["sensor.air_purifier_rpm_live"], state: "0" };
    panel.hass = { ...panel.hass, states };
    const view = panel.renderRoot.querySelector("fp3d-view3d");
    view.hass = panel.hass;
    view.viewer.setLiveStates(view.hass.states, () => null);
  });
  await page.waitForFunction(() => {
    const live = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer?.packLive.get("purifier-active|status|blink|||");
    return live?.target === -1 && live.value === -1;
  }, { timeout: 5000 });
  const faultBefore = await page.evaluate(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packLive.get("purifier-active|status|blink|||").mat.color.getHexString());
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 700)));
  const faultAfter = await page.evaluate(() => {
    const live = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packLive.get("purifier-active|status|blink|||");
    return { target: live.target, color: live.mat.color.getHexString(), fanTarget: window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.packLive.get("purifier-active|rpm|spin||y|").target };
  });
  if (faultBefore !== "b88755" || faultAfter.target !== -1 || faultAfter.color !== faultBefore || faultAfter.fanTarget !== 0) throw new Error(`Purifier fault state was not static and restrained: ${JSON.stringify({ faultBefore, faultAfter })}`);

  // Restore a live state and inspect the real lazy manager/readings and explicit Home Assistant service target.
  await page.evaluate(() => {
    const panel = window.fp3dPanel, states = { ...panel.hass.states };
    states["sensor.air_purifier_status"] = { ...states["sensor.air_purifier_status"], state: "running" };
    states["sensor.air_purifier_rpm_live"] = { ...states["sensor.air_purifier_rpm_live"], state: "840" };
    states["sensor.air_purifier_status_2"] = { ...states["sensor.air_purifier_status_2"], state: "idle", attributes: { ...states["sensor.air_purifier_status_2"].attributes, fan_on: false } };
    panel.hass = { ...panel.hass, states };
    panel._mode = "air-purifier"; panel.requestUpdate();
  });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("techpanda-air-purifier-manager")?.renderRoot?.querySelector(".fields"), { timeout: 20000 });
  const managerStatus = await page.evaluate(() => {
    const manager = window.fp3dPanel.renderRoot.querySelector("techpanda-air-purifier-manager");
    const values = Object.fromEntries([...manager.renderRoot.querySelectorAll(".value")].map((node) => [node.querySelector("span")?.textContent, node.querySelector("strong")?.textContent]));
    const selectedBindings = [...manager.renderRoot.querySelectorAll(".binding select")].map((select) => select.value);
    manager.renderRoot.querySelector(".actions button")?.click();
    return { values, selectedBindings, calls: window.__airCalls };
  });
  for (const [label, expected] of [["PM2.5 concentration", "7.0 µg/m³"], ["PM2.5 reference band", "Good"], ["Air quality sensor", "3"], ["Fan speed", "42 %"], ["Mode", "Auto"], ["Sensor online", "On"], ["Wi-Fi", "On"], ["Sensor warm-up", "Ready"]]) if (managerStatus.values[label] !== expected) throw new Error(`Missing live status ${label}: ${JSON.stringify(managerStatus.values)}`);
  if (!managerStatus.values["Fan RPM"]?.startsWith("840")) throw new Error(`Purifier RPM reading changed: ${JSON.stringify(managerStatus.values)}`);
  if (managerStatus.calls.length !== 1 || managerStatus.calls[0].domain !== "switch" || managerStatus.calls[0].service !== "turn_off" || managerStatus.calls[0].data.entity_id !== "switch.air_purifier_power") throw new Error(`Power control did not target the explicitly bound switch: ${JSON.stringify(managerStatus.calls)}`);
  await page.screenshot({ path: join(output, "production-manager-active-status.png"), fullPage: true });
  const managerStates = await page.evaluate(async (newId) => {
    const manager = window.fp3dPanel.renderRoot.querySelector("techpanda-air-purifier-manager");
    const values = () => Object.fromEntries([...manager.renderRoot.querySelectorAll(".value")].map((node) => [node.querySelector("span")?.textContent, node.querySelector("strong")?.textContent]));
    const rows = [...manager.renderRoot.querySelectorAll(".row")];
    rows.find((row) => row.textContent.includes("purifier-off"))?.click(); await manager.updateComplete;
    const off = { values: values(), warning: manager.renderRoot.querySelector(".warning")?.textContent ?? "", disabled: manager.renderRoot.querySelector(".actions button")?.disabled };
    manager.renderRoot.querySelector(".actions button")?.click();
    rows.find((row) => row.textContent.includes("purifier-unavailable"))?.click(); await manager.updateComplete;
    const unavailable = { values: values(), disabled: manager.renderRoot.querySelector(".actions button")?.disabled };
    manager.renderRoot.querySelector(".actions button")?.click();
    [...manager.renderRoot.querySelectorAll(".row")].find((row) => row.children[0]?.textContent.trim() === "Custom Air Purifier")?.click(); await manager.updateComplete;
    const unbound = { values: values(), disabled: manager.renderRoot.querySelector(".actions button")?.disabled };
    return { off, unavailable, unbound, calls: window.__airCalls, newId };
  }, newItem.id);
  if (managerStates.off.values["Wi-Fi"] !== "Off" || !managerStates.off.warning.includes("Wi-Fi disconnected") || managerStates.off.values["PM2.5 concentration"] !== "--" || managerStates.off.values["Mode"] !== "Manual") throw new Error(`Wi-Fi/disconnected purifier readings were incorrect: ${JSON.stringify(managerStates.off)}`);
  if (managerStates.unavailable.values["PM2.5 concentration"] !== "--" || managerStates.unavailable.values["Air quality sensor"] !== "Unavailable" || !managerStates.unavailable.values["Fan RPM"]?.startsWith("-- · Unavailable") || managerStates.unavailable.values["Fan speed"] !== "Unavailable" || managerStates.unavailable.values["Mode"] !== "Unavailable" || managerStates.unavailable.values["Wi-Fi"] !== "Unavailable" || !managerStates.unavailable.disabled) throw new Error(`Unavailable entities displayed fabricated values or allowed control: ${JSON.stringify(managerStates.unavailable)}`);
  if (managerStates.unbound.values["PM2.5 concentration"] !== "Not linked" || managerStates.unbound.values["Power"] !== "Not linked" || !managerStates.unbound.disabled) throw new Error(`New purifier inherited live state: ${JSON.stringify(managerStates.unbound)}`);
  if (managerStates.calls.length !== 2 || managerStates.calls[0].data.entity_id !== "switch.air_purifier_power" || managerStates.calls[1].data.entity_id !== "switch.air_purifier_power_2" || managerStates.calls.some((call) => call.domain !== "switch")) throw new Error(`A purifier control targeted an unbound or non-switch entity: ${JSON.stringify(managerStates.calls)}`);
  await page.evaluate(() => { const p = window.fp3dPanel; p._mode = "view"; p._floorId = "air-ground"; p.requestUpdate(); });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.floorId === "air-ground");
  await page.screenshot({ path: join(output, "production-view-individual-floor.png"), fullPage: true });
  await page.screenshot({ path: join(output, "production-wall-exhaust-fan-four-walls.png"), fullPage: true });
  await page.evaluate(() => { const p = window.fp3dPanel; p._theme = "neon"; p.requestUpdate(); });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer?.style?.id === "neon", { timeout: 10000 });
  await page.screenshot({ path: join(output, "production-wall-exhaust-fan-native-neon.png"), fullPage: true });
  await page.evaluate(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    viewer.controls.view.target.set(1.2, 0.56, 1.24); viewer.controls.view.radius = 1.4; viewer.controls.view.theta = 0; viewer.controls.view.phi = 1.48; viewer.invalidate();
  });
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 350)));
  await page.screenshot({ path: join(output, "production-pm25-screen-closeup.png"), fullPage: true });

  const layout = async (explode, filename) => {
    await page.evaluate((value) => { const p = window.fp3dPanel; p._mode = "view"; p._floorId = null; p._explode = value; p.requestUpdate(); }, explode);
    await page.waitForFunction((value) => {
      const p = window.fp3dPanel, v = p.renderRoot.querySelector("fp3d-view3d");
      return v?.floorId === null && v?.explode === value && [...v.viewer.floorMap.values()].every((f) => Math.abs(f.y - f.ty) < 0.001);
    }, {}, explode, { timeout: 20000 });
    await page.screenshot({ path: join(output, filename), fullPage: true });
    return page.evaluate(({ type, fanType }) => [...window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.floorMap].map(([id, f]) => ({ id, y: f.y, target: f.ty, elevation: f.floor.elevation, worldY: f.floor.elevation + f.y, purifierIds: f.floor.furniture.filter((item) => item.type === type).map((item) => item.id), fanIds: f.floor.furniture.filter((item) => item.type === fanType).map((item) => item.id) })), { type: packType, fanType: fanPackType });
  };
  const apart = await layout(true, "production-property-apart.png");
  const stacked = await layout(false, "production-property-stacked.png");
  const apartWorld = apart.find((floor) => floor.id === "air-upper").worldY - apart.find((floor) => floor.id === "air-ground").worldY;
  const stackedWorld = stacked.find((floor) => floor.id === "air-upper").worldY - stacked.find((floor) => floor.id === "air-ground").worldY;
  if (apartWorld <= stackedWorld || Math.abs(stackedWorld - 3) > 0.01) throw new Error(`Apart/Stacked floor transforms incorrect: Apart=${apartWorld}, Stacked=${stackedWorld}`);
  if (!apart.every((floor) => floor.fanIds.length > 0) || !stacked.every((floor) => floor.fanIds.length > 0)) throw new Error(`Wall fans disappeared from Property View floor layouts: ${JSON.stringify({ apart, stacked })}`);

  // Edit a binding through the production manager, flush and reload the plan, then do a full browser refresh.
  await page.evaluate(() => { const p = window.fp3dPanel; p._mode = "air-purifier"; p.requestUpdate(); });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("techpanda-air-purifier-manager")?.renderRoot?.querySelector(".row"));
  const changed = await page.evaluate(async () => {
    const panel = window.fp3dPanel, manager = panel.renderRoot.querySelector("techpanda-air-purifier-manager");
    [...manager.renderRoot.querySelectorAll(".row")].find((row) => row.textContent.includes("purifier-off"))?.click();
    const status = [...manager.renderRoot.querySelectorAll(".binding")].find((label) => label.textContent.includes("Status payload"))?.querySelector("select");
    if (!status || ![...status.options].some((option) => option.value === "sensor.air_purifier_status_2_alt")) return false;
    status.value = "sensor.air_purifier_status_2_alt"; status.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    await panel.data.flush(); await panel.data.reload();
    return panel.data.building.floors.flatMap((floor) => floor.furniture).find((item) => item.id === "purifier-off")?.binds?.status === "sensor.air_purifier_status_2_alt";
  });
  if (!changed) throw new Error("Manager binding edit did not survive plan save/reload");
  await page.reload({ waitUntil: "networkidle0" });
  await page.waitForFunction(() => window.fp3dPanel?.data?.building?.floors?.flatMap((floor) => floor.furniture ?? []).some((item) => item.id === "purifier-active") && window.fp3dPanel.data.packsLoaded, { timeout: 30000 });
  await page.waitForFunction(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer;
    return viewer?.floorMap?.has("air-ground") && viewer?.floorMap?.has("air-upper") && viewer.packLive.has("purifier-active|rpm|spin||y|");
  }, { timeout: 30000 });
  const persisted = await page.evaluate((type) => {
    const all = window.fp3dPanel.data.building.floors.flatMap((floor) => floor.furniture).filter((item) => item.type === type);
    return all.map((item) => ({ id: item.id, binds: item.binds ?? null, entity: item.entity ?? null, power: item.power ?? null }));
  }, packType);
  const edited = persisted.find((item) => item.id === "purifier-off");
  const freshAfterRefresh = persisted.find((item) => item.id === newItem.id);
  if (!edited || edited.binds?.status !== "sensor.air_purifier_status_2_alt" || !freshAfterRefresh || freshAfterRefresh.binds || freshAfterRefresh.entity || freshAfterRefresh.power) throw new Error(`Bindings or new-item neutrality did not survive browser refresh: ${JSON.stringify(persisted)}`);
  const persistedDisplay = await page.evaluate(() => {
    const viewer = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer;
    const display = viewer?.purifierDisplays.get("purifier-active");
    return { visible: display?.group.visible, signature: display?.signature, displays: viewer?.purifierDisplays.size };
  });
  if (!persistedDisplay.visible || persistedDisplay.signature !== "7.0|#45c878" || persistedDisplay.displays !== 4) throw new Error(`PM2.5 display did not restore from saved bindings after browser refresh: ${JSON.stringify(persistedDisplay)}`);
  if (failed.length || errors.length) throw new Error(`Browser failures: ${JSON.stringify({ failed, errors })}`);
  const report = { runtime: "custom_components/neonplan3d/frontend production bundles", signedPack: signedPackPath, packRelease: pack.release, requestedBundles: productionRequests, newItem, fan: { wallAxis: "z; perpendicular to each wall normal", orientationAndElevation: fanGeometry.fans, movingOn: { fanEntity: fanRotationAfter["fan-wall-0"] !== fanRotationBefore["fan-wall-0"], switchEntity: fanRotationAfter["fan-wall-90"] !== fanRotationBefore["fan-wall-90"] }, stationaryOffUnavailableUnbound: Object.fromEntries(["fan-wall-180", "fan-wall-270", "fan-unbound"].map((id) => [id, Math.abs(fanRotationAfter[id] - fanRotationBefore[id]) <= 0.001])), rotationBefore: fanRotationBefore, rotationAfter: fanRotationAfter, duplicate: fanDuplicate, duplicateAfterReload: fanAfterReload, nativeTheme: fanGeometry.theme, roomLights: fanGeometry.lights }, managerStatus: managerStatus.values, instanceManagerStates: managerStates, mockedServiceCalls: managerStates.calls, purifierFan: { movingOn: true, stationaryOff: true, stationaryUnavailable: true, rpmScaling, cappedVisualRpm: Math.max(...rpmScaling), unavailableStopped }, display: { valid: productionBundleProof.activeDisplay, pixels: productionBundleProof.activeDisplayPixels, colorBands: bandChecks, payloadFallback, warming: warmingDisplay, unavailable: unavailableStopped.display, restoredAfterRefresh: persistedDisplay, uniqueInstances: productionBundleProof.displayCount }, fault: { before: faultBefore, ...faultAfter, staticForMs: 700 }, sceneLights: productionBundleProof.sceneLights, apartWorldSeparation: apartWorld, stackedWorldSeparation: stackedWorld, propertyApartFanFloors: apart.map((floor) => ({ id: floor.id, fanIds: floor.fanIds })), propertyStackedFanFloors: stacked.map((floor) => ({ id: floor.id, fanIds: floor.fanIds })), persistedAfterRefresh: persisted, screenshots: output, networkFailures: failed, browserErrors: errors };
  writeFileSync(join(output, "production-viewer-verification.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.close();
}
