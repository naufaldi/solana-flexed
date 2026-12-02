import { Button } from "@ui-sdk/react/button"
import { useEffect, useState } from "react"
import { useParams } from "react-router"
import type { CardStats, PositionLane } from "../../shared/types.ts"
import { WalletInput } from "../components/WalletInput.tsx"

interface CardDataResponse {
  stats: CardStats | null
  lanes?: PositionLane[]
  error?: string
}

const fmtUsd = (n: number) =>
  `${n < 0 ? "-" : "+"}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`

export function CardPage() {
  const { address } = useParams<{ address: string }>()
  const [data, setData] = useState<CardDataResponse | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  useEffect(() => {
    if (!address) return
    setData(null)
    setFailed(null)
    fetch(`/api/card-data/${address}`)
      .then(async (r) => {
        const body = (await r.json()) as CardDataResponse
        if (!r.ok) setFailed(body.error ?? `request failed (${r.status})`)
        else setData(body)
      })
      .catch((e) => setFailed(String(e)))
  }, [address])

  if (!address) return null

  const shareUrl = `${window.location.origin}/card/${address}`
  const tweetText = data?.stats
    ? `${data.stats.flavor === "REKT" ? "down bad" : "up only"}: ${data.stats.headline.valuePct.toFixed(1)}% all-time on solana perps. on-chain verified, no photoshop.`
    : "my on-chain perp card"

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center gap-8 px-6 py-10">
      <WalletInput compact />

      {failed !== null && (
        <p className="rounded-md border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {failed}
        </p>
      )}

      {failed === null && data === null && (
        <p className="text-sm text-zinc-500">reading chain data…</p>
      )}

      {data !== null && data.stats === null && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-xl font-semibold text-zinc-200">this wallet never traded perps</p>
          <p className="max-w-md text-sm text-zinc-500">
            no jupiter perps positions found — closed or open. try another wallet, or a venue we
            don't index yet.
          </p>
        </div>
      )}

      {data?.stats != null && (
        <>
          <img
            src={`/api/og/${address}.png`}
            alt={`perp PnL card for ${address}`}
            width={1200}
            height={630}
            className="w-full rounded-lg border border-zinc-800"
          />

          <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="win rate" value={`${(data.stats.winRate * 100).toFixed(0)}%`} />
            <Stat
              label="best lane"
              value={`${data.stats.bestLane.market} ${data.stats.bestLane.side}`}
            />
            <Stat label="top market" value={data.stats.favoriteMarket} />
            <Stat
              label="realized"
              value={fmtUsd(data.stats.realizedPnlUsd)}
              tone={data.stats.realizedPnlUsd < 0 ? "down" : "up"}
            />
          </div>

          <Button
            onClick={() =>
              window.open(
                `https://x.com/intent/post?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(shareUrl)}`,
                "_blank",
                "noopener",
              )
            }
            className="rounded-md bg-zinc-100 px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-white"
          >
            share on X
          </Button>

          {data.lanes != null && data.lanes.length > 0 && (
            <details className="w-full text-sm text-zinc-500">
              <summary className="cursor-pointer hover:text-zinc-300">
                on-chain proof ({data.lanes.length} position lanes)
              </summary>
              <ul className="mt-2 flex flex-col gap-1 font-mono text-xs">
                {data.lanes.map((l) => (
                  <li key={l.positionAddress}>
                    <a
                      href={`https://solscan.io/account/${l.positionAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-emerald-300"
                    >
                      {l.positionAddress}
                    </a>
                    <span className="text-zinc-600">
                      {" "}· {l.market} {l.side} · {fmtUsd(l.realizedPnlUsd)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <p className="text-xs text-zinc-600">
            data as of {new Date(data.stats.dataAsOf).toLocaleString()} · jupiter perps · all-time
            realized
          </p>
        </>
      )}
    </main>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  const color = tone === "up" ? "text-emerald-400" : tone === "down" ? "text-red-400" : "text-zinc-100"
  return (
    <div className="rounded-md border border-zinc-800 px-4 py-3">
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className={`mt-1 text-lg font-bold ${color}`}>{value}</p>
    </div>
  )
}
