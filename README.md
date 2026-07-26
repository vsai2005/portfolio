# The Universe v2.0 — Cinematic 3D Portfolio

> A portfolio you fly through, not scroll through.

Sai Raghavendhar Vemulapalli · Next.js 15 · React 19 · React Three Fiber 9 · Zustand 5 · GSAP · Tailwind v4 · Zod · Howler

One persistent star field. Eight worlds. Warp navigation, a zoom-depth axis with a
deep-field reveal at 70%, cursor gravity lensing, explorable architecture diagrams,
a synthesized ambient soundscape, and a hidden developer terminal (`~` or type `sudo`).

---

## Quickstart

```bash
pnpm install          # or npm install / yarn
pnpm dev              # http://localhost:3000
```

Production:

```bash
pnpm build            # validates content, then builds
pnpm start
```

Other scripts: `pnpm typecheck` (tsc + content validation), `pnpm validate` (content only).

## Flight manual

| Input | Action |
| --- | --- |
| Mouse wheel / pinch | Descend / ascend the depth axis (deep field reveals at 70%) |
| Wheel over a card | Scrolls the card content (1×), not the ship |
| `1`–`8` | Warp to a section |
| `+` `-` / `[` `]` / `0` | Zoom in / out / reset |
| Click a diagram node | Fly in for detail · `Esc` or "Pull back" to return |
| `m` | Mute / unmute |
| `~` (or type `sudo`) | Developer terminal — `help`, `ls`, `cd projects/heliosphere`, `zoom in`, `exit` |

## Architecture (3 layers, 5 invariants)

```
Layer A  lib/state      Zustand store (discrete) + transient signals (60fps)
Layer B  components/three  ONE persistent <Canvas>; worlds swap inside it
Layer C  components/ui  HTML glass overlay: cards, nav, HUD, modal, terminal
```

1. **One canvas, forever.** `SceneRoot` mounts once; warps swap scene graphs
   inside it (`WorldRouter key={activeSection}`), never the canvas.
2. **One camera writer.** `CameraRig` composes `baseZ − zoomSpring − warpDash`,
   micro-parallax, FOV dolly, and node-focus every frame. Nothing else touches
   the camera.
3. **Content is data.** Every visible string lives in `/content/*.json`,
   validated by Zod (`lib/schema/content.ts`) at module init — a bad edit
   fails the build, not the visitor.
4. **Dispose what you create.** Star/nebula/warp geometry + materials are
   built manually and disposed on unmount; JSX primitives rely on R3F
   auto-disposal.
5. **Continuous ≠ reactive.** Per-frame values (zoom, pointer, warp dash)
   flow through `getState()`/module signals inside `useFrame`/rAF — zero
   React renders during flight.

The warp (`lib/motion/warp.ts`): dash 0→1 on `cubic-bezier(0.7,0,…)`, scene
swap at peak boost, dash −1→0 on `(…,0.2,1)`. 550ms total, tunable within
the 400–600ms band in `content/starfield.json`. Reduced motion? Instant
cutover — features stay, motion goes.

## Editing content (no code required)

- `content/site.json` — identity, links, sections, HUD copy
- `content/projects.json` — worlds: hook, narrative, stats, tags, and the
  **diagram** (nodes with `[x,y,z]` positions + edges) rendered in 3D
- `content/skills.json`, `timeline.json`, `about.json`, `certifications.json`
- `content/starfield.json` — every feel-of-flight tunable: spring constants
  (mass 1 / stiffness 80 / damping 12), star counts, zoom travel, deep-reveal
  threshold, warp duration, lens strength

Run `pnpm validate` after editing. Authoring rules: URL-safe ids, stat chips
≤ 24 chars, every edge must reference real node ids (the validator enforces
all of this with readable errors).

## Design system

Tokens live in `app/globals.css` (`@theme`): void `#05060a`, ink `#e8ecf5`,
accent `#39ff8b` (+ warm `#ffb27a`, cool `#7ab8ff`); Space Grotesk / Inter /
JetBrains Mono; one glass recipe (6% white fill, 12% border, 16px blur,
16px radius). Components consume tokens — nothing hardcodes a color.

## Deviations from the spec (deliberate, documented)

1. **Render path: GLSL/WebGL2, not TSL/WebGPU.** The spec's TSL +
   `WebGPURenderer` path is still fast-moving upstream; this build ships
   hand-written GLSL on WebGL2 for guaranteed stability everywhere. All
   shader logic is isolated in `/shaders/*.ts` specifically so it can be
   re-authored once as TSL node materials without touching any component.
   Migration sketch: swap `Canvas` for the WebGPU canvas, port
   `star.ts` uniforms → TSL nodes, delete nothing else.
2. **Post pipeline is gated, not skipped.** `PostFX` runs a full HDR
   composer on desktop — thresholded bloom (only true HDR emitters glow:
   hero cores, GlowShell rims, warp-boosted stars), warp-coupled
   chromatic aberration, premultiplied film grain, vignette, ACES tone
   map. Mobile falls back to bloom + tone map with no MSAA. The
   `WarpStreaks` additive pass still runs inside the scene and now feeds
   the bloom, so warps read as genuine light events.
3. **Audio is synthesized by default.** Drone, warp whoosh, and pings are
   WebAudio synthesis, so sound works with zero binary assets. Drop real
   files in `/public/audio` (`drone.webm`, `bed-<sectionId>.webm`) and
   Howler takes over automatically.
4. **Backdrop is the real galaxy.** `/public/textures/milkyway.jpg` is
   NASA/GSFC SVS "Deep Star Maps 2020" (Gaia DR2, galactic projection,
   public domain — svs.gsfc.nasa.gov/4851), tonemapped from the source
   EXR to a 4096×2048 web JPG and wrapped on the inside of the backdrop
   sphere. Delete the file and the generated procedural band takes over
   automatically. The deep-field relics (`carina.webp`, `pillars.webp`)
   are real James Webb Space Telescope images — Cosmic Cliffs (weic2205a)
   and Pillars of Creation (weic2216b), credit NASA/ESA/CSA/STScI.
   Asteroid surfaces are Poly Haven CC0 (`rock_boulder_dry`).
   Environment lighting is likewise local: a
   small studio of drei `Lightformer`s baked once into a PMREM cubemap
   (`SceneRoot`), so clearcoat/iridescent materials get real reflections
   with zero network assets.
5. **Certifications** render inside the intro/About cards (the JSON array
   is currently empty); no dedicated world.

## Fill in before launch

- [ ] Real GitHub/LinkedIn URLs in `content/site.json` (placeholders now)
- [ ] `site.url` → your production domain
- [ ] Project GitHub links in `content/projects.json` (`links.github`)
- [x] `/public/textures/milkyway.jpg` — NASA Deep Star Maps 2020 (done)
- [ ] Optional: `/public/audio/*`
- [ ] `.env` from `.env.example` (`RESEND_API_KEY`, `CONTACT_TO_EMAIL`)
      — without it the contact form still works and logs server-side
- [ ] Fonts: swap the runtime Google Fonts `<link>` in `app/layout.tsx`
      for `next/font` if you want them self-hosted

## Deploy

Vercel: import the repo, set the two env vars, done. The contact route is
edge runtime; `after()` handles email delivery off the response path.

## License

MIT — see LICENSE.
