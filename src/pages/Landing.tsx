import { Link } from "react-router"
import { WalletInput } from "../components/WalletInput.tsx"

// Seed wallets with real on-chain Jupiter perps positions (spike 2026-12-02).
// Replaced by curated whales during demo prep.
const EXAMPLE_WALLETS = [
  "JsdXEHXZ9uzfpbV7ppvFh2w2PAx9niYgrmbgMRrbmg7",
  "GW7pGee93PKqV71St4jSVXigeLgRBcJdFrqTDL53xrYt",
  "DyMixSVX6PRBzdn8tprPx9ySKASFBG3QGKfhs8rqYf8X",
]

const short = (w: string) => `${w.slice(0, 4)}…${w.slice(-4)}`

export function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-10 px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-emerald-400">flexed</p>
        <h1 className="text-5xl font-extrabold tracking-tight text-zinc-50">
          your perp PnL, on-chain verified
        </h1>
        <p className="max-w-xl text-lg text-zinc-400">
          paste any solana wallet — get a shareable card of its real perpetuals performance.
          wins, losses, no screenshots, no photoshop. just chain data.
        </p>
      </div>

      <WalletInput />

      <div className="flex flex-col items-center gap-3">
        <p className="text-xs uppercase tracking-widest text-zinc-500">try a real wallet</p>
        <div className="flex flex-wrap justify-center gap-2">
          {EXAMPLE_WALLETS.map((w) => (
            <Link
              key={w}
              to={`/card/${w}`}
              className="rounded-md border border-zinc-700 px-3 py-1.5 font-mono text-xs text-zinc-300 hover:border-emerald-500 hover:text-emerald-300"
            >
              {short(w)}
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}
