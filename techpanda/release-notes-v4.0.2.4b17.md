# NeonPlan 3D v4.0.2.4b17 testing prerelease

This candidate makes watched Home Assistant state comparison resilient to integrations and wrappers that reuse state objects. Updates to a light's on/off state, brightness, RGB color, or color temperature now reach the existing native fixture and room illumination pipeline even when the state object identity is unchanged.

Verified in a browser with the read-only production floor plan snapshot and current production card/viewer bundles. The two switch-bound ceiling lights update without a page refresh; multiple light contributions, RGB and color-temperature states, and unavailable transitions were exercised. No Home Assistant plan, configuration, device, or service was changed.

Based on upstream v4.0.2 and the TechPanda v4.0.2.4b16 candidate. This is a testing prerelease; enable prereleases for the custom HACS repository to check it in Home Assistant.

Asset checksums are provided in `SHA256SUMS-v4.0.2.4b17.txt`.
