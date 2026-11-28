# TechPanda testing prerelease 4.0.2.4b10 (prepared, unpublished)

This local release candidate is based on official NeonPlan 3D v4.0.2 and adds a signed, furniture-only custom air purifier pack plus its lazy-loaded TechPanda manager. It retains the existing downstream integrations and signed pack IDs. Stable v4.0.2.3 remains the documented rollback release.

## Air purifier

- New signed furniture pack `studio.techpanda.air_devices`, release 1, item `custom_air_purifier`, default size 0.32 x 0.32 x 0.70 m. The model uses only the native box and cylinder geometry supported by NeonPlan packs.
- The look follows the supplied product image: off-white tower body, dark plinth and top, front and side intake slats, a small display, and a circular top fan grille. Production viewer live parts keep the unbound item neutral, dim the display when off, and rotate the fan only with positive RPM plus confirmed power and running status. Off, unknown and unavailable power/status states stop animation; unavailable status stays neutral. The purifier adds no room illumination.
- Extensions includes a lazy-loaded Air Purifier manager when this furniture item is present. It lists placed purifier items, edits bindings on the normal furniture data, displays direct entity readings or status-payload attributes, and warns when sensor or Wi-Fi status is offline. Its optional power button calls only the linked Home Assistant switch entity.
- The manager offers all 13 entity IDs supplied for this purifier. The signed pack uses eight native slots, within the pack schema's limit; the remaining optional read-only fields are stored through the furniture `binds` map (13 of its 16 supported entries). Nothing is prebound, so an imported item does not claim live readings or appear active by default.
- `sensor.air_purifier_status` is the fallback source for online state, physical switch, remote override/power, fan activity, PMS readiness, PM2.5/AQ, IP, firmware, mDNS and OTA status. Directly bound entities take precedence when provided. Unknown or unavailable direct entities are shown as unavailable without changing the furniture into a control surface.

## Compatibility and checks

- Runtime changes are confined to the existing TechPanda downstream panel/build integration. The furniture definition is a separate signed pack, and official signing keys and the furniture-only TechPanda signing restriction are unchanged.
- Existing Water Systems Pack release 4 and Smart RGB Pack release 2 are reused unchanged. CCTV/networking, solar, underground inspection, existing furniture IDs and plan data are not rewritten.
- The HACS archive is built from the official v4.0.2 ZIP plus the inventoried runtime overlays. It has 89 root-layout entries, POSIX paths, valid CRCs and verified extracted hashes; the manifest reports 4.0.2.4b10. HACS source metadata remains unchanged.
- TypeScript typecheck, all 778 frontend tests, seven focused purifier tests, a production-bundle browser verification using a synthetic two-floor plan passed: new items were unbound; separate purifier instances retained independent bindings through save/reload and refresh; live PM2.5/AQ/RPM/fan speed/mode/connectivity fields displayed as bound; off and unavailable states did not animate or fabricate readings; only linked switches were used by mocked controls; Apart/Stacked transforms and zero scene lights were confirmed. Production viewer bundles loaded without network or browser errors. Pack signature verification, build and bundle budgets passed locally. GitHub CI has not been run for this unpublished work.
- The signed Air Devices pack and locally prepared HACS ZIP are in `techpanda/dist/`; SHA-256 values are in `techpanda/dist/SHA256SUMS-v4.0.2.4b10.txt`. Native and manager preview images are under ignored `techpanda/furniture/dist/` folders.

This candidate is **not published or deployed**. No Home Assistant YAML/configuration or production floor plan was changed, no real service was called, and Home Assistant was not restarted.

