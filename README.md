# Fluid Dynamics

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

**[Launch the simulation](https://openlyceum.github.io/FluidDynamics/)**

Flow past an obstacle, from smooth laminar streamlines to a Kármán vortex
street to a turbulent wake — solved in real time on the GPU.

Built with [SceneryStack](https://scenerystack.org/), Vite 8, TypeScript 7 and
Biome 2.

Dye is injected in bands at the left edge of a channel and carried past a body in
the middle. Raising the flow speed (or lowering the viscosity) raises the
Reynolds number, and the wake changes character: attached and symmetric below
Re ≈ 47, shedding a periodic train of alternating vortices above it, and losing
coherence entirely by Re ≈ 200. The Reynolds number and the regime it implies are
shown beneath the field.

- **Intro** — a fixed cylinder and one control: flow speed.
- **Lab** — viscosity, obstacle size, shape (cylinder, flat plate, airfoil) and
  position, and four views of the field (dye, speed, vorticity, pressure).
  Vortex detail, dye persistence and grid resolution live in Preferences → Simulation.
  Drag anywhere in the channel to push the fluid and add dye, or focus the channel
  and stir with the arrow keys (Space or Enter adds dye without pushing).

**WebGPU required.** The solver is Jos Stam's *Stable Fluids* running entirely in
WGSL compute shaders — there is no CPU fallback. Recent Chrome, Edge and Safari
support it. Where it is unavailable the sim boots normally and shows a message in
place of the field.

See [`doc/model.md`](doc/model.md) for the physics and its limits, and
[`doc/implementation-notes.md`](doc/implementation-notes.md) for the architecture.

## Features

- Stable Fluids solver in WGSL compute shaders (MacCormack advection, implicit
  viscous diffusion, vorticity confinement, red-black SOR pressure projection)
- Analytic signed-distance obstacles, so the body can be dragged and resized with
  no GPU resource churn
- Live accessible description of the flow, shared by the field and the screen
  summaries
- English, Spanish, and French localization via `StringManager`
- Default and projector color profiles
- Progressive Web App (installable, offline-capable)
- Git hooks for Biome pre-commit checks
- Shared GitHub Actions CI via `OpenLyceum/Baton`

## Quick Start

Requires **Node 26+** (run `nvm alias default 26` to select it locally). npm warns on
older Node, where scripts may fail. In Claude Code cloud sessions, `.claude/hooks/session-start.sh`
installs Node 26 and dependencies automatically.

```bash
npm install
npm run icons    # generate PNG icons from public/icons/icon.svg
npm start        # dev server → http://localhost:5173
```

## Scripts

| Command | Description |
|---|---|
| `npm start` / `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + production build → `dist/` |
| `npm run build:single` | Type-check + self-contained single-file HTML build |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run Vitest unit tests (includes memory-leak suite) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:browser` | WebGPU engine integration and toolbox drag tests (Playwright, `tests/browser/`) |
| `npm run test:fuzz` | Playwright fuzz smoke: pointer (`?fuzz`) + keyboard (`?fuzzBoard`), with `?ea`, 30s each |
| `npm run test:fuzz -- 90` | Same fuzz for 90 seconds (`--duration 90` or `FUZZ_DURATION=90` also work) |
| `npm run test:fuzz:quick` | Shorter fuzz smoke (10s) |
| `npm run test:fuzz:long` | Longer fuzz smoke (300s) |
| `npm run test:soak` | By-hand leak soaks: headless, then browser |
| `npm run test:soak:headless` | Headless soak only (`tests/soak/headless.soak.ts`) |
| `npm run test:soak:browser` | Browser soak only (`tests/soak/browser.spec.ts`) |
| `npm run test:architecture` | Node tests of the dependency-cruiser and Biome plugin rules |
| `npm run check` | TypeScript type check (sources, scripts and tests) |
| `npm run watch` | TypeScript type check in watch mode |
| `npm run lint` | Biome check (warnings fail too) |
| `npm run check:unused` / `npm run knip` | Report unused files, exports, and dependencies (also a required CI step) |
| `npm run check:architecture` | dependency-cruiser layer and cycle rules on `src/` (also in pre-push, release and CI) |
| `npm run format` | Auto-format all files |
| `npm run fix` | Lint + auto-fix |
| `npm run icons` | Regenerate PNG icons from `public/icons/icon.svg` |
| `npm run release` | `check && lint && check:architecture && build && test`, then version patch + push tags |
| `npm run clean` | Remove `dist/` |

## Tech Stack

| Tool | Version | Purpose |
|---|---|---|
| [SceneryStack](https://scenerystack.org/) | ^3.0.0 | Simulation framework |
| [Vite](https://vitejs.dev/) | ^8 | Build tool + dev server |
| [TypeScript](https://www.typescriptlang.org/) | ^7 | Type-safe JavaScript |
| [Biome](https://biomejs.dev/) | ^2.5 | Linting + formatting |
| [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) | ^2 | PWA + service worker |

## License

GNU Affero General Public License v3.0 or later — see [OpenLyceum org license](https://github.com/OpenLyceum/.github/blob/main/LICENSE).

## Contributing

See [OpenLyceum contributing guidelines](https://github.com/OpenLyceum/.github/blob/main/CONTRIBUTING.md).
Report bugs via GitHub Issues; use org issue templates.
