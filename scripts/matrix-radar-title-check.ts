// Client Platform Matrix v5.5 (2026-12-07): Radar matching + report title.
// Replays the W49 report: Olivier's account was last signed into by a teammate (Juliana) so it
// showed "no account"; Amos has two Radar accounts with the same e-mail (2,148 + 0 profiles) and
// showed "0 collected". Run: npx tsx scripts/matrix-radar-title-check.ts
import assert from 'node:assert/strict'
import { radarOwnersByEmail, radarOwnersFor } from '../supabase/functions/client-platform-matrix/radar'
import { retitle, REPORT_TITLE } from '../supabase/functions/client-platform-matrix/subject'

const stats = [
  { owner_key: 'xTVW0K1qKi', email: 'ravaoarisoajuliana30@gmail.com', targets: 5473 },
  { owner_key: 'rQMCgf1vcv', email: 'amoslee89@gmail.com', targets: 2148 },
  { owner_key: 't7SGPtEUsQ', email: 'amoslee89@gmail.com', targets: 0 },
  { owner_key: 'Z6uKqzGOmA', email: 'vincent.puard@gmail.com', targets: 0 },
]
const emails = [
  { owner_key: 'xTVW0K1qKi', email: 'olivier@attia.com' },
  { owner_key: 'xTVW0K1qKi', email: 'ravaoarisoajuliana30@gmail.com' },
  { owner_key: 'rQMCgf1vcv', email: 'amoslee89@gmail.com' },
  { owner_key: 'rQMCgf1vcv', email: 'david.kim@meteorbiotech.com' },
  { owner_key: 't7SGPtEUsQ', email: 'amoslee89@gmail.com' },
]
const sum = (o: any[]) => o.reduce((n, u) => n + u.targets, 0)
const by = radarOwnersByEmail(stats, emails)
assert.equal(sum(radarOwnersFor(['olivier@attia.com', 'internal@gershonconsulting.com'], by)), 5473)
assert.equal(sum(radarOwnersFor(['amos.lee@meteorbiotech.com', 'AmosLee89@gmail.com'], by)), 2148)
assert.equal(radarOwnersFor(['nobody@x.com'], by).length, 0)
assert.equal(sum(radarOwnersFor(['vincent.puard@gmail.com'], by)), 0)
// Without the new RPC, the latest login e-mail still works.
assert.equal(sum(radarOwnersFor(['amoslee89@gmail.com'], radarOwnersByEmail(stats))), 2148)

const t = retitle('Client Platform Matrix · W49 · 30 Nov – 6 Dec 2026', '<div>Client Platform Matrix · W49 · 30 Nov – 6 Dec 2026</div><h1>Client Platform Matrix</h1>')
assert.equal(t.subject, 'Client by Gershon.AI - All clients - Platforms status week 49 - 30 Nov – 6 Dec 2026')
assert.equal(retitle('Client by Gershon.ai ; Platforms Status · W49 · 30 Nov – 6 Dec 2026', 'x').subject, t.subject)
assert.equal(t.html, `<div>${REPORT_TITLE} · W49 · 30 Nov – 6 Dec 2026</div><h1>Client Platform Matrix</h1>`)
assert.equal(retitle('Other subject', 'x').subject, 'Other subject')
console.log('matrix radar + title check: all passed')
