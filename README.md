# Three.js Orb Scene

An interactive real-time **Three.js** scene: a mirrored orb reflects five water orbs orbiting it under a sunset sky. Hold the mouse to pull the orbs into the center, where custom shaders, spring physics, and post-processing make the scene pulse and distort as they're absorbed.

🌐 **[Live demo](https://matata233.github.io/threejs-orb-scene/)**

*Individual creative extension for UBC CPSC 314 (Computer Graphics, an introduction to computer graphics, with a focus on the fundamentals of modeling, rendering, and basic animation), 2025.*

*Selected for the course's Feature Extension Highlights showcase.*

## Features
- **HDR environment lighting:** an equirectangular `.hdr` sky (via `RGBELoader`) provides the skybox, image-based lighting, and reflections
- **Real-time reflections:** a `CubeCamera` + `WebGLCubeRenderTarget` re-renders the scene every frame so the central mirror orb reflects the moving water orbs
- **Spring-damper physics (hand-written):** each orb is pulled toward a target with a spring force and slowed by damping, giving it inertia and a "jelly" feel; holding the mouse switches to a stronger, more damped attraction toward the center
- **Custom vertex shader:** `onBeforeCompile` injects GLSL into Three.js's standard material to make the water orbs ripple over time
- **Post-processing chain:** `EffectComposer` combines `UnrealBloomPass` (glow) with an `RGBShiftShader` pass whose strength grows as the orbs are absorbed
- **Animated normal map:** scrolling water normals that "boil" faster during absorption

## Tech Stack
- **Rendering:** Three.js r183 (WebGL, GLSL)
- **Build / dev server:** Vite
- **Hosting:** GitHub Pages via GitHub Actions

## Controls
| Action | Desktop | Mobile |
|---|---|---|
| Pull the water orbs into the center | Hold left click | Press and hold |
| Release them | Let go of left click | Lift your finger |
| Rotate the camera | Drag with the mouse | Drag with one finger |
| Zoom | Mouse wheel | Pinch |

## Improvements After Submission
The original course submission was desktop-only and ran locally. Since then I've added:
- **Mobile support:** replaced mouse events with pointer events so press-and-hold works on touch screens (iOS only sends mouse events after a tap ends), handled `pointercancel`, and disabled the iOS long-press menu and browser touch gestures on the canvas
- **Frame-rate independent physics:** the spring-damper integration now scales by per-frame delta time (with exponential damping), so motion feels the same on 60 Hz and 144 Hz displays
- **Responsive canvas:** the camera, renderer, and post-processing chain resize with the window
- **Live deployment:** Vite production build published to GitHub Pages through a GitHub Actions workflow

## Running Locally
Requires [Node.js](https://nodejs.org/) (see the [Three.js installation guide](https://threejs.org/manual/#en/installation)).

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (e.g. `http://localhost:5173/`).

To build the static site: `npm run build` (output in `dist/`).

## Credits & References
**Textures** (from the official Three.js examples):
- [`venice_sunset_1k.hdr`](https://github.com/mrdoob/three.js/blob/dev/examples/textures/equirectangular/venice_sunset_1k.hdr)
- [`waternormals.jpg`](https://github.com/mrdoob/three.js/blob/dev/examples/textures/waternormals.jpg)

**Documentation & tutorials:**
- [CubeCamera](https://threejs.org/docs/#CubeCamera)
- [EffectComposer](https://threejs.org/docs/#EffectComposer)
- [ShaderPass](https://threejs.org/docs/#ShaderPass)
- [Crafting realistic material reflections with RGBELoader](https://medium.com/@althafkhanbecse/crafting-realistic-material-reflections-with-rgbeloader-and-flakestexture-in-three-js-a20d8f5ec5a0)

**Generative AI:** Gemini 3 was used as a coding assistant.
