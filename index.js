/**
 * Host half of the dsh-linux-top bundle.
 *
 * It owns one read-only sampler over `/proc` and `/sys` and serves one
 * authenticated JSON route for the browser halves. The browser never reads the
 * host directly: it polls this route, and the route refuses every request that
 * is not backed by a live owner Peer.
 *
 * @module @local/dsh-linux-top
 */

import { createMonitor } from './lib/collector.js'
import { createSnapshotHandler, SNAPSHOT_PATH } from './lib/http.js'

/** Cordis function-plugin name. */
export const name = 'dsh-linux-top'

/** The HTTP carrier that holds the snapshot route. */
export const inject = ['webServer']

/**
 * Register the snapshot route for the lifetime of the plugin fiber.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 * @returns {void}
 */
export function apply(ctx) {
  const monitor = createMonitor()
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: SNAPSHOT_PATH,
    auth: 'required',
    handler: createSnapshotHandler(monitor),
  }), `dsh-linux-top: GET ${SNAPSHOT_PATH}`)
}
