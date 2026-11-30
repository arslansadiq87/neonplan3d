// Exercise the shipped panel, editor and viewer with the signed pack and mock HA.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const require = createRequire(resolve(root, "frontend/package.json"));
const puppeteer = require("puppeteer-core");
const out = resolve(root, "techpanda/furniture/dist/vehicles-v1");
mkdirSync(out, { recursive: true });
const source = JSON.parse(readFileSync(resolve(root, "techpanda/furniture/packs/vehicles.source.json"), "utf8"));
const signed = JSON.parse(readFileSync(resolve(root, "techpanda/furniture/dist/techpanda-vehicles-v1.fp3dpack"), "utf8")).payload;
assert.equal(signed.id, source.id);
assert.equal(signed.items.length, 6);
for (const item of signed.items) {
  assert.equal(item.vehicle, true);
  assert.equal(item.parts.filter(p => p.shape === "cyl" && p.axis === "x" && p.y === 0).length, 4);
  assert.ok(item.parts.every(p => !p.glow && p.y >= 0 && p.y + p.h <= 1.00001));
  assert.ok(item.parts.some(p => p.finish === "body"));
  assert.ok(item.size[0] <= 2.6 && item.size[1] <= 5.2);
}
const server = createServer((req, res) => {
  const path = resolve(root, "." + new URL(req.url, "http://local").pathname);
  if (!path.startsWith(root + sep) || !existsSync(path) || !statSync(path).isFile()) return res.writeHead(404).end();
  const mime = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" };
  res.writeHead(200, { "Content-Type": mime[extname(path)] ?? "application/octet-stream" }).end(readFileSync(path));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium"].filter(Boolean).find(existsSync);
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => localStorage.setItem("neonplan3d.news.fun_gifts_winter_2026", "never"));
  await page.setViewport({ width: 1200, height: 820 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const open = async () => {
    await page.goto("http://127.0.0.1:" + server.address().port + "/preview/index.html?lang=en");
    await page.waitForFunction(() => window.fp3dPanel?.data?.building);
  };
  const load = async persisted => page.evaluate(async ({pack, persisted}) => {
    const p = window.fp3dPanel;
    const b = structuredClone(p.data.building);
    const original = p.hass.callWS.bind(p.hass);
    p.hass.callWS = async msg => msg.type === "neonplan3d/packs/list" ? { packs: [pack] } : original(msg);
    await p.data.reloadPacks();
    const room = { id: "garage", name: "Garage", area_id: null, points: [[-25,-20],[25,-20],[25,20],[-25,20]], floor_material: "plain" };
    const f = { name:"Ground floor", height:2.8, cut_height:1.5, background:null, id: "vehicle_floor", elevation: 0, rooms: [room], openings: [], placements: [], walls: [], outdoor: [],
      furniture: pack.items.map((item,i) => ({ id: "slot_"+i, type:"parking", x:(i%3-1)*6, z:i<3?-3:3,
        rotation:(i%4)*90, w:2.6,d:5.2,h:.05,variant:null,scale:i===3?.9:1,
        vehicle:"pack:"+pack.id+":"+item.id,entity:"binary_sensor.test_parking_"+i })) };
    b.floors = [f, { ...f, id: "upper_test", name:"Upper", elevation:3.5, rooms:[], furniture:[] }];
    b.mods = {};
    p.data.building = persisted ?? b;
    p._floorId = f.id;
    p._roomId = null;
    window.vehicleTest = { plan: b, pack, update(values) {
      const panel = window.fp3dPanel;
      const states = { ...panel.hass.states };
      values.forEach((state,i) => {
        const id = "binary_sensor.test_parking_"+i;
        states[id] = { entity_id:id,state,attributes:{device_class:"occupancy"} };
      });
      panel.hass = { ...panel.hass, states };
    }};
    window.vehicleTest.update(Array(6).fill("on"));
    p.requestUpdate();
  }, {pack:signed, persisted});
  await open();
  await load(null);
  const count = n => page.waitForFunction(n => {
    const v = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d")?.viewer;
    return v?.parked?.size === n && v.floorMap?.has("vehicle_floor");
  }, { timeout: 15000 }, n);
  await count(6);
  const geometry = await page.evaluate(() => {
    const v = window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
    const f = v.floorMap.get("vehicle_floor");
    const positions = f.geo.walls.getAttribute("position");
    const meshes = f.geo.furnitureTris.filter(t=>t.id.endsWith(":vehicle") && t.end>t.start).map(t=>{
      const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
      for (let i=t.start*3;i<t.end*3;i++) {
        [positions.getX(i),positions.getY(i),positions.getZ(i)].forEach((x,a)=>{
          min[a]=Math.min(min[a],x); max[a]=Math.max(max[a],x);
        });
      }
      return {id:t.id,min,max};
    });
    return { parked:[...v.parked.keys()], furniture:f.floor.furniture.map(i=>i.id), meshes,
      lighting:f.glowMesh.geometry.drawRange.count };
  });
  assert.equal(new Set(geometry.parked).size, 6);
  assert.equal(new Set(geometry.meshes.map(m=>m.id)).size, 6);
  for (const [i,m] of geometry.meshes.entries()) {
    const [w,d,h]=signed.items[i].size.map(v=>v*(i===3?.9:1));
    const swapped=i%2===1;
    const size=m.max.map((max,a)=>max-m.min[a]);
    assert.ok(Math.abs(m.min[1])<.005 && Math.abs(size[1]-h)<.005, JSON.stringify(m));
    assert.ok(Math.abs(size[0]-(swapped?d:w))<.04, JSON.stringify(m));
    assert.ok(Math.abs(size[2]-(swapped?w:d))<.04, JSON.stringify(m));
    assert.ok(Math.abs((m.min[0]+m.max[0])/2-(i%3-1)*6)<.03);
    assert.ok(Math.abs((m.min[2]+m.max[2])/2-(i<3?-3:3))<.03);
  }
  assert.equal(geometry.meshes.length, 6);
  assert.equal(geometry.lighting, 0);
  assert.equal(geometry.furniture.filter(id=>id.startsWith("slot_") && !id.includes(":")).length, 6);
  await page.evaluate(() => { window.fp3dPanel.setMode("editor"); });
  await page.waitForFunction(() => window.fp3dPanel.renderRoot.querySelector("fp3d-editor")?.renderRoot);
  await page.evaluate(() => {
    const e = window.fp3dPanel.renderRoot.querySelector("fp3d-editor");
    e._floorId = "vehicle_floor";
    e.selectFrom3d("furniture", "slot_0");
    e._tool = "furniture"; e._sideOpen = true; e._sideMin = false;
  });
  const options = await page.waitForFunction(() => {
    const e = window.fp3dPanel.renderRoot.querySelector("fp3d-editor");
    const found=[...e.renderRoot.querySelectorAll("select")].map(s=>[...s.options].filter(o=>o.value.startsWith("pack:studio.techpanda.vehicles:"))).find(list=>list.length===6) ?? [];
    return new Set(found.map(o=>o.value)).size===6 && [...new Set(found.map(o=>o.textContent.trim()))];
  }, { timeout: 8000 }).then(x=>x.jsonValue()).catch(async error => {
    console.log(await page.evaluate(() => {const e=window.fp3dPanel.renderRoot.querySelector("fp3d-editor"); return {floor:e.floor?.id, selected:e.furnitureItem?.id, tool:e._tool, admin:e.isAdmin, pack:e.packs?.map(p=>p.id), options:[...e.renderRoot.querySelectorAll("select option")].slice(-15).map(o=>o.value)}})); throw error;
  });
  assert.equal(options.length, 6);
  const savedModel = await page.evaluate(async () => {
    const p = window.fp3dPanel, e = p.renderRoot.querySelector("fp3d-editor");
    const select = [...e.renderRoot.querySelectorAll("select")].find(s=>[...s.options].some(o=>o.value.endsWith(":vehicle_crossover")) && s.value.endsWith(":vehicle_sedan"));
    select.value = "pack:studio.techpanda.vehicles:vehicle_crossover";
    select.dispatchEvent(new Event("change", { bubbles:true }));
    await e.updateComplete;
    await p.data.flush();
    const saved = await p.hass.callWS({type:"neonplan3d/building/get"});
    window.vehicleTest.saved = saved.building;
    const selected = saved.building.floors[0].furniture.find(i=>i.id==="slot_0").vehicle;
    p.data.building = structuredClone(window.vehicleTest.plan);
    p.setMode("view");
    return selected;
  });
  assert.equal(savedModel, "pack:studio.techpanda.vehicles:vehicle_crossover");
  await count(6);
  const seen=[];
  for (const mode of ["apart","stacked","floor"]) {
    await page.evaluate(mode => {
      const p = window.fp3dPanel;
      p._floorId = mode === "floor" ? "vehicle_floor" : null;
      p._floorStack = mode === "stacked" ? "stacked" : "dim";
      p._explode = mode === "apart";
      p.requestUpdate();
    }, mode);
    await count(6);
    await page.waitForFunction(mode => {
      const v=window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer;
      return v.floorId===(mode==="floor"?"vehicle_floor":null) &&
        v.explode===(mode==="apart") && v.floorStack===(mode==="stacked"?"stacked":"dim");
    }, {timeout:5000}, mode);
    seen.push(mode);
  }
  await page.evaluate(() => window.vehicleTest.update(["off","on","on","on","on","on"]));
  await count(5);
  await page.evaluate(() => window.vehicleTest.update(["unavailable","off","on","on","on","on"]));
  await count(4);
  await page.evaluate(() => {
    const p = window.fp3dPanel;
    const v = p.renderRoot.querySelector("fp3d-view3d").viewer;
    v.cameraBusy = () => true;
    window.vehicleTest.update(Array(6).fill("on"));
  });
  await count(6);
  await page.evaluate(() => {
    const test=window.vehicleTest;
    test.update(["off","on","off","on","on","on"]);
    test.update(["on","off","on","off","on","on"]);
    test.update(["off","on","on","on","on","on"]);
  });
  await count(5);
  await page.waitForFunction(() => !window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.parked.has("slot_0"));
  await page.evaluate(() => {
    const p = window.fp3dPanel;
    delete p.renderRoot.querySelector("fp3d-view3d").viewer.cameraBusy;
    p._floorId = "vehicle_floor"; p._explode = false; p.requestUpdate();
  });
  await new Promise(r => setTimeout(r, 1200));
  for (let i=0;i<6;i++) {
    await page.evaluate(i => window.vehicleTest.update(Array.from({length:6},(_,j)=>i===j?"on":"off")),i);
    await count(1);
    await page.evaluate(i => {
      const p = window.fp3dPanel, view = p.renderRoot.querySelector("fp3d-view3d");
      const v = view.viewer;
      const slot = window.vehicleTest.plan.floors[0].furniture[i];
      v.controls.view.target.set(slot.x,.63,slot.z);
      v.controls.view.theta = .65 - slot.rotation*Math.PI/180;
      v.controls.view.phi = .93;
      v.controls.view.radius = 12;
      v.invalidate();
    }, i);
    await new Promise(r => setTimeout(r, 180));
    await page.screenshot({ path: resolve(out, signed.items[i].id+".png"), clip:{x:350,y:185,width:500,height:450} });
  }
  const persisted = await page.evaluate(() => window.vehicleTest.saved);
  await page.reload();
  await page.waitForFunction(() => window.fp3dPanel?.data?.building);
  await load(persisted);
  await count(6);
  assert.equal(await page.evaluate(() => window.fp3dPanel.renderRoot.querySelector("fp3d-view3d").viewer.parked.get("slot_0")), savedModel);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ options, geometry, views:seen, transitions:[6,5,4,6], busyUpdate:true, rapidUpdates:true, reloadModel:true, savedModel, output:out },null,2));
} finally {
  await browser.close();
  server.close();
}
