// A client login reaches its own page only (Karen finding 9). Values here are test-only.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { sealData } from 'iron-session'
import { getSessionOptions } from '../src/lib/session'
import { middleware } from '../src/middleware'

before(() => {
  process.env.SESSION_SECRET = 'unit-test-'.repeat(4)
  process.env.LINKEDIN_CLIENT_SECRET = 'unit-test' // the gate is enforced when this is set
})

const as = async (role: string, path: string) => {
  const o = getSessionOptions()
  const cookie = await sealData({ user: { id: 'u1', name: 'Test', email: 'test@example.com', role, projectId: 'p1' } }, { password: o.password as string })
  return middleware(new NextRequest(`https://task.gershon.ai${path}`, { headers: { host: 'task.gershon.ai', cookie: `${o.cookieName}=${cookie}` } }))
}
const through = (r: Response) => r.headers.get('x-middleware-next') === '1'

test('client: own page and sign-in pages only', async () => {
  for (const p of ['/client', '/login', '/api/auth/logout', '/api/auth/change-password']) assert.ok(through(await as('client', p)), p)
  for (const p of ['/api/clients', '/api/projects', '/api/templates', '/api/settings/team', '/api/settings/providers', '/api/settings/templates', '/api/admin/users', '/api/admin/setup-db', '/api/account/password'])
    assert.equal((await as('client', p)).status, 403, p)
  for (const p of ['/', '/clients', '/client-x', '/projects', '/projects/p2', '/projects/p1/report', '/tasks', '/settings', '/users', '/dashboard']) {
    const r = await as('client', p)
    assert.equal(r.status, 307, p)
    assert.equal(new URL(r.headers.get('location')!).pathname, '/client', p)
  }
})

test('team and admin still reach everything', async () => {
  for (const role of ['team', 'admin']) for (const p of ['/api/clients', '/projects', '/clients']) assert.ok(through(await as(role, p)), `${role} ${p}`)
})
