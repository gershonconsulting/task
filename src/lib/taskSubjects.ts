// v1.4.0 — every Task e-mail subject follows the Gershon.AI standard (Olivier, 2026-12-01):
//   TOOL by Gershon.AI - CLIENT - What the email is about - Major elements
// Task mail is about Gershon's own operations, so CLIENT = "Gershon Consulting"; a person goes in
// the Major elements. Problems start the Major elements with "⚠ ". No prefixes ("[test]") in the
// subject: they go in the e-mail footer (withFooterNote). See EMAIL_SUBJECT_STANDARD.md.
import { gaSubject } from './ga-subject.js'

export const TASK_TOOL = 'Task'
export const GC = 'Gershon Consulting'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2026-12-01" -> "Dec 1" */
export function shortDay(ymd: string): string {
  return MON[Number(ymd.slice(5, 7)) - 1] + ' ' + Number(ymd.slice(8, 10))
}

function warnFirst(els: string[], warn: boolean): string[] {
  const out = els.map(s => s.trim()).filter(Boolean)
  if (warn) out[0] = '⚠ ' + (out[0] ?? 'needs attention')
  return out
}

/** Daily report. `tail` is summary.subjectTail ("x/6 measures met · n overdue"), already " · "-joined. */
export function dailySubject(reportedYmd: string, tail: string, warning: boolean): string {
  return gaSubject(TASK_TOOL, GC, 'Daily report ' + shortDay(reportedYmd), warnFirst(tail.split(' · '), warning))
}

/** Friday "My Tasks" report for one team member (person in the Major elements). */
export function myTasksSubject(memberName: string, done: number, late: number, next: number): string {
  return gaSubject(TASK_TOOL, GC, 'Weekly My Tasks', [memberName.split(' ')[0], `${done} done`, `${late} late`, `${next} next week`])
}

/** Friday master report to report@. */
export function masterSubject(done: number, late: number, open: number): string {
  return gaSubject(TASK_TOOL, GC, 'Weekly master report', [`${done} done`, `${late} late`, `${open} open`])
}

/** Sign-in invite for a team member. */
export function inviteSubject(memberName: string): string {
  return gaSubject(TASK_TOOL, GC, 'Your access to Task', [memberName])
}

/** Puts a note (e.g. "TEST send") in the e-mail footer instead of a subject prefix. */
export function withFooterNote(html: string, note: string): string {
  const p = `<p style="text-align:center;font-size:11px;color:#6e6e73;margin:12px 0 0;">${note.replace(/[&<>]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'))}</p>`
  return html.includes('</body>') ? html.replace('</body>', p + '</body>') : html + p
}
