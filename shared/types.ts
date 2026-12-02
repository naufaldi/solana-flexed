// Normalized domain types shared between server and frontend.
// Venue-specific chaos never leaks past the adapter boundary (TRD §4.1).
//
// MVP reality note: Jupiter perps exposes per-position-account aggregates on
// chain (cumulative realized PnL per lane), not individual trades. One
// PositionLane = one position account = one market/collateral lane.

export type Side = "long" | "short"

export interface PositionLane {
  /** Traded asset symbol, e.g. "SOL" */
  market: string
  side: Side
  /** Current open size in USD (0 = fully closed) */
  sizeUsd: number
  collateralUsd: number
  /** Cumulative realized PnL for this lane, USD */
  realizedPnlUsd: number
  openTime: number | null
  updateTime: number | null
  /** On-chain position account address — proof link target */
  positionAddress: string
}

export interface WalletActivity {
  wallet: string
  venue: string
  lanes: PositionLane[]
  fetchedAt: number
}

export interface CardStats {
  flavor: "W" | "REKT"
  headline: { label: string; valuePct: number; valueUsd: number }
  winRate: number
  bestLane: { market: string; side: Side; pnlUsd: number }
  favoriteMarket: string
  openPositions: number
  openSizeUsd: number
  realizedPnlUsd: number
  dataAsOf: number
}
