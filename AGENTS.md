# AGENTS.md — Fluid Dynamics

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

Flow past an obstacle, from laminar streamlines to a Kármán vortex street to a
turbulent wake. Jos Stam's **Stable Fluids** solver runs entirely in WGSL compute
shaders on **WebGPU** — there is no CPU fallback, and where WebGPU is unavailable
the sim shows a message in place of the field.

Physics and its limits: [`doc/model.md`](doc/model.md).
Architecture and the non-obvious decisions: [`doc/implementation-notes.md`](doc/implementation-notes.md).
Read both before changing the solver or the Scenery ↔ WebGPU bridge.

## Key files

| File | Purpose |
|---|---|
| `src/FluidDynamicsColors.ts` | All `ProfileColorProperty` instances, including the two dye colours |
| `src/FluidDynamicsConstants.ts` | Every named number: layout px, grid, solver iteration counts, physics ranges in SI |
| `src/common/model/FluidModel.ts` | All flow parameters + derived Reynolds number and regime |
| `src/common/model/FlowRegime.ts` | Regime vocabulary and classification |
| `src/common/gpu/WebGPUFluidEngine.ts` | Textures, pipelines, bind groups, one frame |
| `src/common/gpu/shaders/common.wgsl` | Uniform struct + obstacle SDF + grid helpers, prepended to every shader |
| `src/common/gpu/FluidUniforms.ts` | CPU mirror of that struct — **must** stay in step with it |
| `src/common/gpu/bindLayouts.ts` | Bind group layouts as plain data, checked against the WGSL by a test |
| `src/common/gpu/solverSchedule.ts` | How many sweeps the viscous solve needs, and at what ω |
| `src/common/gpu/substeps.ts` | How a frame's time is divided into solver steps |
| `src/common/gpu/shaders/channelFlux.wgsl` | Removes the channel-length pressure error exactly, ahead of the SOR sweeps |
| `src/common/gpu/tracerSchedule.ts` | When the next column of tracer dots is released, and into which buffer slot |
| `src/common/gpu/shaders/tracerStep.wgsl` | Advects the tracer dots; `tracerDraw.wgsl` draws them over the field |
| `src/common/view/FluidFieldNode.ts` | The Scenery ↔ WebGPU bridge |
| `src/common/view/FluidScreenView.ts` | Layout and wiring shared by both screens |
| `src/common/view/fluidDescription.ts` | Live a11y description, shared by field and screen summaries |
| `src/common/view/ObstacleHandleKeyboard.ts` | The handles' `HotkeyData` — read by both the listeners and the help dialog |
| `src/common/model/ObstacleDrag.ts` | Knob drags, measured relative to the press |
| `src/common/view/sliderTracks.ts` | Linear and logarithmic slider tracks (viscosity is logarithmic) |
| `src/common/view/FluidFieldKeyboard.ts` | Keyboard stirring: the field's `HotkeyData`, stroke arithmetic and Space/Enter dye listener |
| `src/common/view/FluidKeyboardHelpContent.ts` | Keyboard-help dialog shared by both screens |
| `src/intro/`, `src/lab/` | Thin screen wrappers; they differ only in `showFullControls` |

### Common components

Use `FluidDynamicsPanel` for every panel, and the `FLAT_*` option bundles from
`FluidDynamicsButtonOptions.ts` for every button — SceneryStack's defaults are
beveled and this sim is flat. Pair combo-box item labels with
`LIGHT_SURFACE_TEXT_FILL`, not `textColorProperty`.

Every colour goes through `FluidDynamicsColors.ts`, including the ones that are
the same in both profiles (the knob rim, the ruler icon). Profile-invariant is a
decision recorded there, not a reason to inline a hex.

`TimeModel` is composed into each screen model (never subclassed) and bound to
`TimeControlNode` via `isPlayingProperty` and `timeSpeedProperty` (speeds and
multipliers: `TIME_SPEED_MULTIPLIERS` in `FluidDynamicsConstants.ts`). Its `step()`
ignores `dt` while paused, so the step-forward button calls
`timer.advance(dt * timer.speedMultiplier)` instead — routing that button through
`step()` advances the solver and not the clock.

## Model

Physics and behavior: `doc/model.md`.

## Accessibility

A screen-reader user cannot see the dye, so `createFluidDescriptionProperty()`
builds a live sentence naming the body, speed, Reynolds number and regime, and
the *same Property* is used as the field's `accessibleParagraph` and as both
screens' `currentDetailsContent`. Keep it that way — they must not be allowed to
disagree. It names a regime only for a round body, no Reynolds number without a
body, and gives the failure reason instead when there is no GPU. `FluidScreenView` owns that Property and disposes it: it listens to
the global localized strings, so an undisposed one keeps the model alive behind
it.

That paragraph lives on the *field*, so it is not announced while focus is on a
handle. Each shaping knob therefore calls `addAccessibleResponse()` with the
value its arrow press just produced — without that, dragging the obstacle's size
or angle from the keyboard is completely silent.

**Handle keys are `HotkeyData`, declared once in `ObstacleHandleKeyboard.ts`.**
The listeners are built from them and so are the keyboard-help rows
(`KeyboardHelpSectionRow.fromHotkeyData` in `FluidKeyboardHelpContent.ts`), so a
binding cannot exist without being documented, or drift from what the dialog
claims. Add a key there, not in a bare `keydown` handler.

**The field is a focus stop: the keyboard stirs it.** `FluidFieldKeyboard.ts`
holds the field's `HotkeyData`. An arrow press moves the stirring ring one
`KEYBOARD_STIR_STEP_M` step (Shift: gentler) and submits that move as a pointer
stroke, so the forces and dye shaders treat it like a drag of the same length.
Space/Enter sets `dyeRequested`, which makes the pointer active with a zero delta:
dye under the ring, no push. Both are cleared with the delta after the first
substep (`consumePointerFrame`), and the drag's `start` forgets the ring's
position so the first drag frame is not measured from it.

Every control takes its `accessibleName` from the shared `a11y.fluid` string
group, never a literal. New strings must be added to **all three** locale files;
`StringManager.ts` enforces key parity at compile time.

## Compliance carve-outs

- `memory-leak:ToolboxPanel`: SceneryStack 3.0 `MeasuringTapeNode.dispose()` leaves its drag listeners (on `hotkeyManager`/`globalKeyStateTracker`) and `measuredDistanceProperty` alive, so the panel can't be collected; wait for the upstream fix rather than patching the library component here.
- `knip.json`: `tests/harness/advection.ts` is an entry because only `tests/harness/engine.html` imports it (for `tests/browser/engine.spec.ts`), and Knip does not follow HTML imports.

**The solver lives under `src/common/gpu/`, not `src/common/model/`.** Fleet
convention says the view never integrates physics, but there is no CPU-side fluid
state to model: velocity, pressure and dye exist only as GPU textures, and none
of it can be stepped without a `GPUDevice`. So the *parameters* are a model
(`FluidModel`, no scenery and no GPU imports, fully unit-tested) and the solver
is a view-side renderer, mirroring `Resonance`'s `WebGLParticleRenderer`.
`FluidFieldNode` is the only file that touches both.

## Testing

| Path | Purpose |
|---|---|
| `tests/FluidUniforms.test.ts` | CPU/GPU struct layout contract |
| `tests/ShaderBindings.test.ts` | WGSL `@binding` ↔ bind-group-layout contract |
| `tests/substeps.test.ts` | Substep count, jitter tolerance, cap |
| `tests/ObstacleDrag.test.ts` | Knob drags relative to the press, including beside the inlet |
| `tests/fluidDescription.test.ts` | Readout and spoken description per shape and without a GPU |
| `tests/sliderTracks.test.ts` | Logarithmic viscosity track and readout |
| `tests/solverSchedule.test.ts` | Viscous solve sweep count and relaxation factor |
| `tests/tracerSchedule.test.ts` | Tracer release spacing, slot cycling, paused steps |
| `tests/FluidGridSpec.test.ts` | Dispatch arithmetic, square cells, uv mapping |
| `tests/FlowRegime.test.ts` | Reynolds thresholds and boundaries |
| `tests/FluidModel.test.ts` | Derived Re, reset, reachable regimes, shader codes |
| `tests/memory-leak.test.ts` | WeakRef dispose regression: `TimeModel`, `FluidModel`, `IntroModel` and `LabModel` (the latter on a shared preferences model) |
| `tests/FluidDynamicsConstants.test.ts` | Every exported constant is in the namespace registration |
| `tests/harness/engine.html` | Page that loads the real engine for the test below |
| `tests/browser/engine.spec.ts` | **The solver**, in a real browser, verified by pixel readback |
| `tests/harness/advection.ts` | Production advection kernels against exact linear-profile transport |
| `tests/browser/obstacle.spec.ts` | Removing/restoring the Lab obstacle updates handle visibility and keyboard traversal |
| `tests/browser/handles.spec.ts` | Centre drags for every shape, knob limits, spoken slider and tape values |
| `tests/browser/toolbox.spec.ts` | Take-out drag, drop-to-return, click-to-park — needs no WebGPU |
| `tests/fuzz/fuzz.spec.ts` | joist `?fuzz` smoke |

`engine.spec.ts` needs a WebGPU adapter and skips without one; it takes up to half
an hour on a software rasterizer, so it is not part of `npm test`.

## Commands

`npm run test:browser` runs the Playwright WebGPU engine and toolbox-drag specs in `tests/browser/`. The other scripts are the fleet set in `.github/AGENTS.md`.

## Development notes

### Things that will bite you

**`CanvasNode` does not own a canvas.** Scenery hands `paintCanvas()` a 2D
context belonging to its own shared canvas layer. The engine owns a *detached*
canvas configured with a `"webgpu"` context, and `paintCanvas` blits it with
`drawImage` — never `putImageData`, which ignores the transform Scenery already
applied. All GPU work happens in `update()`, called from the ScreenView's
`step()`; `paintCanvas` only blits, and `update()` must end with
`invalidatePaint()`.

**The view must not call `model.step()`.** joist already steps the active
screen's model.

**Uniform layout is unvalidated by WebGPU.** If `FluidUniforms.ts` and the
`SimUniforms` struct in `common.wgsl` drift apart, every shader reads a shifted
field and it looks like a physics bug. `tests/FluidUniforms.test.ts` parses the
WGSL and pins the contract — if you add a uniform, add it in both places and the
test will tell you if you got it wrong.

**Bind group layouts are shared between kernels, and unvalidated until a device
exists.** Add a binding to a shader and you must add it to the layout in
`FluidUniforms.ts`' neighbour `bindLayouts.ts` — `tests/ShaderBindings.test.ts`
parses the WGSL and will tell you, in Vitest, what the GPU would only have told
you at startup on hardware.

**Nothing in a compute kernel may call `obstacleSDF()`.** The obstacle's signed
distance is baked into a texture by `mask.wgsl` when the body moves; kernels read
it with `isSolidAt(obstacleTex, …)`. Only `display.wgsl` still evaluates the SDF,
because it needs sub-cell accuracy for the outline. Going back to the analytic
call inside the pressure solve costs ~10⁸ transcendental-heavy evaluations a
frame at the finest grid.

**The tracer dots are never read back, and never freed.** They live in a GPU
storage buffer as `vec4(x, y, age, alive)`; a dot that leaves the channel or
touches the body is *parked* (`alive = 0`) and waits for its buffer slot's turn
to come round, which is what bounds the lifetime of one stuck at the stagnation
point without a free list. So `TRACER_BATCH_COUNT × TRACER_COLUMN_SPACING_M`
must stay larger than the channel — recycle a slot too early and a visible dot
snaps back to the inlet. The draw pass binds the buffer to the **vertex** stage
as read-only storage; writable storage is illegal there, which is why the step
and draw passes have separate layouts.

**Load shaders with `?raw`, never `fetch()`.** The `inlineSingleFile()` plugin
requires no runtime file fetches, and the PWA's `globPatterns` does not include
`.wgsl`.

**WebGPU canvas presentation does not work in headless Chromium under WSL2** —
the device is lost the moment any canvas is presented, with or without compute.
Compute and offscreen rendering work fine. `tests/browser/engine.spec.ts` therefore
runs the engine with `presentToCanvas: false` and reads pixels back.

**A toolbox icon's `PressListener` must be `attach: false`.** The take-out
gesture forwards the icon's live press to the tool's own drag listener
(`MeasuringTapeNode.startBaseDrag()` / `FluidRulerNode.startDrag()`), but
`PressListener` attaches itself to the pointer *before* it calls the press
callback, and no listener will press a pointer another has attached. An
attaching icon listener therefore turns the hand-off into a silent no-op: the
tool appears at the pointer, correctly positioned, and then never moves. Nothing
throws and nothing logs — `tests/browser/toolbox.spec.ts` exists because a test
that only checked whether the tool became visible passed the whole time.

**Spreading a `FLAT_*` bundle does not survive naming one of its keys.** The
bundles in `FluidDynamicsButtonOptions.ts` are nested objects, so
`{ ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS, stepForwardButtonOptions: { listener } }`
replaces the flat appearance wholesale and leaves that one button beveled among
its neighbours. Re-spread `FLAT_BUTTON_APPEARANCE_OPTIONS` inside any nested
object you name.

**Vorticity confinement must not decide the regime.** Its force is proportional to
U/D, weighted by how much of the damping is numerical, and off below Re = 47. Drop
any of the three and wakes labelled "Steady" shed vortices. See
`shaders/vorticity.wgsl` and `doc/model.md`.

**The pressure texture holds pressure × dt.** Divide by `pressureTimeStep` before
showing it, or the colours change with the playback speed.

**No knob may reach the middle of the body.** Pressing there moves it, and the
knobs are above the translation handle. Place them with `placeKnob()`, at least
`KNOB_MIN_OFFSET_PX` from the centre; `tests/browser/handles.spec.ts` checks.

### Query parameters

| Parameter | Purpose |
|---|---|
| `highQualitySolver` | Public. Initial value of the Preferences → Simulation toggle (50 vs 30 red-black SOR pressure sweeps). |
| `gridResolution` | Public. Initial value of the Preferences → Simulation picker (`standard`, `fine`, `veryFine`, `ultraFine`). |
| `vorticity` | Public. Initial value of the Preferences → Simulation vortex-detail slider (0–40). |
| `dyeDissipation` | Public. Initial value of the Preferences → Simulation dye-persistence slider (0.1–1). |
| `pressureIterations` | Development only. Overrides both the default and the preference; `0` means "use the preference". |

### PWA

After `npm run build`, the sim is installable offline via Workbox
(`dist/manifest.webmanifest`).
