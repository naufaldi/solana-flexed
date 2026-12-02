import { NodeHttpServer, NodeRuntime } from "@effect/platform-node"
import { Layer } from "effect"
import { HttpRouter } from "effect/http"
import { createServer } from "node:http"
import { RoutesLayer } from "./routes.ts"
import { SolanaRpc } from "./solanaRpc.ts"
import { JupiterPerpsAdapter } from "./venues/jupiterPerps.ts"

const PORT = Number(process.env.PORT ?? 3100)

const ServerLayer = HttpRouter.serve(RoutesLayer).pipe(
  Layer.provide(JupiterPerpsAdapter),
  Layer.provide(SolanaRpc.layer),
  Layer.provide(NodeHttpServer.layer(createServer, { port: PORT })),
)

Layer.launch(ServerLayer).pipe(NodeRuntime.runMain)
