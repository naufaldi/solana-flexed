// Standalone renderer smoke test — synthetic W + REKT cards.
import { writeFile } from "node:fs/promises"
import type { CardStats } from "../../shared/types.ts"
import { renderCardPng } from "./cardImage.tsx"

const base: CardStats = {
  flavor: "W",
  headline: { label: "all-time realized PnL", valuePct: 342.7, valueUsd: 128400 },
  winRate: 0.62,
  bestLane: { market: "SOL", side: "long", pnlUsd: 88200 },
  favoriteMarket: "SOL",
  openPositions: 2,
  openSizeUsd: 45300,
  realizedPnlUsd: 128400,
  dataAsOf: Date.now(),
}

const wPng = await renderCardPng(base, "JsdXEHXZ9uzfpbV7ppvFh2w2PAx9niYgrmbgMRrbmg7")
await writeFile("/tmp/card-w.png", wPng)

const rektPng = await renderCardPng(
  {
    ...base,
    flavor: "REKT",
    headline: { label: "all-time realized PnL", valuePct: -87.3, valueUsd: -54210 },
    winRate: 0.31,
    bestLane: { market: "wBTC", side: "short", pnlUsd: 3200 },
    realizedPnlUsd: -54210,
    openPositions: 0,
    openSizeUsd: 0,
  },
  "GW7pGee93PKqV71St4jSVXigeLgRBcJdFrqTDL53xrYt",
)
await writeFile("/tmp/card-rekt.png", rektPng)

console.log("rendered /tmp/card-w.png and /tmp/card-rekt.png")
