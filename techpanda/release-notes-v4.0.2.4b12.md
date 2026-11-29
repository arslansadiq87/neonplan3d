# NeonPlan 3D v4.0.2.4b12 testing prerelease candidate

Based on upstream v4.0.2 and downstream testing prerelease b11. This candidate completes CCTV and network infrastructure acceptance without changing furniture definitions, item IDs, or signed pack releases. It is prepared locally and has not been published.

## Infrastructure completion

- Reconcile neutral metadata for all recognized placed CCTV/network items without guessing entities, IPs, ports, or connections. The read-only production plan copies cover 14 devices across two active floors (10 Ground, 4 First) and an empty third plan. Their originals were not modified.
- Persist and restore all seven independent Show choices after normal refresh, hard refresh, and dashboard panel remount. Restore preferences after viewer and lazy rendering initialization; derive cables and Wi-Fi from the saved plan so a newly mounted panel cannot clear the overlays with stale empty manager state.
- Cable routes follow moved equipment and edited waypoints. Physical length responds to the updated endpoints/route, and metadata survives plan save/reload. Removing connected equipment removes its dependent connections, route geometry, and label metadata. Same-floor and cross-floor fixtures were exercised.
- Device and IP billboards follow furniture, use restrained NeonPlan styling, respect equipment visibility and active floors, suppress nearby overlaps, and use depth testing so opaque architecture occludes them. They are not rendered as always-on-top labels.
- The linked camera action dispatched `hass-more-info` for a mocked available `camera.synthetic` entity. Missing and unavailable entities disabled the action. An analog camera retained its recorder association and channel. This did not contact or operate a physical camera; live stream verification remains a post-installation check.

## Verification

- Browser acceptance used the existing harness and local read-only plan copies plus a synthetic three-floor fixture. All 14 recognized devices were in the manager, the third plan was empty, and a six-link fixture included both same-floor and cross-floor endpoints. Checks covered all seven controls, normal/hard refresh, dashboard remount, plan save/reload, manager-close persistence, equipment movement, route edits, cable length changes, connection/equipment deletion cleanup, label movement/overlap/depth testing, camera preview, floor switching, and Apart/Stacked views. Browser errors: none.
- Focused infrastructure tests passed 14/14; the full frontend suite passed 781/781 with `TZ=UTC`; TypeScript typecheck and production build passed.
- The viewer bundle is 962,310 bytes against the strict 962,560-byte maximum. Other current bundles: main 808.1 KB, editor 1,154.7 KB, and lazy infrastructure manager 54.6 KB.
- The HACS archive was built from official v4.0.2 plus 14 inventoried runtime overlays. It contains 89 root-level files with POSIX paths and passed CRC, extracted inventory, and SHA-256 checks. A Linux CI archive verification is part of the downstream CI run.
- The unchanged TechPanda CCTV and Network pack was verified as release 3 with 17 furniture items. Existing furniture IDs and other signed pack releases were retained. Asset checksums are in `techpanda/dist/SHA256SUMS-v4.0.2.4b12.txt`.
- Acceptance screenshots and the synthetic harness are local-only under `.local/prod-repro/cctv/acceptance/`; they contain no changed production plan data.

No Home Assistant plan/configuration, integration installation, physical camera, or service was changed or operated. No deployment, restart, or release publication is part of this preparation.
