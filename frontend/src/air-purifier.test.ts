import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AIR_PURIFIER_BINDINGS, AIR_PURIFIER_SLOTS, AIR_PURIFIER_TYPE, airPurifierFanConfirmed, airPurifierPm25, airPurifierPm25Band, airPurifierRows, airPurifierStatus, airPurifierStatusUnavailable, airPurifierWatched, isAirPurifier, resolveAirPurifier } from "./air-purifier-config.ts";
import { bindValue, liveGroups } from "./live-parts.ts";
import { emptyBuilding, newFloor, type Furniture } from "./model.ts";
import { packSpinAxis, packType, setPacks } from "./packs.ts";
import type { PackItem } from "./packs.ts";
import { GeoBuffer, LineBuffer } from "./viewer/geo.ts";
import { pushFurniture, pushPackLive, pushPackSpin } from "./viewer/furniture.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";

const source = JSON.parse(readFileSync(new URL("../../techpanda/furniture/packs/air-devices.source.json", import.meta.url), "utf8"));
const pack = { ...source, publisher: "TechPanda", licensee: "TechPanda", items: source.items };
const item = source.items.find((candidate: { id: string }) => candidate.id === "custom_air_purifier") as PackItem;
const type = packType(pack.id, item.id);

function placed(bindings: Record<string, string> | null = null): Furniture {
  return { id: "purifier-1", type, x: 1.2, z: -0.4, rotation: 90, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, entity: null, power: null, binds: bindings } as Furniture;
}

test("air purifier pack keeps its placed identity and bindings with a simplified native model", () => {
  assert.equal(source.id, "studio.techpanda.air_devices");
  assert.equal(source.release, 4);
  assert.ok(item.parts.slice(1, 6).every(part => part.color === "body"), "the primary casing follows the native look palette");
  assert.equal(item.id, "custom_air_purifier");
  assert.equal(type, AIR_PURIFIER_TYPE);
  assert.deepEqual(item.size, [0.32, 0.32, 0.7]);
  assert.ok(item.parts.length <= 24, "the stylized model should stay lightweight");
  assert.ok(item.parts.every(part => ["box", "cyl", "loft"].includes(part.shape)));
  assert.ok(item.parts.every(part => part.x - part.w / 2 >= -0.5 && part.x + part.w / 2 <= 0.5 && part.z - part.d / 2 >= -0.5 && part.z + part.d / 2 <= 0.5));
  assert.deepEqual(item.slots?.map(slot => slot.id), AIR_PURIFIER_SLOTS);
  assert.deepEqual(item.parts.filter(part => part.bind?.kind === "spin").map(part => part.bind?.slot), ["rpm", "rpm", "rpm", "rpm", "rpm"]);
  assert.equal(item.parts.filter(part => part.bind?.kind === "glow").length, 0);
  assert.equal(item.parts.filter(part => part.bind?.kind === "blink").length, 1);
  assert.ok(!item.tags?.includes("Xiaomi style"), "the item keeps its identity without claiming to copy a product");
});

test("wall exhaust fan is a shallow wall-mounted sibling using the native entity-driven spin axis", () => {
  const fan = source.items.find((candidate: { id: string }) => candidate.id === "wall_exhaust_fan") as PackItem;
  assert.ok(fan);
  assert.equal(fan.mount, "wall");
  assert.equal(fan.wall_y, 1.65);
  assert.deepEqual(fan.size, [0.36, 0.10, 0.36]);
  assert.equal(packSpinAxis(fan), "z");
  assert.ok(fan.parts.length <= 16, "the fan stays a small native geometry model");
  assert.equal(fan.parts.filter(part => part.spin === "z").length, 3);
  assert.ok(fan.parts.some(part => part.shape === "cyl" && part.axis === "z"), "the front-facing circular fan section uses the native cylinder primitive");
  assert.ok(fan.parts.every(part => part.x - part.w / 2 >= -0.5 && part.x + part.w / 2 <= 0.5 && part.z - part.d / 2 >= -0.5 && part.z + part.d / 2 <= 0.5));
  const fanSpin = pushPackSpin(new GeoBuffer(), fan, ...fan.size);
  assert.ok(fanSpin);
  assert.equal(fanSpin.axis, "z");
  assert.equal(bindValue("spin", { entity_id: "switch.fan", state: "off", attributes: {} } as never), 0);
  assert.equal(bindValue("spin", { entity_id: "switch.fan", state: "unavailable", attributes: {} } as never), 0);
  assert.equal(bindValue("spin", { entity_id: "switch.fan", state: "on", attributes: {} } as never), 1);
  assert.equal(bindValue("spin", { entity_id: "fan.bathroom", state: "on", attributes: { percentage: 55 } } as never), 0.55);
});

test("entity contract suggests the provided Home Assistant ids without prebinding the furniture", () => {
  assert.deepEqual(AIR_PURIFIER_BINDINGS.map(([, , , id]) => id), [
    "switch.air_purifier_power", "sensor.air_purifier_status", "binary_sensor.air_purifier_sensor_online",
    "binary_sensor.air_purifier_wifi_connected", "sensor.air_purifier_pm25_live", "sensor.air_purifier_rpm_live",
    "sensor.air_purifier_fan_speed_live", "sensor.air_purifier_aq_live", "sensor.air_purifier_mode",
    "sensor.air_purifier_physical_switch", "sensor.air_purifier_ip", "sensor.air_purifier_firmware", "sensor.air_purifier_mdns_host",
  ]);
  const purifier = placed();
  assert.equal(purifier.binds, null);
  assert.deepEqual(airPurifierStatus(purifier, { states: {} } as HomeAssistant), {
    power: "Not linked", status: "Not linked", online: "Not linked", wifi: "Not linked", pm25: "Not linked", aq: "Not linked",
    rpm: "Not linked", fanSpeed: "Not linked", mode: "Not linked", physicalSwitch: "Not linked", ip: "Not linked", firmware: "Not linked",
    mdnsHost: "Not linked", fanOn: "Not linked", autoMode: "Not linked", remoteOverride: "Not linked", remotePower: "Not linked",
    pmsPowered: "Not linked", pmsWarm: "Not linked", otaError: "Not linked",
  });
});

test("native live parts stay neutral when unbound and follow power, RPM and unavailable states", () => {
  assert.equal(bindValue("spin", undefined), 0);
  assert.equal(bindValue("glow", { entity_id: "switch.test", state: "off", attributes: {} } as never), 0);
  assert.equal(bindValue("spin", { entity_id: "sensor.rpm", state: "0", attributes: {} } as never), 0);
  assert.equal(bindValue("spin", { entity_id: "sensor.rpm", state: "840", attributes: {} } as never), 1);
  assert.equal(bindValue("glow", { entity_id: "switch.test", state: "on", attributes: {} } as never), 1);
  assert.equal(bindValue("blink", { entity_id: "sensor.status", state: "running", attributes: {} } as never), 1);
  assert.equal(bindValue("blink", { entity_id: "sensor.status", state: "unavailable", attributes: {} } as never), -1);
});

test("fan animation requires positive RPM and is gated by bound power and available running status", () => {
  const purifier = placed({ power: "switch.air_purifier_power", status: "sensor.air_purifier_status", rpm: "sensor.air_purifier_rpm_live" });
  const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {
    "switch.air_purifier_power": { entity_id: "switch.air_purifier_power", state: "on", attributes: {} },
    "sensor.air_purifier_status": { entity_id: "sensor.air_purifier_status", state: "running", attributes: { fan_on: true } },
    "sensor.air_purifier_rpm_live": { entity_id: "sensor.air_purifier_rpm_live", state: "840", attributes: {} },
  };
  assert.equal(airPurifierFanConfirmed(purifier, states), true);
  states["switch.air_purifier_power"].state = "off";
  assert.equal(airPurifierFanConfirmed(purifier, states), false);
  states["switch.air_purifier_power"].state = "on";
  states["sensor.air_purifier_status"].state = "unavailable";
  assert.equal(airPurifierFanConfirmed(purifier, states), false);
  assert.equal(airPurifierStatusUnavailable(purifier, states), true);
  states["sensor.air_purifier_status"].state = "running";
  states["sensor.air_purifier_status"].attributes.fan_on = false;
  assert.equal(airPurifierFanConfirmed(purifier, states), false);
  states["sensor.air_purifier_status"].attributes.fan_on = true;
  states["sensor.air_purifier_rpm_live"].state = "unavailable";
  assert.equal(airPurifierFanConfirmed(purifier, states), false);
});

test("linked status payload resolves unbound RPM and PM with production boolean and numeric-string values", () => {
  const purifier = placed({ power: "switch.air_purifier_power", status: "sensor.air_purifier_status", wifi: "binary_sensor.air_purifier_wifi_connected", pm25: "sensor.air_purifier_pm25_live" });
  const states: Record<string, HassEntity> = {
    "switch.air_purifier_power": { entity_id: "switch.air_purifier_power", state: "on", last_updated: "2026-11-29T14:30:00Z", attributes: {} },
    "sensor.air_purifier_status": { entity_id: "sensor.air_purifier_status", state: "AP-FW Jun 24 2026 05:17:48", last_updated: "2026-11-29T14:30:00Z", attributes: { switch_on: true, fan_on: true, fan_rpm: 544615, fan_speed_pct: 100, sensor_online: true, wifi_connected: true, pms_powered: true, pms_warm: true, pm25: 427.0 } },
    "binary_sensor.air_purifier_wifi_connected": { entity_id: "binary_sensor.air_purifier_wifi_connected", state: "on", attributes: {} },
    "sensor.air_purifier_pm25_live": { entity_id: "sensor.air_purifier_pm25_live", state: "427.0", last_updated: "2026-11-29T14:30:00Z", attributes: { unit_of_measurement: "ug/m3" } },
  };
  const resolved = resolveAirPurifier(purifier, states);
  assert.equal(purifier.binds?.rpm, undefined, "test keeps the production RPM slot unassigned");
  assert.equal(resolved.fanTarget, 180, "status RPM is capped at the existing visual limit");
  assert.equal(resolved.rpm.source, "Status payload · fan_rpm");
  assert.equal(resolved.display.value, "427.0");
  assert.equal(resolved.display.color, airPurifierPm25Band(427).color);
  assert.equal(airPurifierPm25(purifier, states).value, 427);
  assert.deepEqual(airPurifierWatched({ floors: [{ id: "f", name: "F", furniture: [purifier] }] } as never), ["binary_sensor.air_purifier_wifi_connected", "sensor.air_purifier_pm25_live", "sensor.air_purifier_status", "switch.air_purifier_power"]);

  delete states["sensor.air_purifier_status"].attributes.fan_rpm;
  states["sensor.air_purifier_status"].attributes.fan_speed_pct = 42;
  assert.equal(resolveAirPurifier(purifier, states).fanTarget, 75.6, "percentage fallback maps into the existing animation range");
  states["sensor.air_purifier_status"].attributes.fan_rpm = 544615;

  states["sensor.air_purifier_status"].attributes.fan_on = false;
  assert.equal(resolveAirPurifier(purifier, states).fanTarget, 0, "explicit fan off overrides positive RPM");
  states["sensor.air_purifier_status"].attributes.fan_on = "unavailable";
  assert.equal(resolveAirPurifier(purifier, states).fanTarget, 0, "unknown fan operation never animates from RPM alone");
  states["sensor.air_purifier_status"].attributes.fan_on = true;
  states["sensor.air_purifier_status"].attributes.pms_warm = false;
  assert.equal(resolveAirPurifier(purifier, states).display.value, "--", "a warming particle sensor never displays a stale value as live");
});

test("direct linked readings win unless unavailable or older than linked status; bound power stays authoritative", () => {
  const purifier = placed({ power: "switch.power", status: "sensor.status", rpm: "sensor.rpm", pm25: "sensor.pm25" });
  const states: Record<string, HassEntity> = {
    "switch.power": { entity_id: "switch.power", state: "on", last_updated: "2026-11-29T14:00:00Z", attributes: {} },
    "sensor.status": { entity_id: "sensor.status", state: "firmware", last_updated: "2026-11-29T14:10:00Z", attributes: { switch_on: false, fan_on: true, fan_rpm: "800", pms_warm: true, pm25: "11" } },
    "sensor.rpm": { entity_id: "sensor.rpm", state: "unknown", last_updated: "2026-11-29T14:00:00Z", attributes: {} },
    "sensor.pm25": { entity_id: "sensor.pm25", state: "10", last_updated: "2026-11-29T14:00:00Z", attributes: { unit_of_measurement: "µg/m³" } },
  };
  const resolved = resolveAirPurifier(purifier, states);
  assert.equal(resolved.power.value, true, "status power cannot override a bound live switch");
  assert.equal(resolved.rpm.value, 800);
  assert.equal(resolved.rpm.stale, true);
  assert.equal(resolved.pm25.value, 11, "newer linked status replaces a materially stale direct measurement");
  states["switch.power"].state = "unavailable";
  assert.equal(resolveAirPurifier(purifier, states).fanTarget, 0, "an unavailable bound switch is a safety stop");
});

test("PM2.5 display accepts valid bound measurements, rejects unavailable states, and uses documented reference bands", () => {
  assert.deepEqual([0, 9, 9.1, 35.4, 35.5, 55.5, 125.5, 225.5].map(value => airPurifierPm25Band(value).color), ["#45c878", "#45c878", "#e7c84b", "#e7c84b", "#f39a42", "#e7514d", "#a45bd5", "#a45bd5"]);
  assert.equal(airPurifierPm25Band(9).name, "Good");
  assert.equal(airPurifierPm25Band(9.1).name, "Moderate");
  const purifier = placed({ power: "switch.power", status: "sensor.status", pm25: "sensor.pm25" });
  const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {
    "switch.power": { entity_id: "switch.power", state: "on", attributes: {} },
    "sensor.status": { entity_id: "sensor.status", state: "ready", attributes: { sensor_online: true, wifi_connected: true, pms_powered: true, pms_warm: true, measurement_valid: true } },
    "sensor.pm25": { entity_id: "sensor.pm25", state: "12.3", attributes: { unit_of_measurement: "µg/m³" } },
  };
  assert.equal(airPurifierPm25(purifier, states).value, 12.3);
  assert.equal(airPurifierPm25(purifier, states).band, "Moderate");
  states["sensor.status"].attributes.pms_warm = "warming up";
  assert.equal(airPurifierPm25(purifier, states).value, null);
  states["sensor.status"].attributes.pms_warm = false;
  assert.equal(airPurifierPm25(purifier, states).value, null);
  states["sensor.status"].attributes.pms_warm = true;
  states["sensor.status"].attributes.sensor_online = false;
  assert.equal(airPurifierPm25(purifier, states).value, null);
  states["sensor.status"].attributes.sensor_online = true;
  states["sensor.status"].attributes.measurement_valid = "invalid";
  assert.equal(airPurifierPm25(purifier, states).value, null);
  states["sensor.status"].attributes.measurement_valid = true;
  states["sensor.status"].attributes.pm25 = 21;
  assert.equal(airPurifierPm25(placed({ power: "switch.power", status: "sensor.status" }), states).value, 21);
  states["sensor.pm25"].state = "unavailable";
  assert.equal(airPurifierPm25(purifier, states).value, 21, "an explicitly linked status payload remains a safe fallback for an unavailable optional sensor");
  states["sensor.pm25"].state = "12.3";
  states["switch.power"].state = "off";
  assert.equal(airPurifierPm25(purifier, states).value, null);
});

test("native geometry has one static body and five separate fan blades without duplication", () => {
  setPacks([pack]);
  const purifier = placed({ power: "switch.air_purifier_power", rpm: "sensor.air_purifier_rpm_live", status: "sensor.air_purifier_status" });
  const body = new GeoBuffer();
  const edges = new LineBuffer();
  pushFurniture(body, edges, new GeoBuffer(), purifier, 0, false);
  const groups = liveGroups(item.parts);
  assert.equal(groups.size, 2);
  assert.equal([...groups.values()].find(group => group.bind.kind === "spin")?.parts.length, 5);
  assert.ok(body.count > 0);
  for (const [key] of groups) {
    const live = new GeoBuffer();
    assert.ok(pushPackLive(live, item, purifier.w, purifier.d, purifier.h, key, purifier));
    assert.ok(live.count > 0);
  }
});

test("status panel prefers bound entities, reads status attributes and handles unavailable direct bindings", () => {
  const purifier = placed({ power: "switch.air_purifier_power", status: "sensor.air_purifier_status", pm25: "sensor.air_purifier_pm25_live" });
  const hass = { states: {
    "switch.air_purifier_power": { entity_id: "switch.air_purifier_power", state: "on", attributes: {} },
    "sensor.air_purifier_status": { entity_id: "sensor.air_purifier_status", state: "running", attributes: { sensor_online: true, wifi_connected: false, fan_on: true, fan_rpm: 840, fan_speed_pct: 42, pm25: 7, aq: 3, auto_mode: true, pms_powered: true, pms_warm: false, remote_override: true, remote_power_on: true, physical_switch_on: false, web_ota_error: "" } },
    "sensor.air_purifier_pm25_live": { entity_id: "sensor.air_purifier_pm25_live", state: "8", attributes: { unit_of_measurement: "µg/m³" } },
  } } as unknown as HomeAssistant;
  const value = airPurifierStatus(purifier, hass);
  assert.equal(value.power, "On");
  assert.equal(value.online, "On");
  assert.equal(value.wifi, "Off");
  assert.equal(value.pm25, "8 µg/m³");
  assert.equal(value.aq, "3");
  assert.equal(value.rpm, "840 rpm");
  assert.equal(value.fanSpeed, "42 %");
  assert.equal(value.mode, "Auto");
  assert.equal(value.physicalSwitch, "Off");
  assert.equal(value.pmsPowered, "On");
  assert.equal(value.pmsWarm, "Off");
  assert.equal(value.remoteOverride, "On");
  assert.equal(value.otaError, "None");

  hass.states["sensor.air_purifier_pm25_live"].state = "unavailable";
  assert.equal(airPurifierStatus(purifier, hass).pm25, "Unavailable");
  hass.states["sensor.air_purifier_status"].state = "unavailable";
  assert.equal(airPurifierStatus(purifier, hass).status, "Unavailable");
  assert.equal(airPurifierStatus(purifier, hass).online, "Unavailable");
});

test("placed purifier location and entity bindings survive JSON save/reload and watched-state discovery", () => {
  const building = emptyBuilding();
  const floor = newFloor("utility", "Utility Room", 0);
  floor.furniture = [placed({ power: "switch.air_purifier_power", status: "sensor.air_purifier_status", rpm: "sensor.air_purifier_rpm_live" })];
  building.floors = [floor];
  const saved = JSON.parse(JSON.stringify(building)) as typeof building;
  const rows = airPurifierRows(saved);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].item.id, "purifier-1");
  assert.equal(rows[0].item.x, 1.2);
  assert.equal(rows[0].item.z, -0.4);
  assert.equal(rows[0].item.rotation, 90);
  assert.deepEqual(rows[0].item.binds, { power: "switch.air_purifier_power", status: "sensor.air_purifier_status", rpm: "sensor.air_purifier_rpm_live" });
  assert.deepEqual(airPurifierWatched(saved), ["sensor.air_purifier_rpm_live", "sensor.air_purifier_status", "switch.air_purifier_power"]);
  assert.ok(isAirPurifier(rows[0].item.type));
});
