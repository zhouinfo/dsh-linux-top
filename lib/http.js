/**
 * HTTP wire for the monitor snapshot.
 *
 * The route carries Host facts, so it requires a live owner Peer: the web
 * server admits the request first, and this handler re-checks the principal so
 * a composition that relaxes route auth still cannot read system counters.
 * Handlers own the full response lifecycle; nothing here holds the socket open.
 */

/** Exact snapshot route served by the composition's `webServer`. */
export const SNAPSHOT_PATH = '/dsh-linux-top/snapshot'

/**
 * Write one JSON response with the headers this API always carries.
 * @param {import('node:http').ServerResponse} res - response owner.
 * @param {number} status - HTTP status code.
 * @param {unknown} payload - JSON-serializable body.
 * @returns {void}
 */
export function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

/**
 * Write one JSON error body.
 * @param {import('node:http').ServerResponse} res - response owner.
 * @param {number} status - HTTP status code.
 * @param {string} code - stable machine-readable code.
 * @param {string} message - human-readable detail.
 * @returns {void}
 */
export function sendError(res, status, code, message) {
  sendJson(res, status, { error: { code, message } })
}

/**
 * Read the requested process-row ceiling, clamped to the collector's contract.
 * @param {URL} url - request URL.
 * @returns {number} rows to return.
 */
export function readLimit(url) {
  const raw = url.searchParams.get('limit')
  const parsed = raw === null ? Number.NaN : Number(raw)
  if (!Number.isFinite(parsed) || parsed < 1) return 60
  return Math.min(200, Math.trunc(parsed))
}

/**
 * Build the route handler for one monitor owner.
 * @param {{ snapshot: (options: { limit: number, force: boolean }) => Promise<object> }} monitor - sampling owner.
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, peer?: object) => Promise<void>} handler.
 */
export function createSnapshotHandler(monitor) {
  return async function snapshotHandler(req, res, peer) {
    if (peer?.principal?.kind !== 'owner') {
      sendError(res, 403, 'forbidden', 'owner access required')
      return
    }
    if (req.method !== 'GET') {
      res.statusCode = 405
      res.setHeader('allow', 'GET')
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: { code: 'method-not-allowed', message: 'GET only' } }))
      return
    }
    const url = new URL(String(req.url ?? SNAPSHOT_PATH), 'http://localhost')
    const force = url.searchParams.get('force') === '1'
    try {
      const snapshot = await monitor.snapshot({ limit: readLimit(url), force })
      sendJson(res, 200, snapshot)
    } catch (error) {
      // The response contract stays stable for the browser; the cause goes to
      // the Host log rather than the wire.
      console.error('[dsh-linux-top] snapshot failed:', error)
      sendError(res, 500, 'internal', 'snapshot failed')
    }
  }
}
