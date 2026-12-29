# Pic Spin continuous hero / acceptance stage 1 + 2

Default remains the Lunar Dive hero. Try `/?hero=3d`. This is an acceptance build for the camera and geometry, not the final interface. It uses the upstream MIT Three.js r180 modules, copied verbatim from pinned `three@0.180.0`, including the MIT notice. No CDN and no new site build step: the modules and bootstrap run as native ES modules on GitHub Pages; the existing Astro HTML source is still maintained.

- The pure reducer in `hero-state.mjs` owns position, target, carried velocity, phase, and the locked station. The closed-form critical-damping update can pause/reverse without changing the geometric camera path. The signed reducer supports a future underwater destination through sea level; this preview UI only opens the positive branch.
- One world, camera and WebGL renderer. A fixed triangle with a body mounted to the Moon and the straight incident segment are both created before the first frame. Initial sea-plane geometry reflects rays into the same unit sphere and reuses its lighting function. This exact still-water reflection is only a geometry baseline; no Gerstner waves, reefs/wet marks, underwater volumetrics, numeric tidal envelope, or underwater blog are claimed here. The world math is a scaled art scene, not the real Moon/Earth/sea distance.
- The `p` slider scrubs directly; buttons, wheel, keyboard and touch pinch also work. Presets cover four canonical lighting directions; Now uses the existing ephemeris. The Sun and station stay locked through the descent. The visible ray is illustrative, and gravity is not applied to ray bending. General prism-local Snell entry/exit is validated and shares the old half-spaces, but this preview deliberately does not render the outgoing fan or simulate optics outside those physical surfaces.
- Content links at the surface are plain DOM links; projected color anchors, texture/relief, crystal materials, and phased reveals are later steps. Plain hash URLs and the default hero remain usable. WebGL failure uses the working legacy hero.
- The existing blog index, JSON Feed and legacy `/blog.json` remain unchanged. The latter uses `url_title` + `visible` and is not the same as `/feed.json`; legacy entries must be joined to existing canonical /blog/ routes when the undersea cards are implemented. Neither source is fetched by this graybox.

## Optical preview: manual sun and seven channels

Drag directly across the Moon in orbit (mouse or single touch), or focus the viewport and use the arrow keys. This replaces the current-time sun with a manual direction used by the Moon, reflection, and incoming beam. Start the descent to lock that direction and the prism station. Select Now to restore current-time lighting back in orbit.

Seven local Snell/Cauchy traces run from one entrance to their individual exit points and continue as straight rays above the ground. Near the cards the projected paths widen as an explicitly illustrative visual guide; the colored UI curves are not physical trajectories. Each wavelength links to the existing bilingual section and retains its hash/keyboard navigation. Opt-in via `?hero=3d`; the default renderer remains unchanged.

## Step 1: spectral continuity and navigation

The original and preview share `spectrum-fan.mjs` for SVG channels, light sampling, wavelength flight and panel reveal. The original retains its straight fan, established layout and timings. The 3D preview projects one entry and seven true exits, grows illustrative ribbons with camera progress, and continues the selected ribbon to the matching panel. The `Wave` and `Photon` modes are complementary demonstrations, not simultaneous observations. Motion reduction bypasses the selected flight. The preview remains opt-in; this commit does not change Moon, prism shaders, or the incoming beam.

## Step 2: textured Moon and coherent reflection

The opt-in renderer samples the existing `lunar-world.webp`. Astronomy Engine supplies the same libration angles and manual/real-time light as before. A fixed camera-reference tilt aligns the albedo map at orbit; actual 3D camera flight, station and sun vectors stay unchanged. The shader matches the Canvas photometric coefficients and treats the texture as display-coded: it does not apply a second sRGB conversion. Seam-aware longitude gradients preserve detail through the far-side transition.

The water uses a reflected viewing ray intersected with the same sphere and calls the same lunar surface function; it has a lower sampling LOD and a Fresnel-weighted reflection. The water is still the still-water study, not an ocean simulation. Near the prism, a small deterministic texture generated from crater bowls and rims perturbs the local normal, smoothly weighted by camera altitude and distance from the station. It is illustrative detail, not lunar elevation data or extra geometry. No changes to prism or beam materials, spectrum, camera, navigation, or the default path.

## Step 3: crystal and internal optical path

The opt-in Three mesh now shades local perspective rays with the same five half-spaces and central Cauchy index as the optical solver. It carries over the original Fresnel response, internal reflection and facet glints, and samples the lunar albedo/phase and the still sea for the reflected/transmitted scene. The highlight softboxes and subtle fill are art-directed, not a calibrated scattering model. Bounces are bounded to three interfaces; there is no extra WebGL scene, camera, framebuffer or bloom.

A separate additive mesh pass shows the seven traced entry-to-exit segments. A narrow unwarped teaching tracer joins the true external beam endpoints; a weaker refracted image represents looking at that trace through the glass. The external renderer, Moon shader, phase controls, flight and default renderer are unchanged. This commit does not add the step 4 beam layers or particles.
