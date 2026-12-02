# flexed — agent instructions

PnL flex cards for Solana perp traders. Vite + React 19 + TypeScript frontend, Effect server backend. See `docs/PRD.md` and `docs/TRD.md` for product and system design.

## Learning more about Effect

This repository uses the Effect Typescript library.

Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.

If you need to learn more about particular Effect apis and concepts that the
guide doesn't cover, search through the source code in `node_modules/effect/src`.

## Using ui-sdk

Before using ui-sdk, follow the ui-sdk skill if it's installed, and read `node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading, and read `rendering.md` next to it.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — typecheck + production build (must pass before demo/commit)
- `npm run lint` — oxlint

## Notes

- Dependencies are pinned exact (`--save-exact`). Keep it that way; do not float ranges.
- ui-sdk css is layered in `src/index.css` — the `@layer ui-sdk;` + import order there is deliberate, don't reorder.
