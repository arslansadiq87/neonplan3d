# NeonPlan 3D v4.0.2.4b11 testing prerelease

Based on the published v4.0.2.4b10 code, this release refines the existing custom Air Purifier item while keeping its plan identity, dimensions, slots and bindings. Stable v4.0.2.3 remains available for rollback.

Published as a testing prerelease at https://github.com/arslansadiq87/neonplan3d/releases/tag/v4.0.2.4b11. The release targets commit `14ebe10b78d1ef0abdbc7fc445c85c6eb538fdf0`; GitHub Actions run `46200974970` passed before publication.

## Air Purifier pack release 2

- Pack ID remains `studio.techpanda.air_devices`; item ID remains `custom_air_purifier`; size remains 0.32 x 0.32 x 0.70 m. The signed furniture-only pack increments from release 1 to release 2 because its geometry changed.
- Geometry is reduced from 57 parts to 24 native box/cylinder parts. It keeps the tall tower silhouette, softly rounded corners, dark base and cap, circular top fan grille and ring, five muted live blades, a compact front screen, and four broad intake bars. Cool gray-blue body and restrained accents fit NeonPlan without broad glow.
- All slot IDs, plan symbol, dimensions, type and live binding definitions match release 1. Existing placed furniture IDs and `binds` data continue resolving without replacement. Water Systems Pack release 4 and Smart RGB Pack release 2 remain unchanged.

## Minimal runtime styling

- A reusable depth-tested front display shows the explicitly bound PM2.5 sensor or explicitly bound status payload. It stays dark when unbound or powered off and displays `--` during warm-up, invalid measurements or unavailable connectivity. Valid readings use EPA 24-hour PM2.5 breakpoints as concentration reference bands (green, yellow, orange, red and purple); the UI states that an instantaneous reading is not an official AQI score.
- The five-blade fan is neutral and stationary without confirmed operation. Its speed scales with reported RPM and is capped at 180 visual RPM. Power-off, offline, unavailable and unbound RPM states stop rotation; no airflow effects, broad glow or Three.js room lights are added.
- The existing manager shows validated PM2.5 concentration and reference band, air-quality sensor value, fan speed percent and RPM, mode, warm-up, sensor connectivity and Wi-Fi. The power control calls only the explicitly bound Home Assistant switch.
- The live screen and manager share validity rules for bound entities and status attributes. Display meshes are reused per furniture ID and reattached after scene rebuilds, retaining floor placement, resizing, rotation and mirroring.

## Verification

- Typecheck passed; all 779 frontend tests passed under UTC; production build and bundle budgets passed.
- Actual production integration, viewer, editor and lazy manager bundles were exercised with the signed release 2 pack and a synthetic two-floor plan. Browser checks verified rendered display pixels and band color, valid/invalid/warming readings, five live blades, RPM scaling/cap, off/unavailable stop, no scene lights, new unbound placement, manager fields, linked-switch-only mocked calls, individual-floor and Apart/Stacked views, and plan bindings after save/reload and browser refresh. No browser or network errors occurred.
- Native NeonPlan builder previews cover neutral, off, on, fault, unavailable, top, front, side, resized and in-room views under `techpanda/furniture/dist/air-purifier-v2-previews/`; production bundle screenshots/report are under `techpanda/furniture/dist/air-purifier-production-viewer-v2/`.
- Air Devices Pack release 2 signature/security checks passed. The HACS ZIP is built from official v4.0.2 plus the inventoried overlays, has 89 root-layout entries, valid CRCs and matching extracted hashes; its manifest reports 4.0.2.4b11.
- GitHub Actions run [46200974970](https://github.com/arslansadiq87/neonplan3d/actions/runs/46200974970) passed frontend tests/build/bundle freshness, backend lint/typecheck/tests/signing registry, and Linux HACS archive validation on commit `14ebe10b78d1ef0abdbc7fc445c85c6eb538fdf0`.

No production floor plan or Home Assistant configuration was changed. No live service was called, physical purifier operated, or Home Assistant restarted.
