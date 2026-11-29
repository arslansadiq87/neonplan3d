import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pack=JSON.parse(readFileSync(new URL("./packs/workshop-equipment.source.json",import.meta.url),"utf8"));

test("Workshop Equipment source preserves stable pack/item IDs, generic dimensions and optional bindings",()=>{
  assert.equal(pack.id,"studio.techpanda.workshop_equipment");assert.equal(pack.release,1);
  const printer=pack.items.find((item:{id:string})=>item.id==="fdm_3d_printer");assert.ok(printer);
  assert.deepEqual(printer.size,[0.5,0.5,0.65]);assert.equal(printer.mount,"floor");assert.equal(printer.parts.length,14);
  assert.deepEqual(printer.slots.map((slot:{id:string})=>slot.id),["status","progress","connectivity","nozzle","nozzle_target","bed","bed_target","remaining"]);
  assert.ok(printer.parts.every((part:{entity?:string;entity_id?:string})=>!part.entity&&!part.entity_id));
  assert.equal(printer.parts.filter((part:{bind?:{kind:string}})=>part.bind?.kind==="slide").length,1);
});
