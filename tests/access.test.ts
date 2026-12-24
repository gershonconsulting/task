// Passwords and roles (pure logic).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, verifyPassword } from '../src/lib/password'
import { canCreateProject, canDeleteProject, canSeeProject, resolveTeamRole } from '../src/lib/roles'

test('password: right one passes, wrong one and malformed hashes fail, salts differ', async () => {
  const h = await hashPassword('unit-test-pass-1')
  assert.equal(await verifyPassword('unit-test-pass-1', h), true)
  assert.equal(await verifyPassword('unit-test-pass-2', h), false)
  assert.equal(await verifyPassword('unit-test-pass-1', 'plain'), false)
  assert.notEqual(h, await hashPassword('unit-test-pass-1'))
})

test('roles: an unknown address is a guest and can do nothing', () => {
  const guest = resolveTeamRole('someone@example.com')
  assert.equal(guest.kind, 'guest')
  assert.equal(canCreateProject(guest), false)
  assert.equal(canSeeProject(guest, 'p1'), false)
  assert.equal(resolveTeamRole(null).kind, 'guest')
})

test('roles: a client sees only its own project; only an admin deletes', () => {
  const client = { kind: 'client', projectId: 'p1' } as const
  assert.equal(canSeeProject(client, 'p1'), true)
  assert.equal(canSeeProject(client, 'p2'), false)
  assert.equal(canDeleteProject({ kind: 'team' }), false)
  assert.equal(canDeleteProject({ kind: 'admin' }), true)
})
