import { Context, Effect, Layer, Schedule, Schema } from "effect"

export class RpcError extends Schema.TaggedError<RpcError>()("RpcError", {
  message: Schema.String,
}) {}

interface RpcAccount {
  pubkey: string
  data: Uint8Array
}

/**
 * Thin JSON-RPC service over fetch. Retry + timeout policy lives here as
 * Effect combinators, not hand-rolled loops (TRD §4.2).
 */
export class SolanaRpc extends Context.Service<SolanaRpc, {
  readonly getProgramAccounts: (
    programId: string,
    filters: ReadonlyArray<{ memcmp: { offset: number; bytes: string } }>,
    dataSlice?: { offset: number; length: number },
  ) => Effect.Effect<RpcAccount[], RpcError>
}>()("flexed/SolanaRpc") {
  static readonly layer = Layer.effect(
    SolanaRpc,
    Effect.gen(function*() {
      const rpcUrl = yield* Effect.orDie(
        Effect.sync(() => process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com"),
      )

      const call = Effect.fnUntraced(function* (
        method: string,
        params: unknown,
      ): Effect.fn.Return<unknown, RpcError> {
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(rpcUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
            }).then((r) => r.json() as Promise<{ result?: unknown; error?: { message: string } }>),
          catch: (e) => new RpcError({ message: `rpc transport: ${String(e)}` }),
        })
        if (response.error) {
          return yield* new RpcError({ message: `rpc ${method}: ${response.error.message}` })
        }
        return response.result
      })

      const getProgramAccounts = Effect.fn("SolanaRpc.getProgramAccounts")(function* (
        programId: string,
        filters: ReadonlyArray<{ memcmp: { offset: number; bytes: string } }>,
        dataSlice?: { offset: number; length: number },
      ) {
        const result = yield* call("getProgramAccounts", [
          programId,
          {
            encoding: "base64",
            filters,
            ...(dataSlice ? { dataSlice } : {}),
          },
        ])
        const raw = result as Array<{ pubkey: string; account: { data: [string, string] } }> | undefined
        return (raw ?? []).map((a) => ({
          pubkey: a.pubkey,
          data: new Uint8Array(Buffer.from(a.account.data[0], "base64")),
        }))
      })

      const withPolicy = <A>(eff: Effect.Effect<A, RpcError>): Effect.Effect<A, RpcError> =>
        eff.pipe(
          Effect.timeout("30 seconds"),
          Effect.retry(Schedule.min([Schedule.exponential("500 millis"), Schedule.recurs(3)])),
          Effect.catch((e: unknown) =>
            typeof e === "object" && e !== null && "_tag" in e && e._tag === "RpcError"
              ? Effect.fail(e as RpcError)
              : Effect.fail(new RpcError({ message: `rpc policy: ${String(e)}` })),
          ),
        )

      return SolanaRpc.of({
        getProgramAccounts: (programId, filters, dataSlice) =>
          withPolicy(getProgramAccounts(programId, filters, dataSlice)),
      })
    }),
  )
}
