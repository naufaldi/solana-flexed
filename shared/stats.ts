import type { CardStats, PositionLane, WalletActivity } from "./types.ts"

/**
 * Pure stats engine (TRD §4.3). No I/O, no Effect — unit-testable in isolation.
 * Returns null when the wallet has no usable history -> drives the empty state.
 */
export function computeCardStats(activity: WalletActivity): CardStats | null {
  const active = activity.lanes.filter(
    (l) => l.sizeUsd > 0 || l.collateralUsd > 0 || l.realizedPnlUsd !== 0,
  )
  if (active.length === 0) return null

  const realizedPnlUsd = sum(active, (l) => l.realizedPnlUsd)
  const collateralBasis = sum(active, (l) => l.collateralUsd)
  const settled = active.filter((l) => l.realizedPnlUsd !== 0)
  const wins = settled.filter((l) => l.realizedPnlUsd > 0)

  const bestLane = settled.length
    ? settled.reduce((a, b) => (b.realizedPnlUsd > a.realizedPnlUsd ? b : a))
    : active.reduce((a, b) => (b.sizeUsd > a.sizeUsd ? b : a))

  const valuePct = collateralBasis > 0 ? (realizedPnlUsd / collateralBasis) * 100 : 0

  return {
    flavor: realizedPnlUsd < 0 ? "REKT" : "W",
    headline: {
      label: "all-time realized PnL",
      valuePct,
      valueUsd: realizedPnlUsd,
    },
    winRate: settled.length > 0 ? wins.length / settled.length : 0,
    bestLane: {
      market: bestLane.market,
      side: bestLane.side,
      pnlUsd: bestLane.realizedPnlUsd,
    },
    favoriteMarket: mode(active.map((l) => l.market)),
    openPositions: active.filter((l) => l.sizeUsd > 0).length,
    openSizeUsd: sum(active, (l) => l.sizeUsd),
    realizedPnlUsd,
    dataAsOf: activity.fetchedAt,
  }
}

function sum(xs: PositionLane[], f: (l: PositionLane) => number): number {
  return xs.reduce((acc, x) => acc + f(x), 0)
}

function mode(xs: string[]): string {
  const counts = new Map<string, number>()
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1)
  let best = xs[0] ?? "?"
  let bestCount = 0
  for (const [x, n] of counts) if (n > bestCount) { best = x; bestCount = n }
  return best
}
