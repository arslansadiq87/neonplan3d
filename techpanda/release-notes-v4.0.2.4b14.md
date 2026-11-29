# NeonPlan 3D v4.0.2.4b14 testing prerelease

Based on upstream v4.0.2 and downstream testing prerelease b13. This release improves device identification throughout the TechPanda Infrastructure Manager. Stable v4.0.2.3 remains available for rollback.

## Infrastructure Manager device names

- Inventory, selected-device panels, CCTV camera configuration, connection endpoint selectors, connection summaries, topology and IP inventory now use saved furniture names for CCTV and network equipment.
- An explicitly configured infrastructure name remains primary. When it differs from the furniture name, both are shown. Floor and configured IP addresses provide additional context.
- Search matches furniture names, infrastructure names and configured IP addresses. Identity is derived from current saved plan data, so furniture renames and moves are reflected without recreating devices or altering connections, metadata, or entity bindings.
- A focused export/import regression verifies furniture and infrastructure names, IP data, bindings and existing connection metadata survive plan save/reload.

## Verification

- Focused infrastructure regression tests passed 16/16; the complete frontend suite passed 786/786 with TZ=UTC. Typecheck and production build passed.
- Generated bundle sizes: main 808.3/870 KB, 3D 937.4/940 KB, editor 1154.7/1160 KB, and lazy Infrastructure Manager 55.7/240 KB.
- Air Devices Pack release 4 signature and schema verification passed. The existing signed release 4 asset is reused; the CCTV and Network Pack remains release 3, with existing Smart RGB and Water Systems packs preserved.
- HACS archive extraction, file inventory, version consistency, and all asset SHA-256 checks passed. GitHub Actions run [46285700017](https://github.com/arslansadiq87/neonplan3d/actions/runs/46285700017) passed on exact release commit `109b08bed9c520e7adab65b570a5853dbc7a8973`, including frontend, backend, signing registry, and Linux archive verification.

No Home Assistant configuration, production plan, devices, or services are modified or operated. No deployment or restart is performed.
