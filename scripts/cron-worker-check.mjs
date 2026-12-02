// Cron Worker check: the Cloudflare cron calls the same daily-report endpoint as the GitHub
// workflow, with the same bearer secret; 5xx/network are retried, 401 is not; crons in
// wrangler.toml and SCHEDULE agree; the GitHub workflow still targets the same URL.
// Run: node scripts/cron-worker-check.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import worker, { SCHEDULE, BASE, pathsFor, callEndpoint, runSchedule } from '../cron-worker/worker.mjs'

let passed = 0
const t = async (name, fn) => { await fn(); passed++; console.log('ok -', name) }
const quiet = () => { console.log = () => {}; console.warn = () => {}; console.error = () => {} }
const log = console.log, warn = console.warn, err = console.error
const loud = () => { console.log = log; console.warn = warn; console.error = err }

function mock(steps) {
  const calls = []
  const impl = async (url, init) => {
    calls.push({ url, init })
    const s = steps[Math.min(calls.length - 1, steps.length - 1)]
    if (s === 'network') throw new TypeError('fetch failed')
    return new Response(JSON.stringify({ ok: s < 300 }), { status: s })
  }
  return { calls, impl }
}
const env = { CRON_SECRET: 's3cret' }
const sleep = async () => {}

await t('wrangler.toml crons == SCHEDULE keys', () => {
  const toml = readFileSync(new URL('../cron-worker/wrangler.toml', import.meta.url), 'utf8')
  const crons = JSON.parse(toml.match(/^crons\s*=\s*(\[.*\])/m)[1])
  assert.deepEqual(crons.sort(), Object.keys(SCHEDULE).sort())
})

await t('daily cron -> same endpoint the GitHub workflow calls', () => {
  const wf = readFileSync(new URL('../.github/workflows/daily-report.yml', import.meta.url), 'utf8')
  assert.deepEqual(pathsFor('23 10 * * *'), ['/api/cron/daily-report'])
  assert.ok(wf.includes(BASE + '/api/cron/daily-report'))
  assert.ok(wf.includes("cron: '23 10 * * *'"), 'same time as the workflow')
  assert.deepEqual(pathsFor('0 6 1 * *'), [])
})

await t('POST with Bearer CRON_SECRET, one call on 200', async () => {
  const m = mock([200]); quiet()
  const r = await callEndpoint('/api/cron/daily-report', env, { fetchImpl: m.impl, sleep }); loud()
  assert.equal(r.ok, true); assert.equal(m.calls.length, 1)
  assert.equal(m.calls[0].url, 'https://task.gershon.ai/api/cron/daily-report')
  assert.equal(m.calls[0].init.method, 'POST')
  assert.equal(m.calls[0].init.headers.Authorization, 'Bearer s3cret')
})

await t('5xx and network errors retried (endpoint idempotent), then ok', async () => {
  const m = mock([502, 'network', 200]); quiet()
  const r = await callEndpoint('/x', env, { fetchImpl: m.impl, sleep }); loud()
  assert.equal(r.ok, true); assert.equal(r.attempts, 3); assert.equal(m.calls.length, 3)
})

await t('401 not retried', async () => {
  const m = mock([401]); quiet()
  const r = await callEndpoint('/x', env, { fetchImpl: m.impl, sleep }); loud()
  assert.equal(r.ok, false); assert.equal(m.calls.length, 1)
})

await t('gives up after 4 attempts on persistent 500', async () => {
  const m = mock([500]); quiet()
  const r = await callEndpoint('/x', env, { fetchImpl: m.impl, sleep }); loud()
  assert.equal(r.ok, false); assert.equal(m.calls.length, 4)
})

await t('missing secret: nothing called', async () => {
  const m = mock([200]); quiet()
  const r = await callEndpoint('/x', {}, { fetchImpl: m.impl, sleep }); loud()
  assert.equal(r.ok, false); assert.equal(m.calls.length, 0)
})

await t('runSchedule: unknown cron calls nothing; scheduled() uses waitUntil', async () => {
  const m = mock([200]); quiet()
  assert.deepEqual(await runSchedule('5 5 5 5 5', env, { fetchImpl: m.impl, sleep }), [])
  assert.equal(m.calls.length, 0)
  const res = await runSchedule('23 10 * * *', env, { fetchImpl: m.impl, sleep }); loud()
  assert.equal(res.length, 1); assert.equal(m.calls.length, 1)
  let waited = null
  const realFetch = globalThis.fetch
  globalThis.fetch = mock([200]).impl; quiet()
  await worker.scheduled({ cron: '23 10 * * *' }, env, { waitUntil: p => { waited = p } })
  await waited; loud(); globalThis.fetch = realFetch
  assert.ok(waited instanceof Promise)
  const page = await worker.fetch()
  assert.equal(page.status, 200)
})

console.log(`cron-worker-check: ${passed}/8 passed`)
