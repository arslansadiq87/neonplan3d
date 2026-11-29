import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import type { Building, Furniture } from "./model.ts";
import type { HomeAssistant } from "./types.ts";
import { AIR_PURIFIER_BINDINGS, airPurifierPm25, airPurifierRows, airPurifierStatus, resolveAirPurifier, type AirPurifierSlot } from "./air-purifier-config.ts";

type DeviceRow = ReturnType<typeof airPurifierRows>[number];

/** Lazy loaded binding and read-only status panel for the custom ESP32 purifier. */
class TechPandaAirPurifierManager extends LitElement {
  static properties = { building: { attribute: false }, hass: { attribute: false }, selected: { type: String } };
  declare building: Building | null;
  declare hass: HomeAssistant | undefined;
  declare selected: string;
  private powerPending = false;
  private powerError = "";

  static styles = css`
    :host{display:block;height:100%;overflow:auto;color:#e4ebef;background:radial-gradient(ellipse at 12% 0%,#24323b 0,transparent 48%),#11161a;font:14px system-ui,sans-serif;padding:18px;box-sizing:border-box}
    *{box-sizing:border-box}header{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:1180px;margin:0 auto 16px}h1{font-size:21px;margin:0}h2{font-size:15px;margin:0 0 10px}.sub,.muted{font-size:12px;color:#9aa7ad;line-height:1.45}.eyebrow{font-size:10px;color:#99c2c5;letter-spacing:.12em;text-transform:uppercase;margin-bottom:4px}.layout{display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);gap:12px;max-width:1180px;margin:auto;align-items:start}.card{border:1px solid #303b40;border-radius:10px;background:#171e22;padding:14px;min-width:0}.list{display:grid;gap:6px}.row,button,select{font:inherit;color:inherit}.row,button,select{border:1px solid #39464b;background:#20292e;border-radius:7px;padding:8px 10px}.row{display:flex;flex-direction:column;text-align:left;gap:3px;cursor:pointer}.row[aria-pressed=true]{border-color:#94c2c4;background:#253438}.label{font-size:12px;color:#acbbc0}.binding{display:grid;grid-template-columns:minmax(140px,200px) minmax(0,1fr);align-items:center;gap:8px;margin:7px 0}.binding select{width:100%;min-width:0;font-size:12px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.value{border:1px solid #303b40;border-radius:7px;padding:8px 10px;background:#12191d;min-height:51px}.value strong{display:block;font-size:13px;font-weight:600;color:#edf2f2;overflow-wrap:anywhere}.value span{display:block;font-size:10px;color:#8f9da2;margin-bottom:4px}.pill{display:inline-flex;border-radius:20px;padding:3px 8px;border:1px solid #38484b;color:#b7c4c5;font-size:11px}.pill.good{color:#afe4c7;border-color:#38624b}.pill.warn{color:#f0c786;border-color:#6a5330}.actions{display:flex;gap:8px;margin-top:12px;align-items:center;flex-wrap:wrap}button{cursor:pointer}button:hover,select:hover{border-color:#93bec0}button:disabled{opacity:.45;cursor:not-allowed}.warning{border-left:2px solid #d1a45e;background:#29241c;padding:8px 10px;color:#e3c58f;font-size:12px;margin-top:10px}.empty{padding:14px;color:#a7b4b8}@media(max-width:760px){:host{padding:10px}.layout{grid-template-columns:1fr}.fields{grid-template-columns:1fr 1fr}.binding{grid-template-columns:1fr;gap:4px}}
  `;

  constructor() { super(); this.building = null; this.hass = undefined; this.selected = ""; }

  protected willUpdate(changed: PropertyValues) {
    if (changed.has("building") && !this.rows().some(row => row.item.id === this.selected)) this.selected = this.rows()[0]?.item.id ?? "";
  }

  private rows(): DeviceRow[] { return airPurifierRows(this.building); }
  private get row(): DeviceRow | undefined { return this.rows().find(row => row.item.id === this.selected) ?? this.rows()[0]; }
  private state(id: string | undefined) { return id ? this.hass?.states[id] : undefined; }
  private entities(domain: string): string[] { return Object.keys(this.hass?.states ?? {}).filter(id => id.startsWith(`${domain}.`)).sort(); }

  private edit(mutate: (building: Building, item: Furniture) => void): void {
    if (!this.building || !this.row) return;
    const next = structuredClone(this.building);
    const target = next.floors.find(floor => floor.id === this.row!.floor.id)?.furniture.find(item => item.id === this.row!.item.id);
    if (!target) return;
    mutate(next, target);
    this.dispatchEvent(new CustomEvent("air-purifier-edit", { detail: next, bubbles: true, composed: true }));
  }

  private setBinding(slot: AirPurifierSlot, entity: string): void {
    this.edit((_building, item) => {
      const binds = { ...(item.binds ?? {}) };
      if (entity) binds[slot] = entity;
      else delete binds[slot];
      item.binds = Object.keys(binds).length ? binds : null;
    });
  }

  private bindingSelect(slot: AirPurifierSlot, label: string, domain: string, suggested: string) {
    const current = this.row?.item.binds?.[slot] ?? "";
    const available = this.entities(domain);
    const choices = [...available].sort((a, b) => Number(b === suggested) - Number(a === suggested) || a.localeCompare(b));
    return html`<label class="binding"><span class="label">${label}<br><small class="muted">${suggested}</small></span><select @change=${(e: Event) => this.setBinding(slot, (e.target as HTMLSelectElement).value)}><option value="" ?selected=${!current}>Not linked</option>${current && !choices.includes(current) ? html`<option value=${current} selected>${current} (not currently available)</option>` : nothing}${choices.map(id => html`<option value=${id} ?selected=${current === id}>${id}</option>`)}</select></label>`;
  }

  private display(label: string, value: string) { return html`<div class="value"><span>${label}</span><strong>${value}</strong></div>`; }
  private resolvedSource(value: { source: string; stale: boolean } | undefined): string {
    return value ? `${value.source}${value.stale ? " · older than linked status" : ""}` : "Unavailable";
  }

  private async togglePower(): Promise<void> {
    const id = this.row?.item.binds?.power;
    const state = this.state(id);
    if (!id || !state || !this.hass || !id.startsWith("switch.") || ["unknown", "unavailable"].includes(state.state) || this.powerPending) return;
    this.powerPending = true; this.powerError = ""; this.requestUpdate();
    try { await this.hass.callService("switch", state.state === "on" ? "turn_off" : "turn_on", { entity_id: id }); }
    catch (error) { this.powerError = `Command failed: ${String(error)}`; }
    finally { this.powerPending = false; this.requestUpdate(); }
  }

  protected render() {
    const row = this.row;
    const status = row && this.hass ? airPurifierStatus(row.item, this.hass) : null;
    const runtime = row && this.hass ? resolveAirPurifier(row.item, this.hass.states) : null;
    const pm25Band = row && this.hass ? airPurifierPm25(row.item, this.hass.states) : null;
    const pm25Linked = !!row && !!(row.item.binds?.pm25 || row.item.binds?.status);
    const pm25Display = !pm25Linked ? "Not linked" : pm25Band?.value === null || pm25Band?.value === undefined ? "--" : `${pm25Band.value.toFixed(1)} µg/m³`;
    const powerId = row?.item.binds?.power;
    const powerState = this.state(powerId)?.state;
    const powerUnavailable = !powerId || !powerState || powerState === "unknown" || powerState === "unavailable";
    const online = status?.online;
    const warning = [online === "Off" ? "Sensor offline" : online === "Unavailable" ? "Sensor state unavailable" : "", status?.wifi === "Off" ? "Wi-Fi disconnected" : status?.wifi === "Unavailable" ? "Wi-Fi state unavailable" : ""].filter(Boolean);
    return html`<header><div><div class="eyebrow">TechPanda · ESP32 air device</div><h1>Air Purifier</h1><div class="sub">Bindings are saved on the placed item. Unlinked values stay neutral.</div></div><button @click=${() => this.dispatchEvent(new CustomEvent("close-manager", { bubbles: true, composed: true }))}>Close</button></header>
      ${!row ? html`<main class="card empty">Place the signed Custom Air Purifier furniture item to configure bindings and view its status.</main>` : html`<main class="layout">
        <section class="card"><h2>Placed purifiers</h2><div class="list">${this.rows().map(entry => html`<button class="row" aria-pressed=${entry.item.id === row.item.id} @click=${() => this.selected = entry.item.id}><span>${entry.item.name || "Custom Air Purifier"}</span><span class="muted">${entry.floor.name} · ${entry.item.w.toFixed(2)} × ${entry.item.d.toFixed(2)} × ${entry.item.h.toFixed(2)} m</span></button>`)}</div>
          <h2 style="margin-top:18px">Home Assistant bindings</h2>${AIR_PURIFIER_BINDINGS.map(([slot, label, domain, suggested]) => this.bindingSelect(slot, label, domain, suggested))}</section>
        <section class="card"><h2>${row.item.name || "Custom Air Purifier"} · live status</h2><div class="fields">
          ${this.display("Power", status?.power ?? "Not linked")}${this.display("Purifier status", status?.status ?? "Not linked")}
          ${this.display("Sensor online", status?.online ?? "Not linked")}${this.display("Wi-Fi", status?.wifi ?? "Not linked")}
          ${this.display("PM2.5 concentration", pm25Display)}${this.display("PM2.5 reference band", pm25Band?.band ?? "Unavailable")}
          ${this.display("Air quality sensor", status?.aq ?? "Not linked")}
          ${this.display("Fan running", status?.fanOn ?? "Not linked")}${this.display("Fan speed", status?.fanSpeed ?? "Not linked")}
          ${this.display("Fan RPM", status?.rpm ?? "Not linked")}${this.display("Mode", status?.mode ?? "Not linked")}
          ${this.display("Physical switch", status?.physicalSwitch ?? "Not linked")}${this.display("Remote override", status?.remoteOverride ?? "Not linked")}
          ${this.display("Remote power", status?.remotePower ?? "Not linked")}${this.display("PMS power", status?.pmsPowered ?? "Not linked")}
          ${this.display("Sensor warm-up", status?.pmsWarm === "Off" ? "Warming up" : status?.pmsWarm === "On" ? "Ready" : status?.pmsWarm ?? "Not linked")}${this.display("OTA error", status?.otaError ?? "Not linked")}
          ${this.display("Firmware", status?.firmware ?? "Not linked")}${this.display("IP address", status?.ip ?? "Not linked")}
          ${this.display("mDNS host", status?.mdnsHost ?? "Not linked")}</div>
          <h2 style="margin-top:18px">Live diagnostics</h2><div class="fields">
            ${this.display("Power source", runtime?.power.source ?? "Unavailable")}${this.display("Resolved power", runtime?.power.value === null ? "Unknown" : runtime?.power.value ? "On" : "Off")}
            ${this.display("Fan operation", `${runtime?.fanOn.value === true ? "On" : runtime?.fanOn.value === false ? "Off" : "Unknown"} · ${this.resolvedSource(runtime?.fanOn)}`)}
            ${this.display("Fan RPM", `${runtime?.rpm.value ?? "--"} · ${this.resolvedSource(runtime?.rpm)}`)}
            ${this.display("PM2.5", `${runtime?.display.value ?? "--"} · ${this.resolvedSource(runtime?.pm25)}`)}
            ${this.display("Sensor readiness", `${runtime?.pmsWarm.value === true ? "Ready" : runtime?.pmsWarm.value === false ? "Warming" : "Unknown"} · ${this.resolvedSource(runtime?.pmsWarm)}`)}
            ${this.display("Fan visualization", runtime?.fanReason ?? "Unavailable")}${this.display("Display state", runtime?.display.reason ?? "Unavailable")}
            ${AIR_PURIFIER_BINDINGS.map(([slot, label]) => { const id = row.item.binds?.[slot]; const entity = this.state(id); return this.display(`${label} binding`, id ? `${id} · ${entity?.state ?? "missing"}` : "Not linked"); })}
          </div>
          ${warning.length ? html`<div class="warning">${warning.join(" · ")}</div>` : nothing}
          <div class="sub" style="margin-top:10px">PM2.5 bands use EPA 24-hour concentration breakpoints as reference bands; an instantaneous sensor reading is not an official AQI score.</div>
          <div class="actions"><button ?disabled=${powerUnavailable || !powerId?.startsWith("switch.") || this.powerPending} @click=${() => this.togglePower()}>${this.powerPending ? "Sending…" : powerState === "on" ? "Turn purifier off" : "Turn purifier on"}</button><span class="muted">Uses the linked Home Assistant switch. Displayed state follows Home Assistant confirmation.</span></div>
          ${this.powerError ? html`<div class="warning">${this.powerError}</div>` : nothing}
        </section>
      </main>`}`;
  }
}

customElements.define("techpanda-air-purifier-manager", TechPandaAirPurifierManager);

