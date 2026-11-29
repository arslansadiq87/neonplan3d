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
  return resolveAirPurifier(item, states).fanTarget > 0;
}

export function airPurifierStatusUnavailable(item: Furniture, states: Record<string, HassEntity>): boolean {
  const id = item.binds?.status;
  const state = id ? states[id]?.state : undefined;
  return !!id && (!state || state === "unknown" || state === "unavailable");
}

export interface AirPurifierPm25 { value: number | null; band: string; color: string }
export interface AirPurifierResolvedValue {
  value: unknown;
  entity: string | null;
  source: string;
  stale: boolean;
  available: boolean;
}
export interface AirPurifierRuntime {
  linked: boolean;
  power: AirPurifierResolvedValue & { value: boolean | null };
  online: AirPurifierResolvedValue & { value: boolean | null };
  wifi: AirPurifierResolvedValue & { value: boolean | null };
  fanOn: AirPurifierResolvedValue & { value: boolean | null };
  rpm: AirPurifierResolvedValue & { value: number | null };
  fanSpeed: AirPurifierResolvedValue & { value: number | null };
  pm25: AirPurifierResolvedValue & { value: number | null };
  pmsPowered: AirPurifierResolvedValue & { value: boolean | null };
  pmsWarm: AirPurifierResolvedValue & { value: boolean | null };
  mode: AirPurifierResolvedValue;
  fanTarget: number;
  fanReason: string;
  display: { visible: boolean; value: string; color: string; reason: string };
}

function booleanValue(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 0 ? false : value === 1 ? true : null;
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (["on", "true", "yes", "1", "online", "connected", "ready", "valid", "ok", "good"].includes(normalized)) return true;
  if (["off", "false", "no", "0", "offline", "disconnected", "unavailable", "unknown", "warming up", "warming", "not_ready", "invalid", "error", "bad"].includes(normalized)) return false;
  return null;
}

function numericValue(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function freshEntity(entity: HassEntity | undefined): boolean {
  return !!entity && entity.state !== "unknown" && entity.state !== "unavailable";
}

function entityIsStalerThanStatus(entity: HassEntity | undefined, status: HassEntity | undefined): boolean {
  if (!entity?.last_updated || !status?.last_updated) return false;
  const directTime = Date.parse(entity.last_updated), statusTime = Date.parse(status.last_updated);
  return Number.isFinite(directTime) && Number.isFinite(statusTime) && statusTime - directTime > 120_000;
}

/** A linked valid entity wins; an unavailable or >2-minute-older direct reading falls back to the explicitly linked status payload. */
function resolveValue(item: Furniture, states: Record<string, HassEntity>, slot: AirPurifierSlot | null, attr: string): AirPurifierResolvedValue {
  const id = slot ? item.binds?.[slot] ?? null : null;
  const direct = id ? states[id] : undefined;
  const statusId = item.binds?.status;
  const status = statusId ? states[statusId] : undefined;
  const raw = status && freshEntity(status) ? status.attributes[attr] : undefined;
  const directFresh = freshEntity(direct);
  const usePayload = raw !== undefined && (!directFresh || entityIsStalerThanStatus(direct, status));
  if (usePayload) return { value: raw, entity: statusId ?? null, source: `Status payload · ${attr}`, stale: entityIsStalerThanStatus(direct, status), available: true };
  if (directFresh) return { value: direct!.state, entity: id, source: `Entity · ${id}`, stale: false, available: true };
  if (raw !== undefined) return { value: raw, entity: statusId ?? null, source: `Status payload · ${attr}`, stale: false, available: true };
  if (id) return { value: null, entity: id, source: `Unavailable · ${id}`, stale: false, available: false };
  if (statusId) return { value: null, entity: statusId, source: status ? "Attribute not reported" : "Status entity unavailable", stale: false, available: false };
  return { value: null, entity: null, source: "Not linked", stale: false, available: false };
}

function resolvedBoolean(value: AirPurifierResolvedValue): AirPurifierResolvedValue & { value: boolean | null } {
  const parsed = booleanValue(value.value);
  return { ...value, value: parsed, available: value.available && parsed !== null };
}

function resolvedNumber(value: AirPurifierResolvedValue): AirPurifierResolvedValue & { value: number | null } {
  const parsed = numericValue(value.value);
  return { ...value, value: parsed, available: value.available && parsed !== null };
}

function pm25Number(reading: AirPurifierResolvedValue, states: Record<string, HassEntity>): number | null {
  const value = numericValue(reading.value);
  if (value === null) return null;
  const entity = reading.entity ? states[reading.entity] : undefined;
  const status = itemStatusEntity(reading, states);
  const unit = String(entity?.attributes.unit_of_measurement ?? status?.attributes.pm25_unit ?? "µg/m³").toLowerCase().replace(/\s/g, "");
  if (["mg/m³", "mg/m3"].includes(unit)) return value * 1000;
  if (["µg/m³", "µg/m3", "μg/m³", "μg/m3", "ug/m³", "ug/m3"].includes(unit)) return value;
  return null;
}

function itemStatusEntity(reading: AirPurifierResolvedValue, states: Record<string, HassEntity>): HassEntity | undefined {
  return reading.source.startsWith("Status payload") && reading.entity ? states[reading.entity] : undefined;
}

/** Resolves every purifier value once for both the Live Parts viewer and the lazy manager/diagnostics. */
export function resolveAirPurifier(item: Furniture, states: Record<string, HassEntity>): AirPurifierRuntime {
  const statusId = item.binds?.status;
  const status = statusId ? states[statusId] : undefined;
  const powerDirect = item.binds?.power ? states[item.binds.power] : undefined;
  const powerRaw = item.binds?.power
    ? (freshEntity(powerDirect)
      ? { value: powerDirect!.state, entity: item.binds.power, source: `Entity · ${item.binds.power}`, stale: false, available: true }
      : { value: null, entity: item.binds.power, source: `Unavailable · ${item.binds.power}`, stale: false, available: false })
    : resolveValue(item, states, null, "switch_on");
  const power = resolvedBoolean(powerRaw);
  const online = resolvedBoolean(resolveValue(item, states, "online", "sensor_online"));
  const wifi = resolvedBoolean(resolveValue(item, states, "wifi", "wifi_connected"));
  const fanOn = resolvedBoolean(resolveValue(item, states, null, "fan_on"));
  const rpm = resolvedNumber(resolveValue(item, states, "rpm", "fan_rpm"));
  const fanSpeed = resolvedNumber(resolveValue(item, states, "fan_speed", "fan_speed_pct"));
  const pm25Raw = resolveValue(item, states, "pm25", "pm25");
  const pm25 = { ...pm25Raw, value: pm25Number(pm25Raw, states) };
  pm25.available = pm25Raw.available && pm25.value !== null;
  const pmsPowered = resolvedBoolean(resolveValue(item, states, null, "pms_powered"));
  const pmsWarm = resolvedBoolean(resolveValue(item, states, null, "pms_warm"));
  const mode = resolveValue(item, states, "mode", "auto_mode");
  const fallbackMode = booleanValue(mode.value);
  if (mode.source.startsWith("Status payload") && fallbackMode !== null) mode.value = fallbackMode ? "Auto" : "Manual";
  const linked = Object.values(item.binds ?? {}).some(Boolean);
  const sensorOnline = [online, wifi, pmsPowered].every((reading) => reading.value !== false && !reading.source.startsWith("Unavailable") && reading.source !== "Status entity unavailable");
  const fanKnownOff = fanOn.value === false;
  const rpmPresent = rpm.available;
  const fanReportedOn = fanOn.value === true;
  let fanReason = "Fan operation is not confirmed";
  let fanTarget = 0;
  if (!linked) fanReason = "No purifier entities are linked";
  else if (power.value === false) fanReason = "Purifier power is off";
  else if (power.value !== true) fanReason = "Purifier power is unconfirmed";
  else if (online.value === false || wifi.value === false) fanReason = "Sensor or Wi-Fi is offline";
  else if (fanKnownOff) fanReason = "Status reports fan off";
  else if (!fanReportedOn) fanReason = "Fan operation is unavailable or not confirmed";
  else if (rpmPresent && rpm.value !== null) {
    fanTarget = Math.min(180, rpm.value / 5);
    fanReason = fanTarget > 0 ? `Running · ${rpm.source}` : "Reported RPM is zero";
  } else if (fanSpeed.available && fanSpeed.value !== null) {
    // Map percentage to the same 0–180 target range as RPM/5 and retain the established cap.
    fanTarget = Math.round(Math.min(180, Math.max(0, fanSpeed.value)) * 180) / 100;
    fanReason = fanTarget > 0 ? `Running · ${fanSpeed.source} fallback` : "Reported fan speed is zero";
  } else fanReason = "No valid RPM or fan-speed reading";

  let displayReason = "";
  let displayVisible = linked && power.value === true;
  if (!linked) { displayVisible = false; displayReason = "No purifier entities are linked"; }
  else if (power.value === false) { displayVisible = false; displayReason = "Purifier power is off"; }
  else if (power.value !== true) { displayVisible = false; displayReason = "Purifier power is unconfirmed"; }
  else if (!sensorOnline) displayReason = "Sensor, Wi-Fi, or particle sensor is offline";
  else if (pmsWarm.value === false) displayReason = "Particle sensor is warming up";
  else if (pmsWarm.value === null && status?.attributes.pms_warm !== undefined) displayReason = "Particle sensor readiness is unavailable";
  else if (!pm25.available || pm25.value === null) displayReason = "No valid PM2.5 reading";
  else if (["measurement_valid", "pm25_valid"].some((key) => {
    const raw = status?.attributes[key];
    return raw !== undefined && (booleanValue(raw) !== true);
  })) displayReason = "Firmware marks PM2.5 as invalid";
  else displayReason = `Reading · ${pm25.source}`;
  const shownPm25 = displayVisible && !displayReason.startsWith("Sensor,") && !displayReason.startsWith("Particle") && !displayReason.startsWith("No valid") && !displayReason.startsWith("Firmware") ? pm25.value : null;
  const band = airPurifierPm25Band(shownPm25);
  return {
    linked, power, online, wifi, fanOn, rpm, fanSpeed, pm25, pmsPowered, pmsWarm, mode,
    fanTarget: power.value === true && sensorOnline && fanReportedOn && !fanKnownOff ? fanTarget : 0,
    fanReason,
    display: { visible: displayVisible, value: shownPm25 === null ? "--" : shownPm25.toFixed(1), color: band.color, reason: displayReason },
  };
}

declare global {
  interface Window { __tpAirPurifierResolve?: typeof resolveAirPurifier }
}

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
  const result = resolveAirPurifier(item, states);
  const value = result.display.visible && result.display.value !== "--" && result.display.reason.startsWith("Reading") ? result.pm25.value : null;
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

