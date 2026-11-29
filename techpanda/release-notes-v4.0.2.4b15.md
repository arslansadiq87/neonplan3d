# NeonPlan 3D v4.0.2.4b15 testing prerelease

This candidate is based on upstream v4.0.2 and adds the generic TechPanda Workshop Equipment furniture item **3D Printer** (`studio.techpanda.workshop_equipment:fdm_3d_printer`). The item defaults to 0.50 × 0.50 × 0.65 m and is supplied unbound. It can be resized, rotated and mounted at user-selected elevations through the normal furniture editor.

Optional Home Assistant bindings cover status, connectivity, progress, nozzle and bed temperatures/targets, remaining and elapsed time, filename, layers, printer light, fan, camera, and pause/resume/stop actions. Status aliases and progress representation are configurable. Unknown or unavailable values do not start motion or fabricate readings. The moving print head is an illustrative animation while a configured status confirms printing; it does not reproduce machine coordinates or printed geometry. Linked controls are invoked only after a direct user action, with an explicit confirmation for stop.

No manufacturer-specific entity IDs or defaults are included. The included item is a signed furniture-only pack; the runtime addition is a separately lazy-loaded panel plus a small production-viewer integration. Home Assistant configuration and devices are not modified by release installation.
