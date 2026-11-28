import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const root = resolve(import.meta.dirname, "../..");
const output = resolve(root, "techpanda/furniture/dist/air-purifier-manager-previews");
const bundle = resolve(root, "custom_components/neonplan3d/frontend/neonplan3d-air-purifier.js");
const puppeteer = createRequire(resolve(root, "frontend/package.json"))("puppeteer-core");
if (!existsSync(bundle)) throw new Error("Build frontend/src/air-purifier-entry.ts before running this preview");
mkdirSync(output, { recursive: true });
const html = `<!doctype html><meta charset="utf-8"><title>Air purifier manager preview</title><style>html,body{margin:0;height:100%;background:#11161a}techpanda-air-purifier-manager{height:100vh}</style><techpanda-air-purifier-manager></techpanda-air-purifier-manager><script>window.__lazyBefore=!!customElements.get('techpanda-air-purifier-manager');</script><script type="module">await import('/manager.js'); const item={id:'air-1',type:'pack:studio.techpanda.air_devices:custom_air_purifier',name:'Utility room purifier',x:1.2,z:-.4,rotation:90,w:.32,d:.32,h:.7,variant:null,binds:{power:'switch.air_purifier_power',status:'sensor.air_purifier_status',online:'binary_sensor.air_purifier_sensor_online',wifi:'binary_sensor.air_purifier_wifi_connected',pm25:'sensor.air_purifier_pm25_live',rpm:'sensor.air_purifier_rpm_live',fan_speed:'sensor.air_purifier_fan_speed_live',aq:'sensor.air_purifier_aq_live',mode:'sensor.air_purifier_mode',physical_switch:'sensor.air_purifier_physical_switch',ip:'sensor.air_purifier_ip',firmware:'sensor.air_purifier_firmware',mdns_host:'sensor.air_purifier_mdns_host'}}; const building={version:1,floors:[{id:'utility',name:'Utility Room',elevation:0,height:2.7,cut_height:1.3,rooms:[],openings:[],furniture:[item],placements:[],background:null,outdoor:[],ha_floor:null}],settings:{},energy:{},presence:[]}; const states={}; const put=(id,state,attributes={})=>states[id]={entity_id:id,state,attributes}; put('switch.air_purifier_power','on',{}); put('sensor.air_purifier_status','running',{switch_on:true,physical_switch_on:true,remote_override:false,remote_power_on:true,fan_on:true,auto_mode:true,fan_speed_pct:42,manual_speed_pct:45,fan_rpm:840,pms_powered:true,pms_warm:true,sensor_online:true,pm25:7,aq:3,wifi_connected:true,ip:'192.0.2.20',mdns_host:'air-purifier.local',web_ota_error:''}); put('binary_sensor.air_purifier_sensor_online','on',{}); put('binary_sensor.air_purifier_wifi_connected','on',{}); put('sensor.air_purifier_pm25_live','7',{unit_of_measurement:'µg/m³'}); put('sensor.air_purifier_rpm_live','840',{unit_of_measurement:'rpm'}); put('sensor.air_purifier_fan_speed_live','42',{unit_of_measurement:'%'}); put('sensor.air_purifier_aq_live','3',{}); put('sensor.air_purifier_mode','Auto',{}); put('sensor.air_purifier_physical_switch','on',{}); put('sensor.air_purifier_ip','192.0.2.20',{}); put('sensor.air_purifier_firmware','1.2.3',{}); put('sensor.air_purifier_mdns_host','air-purifier.local',{}); window.__calls=[]; window.__building=building; const host=document.querySelector('techpanda-air-purifier-manager'); host.hass={states,callService:async(domain,service,data)=>{window.__calls.push({domain,service,data});}}; host.building=building; host.addEventListener('air-purifier-edit',e=>{window.__building=e.detail;host.building=e.detail;});</script>`;
const server = createServer((req, res) => {
  if (req.url === "/") { res.writeHead(200, { "content-type": "text/html" }); res.end(html); return; }
  if (req.url === "/manager.js") { res.writeHead(200, { "content-type": "text/javascript" }); res.end(readFileSync(bundle)); return; }
  if (req.url === "/favicon.ico") { res.writeHead(204).end(); return; }
  res.writeHead(404).end();
});
await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const candidates = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].filter(Boolean);
const executablePath = candidates.find(existsSync);
if (!executablePath) { server.close(); throw new Error("Set CHROME_PATH to Chrome or Edge to render the manager preview"); }
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 940, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => customElements.get("techpanda-air-purifier-manager") && document.querySelector("techpanda-air-purifier-manager")?.shadowRoot?.querySelector("h1"));
  await page.evaluate(() => document.querySelector("techpanda-air-purifier-manager").updateComplete);
  const initiallyLazy = await page.evaluate(() => !window.__lazyBefore);
  if (!initiallyLazy) throw new Error("The air purifier manager was registered before its separate bundle loaded");
  const readings = await page.evaluate(() => {
    const host = document.querySelector("techpanda-air-purifier-manager");
    return [...host.shadowRoot.querySelectorAll(".value")].map(node => node.innerText);
  });
  if (!readings.some(value => value.includes("PM2.5") && value.includes("7 µg/m³")) || !readings.some(value => value.includes("Fan RPM") && value.includes("840 rpm"))) throw new Error(`Expected live purifier values were not rendered: ${JSON.stringify(readings)}`);
  await page.screenshot({ path: resolve(output, "air-purifier-manager-status.png"), fullPage: true });
  await page.screenshot({ path: resolve(output, "air-purifier-manager-bindings.png"), fullPage: true });
  const result = await page.evaluate(() => {
    const host = document.querySelector("techpanda-air-purifier-manager");
    const power = [...host.shadowRoot.querySelectorAll("select")].find(select => [...select.options].some(option => option.value === "switch.air_purifier_power"));
    if (!power) return { hasPower: false };
    const initiallySelected = power.value === "switch.air_purifier_power";
    host.shadowRoot.querySelector(".actions button")?.click();
    const toggled = window.__calls.some(call => call.domain === "switch" && call.service === "turn_off" && call.data.entity_id === "switch.air_purifier_power");
    power.value = ""; power.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    const saved = JSON.parse(JSON.stringify(window.__building));
    const restored = JSON.parse(JSON.stringify(saved));
    return { hasPower: true, initiallySelected, toggled, cleared: !restored.floors[0].furniture[0].binds?.power, itemId: restored.floors[0].furniture[0].id, calls: window.__calls };
  });
  if (!result.hasPower || !result.initiallySelected || !result.toggled || !result.cleared || result.itemId !== "air-1") throw new Error(`Binding edit, mocked power service or save/reload assertion failed: ${JSON.stringify(result)}`);
  if (errors.length) throw new Error(`Browser errors: ${errors.join(" | ")}`);
  writeFileSync(resolve(output, "air-purifier-manager-browser-check.json"), JSON.stringify({ initiallyLazy, result, errors }, null, 2));
  console.log(`Manager browser checks passed. Screenshots: ${output}`);
} finally {
  await browser.close();
  server.close();
}
