import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { estimateInfrastructureCableLength, infrastructureDeviceIdentity, infrastructureInventoryDefaults, infrastructureRouteSegments, INFRASTRUCTURE_MODULE_ID, infrastructureCategory, infrastructureSummary, readInfrastructure, validateInfrastructure, validAddress, validMac, type InfrastructureDevice, type InfrastructurePlan, type NetworkInterface } from "./infrastructure.ts";
import type { Building, Furniture } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

const equipmentLabel = (type: string) => (type.startsWith("pack:") ? type.slice(type.lastIndexOf(":") + 1) : type).replaceAll("_", " ");

/** Separately loaded downstream editor for installation inventory and camera configuration. */
class TechPandaInfrastructureManager extends LitElement {
  static properties = { building: { attribute: false }, hass: { attribute: false }, selected: { type: String }, section: { type: String }, query: { type: String }, floor: { type: String } };
  declare building: Building | null;
  declare hass: HomeAssistant | undefined;
  declare selected: string;
  declare section: string;
  declare query: string;
  declare floor: string;
  private lastInventoryReconciliation: Building | null = null;

  static styles = css`
    :host{display:block;height:100%;overflow:auto;color:var(--primary-text-color,#e8f5ff);background:radial-gradient(ellipse at 15% 0%,#102c48 0,transparent 45%),#07111e;font:14px system-ui,sans-serif;padding:18px;box-sizing:border-box}
    *{box-sizing:border-box}header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 auto 16px;max-width:1400px}h1{font-size:23px;margin:0;color:#dbf6ff}h2{font-size:17px;margin:0 0 12px}h3{font-size:14px;color:#8feaff;margin:18px 0 8px}.sub{color:#91a9bb;font-size:12px;margin-top:4px}.close,button,select,input,textarea{font:inherit;color:inherit}button,select,input,textarea{border:1px solid #27435b;background:#0c1c2b;border-radius:8px;padding:8px 10px}button{cursor:pointer}button:hover{border-color:#29d9ee;color:#a8f8ff}.layout{max-width:1400px;margin:auto;display:grid;grid-template-columns:minmax(270px,340px) minmax(0,1fr);gap:14px}.card{border:1px solid #1c3a53;border-radius:12px;background:#0a1826d9;box-shadow:0 0 22px #00c9e51a;padding:14px;min-width:0}.tools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}.tools input{grid-column:span 2}.list{display:grid;gap:6px;max-height:68vh;overflow:auto}.row{display:flex;justify-content:space-between;gap:8px;text-align:left;align-items:center}.row.active{border-color:#30dced;box-shadow:inset 3px 0 #30dced}.muted{color:#8aa3b4;font-size:12px}.pill{border:1px solid #23506a;border-radius:999px;padding:3px 7px;color:#9eeeff;font-size:11px;white-space:nowrap}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin-bottom:14px}.stat{padding:12px;border:1px solid #1b4660;border-radius:10px;color:#8ba8ba}.stat b{display:block;color:#52e3f1;font-size:21px}.form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.field{display:grid;gap:5px;color:#9bb3c3;font-size:12px}.field input,.field select,.field textarea{width:100%;min-width:0}.wide{grid-column:span 2}.nav{display:flex;flex-wrap:wrap;gap:6px;margin:0 auto 12px;max-width:1400px}.nav button[aria-pressed=true]{border-color:#34d9e9;color:#aaf7ff;background:#113347}.warn{border-left:3px solid #ffb34e;background:#382a16;padding:8px;margin:5px 0;border-radius:4px}.empty{color:#8ba3b4;padding:18px;border:1px dashed #27435b;border-radius:8px}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}@media(max-width:850px){.layout{grid-template-columns:1fr}.list{max-height:32vh}.form{grid-template-columns:1fr}.wide{grid-column:auto}}
  `;

  constructor() { super(); this.building = null; this.hass = undefined; this.selected = ""; this.section = "Overview"; this.query = ""; this.floor = ""; }
  protected willUpdate(changed: PropertyValues) {
    if (changed.has("building") && this.building && this.building !== this.lastInventoryReconciliation) {
      this.lastInventoryReconciliation = this.building;
      const plan = readInfrastructure(this.building);
      const additions = infrastructureInventoryDefaults(this.building, plan);
      if (additions.length) {
        const next = structuredClone(this.building);
        const nextPlan = readInfrastructure(next);
        nextPlan.devices.push(...additions);
        next.mods ||= {};
        next.mods[INFRASTRUCTURE_MODULE_ID] = nextPlan as unknown as Record<string, unknown>;
        this.dispatchEvent(new CustomEvent("infrastructure-edit", { detail: next, bubbles: true, composed: true }));
      }
    }
    if(changed.has("selected")&&this.selected){const category=this.inventory().find(x=>x.item.id===this.selected)?.category;this.section=category?.startsWith("camera_")?"CCTV cameras":category==="recorder"?"Recorders":category==="switch"?"Network devices":category==="router"||category==="access_point"?"Wi-Fi coverage":"Overview";}
  }
  protected updated(){this.drawInfrastructureOverlay();}
  disconnectedCallback(){super.disconnectedCallback();}
  private drawInfrastructureOverlay(){const building=this.building;if(!building){this.dispatchEvent(new CustomEvent("infrastructure-overlay",{detail:{routes:[],wifi:[]},bubbles:true,composed:true}));return;}const plan=this.plan();const wifi=plan.devices.flatMap(d=>{const floor=building.floors.find(f=>f.id===d.floorId),item=floor?.furniture.find(f=>f.id===d.furnitureId);if((d.category!=="router"&&d.category!=="access_point")||!floor||!item||!d.wifiCoverage)return[];return[{x:item.x,z:item.z,y:floor.elevation+(item.mount_y??0)+.025,radius:Math.max(0,Math.min(100,d.wifiCoverage.radius)),color:d.wifiCoverage.color,opacity:d.wifiCoverage.opacity}];});this.dispatchEvent(new CustomEvent("infrastructure-overlay",{detail:{routes:infrastructureRouteSegments(building,plan),wifi},bubbles:true,composed:true}));}
  private plan(): InfrastructurePlan { return readInfrastructure(this.building); }
  private identity(device: InfrastructureDevice, fallback?: string) {
    const building = this.building;
    const item = building?.floors.flatMap(floor => floor.furniture).find(furniture => furniture.id === device.furnitureId);
    return infrastructureDeviceIdentity(device, building ?? { floors: [] }, fallback ?? equipmentLabel(item?.type ?? device.category));
  }
  private equipmentIdentity(item: Furniture, floorId: string, device?: InfrastructureDevice) {
    return this.identity(device ?? { id: `infra-${item.id}`, furnitureId: item.id, floorId, category: infrastructureCategory(item.type) ?? "other", enabled: true }, equipmentLabel(item.type));
  }
  private deviceDisplayById(id: string): string {
    const device = this.plan().devices.find(candidate => candidate.id === id);
    if (!device) return id;
    const identity = this.identity(device);
    return `${identity.label} · ${identity.detail}`;
  }
  private inventory() {
    const b = this.building;
    if (!b) return [];
    return b.floors.flatMap(f => f.furniture.filter(x => infrastructureCategory(x.type) !== null).map(item => {
      const d = this.plan().devices.find(x => x.furnitureId === item.id);
      return { item, floor: f, d, category: d?.category ?? infrastructureCategory(item.type) ?? "other" };
    })).filter(x => !this.floor || x.floor.id === this.floor).filter(x => !this.query || `${x.item.type} ${this.equipmentIdentity(x.item,x.floor.id,x.d).searchText} ${x.d?.manufacturer ?? ""} ${x.d?.model ?? ""}`.toLowerCase().includes(this.query.toLowerCase()));
  }
  private edit(mutate: (building: Building) => void): void {
    if (!this.building) return;
    const next = structuredClone(this.building);
    mutate(next);
    this.dispatchEvent(new CustomEvent("infrastructure-edit", { detail: next, bubbles: true, composed: true }));
  }
  private ensureDevice(building: Building, plan: InfrastructurePlan, furnitureId: string): InfrastructureDevice | undefined {
    building.mods ||= {};
    let d = plan.devices.find(x => x.furnitureId === furnitureId);
    if (!d) {
      const floor = building.floors.find(f => f.furniture.some(x => x.id === furnitureId));
      const item = floor?.furniture.find(x => x.id === furnitureId);
      const category = item ? infrastructureCategory(item.type) : null;
      if (!floor || !item || !category) return;
      d = { id: `infra-${furnitureId}`, furnitureId, floorId: floor.id, category, enabled: true, interfaces: [], bindings: {} };
      plan.devices.push(d);
    }
    building.mods[INFRASTRUCTURE_MODULE_ID] = plan as unknown as Record<string, unknown>;
    return d;
  }
  private patchDevice(furnitureId: string, mutate: (d: InfrastructureDevice, p: InfrastructurePlan) => void): void {
    this.edit(b => {
      b.mods ||= {};
      const p = readInfrastructure(b); const d = this.ensureDevice(b, p, furnitureId); if (!d) return;
      mutate(d, p); b.mods[INFRASTRUCTURE_MODULE_ID] = p as unknown as Record<string, unknown>;
    });
  }
  private field(label: string, value: unknown, update: (v: string) => void, opts: { type?: string; min?: number; max?: number; step?: number; wide?: boolean; placeholder?: string } = {}) {
    return html`<label class="field ${opts.wide ? "wide" : ""}">${label}<input type=${opts.type ?? "text"} .value=${value == null ? "" : String(value)} min=${opts.min ?? nothing} max=${opts.max ?? nothing} step=${opts.step ?? nothing} placeholder=${opts.placeholder ?? ""} @change=${(e: Event) => update((e.target as HTMLInputElement).value)}></label>`;
  }
  private select(label: string, value: string, options: string[], update: (v: string) => void, wide = false, labelFor: (value: string) => string = value => value) {
    return html`<label class="field ${wide ? "wide" : ""}">${label}<select .value=${value} @change=${(e: Event) => update((e.target as HTMLSelectElement).value)}>${options.map(v => html`<option value=${v}>${labelFor(v) === v ? (v ? this.deviceDisplayById(v) : v) : labelFor(v)}</option>`)}</select></label>`;
  }
  private textarea(label:string,value:string|undefined,update:(v:string)=>void,wide=false){return html`<label class="field ${wide?"wide":""}">${label}<textarea rows="4" .value=${value??""} @change=${(e:Event)=>update((e.target as HTMLTextAreaElement).value)}></textarea></label>`;}
  private changeCamera(d: InfrastructureDevice, key: "height" | "azimuth" | "tilt" | "hFov" | "vFov" | "maxRange" | "coverageOpacity", value: string) {
    const n = Number(value); if (!Number.isFinite(n)) return;
    const bounds: Record<string, [number, number]> = { height: [0,10], azimuth:[0,359], tilt:[-90,90], hFov:[1,179], vFov:[1,179], maxRange:[0,100], coverageOpacity:[0,1] };
    const [lo,hi] = bounds[key]; if (n < lo || n > hi) return;
    this.patchDevice(d.furnitureId, x => { x.camera ||= {}; x.camera[key] = n; });
  }
  private renderCamera(d: InfrastructureDevice) {
    const c = d.camera ?? {}; const item = this.building?.floors.flatMap(f=>f.furniture).find(f=>f.id===d.furnitureId);
    const identity=this.identity(d,item?equipmentLabel(item.type):"Camera");
    const linkedCamera = d.bindings?.camera?.startsWith("camera.") ? d.bindings.camera : undefined;
    const linkedState = linkedCamera ? this.hass?.states[linkedCamera]?.state : undefined;
    const cameraUnavailable = !linkedCamera || linkedState === undefined || linkedState === "unavailable" || linkedState === "unknown";
    return html`<h2>${identity.label} · Advanced camera configuration</h2><div class="sub">${identity.detail} · stable furniture ID ${d.furnitureId}</div><div class="form">
      ${this.field("Camera name", d.name, v=>this.patchDevice(d.furnitureId,x=>x.name=v||undefined))}
      ${this.select("Camera type",d.category,["camera_analog","camera_ip"],v=>this.patchDevice(d.furnitureId,x=>x.category=v as InfrastructureDevice["category"]))}
      ${this.field("Mounting height (m)",c.height ?? item?.mount_y ?? 2.4,v=>this.changeCamera(d,"height",v),{type:"number",min:0,max:10,step:.1})}
      ${this.field("Horizontal azimuth (°)",c.azimuth ?? item?.rotation ?? 0,v=>this.changeCamera(d,"azimuth",v),{type:"number",min:0,max:359})}
      ${this.field("Vertical tilt (°)",c.tilt ?? 20,v=>this.changeCamera(d,"tilt",v),{type:"number",min:-90,max:90})}
      ${this.field("Horizontal field of view (°)",c.hFov ?? 90,v=>this.changeCamera(d,"hFov",v),{type:"number",min:1,max:179})}
      ${this.field("Vertical field of view (°)",c.vFov ?? 60,v=>this.changeCamera(d,"vFov",v),{type:"number",min:1,max:179})}
      ${this.field("Viewing distance (m)",c.maxRange ?? 8,v=>this.changeCamera(d,"maxRange",v),{type:"number",min:0,max:100,step:.5})}
      ${this.field("Coverage colour",c.coverageColor ?? "#36c6d2",v=>{if(!/^#[\da-f]{6}$/i.test(v))return;this.patchDevice(d.furnitureId,x=>{x.camera||={};x.camera.coverageColor=v;});},{type:"color"})}
      ${this.field("Coverage opacity",c.coverageOpacity ?? .2,v=>this.changeCamera(d,"coverageOpacity",v),{type:"number",min:0,max:1,step:.05})}
      <label class="field"><span>Project coverage on ground</span><input type="checkbox" .checked=${c.projectGround !== false} @change=${(e:Event)=>this.patchDevice(d.furnitureId,x=>{x.camera||={};x.camera.projectGround=(e.target as HTMLInputElement).checked;})}></label>
      ${this.entityField("Home Assistant camera entity",d,"camera","camera")}${this.entityField("Motion entity",d,"motion","binary_sensor")}${this.entityField("Availability entity",d,"availability","binary_sensor")}
      ${this.select("Recorder",c.recorderId ?? "",["",...this.plan().devices.filter(x=>x.category==="recorder").map(x=>x.id)],v=>this.patchDevice(d.furnitureId,x=>{x.camera||={};x.camera.recorderId=v||undefined;}))}
      ${this.field("Recorder channel",c.channel,v=>this.patchDevice(d.furnitureId,x=>{x.camera||={};x.camera.channel=v?Number(v):undefined;}),{type:"number",min:1,max:128})}
      <div class="actions wide"><button @click=${()=>this.locate(d)}>Focus device</button><button ?disabled=${cameraUnavailable} @click=${()=>{if(linkedCamera)this.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:linkedCamera},bubbles:true,composed:true}));}}>Open linked camera</button><span class="muted">${cameraUnavailable?"Link an available Home Assistant camera entity to preview it here. Analog cameras use their explicitly linked recorder camera entity.":"Opens the linked Home Assistant camera dialog; NeonPlan does not read stream credentials."} Coverage remains independent of this camera binding.</span></div>
    </div>`;
  }
  private entityField(label: string,d:InfrastructureDevice,key:"camera"|"motion"|"availability"|"status",domain:string) {
    const ids=Object.keys(this.hass?.states??{}).filter(x=>x.startsWith(`${domain}.`));
    return html`<label class="field">${label}<select .value=${d.bindings?.[key]??""} @change=${(e:Event)=>this.patchDevice(d.furnitureId,x=>{x.bindings||={};x.bindings[key]=(e.target as HTMLSelectElement).value||undefined;})}><option value="">Unconfigured</option>${ids.map(id=>html`<option value=${id}>${id}</option>`)}</select></label>`;
  }
  private locate(d: InfrastructureDevice) { this.dispatchEvent(new CustomEvent("locate-equipment",{detail:{furnitureId:d.furnitureId,floorId:d.floorId},bubbles:true,composed:true})); }
  private renderDetail() {
    const row=this.inventory().find(x=>x.item.id===this.selected); if(!row)return html`<div class="empty">Select equipment to configure it.</div>`;
    if(row.category.startsWith("camera_")) return this.renderCamera(row.d ?? {id:`infra-${row.item.id}`,furnitureId:row.item.id,floorId:row.floor.id,category:row.category as InfrastructureDevice["category"],enabled:true});
    const d=row.d; const plan=this.plan(); const identity=this.equipmentIdentity(row.item,row.floor.id,d);
    return html`<h2>${identity.label}</h2><div class="sub">${row.category} · ${identity.detail} · ${row.item.id}</div>${!d?html`<button class="fp3d-btn fp3d-primary" @click=${()=>this.patchDevice(row.item.id,()=>{})}>Add to infrastructure inventory</button>`:nothing}<div class="form">
      ${this.field("Equipment name",d?.name,v=>this.patchDevice(row.item.id,x=>x.name=v||undefined))}${this.field("Manufacturer",d?.manufacturer,v=>this.patchDevice(row.item.id,x=>x.manufacturer=v||undefined))}${this.field("Model",d?.model,v=>this.patchDevice(row.item.id,x=>x.model=v||undefined))}
      ${d?html`<h3 class="wide">Home Assistant status</h3>${this.entityField("Availability entity",d,"availability","binary_sensor")}${this.entityField("Status entity",d,"status","sensor")}<div class="muted wide">${d.bindings?.availability?(this.hass?.states[d.bindings.availability]?.state??"Unknown"):d.bindings?.status?(this.hass?.states[d.bindings.status]?.state??"Unknown"):"Unconfigured"}</div>`:nothing}
      ${row.category==="recorder"?html`<h3 class="wide">Recorder capacity and channels</h3>${this.field("Analog channels",d?.recorder?.analogChannels??8,v=>this.patchDevice(row.item.id,x=>{x.recorder||={type:row.item.type.toUpperCase() as "DVR"|"XVR"|"NVR"};x.recorder.analogChannels=Number(v);}),{type:"number",min:0,max:64})}${this.field("IP channels",d?.recorder?.ipChannels??8,v=>this.patchDevice(row.item.id,x=>{x.recorder||={type:row.item.type.toUpperCase() as "DVR"|"XVR"|"NVR"};x.recorder.ipChannels=Number(v);}),{type:"number",min:0,max:128})}<div class="wide">${plan.devices.filter(x=>x.category.startsWith("camera_")).map(cam=>html`<div class="row card"><span>${this.deviceDisplayById(cam.id)} · ${cam.category==="camera_analog"?(cam.camera?.signal??"AHD")+" coax":"IP"}</span>${this.select("Channel",String(cam.camera?.channel??""),["",...Array.from({length:Math.min(128,cam.category==="camera_analog"?(d?.recorder?.analogChannels??8):(d?.recorder?.ipChannels??8))},(_,i)=>String(i+1))],v=>this.patchDevice(cam.furnitureId,x=>{x.camera||={};x.camera.recorderId=v?d?.id:undefined;x.camera.channel=v?Number(v):undefined;}))}</div>`)}</div>`:nothing}
      ${row.category==="switch"?this.renderSwitchPorts(row.item.id,d):nothing}
      ${(row.category==="router"||row.category==="access_point")?html`<h3 class="wide">Router / wireless configuration</h3>${this.select("Operating mode",d?.router?.mode??"router",["router","access_point","bridge","repeater","mesh"],v=>this.patchDevice(row.item.id,x=>{x.router||={};x.router.mode=v as NonNullable<InfrastructureDevice["router"]>["mode"];}))}${this.field("SSID",d?.router?.ssid,v=>this.patchDevice(row.item.id,x=>{x.router||={};x.router.ssid=v||undefined;}))}<label class="field"><span>DHCP server enabled</span><input type="checkbox" .checked=${d?.router?.dhcp??false} @change=${(e:Event)=>this.patchDevice(row.item.id,x=>{x.router||={};x.router.dhcp=(e.target as HTMLInputElement).checked;})}></label>${this.field("DHCP range",d?.router?.dhcpRange,v=>this.patchDevice(row.item.id,x=>{x.router||={};x.router.dhcpRange=v||undefined;}))}${this.field("Wireless channel",d?.router?.channel,v=>this.patchDevice(row.item.id,x=>{x.router||={};x.router.channel=v?Number(v):undefined;}),{type:"number",min:1,max:233})}${this.field("Channel width (MHz)",d?.router?.channelWidth,v=>this.patchDevice(row.item.id,x=>{x.router||={};x.router.channelWidth=v?Number(v):undefined;}),{type:"number",min:1,max:320})}${this.field("Estimated Wi-Fi radius (m)",d?.wifiCoverage?.radius??8,v=>this.patchDevice(row.item.id,x=>x.wifiCoverage={...(x.wifiCoverage??{estimated:true as const}),radius:Number(v),estimated:true}),{type:"number",min:0,max:100,step:.5})}${this.field("Coverage colour",d?.wifiCoverage?.color??"#2878ff",v=>{if(!/^#[\da-f]{6}$/i.test(v))return;this.patchDevice(row.item.id,x=>x.wifiCoverage={...(x.wifiCoverage??{radius:8,estimated:true as const}),color:v,estimated:true});},{type:"color"})}${this.field("Coverage opacity",d?.wifiCoverage?.opacity??.12,v=>{const n=Number(v);if(n>=0&&n<=1)this.patchDevice(row.item.id,x=>x.wifiCoverage={...(x.wifiCoverage??{radius:8,estimated:true as const}),opacity:n,estimated:true});},{type:"number",min:0,max:1,step:.05})}<div class="field wide"><span>Wireless bands</span><div>${(["2.4GHz","5GHz","6GHz"] as const).map(b=>html`<label><input type="checkbox" .checked=${d?.router?.bands?.includes(b)??false} @change=${(e:Event)=>this.patchDevice(row.item.id,x=>{x.router||={};const set=new Set(x.router.bands??[]);(e.target as HTMLInputElement).checked?set.add(b):set.delete(b);x.router.bands=[...set];})}>${b}</label>`)}</div></div>`:nothing}
      <h3 class="wide">Network interfaces and IP addresses</h3><div class="wide">${(d?.interfaces??[]).map((iface,index)=>this.renderInterface(row.item.id,iface,index))}<button @click=${()=>this.patchDevice(row.item.id,x=>{x.interfaces||=[];x.interfaces.push({id:`if-${Date.now()}`,name:`Interface ${x.interfaces.length+1}`,kind:"ethernet",assignment:"dhcp",addresses:[]});})}>Add interface</button></div>
    </div><div class="actions"><button @click=${()=>this.locate(d??{id:"",furnitureId:row.item.id,floorId:row.floor.id,category:row.category as InfrastructureDevice["category"],enabled:true})}>Locate in 3D</button>${d?html`<button @click=${()=>this.edit(b=>{const p=readInfrastructure(b);const removed=new Set([d.id]);p.devices=p.devices.filter(x=>x.id!==d.id);p.connections=p.connections.filter(c=>!removed.has(c.from)&&!removed.has(c.to));b.mods||={};b.mods[INFRASTRUCTURE_MODULE_ID]=p as unknown as Record<string,unknown>;})}>Remove metadata</button>`:nothing}</div>`;
  }
  private patchPort(furnitureId:string,number:number,mutate:(port:NonNullable<InfrastructureDevice["switchPorts"]>[number])=>void){this.patchDevice(furnitureId,d=>{d.switchPorts||=[];let p=d.switchPorts.find(x=>x.number===number);if(!p){p={id:`port-${number}`,number};d.switchPorts.push(p);}mutate(p);});}
  private renderSwitchPorts(furnitureId:string,d:InfrastructureDevice|undefined){
    const ports=d?.switch?.ports??8,assigned=d?.switchPorts??[],occupied=assigned.filter(p=>p.equipmentId).length,usedPoe=assigned.reduce((n,p)=>n+(p.poeWatts??0),0),measured=d?.switch?.poeSensor?this.hass?.states[d.switch.poeSensor]?.state:undefined;
    const entities=Object.keys(this.hass?.states??{}).filter(id=>id.startsWith("sensor."));
    const candidates=this.plan().devices.filter(x=>x.id!==d?.id);
    return html`<h3 class="wide">Switch ports and PoE</h3>${this.field("Port count",ports,v=>this.patchDevice(furnitureId,x=>{x.switch||={};x.switch.ports=Number(v);}),{type:"number",min:1,max:96})}${this.field("Configured PoE budget (W)",d?.switch?.poeBudgetW,v=>this.patchDevice(furnitureId,x=>{x.switch||={};x.switch.poeBudgetW=v?Number(v):undefined;}),{type:"number",min:0,max:5000})}<label class="field">Measured PoE entity<select .value=${d?.switch?.poeSensor??""} @change=${(e:Event)=>this.patchDevice(furnitureId,x=>{x.switch||={};x.switch.poeSensor=(e.target as HTMLSelectElement).value||undefined;})}><option value="">Unconfigured</option>${entities.map(id=>html`<option value=${id}>${id}</option>`)}</select></label><div class="stat wide"><b>${occupied}/${ports}</b>occupied ports · ${Math.max(0,ports-occupied)} available · ${usedPoe} W configured PoE · ${d?.switch?.poeBudgetW==null?"budget unconfigured":`${Math.max(0,d.switch.poeBudgetW-usedPoe)} W estimated spare`} · measured: ${measured??(d?.switch?.poeSensor?"Unknown":"Unconfigured")}</div>${Array.from({length:Math.min(96,ports)},(_,n)=>{const p=assigned.find(x=>x.number===n+1);const entity=p?.equipmentId;const connection=this.plan().connections.find(c=>c.id===p?.connectionId);return html`<div class="card wide" style="margin:5px 0"><div class="row"><b>Port ${n+1}</b><span class="pill">${entity?"Occupied":"Available"}</span></div><div class="form">${this.select("Connected equipment",entity??"",["",...candidates.map(x=>x.id)],v=>this.patchPort(furnitureId,n+1,q=>{if(v&&assigned.some(other=>other.number!==n+1&&other.equipmentId===v))return;q.equipmentId=v||undefined;}))}${this.select("Connection",p?.connectionId??"",["",...this.plan().connections.filter(c=>c.from===d?.id||c.to===d?.id).map(c=>c.id)],v=>this.patchPort(furnitureId,n+1,q=>q.connectionId=v||undefined))}${this.select("Link type",p?.kind??"ethernet",["ethernet","poe"],v=>this.patchPort(furnitureId,n+1,q=>q.kind=v as "ethernet"|"poe"))}${this.field("Speed (Mbps)",p?.speedMbps,v=>this.patchPort(furnitureId,n+1,q=>q.speedMbps=v?Number(v):undefined),{type:"number",min:1,max:100000})}${this.field("VLAN",p?.vlan,v=>this.patchPort(furnitureId,n+1,q=>q.vlan=v?Number(v):undefined),{type:"number",min:1,max:4094})}<label class="field"><span>PoE capable</span><input type="checkbox" .checked=${p?.poeCapable??false} @change=${(e:Event)=>this.patchPort(furnitureId,n+1,q=>q.poeCapable=(e.target as HTMLInputElement).checked)}></label>${this.field("Configured PoE draw (W)",p?.poeWatts,v=>this.patchPort(furnitureId,n+1,q=>q.poeWatts=v?Number(v):undefined),{type:"number",min:0,max:500})}<span class="muted wide">${connection?`Connection ${connection.kind} · ${connection.logical?"logical":"physical"}`:"No linked connection"} · configured draw is an estimate; live total comes only from the selected sensor.</span></div></div>`;})}`;
  }
  private renderInterface(furnitureId:string,i:NetworkInterface,_index:number) {
    const update=(mutate:(x:NetworkInterface)=>void)=>this.patchDevice(furnitureId,d=>{const target=d.interfaces?.find(x=>x.id===i.id);if(target)mutate(target);});
    const address=i.addresses?.[0]??{address:"",prefix:24};
    return html`<div class="card" style="margin:8px 0"><div class="form">${this.field("Interface name",i.name,v=>update(x=>x.name=v),{wide:true})}${this.select("Kind",i.kind,["ethernet","wifi","coax","fiber","power"],v=>update(x=>x.kind=v as NetworkInterface["kind"]))}${this.select("Assignment",i.assignment??"dhcp",["dhcp","static"],v=>update(x=>x.assignment=v as NetworkInterface["assignment"]))}${this.field("IPv4 / IPv6 address",address.address,v=>{if(!v||validAddress(`${v}/${address.prefix}`))update(x=>x.addresses=[{...address,address:v}]);},{placeholder:"192.168.1.10 or 2001:db8::10"})}${this.field("Prefix / CIDR",address.prefix,v=>{const n=Number(v);if(Number.isInteger(n)&&n>=0&&n<=128)update(x=>x.addresses=[{...address,prefix:n}]);},{type:"number",min:0,max:128})}${this.field("MAC address",i.mac,v=>{if(!v||validMac(v))update(x=>x.mac=v||undefined);},{placeholder:"AA:BB:CC:DD:EE:FF"})}${this.field("Gateway",i.gateway,v=>{if(!v||validAddress(v))update(x=>x.gateway=v||undefined);})}${this.field("DNS servers (comma separated)",(i.dns??[]).join(", "),v=>{const list=v.split(",").map(s=>s.trim()).filter(Boolean);if(list.every(validAddress))update(x=>x.dns=list);})}${this.field("VLAN",i.vlan,v=>{const n=Number(v);if(!v||Number.isInteger(n)&&n>=1&&n<=4094)update(x=>x.vlan=v? n:undefined);},{type:"number",min:1,max:4094})}${this.field("Logical network",address.network,v=>update(x=>x.addresses=[{...address,network:v||undefined}]))}<div class="actions wide"><button @click=${()=>this.patchDevice(furnitureId,d=>{d.interfaces=d.interfaces?.filter(x=>x.id!==i.id);})}>Remove interface</button></div></div></div>`;
  }
  private renderConnections() {
    const p=this.plan();
    return html`<h2>Network connections</h2><div class="actions"><button ?disabled=${p.devices.length<2} @click=${()=>this.edit(b=>{b.mods||={};const plan=readInfrastructure(b);if(plan.devices.length<2)return;plan.connections.push({id:`link-${Date.now()}`,from:plan.devices[0].id,to:plan.devices[1].id,kind:"ethernet",logical:false,route:[]});b.mods[INFRASTRUCTURE_MODULE_ID]=plan as unknown as Record<string,unknown>;})}>Add connection</button></div>${p.devices.length<2?html`<div class="empty">Register at least two placed devices in the infrastructure inventory before creating a connection.</div>`:nothing}${p.connections.length===0&&p.devices.length>=2?html`<div class="empty">No connections configured. Add a connection to choose endpoints, cable type, route and link properties.</div>`:nothing}${p.connections.map(c=>{const a=p.devices.find(d=>d.id===c.from),z=p.devices.find(d=>d.id===c.to);return html`<div class="card" style="margin:8px 0"><div class="form">${this.select("Source",c.from,p.devices.map(d=>d.id),v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.from=v;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}))}${this.select("Source port",c.fromPort??"",["",...(a?.switchPorts??[]).map(x=>String(x.number))],v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.fromPort=v||undefined;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}))}${this.select("Destination",c.to,p.devices.map(d=>d.id),v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.to=v;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}))}${this.select("Destination port",c.toPort??"",["",...(z?.switchPorts??[]).map(x=>String(x.number))],v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.toPort=v||undefined;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}))}${this.select("Cable type",c.kind,["ethernet","poe","coax","fiber","wireless","power"],v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.kind=v as typeof q.kind;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}))}<label class="field"><span>Logical topology edge</span><input type="checkbox" .checked=${c.logical} @change=${(e:Event)=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.logical=(e.target as HTMLInputElement).checked;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;})}></label>${this.textarea("Route waypoints floorId,x,z,y; one per line",c.route?.map(w=>`${w.floorId},${w.x},${w.z},${w.y??0.1}`).join("\n"),v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q){q.route=v.split(/\r?\n/).map(s=>s.split(",")).filter(x=>x.length>=3).map(([floorId,x,z,y])=>({floorId,x:Number(x),z:Number(z),y:Number(y??0.1)})).filter(p=>p.floorId&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.y));}b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}),true)}<div class="muted wide">Estimated physical length: ${estimateInfrastructureCableLength(this.building!,p,c)??"Unknown"} m · Apart separation is excluded.</div>${this.field("PoE power (W)",c.poeWatts,v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.poeWatts=v?Number(v):undefined;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}),{type:"number",min:0,max:500})}${this.field("Link speed (Mbps)",c.speedMbps,v=>this.edit(b=>{const q=readInfrastructure(b).connections.find(x=>x.id===c.id);if(q)q.speedMbps=v?Number(v):undefined;b.mods![INFRASTRUCTURE_MODULE_ID]=readInfrastructure(b) as unknown as Record<string,unknown>;}),{type:"number",min:1,max:100000})}<div class="muted wide">${this.deviceDisplayById(c.from)} → ${this.deviceDisplayById(c.to)}</div><button class="wide" @click=${()=>this.edit(b=>{const p=readInfrastructure(b);p.connections=p.connections.filter(x=>x.id!==c.id);b.mods![INFRASTRUCTURE_MODULE_ID]=p as unknown as Record<string,unknown>;})}>Delete connection</button></div></div>`;})}`;
  }
  private renderOverview(rows: ReturnType<TechPandaInfrastructureManager["inventory"]>, summary: ReturnType<typeof infrastructureSummary>) {
    const p=this.plan();
    const addresses=p.devices.flatMap(d=>(d.interfaces??[]).flatMap(i=>(i.addresses??[]).map(a=>({d,a}))));
    const ports=p.devices.filter(d=>d.category==="switch").reduce((n,d)=>n+(d.switch?.ports??0),0);
    const occupied=new Set(p.connections.flatMap(c=>[c.fromPort?`${c.from}:${c.fromPort}`:"",c.toPort?`${c.to}:${c.toPort}`:""]).filter(Boolean)).size;
    const cable=p.connections.filter(c=>!c.logical).reduce((n,c)=>n+(estimateInfrastructureCableLength(this.building!,p,c)??0),0);
    return html`<h2>Installation overview</h2><div class="stats"><div class="stat"><b>${summary.cameras}</b>CCTV cameras</div><div class="stat"><b>${summary.recorders}</b>recorders</div><div class="stat"><b>${summary.routersAndAccessPoints+summary.switches+rows.filter(x=>["ont","rack","injector"].includes(x.category)).length}</b>network devices</div><div class="stat"><b>${p.connections.filter(c=>!c.logical).length}</b>configured cables</div><div class="stat"><b>${occupied}/${ports}</b>occupied / available ports</div><div class="stat"><b>${addresses.length}</b>known IP addresses</div><div class="stat"><b>${cable.toFixed(1)} m</b>estimated cable length</div></div><h3>Logical topology</h3>${p.connections.filter(c=>c.logical).length?p.connections.filter(c=>c.logical).map(c=>html`<div class="row card"><span>${this.deviceDisplayById(c.from)} → ${this.deviceDisplayById(c.to)}</span><span class="pill">${c.kind}</span></div>`):html`<div class="empty">No logical links configured. Add devices and define connections to build the topology.</div>`}${validateInfrastructure(p).map(w=>html`<div class="warn">${w}</div>`)}${rows.length===0?html`<div class="empty">Open Editor → Furniture library and place CCTV or network equipment to begin.</div>`:nothing}`;
  }
  private renderIpInventory() {
    const rows=this.plan().devices.flatMap(d=>(d.interfaces??[]).flatMap(i=>(i.addresses??[]).map(a=>({d,i,a}))));
    const csv=["device,interface,address,prefix,network,mac,gateway",...rows.map(x=>[this.deviceDisplayById(x.d.id),x.i.name,x.a.address,x.a.prefix,x.a.network??"",x.i.mac??"",x.i.gateway??""].map(v=>`"${String(v).replaceAll('"','""')}"`).join(","))].join("\r\n");
    return html`<h2>IP address inventory</h2><div class="actions"><button @click=${()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="infrastructure-ip-inventory.csv";a.click();URL.revokeObjectURL(a.href);}}>Export CSV</button></div>${rows.map(x=>html`<div class="row card"><span>${this.deviceDisplayById(x.d.id)} · ${x.i.name}<span class="muted"><br>${x.a.network??"No logical network"} · ${x.i.mac??"No MAC"}</span></span><span class="pill">${x.a.address}/${x.a.prefix}</span></div>`)}`;
  }
  private renderTopology() {
    const p=this.plan();
    return html`<h2>Logical network topology</h2><div class="stats">${p.devices.map(d=>html`<button class="stat" @click=${()=>{this.selected=this.building?.floors.flatMap(f=>f.furniture).find(f=>f.id===d.furnitureId)?.id??"";this.locate(d);}}><b>${this.identity(d).label}</b>${d.category}<div class="muted">${this.identity(d).detail}<br>${d.bindings?.availability?(this.hass?.states[d.bindings.availability]?.state??"Unknown"):(d.enabled?"Unconfigured":"Disabled")}</div></button>`)}</div>${p.connections.filter(c=>c.logical).map(c=>html`<div class="row card"><span>${this.deviceDisplayById(c.from)} → ${this.deviceDisplayById(c.to)}</span><span class="pill">${c.kind}</span></div>`)}`;
  }
  private renderSection() {
    if(this.section==="Connections")return this.renderConnections();
    if(this.section==="Topology")return this.renderTopology();
    if(this.section==="IP inventory")return this.renderIpInventory();
    if(this.section==="Diagnostics")return html`<h2>Diagnostics</h2>${validateInfrastructure(this.plan()).length?validateInfrastructure(this.plan()).map(w=>html`<div class="warn">${w}</div>`):html`<div class="empty">No validation warnings. Missing telemetry remains unknown until an entity is linked.</div>`}`;
    if(this.section==="Wi-Fi coverage")return this.inventory().filter(x=>x.category==="router"||x.category==="access_point").length?this.renderDetail():html`<div class="empty">No router, mesh node, or wireless access point is placed on this plan.</div>`;
    if(this.section==="Network devices")return this.inventory().filter(x=>["router","access_point","switch","ont","rack","injector"].includes(x.category)).length?this.renderDetail():html`<div class="empty">No network equipment is placed on this plan.</div>`;
    if(this.section==="Recorders")return this.inventory().some(x=>x.category==="recorder")?this.renderDetail():html`<div class="empty">No recorder is placed on this plan.</div>`;
    if(this.section==="CCTV cameras")return this.inventory().some(x=>x.category.startsWith("camera_"))?this.renderDetail():html`<div class="empty">No CCTV cameras are placed on this plan. Open the Editor, choose the Furniture library, search for a CCTV camera model, and place it. Return here to configure it.</div>`;
    return this.renderDetail();
  }
  render() {
    const rows=this.inventory(); const summary=infrastructureSummary(this.plan()); const floors=this.building?.floors??[];
    return html`<header><div><h1>TechPanda Infrastructure Manager</h1><div class="sub">Local installation documentation · changes are saved with the plan</div></div><div class="actions"><button @click=${()=>this.dispatchEvent(new CustomEvent("infrastructure-history",{detail:"undo",bubbles:true,composed:true}))}>Undo</button><button @click=${()=>this.dispatchEvent(new CustomEvent("infrastructure-history",{detail:"redo",bubbles:true,composed:true}))}>Redo</button><button class="close" @click=${()=>this.dispatchEvent(new CustomEvent("close-manager",{bubbles:true,composed:true}))}>Close</button></div></header>
      <nav class="nav">${["Overview","CCTV cameras","Recorders","Network devices","Network connections","Wi-Fi coverage","IP addressing","Diagnostics"].map(s=>html`<button aria-pressed=${this.section===s} @click=${()=>this.section=s}>${s}</button>`)}</nav>
      <div class="layout"><section class="card"><h2>Equipment inventory</h2><div class="tools"><input placeholder="Search name, model, address…" .value=${this.query} @input=${(e:Event)=>this.query=(e.target as HTMLInputElement).value}><select .value=${this.floor} @change=${(e:Event)=>this.floor=(e.target as HTMLSelectElement).value}><option value="">All floors</option>${floors.map(f=>html`<option value=${f.id}>${f.name??f.id}</option>`)}</select><select .value=${this.section} @change=${(e:Event)=>this.section=(e.target as HTMLSelectElement).value}>${["Overview","CCTV cameras","Recorders","Network devices","Network connections","Wi-Fi coverage","IP addressing","Diagnostics"].map(s=>html`<option>${s}</option>`)}</select></div><div class="list">${rows.map(x=>{const identity=this.equipmentIdentity(x.item,x.floor.id,x.d);return html`<button class="row ${this.selected===x.item.id?"active":""}" @click=${()=>this.selected=x.item.id}><span>${identity.label}<span class="muted"><br>${identity.detail}${x.d?.model?` · ${x.d.model}`:""}</span></span><span class="pill">${x.category}</span></button>`})}</div>${rows.length===0?html`<div class="empty">No compatible CCTV or network equipment is placed. Open the Editor, choose the Furniture library, search for a model from the CCTV and Network Infrastructure pack, and place it. It will appear here for configuration.</div>`:nothing}</section>
      <section class="card">${this.section==="Overview"?this.renderOverview(rows,summary):this.section==="Diagnostics"?this.renderSection():this.section==="IP addressing"?this.renderIpInventory():this.section==="Network connections"?this.renderConnections():this.renderSection()}</section></div>`;
  }
}

// The viewer supplies its Three.js constructors so this renderer stays in the existing lazy bundle.
(globalThis as any).__tpDrawInfrastructureOverlay = (group: any, floors: any, segments: any[], wifi: any[], api: any) => {
  group.traverse((o: any) => { o.geometry?.dispose(); const m=o.material; if(m&&"dispose" in m)m.dispose(); });
  group.clear();
  const tracks: any[] = [], colors: Record<string,number> = {ethernet:0x28cfe2,poe:0x3bdd83,coax:0xf5ae38,fiber:0xb16cff,wireless:0x448cff,power:0xd16c77};
  for (const s of segments) {
    const fa=floors.get(s.a.floorId),fb=floors.get(s.b.floorId); if(!fa||!fb)continue;
    const geo=new api.Geometry(); geo.setAttribute("position",new api.Float32BufferAttribute([s.a.x,fa.floor.elevation+(s.a.y??.1),s.a.z,s.b.x,fb.floor.elevation+(s.b.y??.1),s.b.z],3));
    const mat=s.kind==="wireless"?new api.LineDashedMaterial({color:colors[s.kind],dashSize:.22,gapSize:.12}):new api.LineBasicMaterial({color:colors[s.kind]??0x28cfe2});
    const line=new api.LineSegments(geo,mat); if(s.kind==="wireless")line.computeLineDistances(); group.add(line); tracks.push({geometry:geo,a:s.a.floorId,b:s.b.floorId,ya:s.a.y??.1,yb:s.b.y??.1});
  }
  for(const w of wifi){const mesh=new api.Mesh(new api.CircleGeometry(w.radius,48),new api.MeshBasicMaterial({color:w.color??"#2878ff",transparent:true,opacity:Math.max(0,Math.min(1,w.opacity??.12)),depthWrite:false,side:api.DoubleSide}));mesh.rotation.x=-Math.PI/2;mesh.position.set(w.x,w.y,w.z);mesh.userData.estimated=true;group.add(mesh);}
  return tracks;
};
(globalThis as any).__tpUpdateInfrastructureLabels = (group: any, floors: any, entries: any[], names: boolean, ips: boolean, cctv: boolean, network: boolean, camera: any, activeFloor: string | null, size: {w:number;h:number}, api: any) => {
  const held: {left:number;top:number;right:number;bottom:number}[] = [], anchors: {x:number;y:number;z:number}[] = [], live = new Set<string>(), labels: any[] = [];
  const store: Map<string,any> = group.userData.infrastructureLabels ??= new Map();
  for (const e of entries) {
    const text=[names?e.name:"",ips?e.ip:""].filter(Boolean); if(!text.length)continue;
    const id=`${e.floorId}/${e.furnitureId}`, fv=floors.get(e.floorId), item=fv?.floor.furniture.find((f:any)=>f.id===e.furnitureId);
    if(!fv||!item||fv.o<.9||fv.to<.99||(activeFloor&&activeFloor!==e.floorId)||((e.category.startsWith("camera_"))?!cctv:!network))continue;
    live.add(id);
    const caption=text.join("\n"); let row=store.get(id);
    if(!row||row.caption!==caption){if(row){group.remove(row.mesh);row.mesh.geometry.dispose();row.mesh.material.map?.dispose();row.mesh.material.dispose();}const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");if(!ctx)continue;ctx.font="600 16px system-ui, sans-serif";const lines=caption.split("\n"),width=Math.ceil(Math.max(...lines.map((x:string)=>ctx.measureText(x).width)))+24,height=lines.length*21+14;canvas.width=width;canvas.height=height;ctx.font="600 16px system-ui, sans-serif";ctx.fillStyle="rgba(5,16,28,.88)";ctx.strokeStyle="rgba(54,198,210,.72)";ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(1,1,width-2,height-2,8);ctx.fill();ctx.stroke();ctx.textBaseline="middle";lines.forEach((line:string,i:number)=>{ctx.fillStyle=names&&ips&&i===1||!names?"#76e8f2":"#effbff";ctx.fillText(line,12,10+i*21+10);});const texture=new api.CanvasTexture(canvas);texture.colorSpace=api.SRGBColorSpace;const material=new api.MeshBasicMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,side:api.DoubleSide});const mesh=new api.Mesh(new api.PlaneGeometry(width/220,height/220),material);row={caption,mesh,canvas};store.set(id,row);group.add(mesh);}
    const p=[item.x,fv.floor.elevation+fv.y+(item.mount_y??0)+item.h+.18,item.z];row.mesh.position.set(...p);if(anchors.some(a=>Math.hypot(a.x-p[0],a.y-p[1],a.z-p[2])<1)){row.mesh.visible=false;continue;}anchors.push({x:p[0],y:p[1],z:p[2]});row.mesh.quaternion.copy(camera.quaternion);row.mesh.visible=true;const dist=camera.position.distanceTo(row.mesh.position);const v=new api.Vector3(...p).project(camera);const fov=camera.isPerspectiveCamera?camera.fov*Math.PI/180:null,wpx=fov?row.mesh.geometry.parameters.width*size.h/(dist*2*Math.tan(fov/2)):row.mesh.geometry.parameters.width*size.h/(camera.top-camera.bottom),hpx=fov?row.mesh.geometry.parameters.height*size.h/(dist*2*Math.tan(fov/2)):row.mesh.geometry.parameters.height*size.h/(camera.top-camera.bottom),cx=(v.x+1)*size.w/2,cy=(1-v.y)*size.h/2,rect={left:cx-wpx/2,top:cy-hpx/2,right:cx+wpx/2,bottom:cy+hpx/2};if(v.z>=-1&&v.z<=1&&Math.abs(v.x)<=1.08&&Math.abs(v.y)<=1.08){if(held.some(r=>rect.left<r.right+6&&rect.right+6>r.left&&rect.top<r.bottom+4&&rect.bottom+4>r.top))row.mesh.visible=false;else held.push(rect);}labels.push({dist,mesh:row.mesh});
  }
  for(const [id,row] of store)if(!live.has(id)){group.remove(row.mesh);row.mesh.geometry.dispose();row.mesh.material.map?.dispose();row.mesh.material.dispose();store.delete(id);}
  return labels.length;
};
if (!customElements.get("techpanda-infrastructure-manager")) customElements.define("techpanda-infrastructure-manager", TechPandaInfrastructureManager);
