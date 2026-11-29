# TechPanda Air Devices Pack release 4

This signed furniture-only update keeps pack id `studio.techpanda.air_devices` and preserves the existing `custom_air_purifier` item and its bindings. It adds `wall_exhaust_fan` (Wall Exhaust Fan), a 0.36 × 0.10 × 0.36 m wall-mounted item with a simple square casing, front-facing circular fan, three native-geometry blades, and fixed grille. It is compatible with NeonPlan integration `v4.0.2.4b13` and later releases that retain this pack schema and native fan-spin behavior.

Bind a `fan.*` or `switch.*` entity with NeonPlan's usual furniture entity link. The existing pack fan renderer animates the blades while the fan or switch is active and stops them when off, unavailable, or unbound. Fan entities can drive speed from their reported percentage. The default mounting height is 1.65 m; normal rotation, resizing, editing, persistence, and duplication remain NeonPlan furniture behavior.

No integration runtime, Home Assistant configuration, device control, or manager UI changes are part of this pack release. Preview images cover the model's front, isometric, side, rotated, and room-context appearance; animation remains the existing production viewer behavior.

Build and verify using the existing TechPanda Ed25519 signing key:

```powershell
Import-Module ./scripts/NeonPlan.Furniture.psm1
Build-NeonFurniture -Source ./techpanda/furniture/packs/air-devices.source.json -Output ./techpanda/furniture/dist/techpanda-air-devices-v4.fp3dpack
Test-NeonFurniturePack -Pack ./techpanda/furniture/dist/techpanda-air-devices-v4.fp3dpack
Preview-NeonFurniturePack -Source ./techpanda/furniture/packs/air-devices.source.json
```

The artifact is a furniture pack update and does not require a HACS integration release. Import it through NeonPlan's furniture pack UI after the TechPanda public key is present in the trusted registry. Never copy the private signing key into the repository, pack, or Home Assistant.

The verified artifact SHA-256 is recorded in `air-devices-v4.sha256`.
