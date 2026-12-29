# Lunar optics

The hero uses the lunar far side at 180° longitude. The lunar albedo is adapted from [NASA's Scientific Visualization Studio CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), using NASA/GSFC/Arizona State University Lunar Reconnaissance Orbiter Camera data. The illumination, location over a waterline, and tide timing are illustrative, not a recorded lunar phase or a local tide model. Synchronous rotation does not permanently shade the far side.

The glass and physical rays share one convex prism. CPU tracing uses Snell refraction at entry and exit; projection on the screen magnifies the outgoing angular separation for navigation. Seven UI bands partition an otherwise continuous visible spectrum. The selected band bends into a section transition only after reaching the screen endpoint; that UI transition is not an optical path. Wave and discrete photon modes are conceptual visualizations, not a joint measurement.

The site is original artwork, not the Pink Floyd album cover, and uses no music.

Moonlight angle moves a directional light, not the lunar geography. The albedo disk is relit against spherical normals; the same direction drives clear-crystal reflections and the silver path on the water. The waterline motion illustrates tide and light together; changing illumination does not physically change the tide. Keyboard and touch are supported through the angle control; the Moon itself can also be dragged.

## Lunar descent

The default Earth view uses Astronomy Engine 2.1.19 (Don Cross, MIT) for geocentric phase/illuminated fraction and optical/physical libration, updated from the viewer's clock. Orientation is lunar-north-up, not site-specific parallactic angle; synchronous rotation is not portrayed as a rapidly spinning disk. Manual light controls allow independent illumination; Now restores the ephemeris. Global LROC terrain is sampled in lunar longitude/latitude. The procedural water is a shaded surface with moving waves and a spring/neap-inspired envelope, not a prediction of local water level. Light defines the rendered phase; relative alignment, not lighting itself, drives tidal forcing. The prism relay maps that celestial bearing into a finite, transmitting aperture and uses Snell refraction at both interfaces. Seven colored UI bands partition the continuous spectrum. The opt-in original ambient bed is synthesized in Web Audio; no samples or tracks are fetched.
