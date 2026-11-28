import type { Building, Furniture } from "./model.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

export const AIR_PURIFIER_PACK_ID = "studio.techpanda.air_devices";
export const AIR_PURIFIER_ITEM_ID = "custom_air_purifier";
export const AIR_PURIFIER_TYPE = `pack:${AIR_PURIFIER_PACK_ID}:${AIR_PURIFIER_ITEM_ID}`;

/** Native pack slots are capped at eight; the remaining bindings are additive status-panel fields stored in the plan's 16-key binds map. */
export const AIR_PURIFIER_SLOTS = ["power", "status", "wifi", "pm25", "rpm", "fan_speed", "aq", "mode"] as const;

export const AIR_PURIFIER_BINDINGS = [
  ["power", "Power", "switch", "switch.air_purifier_power"],
  ["status", "Status payload", "sensor", "sensor.air_purifier_status"],
  ["online", "Sensor online", "binary_sensor", "binary_sensor.air_purifier_sensor_online"],
  ["wifi", "Wi-Fi connected", "binary_sensor", "binary_sensor.air_purifier_wifi_connected"],
  ["pm25", "PM2.5", "sensor", "sensor.air_purifier_pm25_live"],
  ["rpm", "Fan RPM", "sensor", "sensor.air_purifier_rpm_live"],
  ["fan_speed", "Fan speed", "sensor", "sensor.air_purifier_fan_speed_live"],
  ["aq", "Air quality", "sensor", "sensor.air_purifier_aq_live"],
  ["mode", "Mode", "sensor", "sensor.air_purifier_mode"],
  ["physical_switch", "Physical switch", "sensor", "sensor.air_purifier_physical_switch"],
  ["ip", "IP address", "sensor", "sensor.air_purifier_ip"],
  ["firmware", "Firmware", "sensor", "sensor.air_purifier_firmware"],
  ["mdns_host", "mDNS host", "sensor", "sensor.air_purifier_mdns_host"],
] as const;

export type AirPurifierSlot = (typeof AIR_PURIFIER_BINDINGS)[number][0];
export interface AirPurifierRow { item: Furniture; floor: Building["floors"][number] }

export function isAirPurifier(type: string): boolean {
  return type === AIR_PURIFIER_TYPE;
}

export function airPurifierRows(building: Building | null | undefined): AirPurifierRow[] {
  return (building?.floors ?? []).flatMap(floor => floor.furniture.filter(item => isAirPurifier(item.type)).map(item => ({ item, floor })));
}

export function airPurifierWatched(building: Building | null | undefined): string[] {
  const ids = new Set<string>();
  for (const { item } of airPurifierRows(building)) for (const id of Object.values(item.binds ?? {})) if (id) ids.add(id);
  return [...ids].sort();
}

/** A positive RPM reading is required; explicit power-off or unavailable status always wins over stale RPM. */
export function airPurifierFanConfirmed(item: Furniture, states: Record<string, HassEntity>): boolean {
  const rpmId = item.binds?.rpm;
  const rpm = rpmId ? states[rpmId] : undefined;
  if (!rpm || rpm.state === "unknown" || rpm.state === "unavailable" || !Number.isFinite(Number(rpm.state)) || Number(rpm.state) <= 5) return false;
  const powerId = item.binds?.power;
  if (powerId) {
    const power = states[powerId];
    if (!power || power.state === "unknown" || power.state === "unavailable" || power.state.toLowerCase() !== "on") return false;
  }
  for (const key of ["online", "wifi"]) {
    const id = item.binds?.[key];
    if (id && (!states[id] || ["unknown", "unavailable", "off", "false", "offline", "disconnected"].includes(states[id].state.toLowerCase()))) return false;
  }
  const statusId = item.binds?.status;
  if (statusId) {
    const status = states[statusId];
    if (!status || status.state === "unknown" || status.state === "unavailable" || /^(off|idle|standby|sleep|stopped)$/i.test(status.state)) return false;
    if (["sensor_online", "wifi_connected"].some(key => status.attributes[key] === false || status.attributes[key] === 0 || ["off", "false", "offline", "disconnected", "unavailable"].includes(String(status.attributes[key]).toLowerCase()))) return false;
    if (/error|fault|failed|offline|disconnected/i.test(status.state)) return false;
    const fanOn = text(status.attributes.fan_on);
    if (fanOn === "Off") return false;
  }
  return true;
}

export function airPurifierStatusUnavailable(item: Furniture, states: Record<string, HassEntity>): boolean {
  const id = item.binds?.status;
  const state = id ? states[id]?.state : undefined;
  return !!id && (!state || state === "unknown" || state === "unavailable");
}

export interface AirPurifierPm25 { value: number | null; band: string; color: string }
/** EPA 24-hour PM2.5 breakpoints are reference concentration bands; instantaneous readings are not official AQI. */
export function airPurifierPm25Band(value: number | null): { name: string; color: string } {
  if (value === null || !Number.isFinite(value) || value < 0) return { name: "Unavailable", color: "#71808a" };
  const v = Math.floor(value * 10) / 10;
  if (v <= 9) return { name: "Good", color: "#45c878" };
  if (v <= 35.4) return { name: "Moderate", color: "#e7c84b" };
  if (v <= 55.4) return { name: "Unhealthy for sensitive groups", color: "#f39a42" };
  if (v <= 125.4) return { name: "Unhealthy", color: "#e7514d" };
  if (v <= 225.4) return { name: "Very unhealthy", color: "#a45bd5" };
  return { name: "Hazardous", color: "#a45bd5" };
}

/** Reads only explicitly linked entities or attributes on the explicitly linked status sensor. */
export function airPurifierPm25(item: Furniture, states: Record<string, HassEntity>): AirPurifierPm25 {
  const unavailable = { value: null, band: "Unavailable", color: "#71808a" };
  const powerId = item.binds?.power;
  if (!powerId || states[powerId]?.state?.toLowerCase() !== "on") return unavailable;
  const statusId = item.binds?.status;
  const status = statusId ? states[statusId] : undefined;
  if (statusId && (!status || ["unknown", "unavailable"].includes(status.state.toLowerCase()))) return unavailable;
  const attrs = status?.attributes ?? {};
  const directId = item.binds?.pm25;
  const direct = directId ? states[directId] : undefined;
  if (directId && (!direct || ["unknown", "unavailable"].includes(direct.state.toLowerCase()))) return unavailable;
  const valueRaw = directId ? direct?.state : attrs.pm25;
  const raw = typeof valueRaw === "number" ? valueRaw : Number(valueRaw);
  if (valueRaw === null || valueRaw === undefined || valueRaw === "" || !Number.isFinite(raw) || raw < 0) return unavailable;
  const unit = String(direct?.attributes.unit_of_measurement ?? attrs.pm25_unit ?? "µg/m³").toLowerCase().replace(/\s/g, "");
  const value = ["mg/m³", "mg/m3"].includes(unit) ? raw * 1000 : ["µg/m³", "µg/m3", "μg/m³", "μg/m3", "ug/m³", "ug/m3"].includes(unit) ? raw : NaN;
  if (!Number.isFinite(value)) return unavailable;
  const knownFalse = (v: unknown) => v === false || v === 0 || ["off", "false", "no", "offline", "disconnected", "not connected", "unavailable", "unknown", "invalid", "not_ready"].includes(String(v).toLowerCase());
  for (const key of ["online", "wifi"]) {
    const id = item.binds?.[key];
    if (id && (!states[id] || knownFalse(states[id].state))) return unavailable;
  }
  if (["sensor_online", "wifi_connected", "pms_powered", "measurement_valid", "pm25_valid"].some(key => attrs[key] !== undefined && knownFalse(attrs[key])) || (attrs.pms_warm !== undefined && (knownFalse(attrs.pms_warm) || String(attrs.pms_warm).toLowerCase().startsWith("warm")))) return unavailable;
  const band = airPurifierPm25Band(value);
  return { value, band: band.name, color: band.color };
}

export interface AirPurifierStatus {
  power: string;
  status: string;
  online: string;
  wifi: string;
  pm25: string;
  aq: string;
  rpm: string;
  fanSpeed: string;
  mode: string;
  physicalSwitch: string;
  ip: string;
  firmware: string;
  mdnsHost: string;
  fanOn: string;
  autoMode: string;
  remoteOverride: string;
  remotePower: string;
  pmsPowered: string;
  pmsWarm: string;
  otaError: string;
}

const UNBOUND = "Not linked";
const UNAVAILABLE = "Unavailable";

function text(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string") {
    if (value.toLowerCase() === "on" || value.toLowerCase() === "true") return "On";
    if (value.toLowerCase() === "off" || value.toLowerCase() === "false") return "Off";
    return value;
  }
  return null;
}

function entityValue(item: Furniture, hass: HomeAssistant, slot: AirPurifierSlot): string | null | undefined {
  const id = item.binds?.[slot];
  if (!id) return undefined;
  const entity = hass.states[id];
  if (!entity || entity.state === "unknown" || entity.state === "unavailable") return UNAVAILABLE;
  const value = text(entity.state);
  if (value === null) return UNAVAILABLE;
  const unit = entity.attributes.unit_of_measurement;
  return unit && slot !== "mode" ? `${value} ${String(unit)}` : value;
}

/** Read direct bindings first; use status attributes only when the corresponding direct entity is not bound. */
export function airPurifierStatus(item: Furniture, hass: HomeAssistant): AirPurifierStatus {
  const boundStatus = item.binds?.status;
  const statusEntity = boundStatus ? hass.states[boundStatus] : undefined;
  const statusUnavailable = !!boundStatus && (!statusEntity || statusEntity.state === "unavailable" || statusEntity.state === "unknown");
  const attrs = statusUnavailable ? {} : statusEntity?.attributes ?? {};
  const directOrAttribute = (slot: AirPurifierSlot | null, attr: string): string => {
    const direct = slot ? entityValue(item, hass, slot) : undefined;
    if (direct !== undefined) return direct ?? UNAVAILABLE;
    const fallback = text(attrs[attr]);
    return fallback ?? (boundStatus ? (statusUnavailable ? UNAVAILABLE : UNAVAILABLE) : UNBOUND);
  };
  const online = directOrAttribute("online", "sensor_online");
  const wifi = directOrAttribute("wifi", "wifi_connected");
  const modeDirect = entityValue(item, hass, "mode");
  const autoMode = text(attrs.auto_mode);
  const mode = modeDirect !== undefined ? (modeDirect ?? UNAVAILABLE) : autoMode !== null ? (autoMode === "On" ? "Auto" : "Manual") : UNBOUND;
  const fanOn = text(attrs.fan_on) ?? (attrs.fan_rpm !== undefined ? (Number(text(attrs.fan_rpm) ?? 0) > 0 ? "On" : "Off") : boundStatus ? UNAVAILABLE : UNBOUND);
  const remoteOverride = text(attrs.remote_override) ?? UNBOUND;
  const unit = (value: string, suffix: string) => value === UNBOUND || value === UNAVAILABLE || /\s(?:µg\/m³|μg\/m³|ug\/m³|mg\/m³|%|rpm)$/i.test(value) ? value : `${value} ${suffix}`;
  const pm25 = directOrAttribute("pm25", "pm25");
  const rpm = directOrAttribute("rpm", "fan_rpm");
  const fanSpeed = directOrAttribute("fan_speed", "fan_speed_pct");
  return {
    power: directOrAttribute("power", "switch_on"),
    status: statusEntity && statusEntity.state !== "unknown" && statusEntity.state !== "unavailable" ? String(statusEntity.state) : boundStatus ? UNAVAILABLE : UNBOUND,
    online,
    wifi,
    pm25: unit(pm25, "µg/m³"),
    aq: directOrAttribute("aq", "aq"),
    rpm: unit(rpm, "rpm"),
    fanSpeed: unit(fanSpeed, "%"),
    mode,
    physicalSwitch: directOrAttribute("physical_switch", "physical_switch_on"),
    ip: directOrAttribute("ip", "ip"),
    firmware: directOrAttribute("firmware", "firmware"),
    mdnsHost: directOrAttribute("mdns_host", "mdns_host"),
    fanOn,
    autoMode: autoMode ?? UNBOUND,
    remoteOverride,
    remotePower: text(attrs.remote_power_on) ?? (boundStatus ? (statusUnavailable ? UNAVAILABLE : UNAVAILABLE) : UNBOUND),
    pmsPowered: text(attrs.pms_powered) ?? (boundStatus ? (statusUnavailable ? UNAVAILABLE : UNAVAILABLE) : UNBOUND),
    pmsWarm: text(attrs.pms_warm) ?? (boundStatus ? (statusUnavailable ? UNAVAILABLE : UNAVAILABLE) : UNBOUND),
    otaError: text(attrs.web_ota_error) ?? (boundStatus ? (statusUnavailable ? UNAVAILABLE : "None") : UNBOUND),
  };
}

