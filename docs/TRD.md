# TRD — flexed: system design

Companion to `docs/PRD.md`. All decisions trace to locked grilling answers (PRD §6).

**Architecture decision (locked 2026-12-02): A — Vite SPA + small Effect server.**
No Next.js. React 19 + TypeScript + Effect.

---

## 1. Architecture overview

Two halves in one package, sharing pure domain code:

- **Frontend** — Vite + React 19 SPA (`src/`). Plain React; no Effect in the browser bundle. Talks to the server over JSON.
- **Backend** — small Node HTTP server written in Effect (`server/`). Serves the built SPA, injects per-wallet OG meta into HTML, renders PNG cards, reads chain data.
- **Shared** — normalized types + stats engine (`shared/`). Pure TypeScript, imported by both sides, unit-tested in isolation.

Stateless end to end (locked Q6): the wallet address in the URL is the only state. No database, no auth, no sessions.

```mermaid
flowchart LR
  U[User pastes wallet] --> SPA[Vite React SPA]
  SPA --> API[GET /api/card-data/:address]
  API --> VA[VenueAdapter service - Effect]
  VA --> RPC[Helius RPC - on-chain reads]
  VA --> S3[Drift historical S3 fallback]
  API --> STATS[Stats engine - shared pure fn]
  STATS --> SPA
  XCrawler[X/Twitter crawler] --> CARD[GET /card/:address]
  CARD --> META[Effect server injects og meta into index.html]
  META --> PNG[GET /api/og/:address.png - satori render]
```

**Why the server exists at all:** X's crawler doesn't execute JavaScript, so `/card/<address>` must ship correct `og:image`/`twitter:card` meta in the *initial HTML*. A pure static SPA can't do per-wallet meta. The server is small and has exactly three jobs: meta injection, PNG rendering, chain-data API.

## 2. Repository layout

Project root: `solana/flexed/` (everything lives here, not in `solana/` root).

```
flexed/
  docs/                 # PRD.md, TRD.md
  index.html            # Vite entry, contains <!--OG_META--> injection markers
  vite.config.ts        # dev proxy: /api + /card/* meta routes -> Effect server
  src/                  # React frontend (SPA)
  server/               # Effect HTTP server
    index.ts            # server entry, layer composition
    routes.ts
    og/                 # satori card templates (W / REKT)
  shared/               # pure domain code, no I/O
    types.ts            # NormalizedTrade / NormalizedPosition / CardStats
    stats.ts            # computeCardStats()
  package.json
```

Single `package.json` (not a monorepo) — the project is small; one dependency graph keeps the 6-day timeline honest.

## 3. Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Vite + React 19 + TypeScript | Locked. React 19 satisfies `@ui-sdk/react` requirement |
| UI components | `@ui-sdk/react` + `@ui-sdk/core` (`import "@ui-sdk/core/web.css"` at entry; Tailwind v4 layering per ui-sdk setup) | User-mandated component library |
| Client routing | React Router v7 (library mode) | `/` and `/card/:address` in the SPA |
| Server runtime | Node + Effect (`effect`, `@effect/platform`, `@effect/platform-node`) | Typed errors, retry/timeout on flaky RPC, service-based adapters |
| RPC | Helius Developer plan (free via hackathon bounty) | 10M credits/mo, 50 rps; never rely on public RPC during judging |
| PNG rendering | `satori` + `@resvg/resvg-js` in the server | JSX→PNG server-side; fonts controllable |
| Styling | Tailwind v4 + ui-sdk tokens | Fast iteration, no bespoke token system |
| Hosting | **OPEN** — Vercel (serverless) or Railway/Fly (long-running Node). Server is written portably; decide before day 5 | See §10 |

No Solana wallet-adapter dependency in MVP (Q1 — paste, don't connect).

## 4. Module design

### 4.1 `VenueAdapter` — Effect service seam

```ts
// shared/types.ts — venue chaos never leaks past the adapter
interface NormalizedTrade {
  market: string;          // "SOL-PERP"
  side: "long" | "short";
  sizeUsd: number;
  entryPrice: number;
  exitPrice: number | null;   // null if still open
  realizedPnlUsd: number | null;
  closedAt: Date | null;
  txSignature: string;        // on-chain proof link
}

interface NormalizedPosition {
  market: string;
  side: "long" | "short";
  sizeUsd: number;
  unrealizedPnlUsd: number;
  leverage: number;
}
```

Server-side service interface:

```ts
// server/venues/VenueAdapter.ts
class VenueAdapter extends Context.Tag("VenueAdapter")<
  VenueAdapter,
  {
    readonly getTrades: (
      wallet: string,
      since?: Date
    ) => Effect.Effect<NormalizedTrade[], VenueError>;
    readonly getOpenPositions: (
      wallet: string
    ) => Effect.Effect<NormalizedPosition[], VenueError>;
  }
>() {}
```

Typed `VenueError` union: `WalletNotFound | VenueDown | RateLimited | DecodeFailed`. Routes map each to a precise HTTP response — no invisible 500s.

### 4.2 Adapter implementations (Layer per venue)

**Spike results 2026-12-02 (verified on-chain):**

1. **`JupiterPerpsAdapter` (primary, implemented)**
   - Position accounts decoded directly on-chain: `getProgramAccounts` with memcmp filters on the Anchor `Position` discriminator + owner at offset 8. Byte layout verified against the program IDL and live price plausibility.
   - Custody→market symbol table verified live (SOL / wBTC / wETH custodies).
   - **Critical data reality:** Jupiter zeroes a position lane's size/collateral/realized on full close. Position accounts therefore carry *current-lane* data, not lifetime history. Scan: 892,514 accounts, only 919 with nonzero realized, 5,463 currently open.
   - **Phase 2 (needs Helius key):** enhanced transactions API for true historical realized PnL per wallet. Until then cards show current-lane aggregates, honestly labeled.
2. ~~`DriftArchiveAdapter`~~ **dead** — both S3 archive buckets list zero keys (decommissioned after the Drift exploit/rebrand). Fallback plan struck.
3. Venue N = one new Layer implementing the service. Nothing downstream changes.

**RPC constraint:** public `api.mainnet-beta.solana.com` burns its data allowance after a few full-program scans — fine for per-wallet queries, useless for whale discovery. Helius (free hackathon Developer plan) is required for scanning + tx history. `SOLANA_RPC_URL` env override supported.

Resilience policy lives in Effect, not in adapters: `Effect.retry` with exponential backoff on `RateLimited`, `Effect.timeout` per RPC call, fallback composition `primary `Effect.orElse` archive` only for the demo path.

### 4.3 Stats engine (`shared/stats.ts`)

Pure function, no I/O, no Effect — unit-testable by anyone:

```ts
interface CardStats {
  flavor: "W" | "REKT";          // REKT if realizedPnl30d < 0
  headline: { label: string; valuePct: number; valueUsd: number };
  winRate: number;               // closed trades only
  bestTrade: { market: string; pnlUsd: number; pct: number };
  favoriteMarket: string;        // by trade count
  liquidationCount: number;      // if recoverable from data, else drop stat
  realizedPnl30dUsd: number;
}

computeCardStats(trades: NormalizedTrade[], positions: NormalizedPosition[]): CardStats | null
// null = no history -> drives empty state (US-1.3)
```

Flavor rule (Q4): `realizedPnl30d < 0` → REKT; else W. No closed trades in 30d → fall back to all-time; still none → `null`.

### 4.4 OG meta injection

`index.html` contains a `<!--OG_META-->` placeholder block. On `GET /card/:address` (and `/card/:address/*`) the server:

1. Reads built `dist/index.html`.
2. Fetches `CardStats` (cache-first).
3. Replaces the placeholder with per-wallet `og:title`, `og:image` (`/api/og/<address>.png`), `twitter:card=summary_large_image`.
4. Serves the result with short caching; static assets and `/` are served untouched at full cache.

This is the entire "SSR" we need — string replacement, not a framework.

### 4.5 Card rendering (`server/og/`)

- Endpoint: `GET /api/og/:address.png` → 1200×630 PNG.
- `satori` JSX templates, two variants keyed off `flavor`:
  - **W**: dark terminal base, green accent, headline % in huge tabular numerals
  - **REKT**: same layout, red/desaturated accent, copy shifts ("down bad", liquidation count)
- Fonts self-hosted woff2 loaded at server start — no runtime font fetching.
- Brand strip bottom-left: `flexed` + URL (US-5.2).
- Frontend `/card/:address` page displays this same PNG — one renderer, one source of truth.

## 5. Server API surface

| Endpoint | Response | Purpose |
|---|---|---|
| `GET /api/card-data/:address` | JSON `CardStats` + proof links | SPA data |
| `GET /api/og/:address.png` | PNG | Card image (og:image target, page preview) |
| `GET /card/:address` | HTML with injected OG meta | Crawler + share target |
| `GET /*` | static `dist/` or SPA fallback | Everything else |

Address validation at the edge: strict base58, 32–44 chars, before any downstream use. Invalid → `400` JSON error; SPA shows inline form error (never a crash).

## 6. Frontend pages

| Route | Content |
|---|---|
| `/` | Generator: big address input, one-click chips of real whale example wallets |
| `/card/:address` | Card PNG preview, stats table, per-trade Solscan proof links, Share-on-X button (tweet-intent URL), generator input at top (US-5.1) |

Built with `@ui-sdk/react` components; ui-sdk skill + `node_modules/@ui-sdk/react/docs/llms.txt` govern component usage.

## 7. Caching

| Surface | Strategy |
|---|---|
| `/api/card-data/:address` | `Cache-Control: s-maxage=300, stale-while-revalidate=86400` — 5-min freshness is plenty for chain data |
| `/api/og/:address.png` | `s-maxage=3600` + immutable-ish permanent URL |
| In-server memo | Effect `CachedFunction`/simple Map keyed on address for the render pass, TTL 5 min |

Staleness is accepted and shown: card page displays "data as of \<time\>".

## 8. Edge cases & error model

| Case | Behavior |
|---|---|
| Invalid base58 address | 400 + inline form error; never a server crash |
| Valid wallet, zero perp history | Friendly empty state (US-1.3) — a *state*, not an error |
| Venue RPC/S3 down | Serve stale if cached; else "venue feed down, data as of \<last success\>". Never fake numbers |
| Huge wallets (10k+ trades) | Cap fetch window at 90d; cap documented on page footnote |
| Crawler vs human on `/card/:address` | Same HTML for both; SPA hydrates either way |

## 9. Security & privacy

- **Read-only everywhere.** No signing, no custody, no user funds — exploit surface ≈ 0.
- All displayed data is already public on-chain; we aggregate, we don't expose anything new. Solscan links give independent verification.
- `HELIUS_API_KEY` server-side env only (Effect `Config`), never in the client bundle.
- Strict input validation on the address param (§5).

## 10. Open decisions

| Decision | Options | Needed by |
|---|---|---|
| Deployment target | Vercel serverless vs Railway/Fly long-running | Day 5 (shapes server entry: single listener vs function export) |
| Package manager | npm vs pnpm | Setup time (Effect skill defaults to pnpm) |
| Exact headline-stat selection rule | Best-trade vs 30d-PnL comparison heuristic | Day 3 (stats engine) |

## 11. Verification plan

1. ~~Day-1 spike~~ **DONE 2026-12-02:** Jupiter on-chain decode ✅, public RPC reachable ✅, Drift archive ❌ dead, Helius pending user signup. Renderer verified standalone (satori quirks documented in `server/og/cardImage.tsx`).
2. Unit tests: stats engine — flavor rule, win rate, best-trade math, empty input.
3. Snapshot tests: satori card JSX for W/REKT/empty variants.
4. Manual E2E: paste whale wallet → card → share intent → confirm `og:image` renders in X composer preview.
5. Perf: cold card generation < 3s; cached < 500ms.
6. `npm run build` (or pnpm equivalent) passes clean before every demo.

## 12. Effect housekeeping

Per the effect-ts skill: after install, `AGENTS.md` in `flexed/` instructs any agent to read `node_modules/effect/AGENTS.md` fully before writing Effect code, plus the ui-sdk note (read `node_modules/@ui-sdk/react/docs/llms.txt`; for new components search `docs/core.md` by heading and read `rendering.md`).

## 13. Non-goals (hackathon window)

- Wallet connection, auth, accounts, database
- Multi-venue aggregation UI
- Prediction-market data (out of wedge — perps only)
- Mobile-native app, bots, notifications
