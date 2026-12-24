// Session cookies and the sign-in gate. Values here are test-only.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { sealData } from 'iron-session'
import { getSessionOptions } from '../src/lib/session'
import { middleware } from '../src/middleware'

const SECRET = 'unit-test-session-secret-0123456789abcdef'
// The literal that used to be the built-in key: anyone reading the code could seal with it.
const OLD_FALLBACK = 'fallback-secret-change-in-production-32chars'
const COOKIE = 'gershon-task-session'
const user = { id: 'u1', name: 'Test', email: 'test@example.com', role: 'admin' as const }
const seal = (password: string) => sealData({ user }, { password })

const call = (path: string, cookie?: string) =>
  middleware(new NextRequest(`https://task.gershon.ai${path}`, { headers: { host: 'task.gershon.ai', ...(cookie ? { cookie: `${COOKIE}=${cookie}` } : {}) } }))
const letThrough = (r: Response) => r.headers.get('x-middleware-next') === '1'

console.error = () => {}
beforeEach(() => {
  process.env.SESSION_SECRET = SECRET
  process.env.LINKEDIN_CLIENT_SECRET = 'unit-test' // the gate is enforced when this is set
})

test('no session: pages go to /login, APIs get 401', async () => {
  const page = await call('/projects')
  assert.equal(page.status, 307)
  assert.equal(new URL(page.headers.get('location')!).pathname, '/login')
  assert.equal((await call('/api/clients')).status, 401)
  assert.ok(letThrough(await call('/login')))
})

test('a cookie sealed with the real secret is accepted', async () => {
  assert.ok(letThrough(await call('/api/clients', await seal(SECRET))))
})

test('forged, tampered and garbage cookies are refused', async () => {
  const good = await seal(SECRET)
  for (const bad of [await seal('another-secret-another-secret-another-1'), await seal(OLD_FALLBACK), good.slice(0, -6) + 'AAAA~2', 'garbage']) {
    assert.equal((await call('/api/clients', bad)).status, 401)
  }
})

test('SESSION_SECRET missing or too short: nothing is accepted, nothing throws', async () => {
  for (const value of [undefined, '', 'short']) {
    if (value === undefined) delete process.env.SESSION_SECRET
    else process.env.SESSION_SECRET = value
    const own = await seal(getSessionOptions().password as string)
    for (const c of [await seal(OLD_FALLBACK), await seal(SECRET), own]) {
      assert.equal((await call('/api/clients', c)).status, 401)
    }
  }
})

test('cookie is secure, http-only and same-site', () => {
  const o = getSessionOptions().cookieOptions!
  assert.equal(o.secure, true)
  assert.equal(o.httpOnly, true)
  assert.equal(o.sameSite, 'lax')
})
