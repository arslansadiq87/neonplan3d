import test from "node:test";
import assert from "node:assert/strict";
import type { Building, Furniture } from "./model.ts";
import type { HassEntity } from "./types.ts";
import { printerDisplay, workshopPrinterWatched, WORKSHOP_MODULE_ID, WORKSHOP_PRINTER_TYPE } from "./workshop-printer-config.ts";

const item = (binds: Furniture["binds"] = null): Furniture => ({ id: "printer-a", type: WORKSHOP_PRINTER_TYPE, x: 0, z: 0, rotation: 0, w: .5, d: .5, h: .65, variant: null, binds } as Furniture);
const ent = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes });

test("new printer is neutral, unbound and has no fabricated progress", () => {
  assert.deepEqual(printerDisplay(item(), {}), { phase: "unbound", label: "Unbound", progress: null, color: "#71808a", active: false, linked: false });
});

test("only a confirmed print state animates; percentage units resolve progress", () => {
  const f = item({ status: "sensor.printer_status", progress: "sensor.printer_progress" });
  const states = { "sensor.printer_status": ent("sensor.printer_status", "printing"), "sensor.printer_progress": ent("sensor.printer_progress", "25", { unit_of_measurement: "%" }) };
  const d = printerDisplay(f, states);
  assert.equal(d.active, true); assert.equal(d.progress, 25); assert.equal(d.phase, "printing");
  assert.equal(printerDisplay(f, { ...states, "sensor.printer_status": ent("sensor.printer_status", "unknown") }).active, false);
});

test("fraction progress requires explicit fraction mode or verified fraction unit", () => {
  const f = item({ status: "sensor.status", progress: "sensor.progress" });
  const states = { "sensor.status": ent("sensor.status", "printing"), "sensor.progress": ent("sensor.progress", "0.5") };
  assert.equal(printerDisplay(f, states).progress, null);
  assert.equal(printerDisplay(f, states, { [WORKSHOP_MODULE_ID]: { printers: { "printer-a": { progressMode: "fraction" } } } }).progress, 50);
  assert.equal(printerDisplay(f, { ...states, "sensor.progress": ent("sensor.progress", "25") }).progress, null);
  assert.equal(printerDisplay(f, { ...states, "sensor.progress": ent("sensor.progress", "25") }, { [WORKSHOP_MODULE_ID]: { printers: { "printer-a": { progressMode: "percent" } } } }).progress, 25);
});

test("status overrides and connectivity unavailable stop animation", () => {
  const f = item({ status: "sensor.status", connectivity: "binary_sensor.online" });
  const states = { "sensor.status": ent("sensor.status", "working"), "binary_sensor.online": ent("binary_sensor.online", "on") };
  const mods = { [WORKSHOP_MODULE_ID]: { printers: { "printer-a": { mapping: { printing: "working" } } } } };
  assert.equal(printerDisplay(f, states, mods).active, true);
  assert.equal(printerDisplay(f, { ...states, "binary_sensor.online": ent("binary_sensor.online", "unavailable") }, mods).active, false);
});

test("additional optional bindings are watched without device-specific defaults", () => {
  const f = item({ status: "sensor.status" });
  const b = { floors: [{ id: "f", furniture: [f] }], mods: { [WORKSHOP_MODULE_ID]: { printers: { "printer-a": { bindings: { pause: "button.pause", camera: "camera.printer" } } } } } } as unknown as Building;
  assert.deepEqual(workshopPrinterWatched(b), ["button.pause", "camera.printer", "sensor.status"]);
});
