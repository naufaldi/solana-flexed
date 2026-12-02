# flexed

Paste any Solana wallet → get a shareable card of its **real perpetuals PnL**. On-chain verified. No screenshots, no photoshop, no self-reported numbers.

![winning card](docs/assets/card-w.png)
![rekt card](docs/assets/card-rekt.png)

## Why

Crypto Twitter runs on PnL screenshots — ugly exchange UIs, cropped tables, numbers nobody can verify. Meanwhile every perpetuals position on Solana lives **on-chain, in public**. flexed reads that data straight from the Jupiter Perpetuals program, computes real stats, and renders a Spotify-Wrapped-style card you can post to X with one click. Every shared card carries the flexed watermark — the shares are the marketing.

Cards come in two flavors, auto-detected from the data: **W** (you won) and **REKT** (you didn't). Both are verified against on-chain state, so a flex is provable and a rekt is undeniable.

## How it works

```
wallet address
    │
    ▼
Effect server ──► Solana RPC: getProgramAccounts(JUPITER_PERPS)
    │               filter by owner byte-offset
    ▼
Borsh decode ──► Position lanes (owner, custody, side, size,
    │            collateral, realized PnL, open/close times)
    ▼
Pure stats engine ──► flavor (W / REKT), realized PnL, win rate,
    │                  best trade, volume, longest hold
    ▼
satori → SVG → resvg ──► 1200×630 PNG  (/api/og/:address.png)
    │
    ▼
/card/:address ── HTML with per-wallet og:image meta injected,
                   so X unfurls the actual card image in the tweet
```

Everything is stateless — the URL is the state. No accounts, no database, nothing stored.

## Stack

- **Frontend** — Vite, React 19, TypeScript, Tailwind v4, [@ui-sdk/react](https://www.npmjs.com/package/@ui-sdk/react), react-router v7
- **Server** — [Effect](https://effect.website) (`effect` v4 + `@effect/platform-node`), `HttpRouter` with typed errors, retry/timeout on RPC calls
- **Rendering** — satori (JSX → SVG) + `@resvg/resvg-js` (SVG → PNG)
- **Data** — Solana JSON-RPC `getProgramAccounts` on the Jupiter Perpetuals program (`PERPHjGBqRHArX4DySjwM6UJHiR3sWAatqfdBS2qQJu`), positions decoded directly from raw account bytes (no anchor client needed)

## Run it

```bash
npm install
npm run dev        # frontend on :5173 (proxies /api + /card to the server)
npm run server     # Effect server on :3100 (tsx watch mode)
npm run test       # stats engine unit tests (vitest)
npm run build      # typecheck + production build
```

Optional: point the server at a faster RPC in `.env`:

```
SOLANA_RPC_URL=https://mainnet.helius-rpc.com/?api-key=<your-key>
```

## Honest limitations

- **Current-lane data, not lifetime history.** Jupiter resets a position lane when it's fully closed, so per-position accounts don't sum to all-time PnL. True lifetime stats need transaction-history parsing (Helius Enhanced Transactions) — that's the next build step.
- One venue at launch (Jupiter Perpetuals). The `VenueAdapter` seam in the server is built to plug in more (Adrena, Flash, Pacifica, Zeta).
- Drift is excluded: the protocol was exploited for ~$295M in April 2026, paused, and its historical data archives are gone.

## Docs

- [PRD](docs/PRD.md) — user stories, personas, acceptance criteria, risks
- [TRD](docs/TRD.md) — system design, byte layouts, adapter pattern, rendering pipeline

---

Built for the Solana **Perps and Prediction Markets** hackathon (Infrastructure + Consumer tracks). Read-only by design: flexed never touches keys, funds, or signing — it only reads public chain state.
