import { describe, expect, it } from "vitest"
import { computeCardStats } from "./stats.ts"
import type { PositionLane, WalletActivity } from "./types.ts"

const lane = (over: Partial<PositionLane>): PositionLane => ({
  market: "SOL",
  side: "long",
  sizeUsd: 0,
  collateralUsd: 100,
  realizedPnlUsd: 0,
  openTime: null,
  updateTime: null,
  positionAddress: "pos",
  ...over,
})

const activity = (lanes: PositionLane[]): WalletActivity => ({
  wallet: "w",
  venue: "jupiter-perps",
  lanes,
  fetchedAt: 1_700_000_000_000,
})

describe("computeCardStats", () => {
  it("returns null for empty history", () => {
    expect(computeCardStats(activity([]))).toBeNull()
    expect(computeCardStats(activity([lane({ collateralUsd: 0 })]))).toBeNull()
  })

  it("flavors W when total realized >= 0", () => {
    const stats = computeCardStats(
      activity([lane({ realizedPnlUsd: 500 }), lane({ realizedPnlUsd: -100, market: "wETH" })]),
    )
    expect(stats?.flavor).toBe("W")
    expect(stats?.realizedPnlUsd).toBe(400)
  })

  it("flavors REKT when total realized < 0", () => {
    const stats = computeCardStats(activity([lane({ realizedPnlUsd: -42 })]))
    expect(stats?.flavor).toBe("REKT")
  })

  it("computes win rate over settled lanes only", () => {
    const stats = computeCardStats(
      activity([
        lane({ realizedPnlUsd: 10 }),
        lane({ realizedPnlUsd: -5 }),
        lane({ realizedPnlUsd: 1 }),
        lane({ sizeUsd: 1000 }), // open lane, no realized -> excluded
      ]),
    )
    expect(stats?.winRate).toBeCloseTo(2 / 3)
    expect(stats?.openPositions).toBe(1)
    expect(stats?.openSizeUsd).toBe(1000)
  })

  it("picks the best lane by realized pnl and favorite market by frequency", () => {
    const stats = computeCardStats(
      activity([
        lane({ realizedPnlUsd: 900, market: "SOL" }),
        lane({ realizedPnlUsd: -200, market: "wBTC", side: "short" }),
        lane({ realizedPnlUsd: 50, market: "wBTC", side: "short" }),
      ]),
    )
    expect(stats?.bestLane.market).toBe("SOL")
    expect(stats?.bestLane.pnlUsd).toBe(900)
    expect(stats?.favoriteMarket).toBe("wBTC")
  })

  it("computes headline pct against collateral basis", () => {
    const stats = computeCardStats(
      activity([lane({ realizedPnlUsd: 50, collateralUsd: 200 })]),
    )
    expect(stats?.headline.valuePct).toBeCloseTo(25)
  })
})
