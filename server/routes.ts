import { Effect, Schema } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { readFile } from "node:fs/promises"
import { join, normalize } from "node:path"
import { computeCardStats } from "../shared/stats.ts"
import type { CardStats } from "../shared/types.ts"
import { isSolanaAddress } from "./base58.ts"
import { renderCardPng } from "./og/cardImage.tsx"
import { VenueAdapter } from "./venues/jupiterPerps.ts"

const DIST = join(process.cwd(), "dist")

// In-memory card cache, 5 min TTL (TRD §7 — staleness accepted and displayed).
interface CacheEntry {
  stats: CardStats | null
  lanesJson: unknown
  at: number
}
const cardCache = new Map<string, CacheEntry>()
const CACHE_TTL_MS = 5 * 60 * 1000

class InvalidAddress extends Schema.TaggedError<InvalidAddress>()("InvalidAddress", {}) {}

const getCardData = Effect.fn("routes.getCardData")(function* (address: string) {
  if (!isSolanaAddress(address)) return yield* new InvalidAddress()

  const cached = cardCache.get(address)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached

  const adapter = yield* VenueAdapter
  const activity = yield* adapter.getWalletActivity(address)
  const stats = computeCardStats(activity)
  const entry: CacheEntry = { stats, lanesJson: activity.lanes, at: Date.now() }
  cardCache.set(address, entry)
  return entry
})

const json = (body: unknown, status = 200) =>
  HttpServerResponse.text(JSON.stringify(body), {
    status,
    contentType: "application/json",
    headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=86400" },
  })

const ogMetaFor = (address: string, stats: CardStats | null): string => {
  const title = stats
    ? `${stats.flavor === "REKT" ? "REKT" : "W"} ${stats.headline.valuePct.toFixed(1)}% on Solana perps — flexed`
    : "flexed — on-chain perp PnL cards"
  const image = `/api/og/${address}.png`
  return [
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join("\n    ")
}

/** Serve dist/index.html with per-wallet OG meta injected (TRD §4.4). */
const serveCardHtml = Effect.fn("routes.serveCardHtml")(function* (address: string) {
  const html = yield* Effect.tryPromise({
    try: () => readFile(join(DIST, "index.html"), "utf8"),
    catch: () => new Error("dist not built"),
  }).pipe(Effect.catch(() => Effect.succeed(null)))

  if (html === null) {
    return HttpServerResponse.text("frontend not built — run npm run build", { status: 501 })
  }

  let meta = `<meta name="flexed" content="invalid-wallet" />`
  if (isSolanaAddress(address)) {
    const data = yield* getCardData(address).pipe(Effect.catch(() => Effect.succeed(null)))
    meta = ogMetaFor(address, data?.stats ?? null)
  }
  return HttpServerResponse.text(html.replace("</head>", `    ${meta}\n  </head>`), {
    contentType: "text/html; charset=utf-8",
  })
})

/** Minimal static file serving for the built SPA + client-route fallback. */
const serveStatic = Effect.fn("routes.serveStatic")(function* (path: string) {
  const safe = normalize(path).replace(/^(\.\.[/\\])+/, "")
  const file = safe === "/" ? "index.html" : safe.replace(/^\//, "")
  const body = yield* Effect.tryPromise({
    try: () => readFile(join(DIST, file)),
    catch: () => new Error("not found"),
  }).pipe(Effect.catch(() => Effect.succeed(null)))

  if (body !== null) {
    const contentType = file.endsWith(".css")
      ? "text/css"
      : file.endsWith(".js")
        ? "application/javascript"
        : file.endsWith(".svg")
          ? "image/svg+xml"
          : file.endsWith(".html")
            ? "text/html; charset=utf-8"
            : "application/octet-stream"
    return HttpServerResponse.uint8Array(
      new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
      { contentType },
    )
  }

  // SPA fallback: client-side routes render index.html
  const html = yield* Effect.tryPromise({
    try: () => readFile(join(DIST, "index.html"), "utf8"),
    catch: () => new Error("dist not built"),
  }).pipe(Effect.catch(() => Effect.succeed(null)))
  return html === null
    ? HttpServerResponse.text("not found", { status: 404 })
    : HttpServerResponse.text(html, { contentType: "text/html; charset=utf-8" })
})

export const RoutesLayer = HttpRouter.use((router) =>
  Effect.gen(function*() {
    yield* router.add(
      "GET",
      "/api/card-data/:address",
      Effect.gen(function*() {
        const { address } = yield* HttpRouter.params
        if (!address) return json({ error: "missing address" }, 400)
        return yield* getCardData(address).pipe(
          Effect.map((d) => json({ stats: d.stats, lanes: d.lanesJson })),
          Effect.catchTags({
            InvalidAddress: () => Effect.succeed(json({ error: "invalid solana address" }, 400)),
            VenueError: (e) =>
              Effect.succeed(
                json({ error: e.message, reason: e.reason }, e.reason === "RateLimited" ? 429 : 502),
              ),
          }),
        )
      }),
    )

    yield* router.add(
      "GET",
      "/api/og/:address.png",
      Effect.gen(function*() {
        const { address } = yield* HttpRouter.params
        if (!address || !isSolanaAddress(address)) {
          return HttpServerResponse.text("invalid address", { status: 400 })
        }
        return yield* getCardData(address).pipe(
          Effect.flatMap((d) => {
            const stats = d.stats
            if (stats === null) {
              return Effect.succeed(
                HttpServerResponse.text("no perp history for this wallet", { status: 404 }),
              )
            }
            return Effect.tryPromise({
              try: () => renderCardPng(stats, address),
              catch: (e) => new Error(`render: ${String(e)}`),
            }).pipe(
              Effect.map((png) =>
                HttpServerResponse.uint8Array(png, {
                  contentType: "image/png",
                  headers: { "Cache-Control": "s-maxage=3600" },
                }),
              ),
              Effect.catch(() =>
                Effect.succeed(HttpServerResponse.text("render failed", { status: 500 })),
              ),
            )
          }),
          Effect.catchTags({
            InvalidAddress: () => Effect.succeed(HttpServerResponse.text("invalid address", { status: 400 })),
            VenueError: () => Effect.succeed(HttpServerResponse.text("venue unavailable", { status: 502 })),
          }),
        )
      }),
    )

    yield* router.add(
      "GET",
      "/card/:address",
      Effect.gen(function*() {
        const { address } = yield* HttpRouter.params
        return yield* serveCardHtml(address ?? "").pipe(
          Effect.catch(() => Effect.succeed(HttpServerResponse.text("error", { status: 500 }))),
        )
      }),
    )

    yield* router.add("GET", "/*", (request) =>
      serveStatic(new URL(request.url, "http://localhost").pathname).pipe(
        Effect.catch(() => Effect.succeed(HttpServerResponse.text("not found", { status: 404 }))),
      ),
    )
  }),
)
