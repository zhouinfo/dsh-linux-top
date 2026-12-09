/**
 * Wire-level tests for the snapshot route handler.
 *
 * These call the handler directly with a synthetic request and response, so
 * they cover the owner gate, method gate, headers and argument handling without
 * starting an HTTP server.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMonitor } from '../lib/collector.js'
import { createSnapshotHandler, readLimit, SNAPSHOT_PATH } from '../lib/http.js'

/**
 * Minimal ServerResponse stand-in capturing status, headers and body.
 * @returns {object} response double.
 */
function createResponse() {
  const headers = {}
  let body = ''
  return {
    statusCode: 0,
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value
    },
    end(chunk) {
      if (chunk !== undefined) body += String(chunk)
    },
    get body() {
      return body
    },
    get headers() {
      return headers
    },
  }
}

const OWNER = { principal: { kind: 'owner' } }
const OTHER = { principal: { kind: 'guest' } }

test('readLimit clamps the requested row ceiling', () => {
  const read = value => readLimit(new URL(`http://localhost${SNAPSHOT_PATH}${value}`))
  assert.equal(read(''), 60)
  assert.equal(read('?limit=abc'), 60)
  assert.equal(read('?limit=-5'), 60)
  assert.equal(read('?limit=12'), 12)
  assert.equal(read('?limit=9999'), 200)
})

test('an owner GET returns the snapshot with no-store JSON headers', async () => {
  const handler = createSnapshotHandler(createMonitor({ minIntervalMs: 0 }))
  const res = createResponse()
  await handler({ method: 'GET', url: `${SNAPSHOT_PATH}?limit=3&force=1` }, res, OWNER)
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['content-type'], 'application/json; charset=utf-8')
  assert.equal(res.headers['cache-control'], 'no-store')
  const body = JSON.parse(res.body)
  assert.equal(body.version, 1)
  assert.equal(body.supported, true)
  assert.ok(body.host.hostname.length > 0)
  assert.equal(body.processes.limit, 3)
  assert.ok(body.processes.list.length >= 1)
})

test('a non-owner peer is refused', async () => {
  const handler = createSnapshotHandler(createMonitor({ minIntervalMs: 0 }))
  const res = createResponse()
  await handler({ method: 'GET', url: SNAPSHOT_PATH }, res, OTHER)
  assert.equal(res.statusCode, 403)
  assert.equal(JSON.parse(res.body).error.code, 'forbidden')
})

test('a request with no admitted peer is refused', async () => {
  const handler = createSnapshotHandler(createMonitor({ minIntervalMs: 0 }))
  const res = createResponse()
  await handler({ method: 'GET', url: SNAPSHOT_PATH }, res, undefined)
  assert.equal(res.statusCode, 403)
})

test('a non-GET request is refused with Allow: GET', async () => {
  const handler = createSnapshotHandler(createMonitor({ minIntervalMs: 0 }))
  const res = createResponse()
  await handler({ method: 'POST', url: SNAPSHOT_PATH }, res, OWNER)
  assert.equal(res.statusCode, 405)
  assert.equal(res.headers.allow, 'GET')
  assert.equal(JSON.parse(res.body).error.code, 'method-not-allowed')
})
