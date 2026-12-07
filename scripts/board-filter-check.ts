// Deterministic fixture: By Project hides completed projects, By Client opens one
// client with its projects in progress, and project names follow `COMPANY - PROJECT`.
// Run: npx tsx scripts/board-filter-check.ts
import assert from 'node:assert/strict'
import { activeOnly, clientId, countCompleted, findClient, isCompletedProject, withProjects } from '../src/lib/boardFilter'
import { autoProjectName, companyFromProjectName, companyFromProjectNames } from '../src/lib/projectName'
import type { BoardClient, BoardProject } from '../src/lib/clientBoard'

const proj = (id: string, total: number, done: number, o: Partial<BoardProject> = {}): BoardProject => ({
  id, companyName: 'X', templateSlug: 'lead-generation', group: 'OnGoing', startDate: null, createdAt: '2026-12-01T00:00:00Z',
  total, done, inProgress: 0, overdue: 0, nextDue: null, pct: total ? Math.round(done / total * 100) : 0,
  status: total > 0 && done === total ? 'complete' : done > 0 ? 'active' : 'idle', providers: [], next: null, ...o,
})
const client = (key: string, name: string, projects: BoardProject[]): BoardClient =>
  withProjects({ key, name, email: key, projects: [], total: 0, done: 0, overdue: 0, pct: 0, status: 'idle' }, projects)

const a = client('a@x.com', 'Amphasys AG', [proj('p1', 4, 4), proj('p2', 4, 1), proj('p3', 0, 0)])
const b = client('b@x.com', 'Done Co', [proj('p4', 2, 2), proj('p5', 3, 3)])
const all = [a, b]

// 1. By Project: completed projects are hidden by default
assert.equal(isCompletedProject(proj('x', 3, 3)), true)
assert.equal(isCompletedProject(proj('x', 3, 2)), false)
assert.equal(isCompletedProject(proj('x', 0, 0)), false, 'a project with no task yet is in progress')
assert.equal(countCompleted(all), 3)
const act = activeOnly(all)
assert.deepEqual(act[0].projects.map(p => p.id), ['p2', 'p3'])
assert.equal(act[0].total, 4); assert.equal(act[0].done, 1); assert.equal(act[0].pct, 25)
assert.deepEqual(act.filter(c => c.projects.length > 0).map(c => c.name), ['Amphasys AG'], 'a client with only completed projects leaves the default view')
assert.equal(all[0].projects.length, 3, 'source data untouched: Show completed projects still lists everything')

// 3. By Client: one client, projects in progress only, "No active projects" when none
assert.equal(findClient(all, clientId('b@x.com'))?.name, 'Done Co')
assert.equal(findClient(all, 'nope'), undefined)
assert.equal(activeOnly([findClient(all, clientId('b@x.com'))!])[0].projects.length, 0)
assert.ok(!clientId('a@x.com').includes('@'), 'no e-mail address in the URL')
assert.notEqual(clientId('a@x.com'), clientId('b@x.com'))

// 2. Project name
assert.equal(autoProjectName('Amphasys AG', 'Lead Generation'), 'Amphasys AG - Lead Generation')
assert.equal(autoProjectName(' Amphasys AG ', 'Social Selling'), 'Amphasys AG - Social Selling')
assert.equal(autoProjectName('', 'Lead Generation'), '')
assert.equal(autoProjectName('Amphasys AG', ''), '')
assert.equal(companyFromProjectName('Amphasys AG - Lead Generation — Onboarding'), 'Amphasys AG')
assert.equal(companyFromProjectNames(['Amphasys AG - Lead Generation', 'Amphasys AG', 'Lead Generation'], ['Lead Generation']), 'Amphasys AG')
assert.equal(companyFromProjectNames([]), '')

console.log('board-filter-check: all assertions passed')
