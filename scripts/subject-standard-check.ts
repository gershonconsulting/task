// v1.4.0 — Gershon.AI e-mail subject standard (2026-12-01) for every Task / Matrix e-mail.
// No e-mail is sent. Run: npx tsx scripts/subject-standard-check.ts
import assert from 'node:assert/strict'
import { dailySubject, myTasksSubject, masterSubject, inviteSubject, withFooterNote, shortDay } from '../src/lib/taskSubjects'
import { WEEKEND_NOT_SCORED } from '../src/lib/dailyReportSummary'
import { matrixSubject } from '../supabase/functions/client-platform-matrix/subject'

const SHAPE = /^(Task|Matrix) by Gershon\.AI - [^-]+ - [^-]+( - .+)?$/
const all: string[] = []
const ok = (s: string, want: string) => { assert.equal(s, want); assert.match(s, SHAPE); assert.ok(!/^\[|\[test\]|TEST|GC Task/.test(s), 'no prefix / old wording: ' + s); all.push(s) }

assert.equal(shortDay('2026-12-01'), 'Dec 1')
ok(dailySubject('2026-12-01', '6/6 measures met · 54 overdue', false), 'Task by Gershon.AI - Gershon Consulting - Daily report Dec 1 - 6/6 measures met · 54 overdue')
ok(dailySubject('2026-11-29', 'No task changes · ' + WEEKEND_NOT_SCORED + ' · 43 overdue', false), 'Task by Gershon.AI - Gershon Consulting - Daily report Nov 29 - No task changes · ' + WEEKEND_NOT_SCORED + ' · 43 overdue')
ok(dailySubject('2026-12-01', '0/6 measures met · 54 overdue', true), 'Task by Gershon.AI - Gershon Consulting - Daily report Dec 1 - ⚠ 0/6 measures met · 54 overdue')
ok(myTasksSubject('Aina Rama', 3, 2, 5), 'Task by Gershon.AI - Gershon Consulting - Weekly My Tasks - Aina · 3 done · 2 late · 5 next week')
ok(masterSubject(12, 54, 120), 'Task by Gershon.AI - Gershon Consulting - Weekly master report - 12 done · 54 late · 120 open')
ok(inviteSubject('Juliana Ravao'), 'Task by Gershon.AI - Gershon Consulting - Your access to Task - Juliana Ravao')
ok(matrixSubject('W46 · 9–15 Nov 2026'), 'Matrix by Gershon.AI - All clients - Client platform matrix - W46 · 9–15 Nov 2026')

const f = withFooterNote('<html><body><p>x</p></body></html>', 'TEST send · <not scheduled>')
assert.ok(f.includes('TEST send · &lt;not scheduled&gt;</p></body>'), 'test note goes in the footer')
console.log('subject-standard-check: ' + all.length + ' subjects OK\n' + all.join('\n'))
