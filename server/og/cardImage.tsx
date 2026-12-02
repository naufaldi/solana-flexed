import { Resvg } from "@resvg/resvg-js"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import satori from "satori"
import type { CardStats } from "../../shared/types.ts"

// Fonts: self-hosted Inter woff (satori doesn't support woff2), loaded once.
const require = createRequire(import.meta.url)
type FontWeight = 400 | 700 | 800
let fontsPromise: Promise<Array<{ name: string; data: ArrayBuffer; weight: FontWeight; style: "normal" }>> | null = null

function loadFonts() {
  fontsPromise ??= (async () => {
    const base = require.resolve("@fontsource/inter/package.json").replace(/package\.json$/, "files/")
    const load = async (file: string, weight: FontWeight) => ({
      name: "Inter",
      data: (await readFile(base + file)).buffer as ArrayBuffer,
      weight,
      style: "normal" as const,
    })
    return Promise.all([
      load("inter-latin-400-normal.woff", 400),
      load("inter-latin-700-normal.woff", 700),
      load("inter-latin-800-normal.woff", 800),
    ])
  })()
  return fontsPromise
}

const fmtUsd = (n: number) =>
  `${n < 0 ? "-" : "+"}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`

const fmtPct = (n: number) => `${n < 0 ? "-" : "+"}${Math.abs(n).toFixed(1)}%`

// NOTE (satori quirks, verified 2026-12-02): "." and "…" glyphs measure ~zero
// width and clip their box; bottom/right-anchored absolute elements don't
// render. Layout below is plain flow + one footer pinned by computed top.
// No dot/ellipsis characters anywhere in rendered text.
const shortWallet = (w: string) => w.slice(0, 8)

export async function renderCardPng(stats: CardStats, wallet: string): Promise<Uint8Array> {
  const fonts = await loadFonts()
  const rekt = stats.flavor === "REKT"
  const accent = rekt ? "#f87171" : "#4ade80"
  const accentDim = rekt ? "#7f1d1d" : "#14532d"
  const flavorLabel = rekt ? "REKT" : "W"
  const openValue = stats.openPositions > 0
    ? `${stats.openPositions} x $${Math.abs(stats.openSizeUsd).toLocaleString("en-US", { maximumFractionDigits: 0 })}`
    : "none"

  const stat = (label: string, value: string) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ color: "#5c6773", fontSize: 20, letterSpacing: 2, textTransform: "uppercase" }}>{label}</div>
      <div style={{ color: "#e6edf3", fontSize: 28, fontWeight: 700 }}>{value}</div>
    </div>
  )

  const svg = await satori(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 1200,
        height: 630,
        backgroundColor: "#0a0e14",
        padding: 56,
        fontFamily: "Inter",
        border: `2px solid ${accentDim}`,
        position: "relative",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexShrink: 0 }}>
        <div
          style={{
            backgroundColor: accentDim,
            color: accent,
            fontSize: 22,
            fontWeight: 800,
            padding: "6px 18px",
            borderRadius: 6,
            letterSpacing: 3,
          }}
        >
          {flavorLabel}
        </div>
        <div style={{ color: "#5c6773", fontSize: 22 }}>jupiter perps / solana / {shortWallet(wallet)}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: 44, flexShrink: 0 }}>
        <div style={{ color: accent, fontSize: 110, fontWeight: 800, lineHeight: 1 }}>
          {fmtPct(stats.headline.valuePct)}
        </div>
        <div style={{ color: "#e6edf3", fontSize: 34, fontWeight: 700, marginTop: 14 }}>
          {fmtUsd(stats.headline.valueUsd)} {stats.headline.label}
        </div>
      </div>

      <div style={{ display: "flex", gap: 56, marginTop: 44, flexShrink: 0 }}>
        {stat("win rate", `${(stats.winRate * 100).toFixed(0)}%`)}
        {stat("best lane", `${stats.bestLane.market} ${stats.bestLane.side} ${fmtUsd(stats.bestLane.pnlUsd)}`)}
        {stat("top market", stats.favoriteMarket)}
        {stat("open now", openValue)}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          position: "absolute",
          top: 544,
          left: 56,
        }}
      >
        <div style={{ color: accent, fontSize: 26, fontWeight: 800, letterSpacing: 2 }}>flexed</div>
        <div style={{ color: "#3d4754", fontSize: 18 }}>
          on-chain verified / {new Date(stats.dataAsOf).toISOString().slice(0, 10)}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630, fonts },
  )

  const resvg = new Resvg(svg)
  return new Uint8Array(resvg.render().asPng())
}
