import { Button } from "@ui-sdk/react/button"
import { Input } from "@ui-sdk/react/input"
import { useState } from "react"
import { useNavigate } from "react-router"

const WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function WalletInput({ compact = false }: { compact?: boolean }) {
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const submit = () => {
    const trimmed = value.trim()
    if (!WALLET_RE.test(trimmed)) {
      setError("not a valid solana address")
      return
    }
    navigate(`/card/${trimmed}`)
  }

  return (
    <form
      className={compact ? "w-full max-w-xl" : "w-full max-w-2xl"}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex gap-2">
        <Input
          value={value}
          onValueChange={(v) => {
            setValue(v)
            setError(null)
          }}
          placeholder="paste any solana wallet…"
          aria-label="Solana wallet address"
          aria-invalid={error !== null}
          className="flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-4 py-3 font-mono text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        />
        <Button
          type="submit"
          className="rounded-md bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          flex it
        </Button>
      </div>
      {error !== null && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </form>
  )
}
