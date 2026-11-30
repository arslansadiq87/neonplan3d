# NeonPlan 3D v4.0.2.4b18 testing prerelease

Live device updates now reach the renderer while the viewer is moving or animating. This resolves the retry starvation that left conventional lamp glow stale even after Home Assistant reported the new state. Tablet sensor throttling and native lighting behavior remain in place.

The browser regression reproduces the b17 timeout with a persistently busy viewer and checks independent lamp contributions in the renderer, colour buffer and rendered pixels.
