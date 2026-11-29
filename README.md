# Finfield Lab

**Heat has a shape.** Finfield Lab is an interactive engineering lesson about how a metal cooling fin loses heat. Scroll through a heat sink, isolate one fin, then run a small experiment and see its result in the thermal map, probe, graph, and equations.

![Desktop opening of Finfield Lab showing a seven-fin heat sink above its baseplate](docs/desktop.png)

## Why build it?

Adding metal seems like an easy way to remove more heat. The far end of a long fin can get so close to the surrounding air temperature that additional length barely changes the heat rate. Finfield Lab gives that result a visible location and makes it easy to test by holding everything else fixed.

[LearnChemE’s fin lesson](https://learncheme.com/simulations/heat-transfer/heat-transfer-and-temperature-distribution-in-a-fin/) covers the analytical model, and [FEAScript’s browser tutorial](https://feascript.com/tutorials/heat-conduction-2d-fin.html) teaches a two-dimensional numerical solve. Finfield Lab pairs a scroll-led dissection with a live baseline and a temperature probe. The same one-dimensional solution colors the 3D surface and drives every readout.

## Run it

Use Node.js **22.12 or later** and npm. A modern browser with WebGL 2 enables the 3D view. The Canvas projection and controls work when WebGL is unavailable. The app runs client-side, with no account, API key, or backend.

```sh
git clone https://github.com/JayDev-27/finfield-lab.git
cd finfield-lab
npm ci
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`. For the production bundle, run `npm run build` and then `npm run preview`. The build uses relative asset URLs so a static host can serve it from a subdirectory.

## Run a five-minute experiment

1. Open **The fin bench** and choose **Long steel**. Set the length to **50 mm**, then choose **Save baseline**.
2. Change the length to **100 mm**, then **150 mm**, keeping material, thickness, convection, and tip condition fixed.
3. Move the probe toward the tip or click the temperature chart. Watch the profile flatten near **25 °C**. The chart plots both fins against actual distance from the base, so their tips lie at different x-coordinates.
4. Switch between **Insulated** and **Convective**. Check how the tip boundary equation and tip heat change. **Download CSV** exports 101 temperature samples for the current fin.

With the Long steel preset’s 2 mm thickness, 35 W/(m²·K) convection coefficient, and insulated tip, the single-fin heat rates are approximately **3.0645 W** at 50 mm, **3.1067 W** at 100 mm, and **3.1070 W** at 150 mm. The extra 50 mm in the final step adds roughly **0.00029 W**. The app rounds the headline measurement to two decimals.

![Fin bench with the long steel fin, its cooler tip, and a dashed passive aluminum baseline](docs/fin-bench.png)

<details>
<summary>Thermal tour and mobile screenshots</summary>

![Opening tour after scrolling to reveal the selected fin’s temperature field](docs/thermal-tour.png)

<img src="docs/mobile.png" width="320" alt="Finfield Lab opening on a narrow mobile viewport">
<img src="docs/mobile-lab.png" width="320" alt="The Long steel thermal view, temperature probe, and measurements on mobile">

</details>

## Model and scope

The lab renders one rectangular fin with a **32 mm** width, a **90 °C** base, and **25 °C** ambient air. Length, thickness, material conductivity, convection coefficient, and the tip condition can be changed. Material conductivities are fixed illustrative values. The convective tip uses the same coefficient as the sides.

For excess temperature `θ = T − T∞`, a cross-section with area `A` and exposed perimeter `P` solves `θ″ − m²θ = 0`, where `m² = hP/(kA)`. At the base, `θ(0) = Tb − T∞`. At the tip, `−kA θ′(L) = htip A θ(L)`, with `htip = 0` for insulation. With `β = htip/(mk)`, the app evaluates

```text
θ(x) / θ(0) = [cosh(m(L − x)) + β sinh(m(L − x))]
               / [cosh(mL) + β sinh(mL)]
q = −kA θ′(0)
```

Fin efficiency compares `q` to the heat removed if the entire exposed fin were at the base temperature. The method section shows the transverse Biot number `h(A/P)/k`, a consistency check for treating each cross-section as isothermal.

This is a steady-state, single-fin teaching model. It assumes constant properties and a uniform convection coefficient. It omits radiation, contact resistance, the thermal mass of the assembly, and airflow interactions between neighboring fins. The 3D proportions are exaggerated for visibility. The introductory heat sink illustrates the geometry, and measured heat rates apply to one fin only. Baselines stay in the open session and disappear on reload.

### Research and credits

- The [MIT Unified Engineering fin derivation](https://web.mit.edu/course/16/16.unified/www/FALL/thermodynamics/notes/node128.html) is the reference for the heat balance and insulated-tip formula.
- A [2026 Energy2D teaching study](https://doi.org/10.1016/j.ece.2026.100511) uses fin heat-transfer examples. A [2025 modular simulation study](https://www.sciencedirect.com/science/article/pii/S1749772825000363) explores active learning in heat-transfer courses. These studies motivated the choice of an interactive teaching format.
- The [2026 TU Delft heat-sink optimization study](https://doi.org/10.1016/j.ijheatmasstransfer.2025.127722) gives a research-level example of coupling geometry, heat transfer, and pressure losses.
- The original scene and fallback projection use procedural geometry. The screenshot images are browser captures of this app. [Bricolage Grotesque](public/licenses/bricolage-grotesque.txt) and [DM Sans](public/licenses/dm-sans.txt) are redistributed under the SIL Open Font License. The application uses Three.js and Vite.

## Reproduce the checks

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

- The numerical suite checks both boundary conditions, energy conservation, the MIT analytical limit, diminishing returns, and CSV endpoints. It compares all three presets and 48 input-range corners to an independent 1,900-cell finite-volume solve using absolute tolerances of 0.0003 W and 0.0003 °C.
- Browser tests run through the production preview. They cover WebGL and the scroll chapters, presets and reset, keyboard and plot probes, baseline comparison, rotation, CSV download, and a narrow reduced-motion session with WebGL disabled.
- To regenerate the PNGs, run the production preview on port 4173 and run `npm run screenshots` from a second terminal. Set `FINFIELD_CHROMIUM` to use a local Chrome executable or `FINFIELD_URL` to point the screenshot script at another preview URL.

## Thermal specimen bench

The gallery opens with a brushed heat sink. Scroll or select Assembly, Section or Thermal to move from the full extrusion to the modelled fin. The bench pairs a temperature probe and three readouts with material, convection and tip controls. The displayed power and CSV still come from the steady-state solver.

A pale field and a quiet caption give the extrusion most of the opening frame. The bench reserves the warmest surface for heat removed. [teenage engineering style study](https://styles.refero.design/style/aecf9dda-5cba-4dc7-9e73-59b65d895cdf)

Roughness, metallic response, softened edges and a procedurally drawn brush texture distinguish the metal from the temperature overlay. [Three.js MeshStandardMaterial documentation](https://threejs.org/docs/pages/MeshStandardMaterial.html)

The metal texture is generated in the browser. Three.js, its rounded-box add-on, Bricolage Grotesque and DM Sans ship with their notices in `public/licenses/`. Both fonts are served locally.

## GitHub Pages build

The Pages workflow tests the project and publishes the contents of `dist/` from `main`. Its production build command is `npm run build`. The project site runs under `/finfield-lab/`.
