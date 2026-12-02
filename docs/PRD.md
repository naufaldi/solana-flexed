# PRD — PnL Flex Cards (working title)

**Hackathon:** Solana — Perps and Prediction Markets ($50K main track)
**Deadline:** Tuesday 8 December 2026, 4:00pm ET
**Category wedge:** Consumer (social trading) × Infrastructure (data/analytics)
**Status:** Draft v1 — decisions locked from grilling Round 1

---

## 1. One-liner

Paste any Solana wallet → instantly get a beautiful, shareable card of its perpetual-futures trading performance — wins **and** rekt moments — built to be posted on X.

**Spotify Wrapped, but for perp traders. And the data is provably real because it's on-chain.**

---

## 2. Problem

1. Perp traders love sharing wins. Today they screenshot ugly exchange UIs full of tiny tables — ugly, inconsistent, and easy to fake with Photoshop or inspect-element.
2. Crypto Twitter runs on PnL screenshots, yet no tool generates them from **verifiable on-chain data**.
3. Exchange UIs only show *your own* positions, only while logged in. Nobody can generate a card for *any* wallet — a whale, a friend, a rival.

## 3. Why Solana (judge question: "why does this belong on Solana?")

- Perp positions and settled trades live **on-chain and publicly readable** — impossible in TradFi, expensive/slow on Ethereum L1.
- Solana's cheap, fast reads + free Helius RPC (hackathon bounty) make stateless, on-demand card generation viable.
- Verifiability is the product: every card links to on-chain proof. Fake flexing dies here.

## 4. Target users

| Persona | Need |
|---|---|
| **The flexing trader** | Won big, wants a clean card to post, not an ugly screenshot |
| **The rekt trader** | Lost big, wants self-deprecating meme content ("it me") |
| **The whale watcher** | Wants to generate cards for *other people's* wallets — KOLs, whales, rivals — and quote-tweet them |
| **The curious normie** | Sees a card on the timeline, clicks, pastes their own wallet, generates their own |

Persona 3 is the growth engine: cards about *famous* wallets spread without the wallet owner's involvement.

## 5. User stories

### MVP (hackathon scope)

**US-1 — Generate a card for any wallet**
> As a visitor, I paste any Solana wallet address into the input, so that I can see that wallet's perp trading card without connecting anything.

- AC-1.1: Input accepts a base58 Solana address; invalid input shows a clear inline error.
- AC-1.2: Valid address with perp history → card page renders in < 3s (cached: < 500ms).
- AC-1.3: Valid address with **no** perp history → friendly empty state ("this wallet never traded perps — or traded a venue we don't index yet"), not an error page.

**US-2 — Win card (W)**
> As a winning trader, I get a card headlined by my best result, so that I can brag with taste.

- AC-2.1: Headline stat = best single trade **or** 30d realized PnL (whichever is more impressive), in both % and USD/SOL terms.
- AC-2.2: Supporting stats (3): win rate, biggest single win, favorite market (most-traded perp).
- AC-2.3: Card visually distinct: dark "trading terminal" aesthetic, W variant styling.

**US-3 — Rekt card**
> As a losing trader, my card is auto-flavored as REKT when my numbers are bad, so that I can meme my own pain.

- AC-3.1: If 30d realized PnL < 0, card automatically uses the REKT variant (different colorway + copy, e.g. liquidation count as a stat).
- AC-3.2: No manual toggle needed; the data decides.

**US-4 — Share on X**
> As a user, I click one button to post the card to X, so that the card image embeds directly in the tweet.

- AC-4.1: "Share on X" opens a tweet-intent with prefilled text + card URL.
- AC-4.2: Card page has correct `og:image`/`twitter:card` meta pointing to a **server-rendered PNG** so the image embeds in tweets automatically.
- AC-4.3: PNG URL is permanent and cache-friendly: `/card/<address>.png`.

**US-5 — Viral landing**
> As someone who clicked a card on X, I land on that card's page, see a "make yours" input at the top, so that I become a user in one step.

- AC-5.1: Every card page embeds the generator input prominently.
- AC-5.2: Site footer/branding on the card image itself carries the product name + URL.

### Post-hackathon (explicitly out of scope)

- Connect-wallet "claim your card" flow
- `.sol` SNS name resolution on cards
- Leaderboards, profiles, saving cards, accounts
- Auto-refreshing "live" cards, Telegram bot distribution
- Multi-card "Wrapped" carousel

## 6. Locked decisions (from grilling)

| # | Decision |
|---|---|
| Q1 | Paste-address first; no wallet connection required in MVP |
| Q2 | Venue-adapter architecture; **one live venue at launch** (chosen by spike — Jupiter Perps is the bet); **Drift historical S3 data as demo fallback** |
| Q3 | Spotify-Wrapped-style multi-stat card: 1 headline + 3 supporting stats |
| Q4 | Both W and REKT cards, auto-detected from data |
| Q5 | Server-rendered PNG + `og:image` meta + tweet-intent share |
| Q6 | Stateless MVP: no login, no DB — the URL is the state |

## 7. Risk register

| Risk | Impact | Mitigation |
|---|---|---|
| Live venue data unreadable/blocked during build (Drift died in 2026; corporate DNS filtering on dev machine) | High | Spike FIRST (day 1) to verify data path before building UI; Drift-history S3 fallback guarantees demo |
| Few wallets have clean perp history on surviving venues | Medium | Seed demo with real whale wallets extracted on-chain during spike |
| Judge asks "is this a perps/prediction-market product?" | Medium | Frame as consumer trading infrastructure: analytics + social layer for perps; on-chain verifiability is the moat |
| Traction-based pm-AMM bounty | Low | Not targeted; main track only |

## 8. Success metrics (for judges)

- Working end-to-end demo: paste real whale wallet → card → tweet-intent, live on stage/video
- Card images render correctly embedded in an actual posted tweet (screenshot in submission)
- At least 3 real wallets demoed, all traceable to on-chain data (Solscan links)
- Clear statement in submission of what was built during the hackathon (everything — greenfield)

## 9. Timeline (6 days)

| Day | Deliverable |
|---|---|
| Dec 2 (today) | PRD/TRD locked; **data spike** — verify venue reads end-to-end |
| Dec 3 | Venue adapter + stats engine (real data flowing) |
| Dec 4 | Card PNG renderer + card page + share meta |
| Dec 5 | Landing/generator UX, W/REKT variants, polish |
| Dec 6 | Real-wallet seeding, tweet verification, edge cases |
| Dec 7 | Demo video, README, submission buffer |
| Dec 8 | Submit before 4pm ET |
