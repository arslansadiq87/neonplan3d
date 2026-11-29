import type { Building, Furniture } from "./model.ts";
import type { HassEntity } from "./types.ts";

export const WORKSHOP_PACK_ID = "studio.techpanda.workshop_equipment";
export const WORKSHOP_ITEM_ID = "fdm_3d_printer";
export const WORKSHOP_PRINTER_TYPE = `pack:${WORKSHOP_PACK_ID}:${WORKSHOP_ITEM_ID}`;
export const WORKSHOP_MODULE_ID = "techpanda.workshop_equipment";
export const WORKSHOP_BINDINGS = [
  ["status", "Status", "sensor,binary_sensor"], ["progress", "Progress", "sensor"], ["connectivity", "Connectivity", "binary_sensor,sensor"],
  ["nozzle", "Nozzle temperature", "sensor"], ["nozzle_target", "Nozzle target", "sensor,number"], ["bed", "Bed temperature", "sensor"],
  ["bed_target", "Bed target", "sensor,number"], ["remaining", "Remaining time", "sensor"], ["elapsed", "Elapsed time", "sensor"],
  ["filename", "Current filename", "sensor"], ["current_layer", "Current layer", "sensor"], ["total_layers", "Total layers", "sensor"],
  ["light", "Printer light", "light,switch"], ["fan", "Cooling fan", "fan,switch"], ["camera", "Printer camera", "camera"],
  ["pause", "Pause action", "button,script,input_button"], ["resume", "Resume action", "button,script,input_button"], ["stop", "Stop action", "button,script,input_button"],
] as const;
export type WorkshopBinding = typeof WORKSHOP_BINDINGS[number][0];
export type PrinterPhase = "unbound" | "idle" | "preparing" | "heating" | "printing" | "paused" | "completed" | "cancelled" | "error" | "offline";
export interface PrinterDisplay { phase: PrinterPhase; label: string; progress: number | null; color: string; active: boolean; linked: boolean }
const DEFAULTS: Record<Exclude<PrinterPhase, "unbound" | "offline">, string[]> = {
  idle: ["idle", "ready", "off"], preparing: ["preparing", "processing", "initializing", "starting", "self-testing"], heating: ["heating", "warming", "preheat"],
  printing: ["printing", "running", "active", "print"], paused: ["paused", "pause"], completed: ["completed", "complete", "finished", "done"],
  cancelled: ["cancelled", "canceled", "stopped"], error: ["error", "failed", "fault"],
};
const COLORS: Record<PrinterPhase, string> = { unbound: "#71808a", idle: "#71808a", preparing: "#d9a84e", heating: "#d9a84e", printing: "#39c8dc", paused: "#d9a84e", completed: "#45c878", cancelled: "#89939b", error: "#e45b60", offline: "#71808a" };
const text = (v: unknown) => String(v ?? "").trim().toLowerCase();
function phaseOf(state: string, mapping?: Record<string, string>): PrinterPhase {
  const s = text(state);
  if (!s || ["unknown", "unavailable", "offline", "disconnected"].includes(s)) return "offline";
  for (const phase of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    const custom = text(mapping?.[phase]).split(",").map(x => x.trim()).filter(Boolean);
    if ((custom.length ? custom : DEFAULTS[phase]).includes(s)) return phase;
  }
  return "idle";
}
export function printerDisplay(item: Furniture, states: Record<string, HassEntity>, mods?: Building["mods"]): PrinterDisplay {
  const statusId = item.binds?.status;
  const status = statusId ? states[statusId] : undefined;
  const progressId = item.binds?.progress;
  const progressEntity = progressId ? states[progressId] : undefined;
  const cfg = (mods?.[WORKSHOP_MODULE_ID] as { printers?: Record<string, { mapping?: Record<string, string>; progressMode?: "auto" | "percent" | "fraction" }> } | undefined)?.printers?.[item.id];
  const linked = !!(statusId || progressId || item.binds?.connectivity);
  let phase = linked ? phaseOf(status?.state ?? "", cfg?.mapping) : "unbound";
  const connId = item.binds?.connectivity;
  const conn = connId ? states[connId]?.state : undefined;
  if (connId && (!conn || ["unknown", "unavailable", "off", "false", "0", "offline", "disconnected"].includes(text(conn)))) phase = "offline";
  let progress: number | null = null;
  const raw = progressEntity?.state;
  if (raw !== undefined && !["unknown", "unavailable", ""].includes(text(raw))) {
    const n = Number(raw);
    const unit = text(progressEntity?.attributes.unit_of_measurement);
    const mode = cfg?.progressMode ?? "auto";
    if (Number.isFinite(n) && n >= 0 && ((mode === "percent" || mode === "auto" && unit === "%") && n <= 100)) progress = n;
    else if (Number.isFinite(n) && n >= 0 && n <= 1 && (mode === "fraction" || mode === "auto" && unit === "fraction")) progress = n * 100;
  }
  if (phase !== "printing" && phase !== "paused" && phase !== "completed") progress = null;
  return { phase, label: phase[0].toUpperCase() + phase.slice(1), progress, color: COLORS[phase], active: phase === "printing", linked };
}
export function workshopPrinterRows(building: Building | null | undefined) {
  return (building?.floors ?? []).flatMap(floor => floor.furniture.filter(item => item.type === WORKSHOP_PRINTER_TYPE).map(item => ({ floor, item })));
}
export function workshopPrinterWatched(building: Building | null | undefined): string[] {
  const ids = new Set<string>();
  for (const { item } of workshopPrinterRows(building)) {
    for (const id of Object.values(item.binds ?? {})) if (id) ids.add(id);
    const bindings = (building?.mods?.[WORKSHOP_MODULE_ID] as { printers?: Record<string, { bindings?: Record<string, string> }> } | undefined)?.printers?.[item.id]?.bindings;
    for (const id of Object.values(bindings ?? {})) if (id) ids.add(id);
  }
  return [...ids].sort();
}
declare global { interface Window { __tpWorkshopPrinterDisplay?: typeof printerDisplay; __tpWorkshopPrinterWatched?: typeof workshopPrinterWatched } }
