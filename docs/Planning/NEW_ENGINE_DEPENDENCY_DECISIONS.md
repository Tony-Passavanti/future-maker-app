# New Engine Dependency Decisions

This document records every package installed for the new engine effort.

The goal is not to avoid dependencies. The goal is to make dependency choices intentional, reviewable, and removable if they stop serving the architecture.

## Policy

- Every package installed for the new engine must be recorded here in the same slice that installs it.
- Do not install packages speculatively.
- Do not install a package only because it is convenient for one implementation attempt.
- Prefer packages that support the documented architecture: custom document-driven runtime, PixiJS rendering, React editor chrome, structured operations, and testable pure logic.
- If a package affects runtime bundle size, browser compatibility, rendering, persistence, security, or child safety, document that risk explicitly.

Required entry fields:

- Package name.
- Version installed.
- Dependency type: runtime, development, tooling, or test.
- Slice that introduced it.
- Files changed by the install.
- Why it was needed.
- Alternatives considered.
- Why installing was the right approach.
- Risks and tradeoffs.
- Follow-up or removal conditions.

## Approved Not Yet Installed

### `pixi.js`

Status: Approved for installation during the renderer slice.

Dependency type: runtime.

Planned slice:

- `NEW_ENGINE_IMPLEMENTATION_SLICES.md` Slice 5, render the V1 game canvas.

Why it is needed:

- V1 needs a visually stronger 2D renderer than the current raw Canvas 2D Platformer.
- PixiJS supports a richer rendering path for sprites, layers, camera effects, particles, filters, and future spritesheet animation.
- PixiJS fits the chosen architecture because the game scene can be rendered outside React while React owns only editor chrome.

Alternatives considered:

- Raw Canvas 2D: already proven in the current Platformer, but not enough visual ceiling for the next engine.
- Phaser: more batteries-included for 2D game mechanics, but more likely to fight the custom document/runtime/editor architecture.
- React-Pixi: convenient for React developers, but couples the game scene to React and conflicts with the independent engine requirement.
- Rive: useful later for polished vector/character animation, but too much toolchain/runtime commitment before the core engine model stabilizes.
- Matter.js/Rapier: physics libraries, not rendering replacements; deferred because V1 uses custom top-down movement/collision.

Why installing is the right approach:

- It directly supports the visual-quality goal.
- It keeps rendering independent from React.
- It avoids spending time building a custom renderer that would likely be replaced.
- It leaves the document model and runtime custom/testable.

Risks and tradeoffs:

- Adds a runtime dependency and bundle weight.
- Requires careful lifecycle handling in the React wrapper.
- Renderer tests may need to focus on lifecycle/contract behavior rather than exact pixels.
- Agents must avoid leaking Pixi types into the core game document/runtime.

Follow-up or removal conditions:

- Record the exact installed version when the package is installed.
- Revisit if PixiJS lifecycle or bundle size becomes a blocker.
- Remove if the project later switches to a full game framework, but only after a documented replacement decision.

## Installed Packages

### `pixi.js`

Version installed: `8.18.1`

Dependency type: runtime.

Introduced in slice: Slice 5, render the V1 game canvas.

Files changed by install:

- `package.json`
- `package-lock.json`

Why it was needed:

- The V1 renderer needs a production-oriented 2D scene renderer with sprites,
  layers, primitives, future effects, and future spritesheet support.
- PixiJS lets the game scene stay outside React while React owns only the editor
  chrome and lifecycle wrapper.

Alternatives considered:

- Raw Canvas 2D: lighter, but the current Platformer already shows its visual
  ceiling and it would push renderer infrastructure onto app code.
- Phaser: strong game framework, but too much engine ownership for the custom
  document/runtime architecture.
- React-Pixi: convenient, but couples scene rendering to React and conflicts
  with the V1 renderer ownership decision.

Why installing was the right approach:

- PixiJS directly supports the documented visual-quality goal.
- It keeps rendering isolated in `lib/game-engine/GameRenderer.ts`, with the
  React component limited to mounting and cleanup.
- It supports primitive fallback now and asset rendering without forcing a larger
  game framework.

Risks and tradeoffs:

- Adds runtime bundle weight and several transitive packages.
- Requires careful client-only lifecycle handling to avoid leaking Pixi objects.
- Component tests should mock the renderer boundary; lower-level tests cover the
  pure render plan rather than WebGL pixels in jsdom.
- `npm audit` reports two existing moderate advisories under
  `next`/bundled `postcss`; the suggested fix is a major downgrade to Next 9, so
  it is not applied in this slice.

Follow-up or removal conditions:

- Revisit bundle size once the V1 editor route is wired.
- Add visual/browser verification once the renderer is visible in the editor.
- Remove only if a documented renderer replacement decision supersedes PixiJS.

Use this template for the first installed package:

```md
### `package-name`

Version installed:

Dependency type:

Introduced in slice:

Files changed by install:

- `package.json`
- `package-lock.json`

Why it was needed:

Alternatives considered:

Why installing was the right approach:

Risks and tradeoffs:

Follow-up or removal conditions:
```
