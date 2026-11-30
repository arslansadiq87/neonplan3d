import assert from "node:assert/strict";
import { test } from "node:test";
import type { FurnitureLinks, OpeningEntities } from "./devices.ts";
import { emptyBuilding, newFloor } from "./model.ts";
import type { HomeAssistant } from "./types.ts";
import { watchedEntities, watchedStateSnapshot } from "./watched.ts";

function setup() {
  const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes });
  const hass = {
    language: "de",
    areas: { kueche: { area_id: "kueche", name: "Küche" } },
    entities: {
      "light.kueche": { entity_id: "light.kueche", area_id: "kueche" },
      "sensor.kueche_temp": { entity_id: "sensor.kueche_temp", area_id: "kueche" },
      "binary_sensor.kueche_bewegung": { entity_id: "binary_sensor.kueche_bewegung", area_id: "kueche" },
    },
    states: {
      "light.kueche": st("light.kueche", "on"),
      "light.placed": st("light.placed", "off"),
      "sensor.kueche_temp": st("sensor.kueche_temp", "21.5", { device_class: "temperature" }),
      "binary_sensor.kueche_bewegung": st("binary_sensor.kueche_bewegung", "off", { device_class: "motion" }),
      "binary_sensor.fenster": st("binary_sensor.fenster", "off", { device_class: "window" }),
      "weather.b": st("weather.b", "sunny"),
      "weather.a": st("weather.a", "rainy"),
    },
  } as unknown as HomeAssistant;
  const b = emptyBuilding();
  const floor = newFloor("eg", "EG", 0);
  floor.rooms = [{ id: "k", name: "Küche", area_id: "kueche", points: [[0, 0], [4, 0], [4, 3], [0, 3]], floor_material: "tiles" }];
  floor.placements = [{ entity_id: "light.placed", x: 1, z: 1, y: null }];
  b.floors = [floor];
  const openings = new Map<string, OpeningEntities>([["w", { cover: null, contact: "binary_sensor.fenster", tilt: null }]]);
  const furniture = new Map<string, FurnitureLinks>();
  return { hass, b, openings, furniture };
}

test("the watched entities: placed devices, openings, lights of the rooms, motion, weather and the sun, each once", () => {
  const { hass, b, openings, furniture } = setup();
  const ids = watchedEntities(hass, b, { openings, furniture, heat: false, warnings: ["binary_sensor.fenster"], weatherEntityId: null });
  assert.deepEqual(ids, ["light.placed", "binary_sensor.fenster", "light.kueche", "binary_sensor.kueche_bewegung", "weather.a", "sun.sun"]);
});

test("the room sensors are only watched for the heatmap or the room values; a chosen weather entity wins", () => {
  const { hass, b, openings, furniture } = setup();
  const ids = watchedEntities(hass, b, { openings, furniture, heat: true, warnings: [], weatherEntityId: "weather.b" });
  assert.ok(ids.includes("sensor.kueche_temp"));
  assert.ok(ids.includes("weather.b"));
  assert.ok(!ids.includes("weather.a"));
});

test("the entities of a pack item's live parts are watched: a dishwasher's door opens when its contact does (#1143)", () => {
  const { hass, b, openings, furniture } = setup();
  b.floors[0].furniture = [{ id: "dw", type: "pack:kitchen:dishwasher_60", x: 1, z: 1, rotation: 0, w: 0.6, d: 0.62, h: 0.91, variant: null, binds: { door: "binary_sensor.spueler_tuer" } }];
  const ids = watchedEntities(hass, b, { openings, furniture, heat: false, warnings: [], weatherEntityId: null });
  assert.ok(ids.includes("binary_sensor.spueler_tuer"));
});

test("switch-bound ceiling lamps are watched for live room illumination", () => {
  const { hass, b, openings, furniture } = setup();
  const floor = b.floors[0];
  floor.furniture = [
    { id: "lamp-a", type: "lamp_ceiling", x: 1, z: 1, rotation: 0, w: 0.4, d: 0.4, h: 0.08, variant: null, entity: "switch.lamp_a" },
    { id: "lamp-b", type: "lamp_ceiling", x: 2, z: 1, rotation: 0, w: 0.4, d: 0.4, h: 0.08, variant: null, entity: "switch.lamp_b" },
  ];
  furniture.set("lamp-a", { entity: "switch.lamp_a", power: null });
  furniture.set("lamp-b", { entity: "switch.lamp_b", power: null });
  const ids = watchedEntities(hass, b, { openings, furniture, heat: false, warnings: [], weatherEntityId: null });
  assert.ok(ids.includes("switch.lamp_a"));
  assert.ok(ids.includes("switch.lamp_b"));
});

test("watched light state changes are detected when Home Assistant mutates a reused state object", () => {
  const state = { entity_id: "light.ceiling", state: "off", last_changed: "2026-11-30T10:00:00Z", last_updated: "2026-11-30T10:00:00Z", attributes: { brightness: 0 } };
  const before = watchedStateSnapshot(state);
  state.state = "on";
  state.last_changed = "2026-11-30T10:01:00Z";
  state.last_updated = state.last_changed;
  state.attributes.brightness = 180;
  assert.notEqual(watchedStateSnapshot(state), before);
});

test("in-place light attribute changes update the illumination fingerprint even without timestamp changes", () => {
  const state = { entity_id: "light.ceiling", state: "on", attributes: { brightness: 90, rgb_color: [255, 120, 20], color_mode: "rgb" } };
  const before = watchedStateSnapshot(state);
  state.attributes.rgb_color[0] = 12;
  assert.notEqual(watchedStateSnapshot(state), before);
});
