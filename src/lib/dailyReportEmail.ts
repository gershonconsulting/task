// HTML for the daily "what happened yesterday" e-mail (GC Task). Pure: no Next / Cloudflare
// imports, so it can be rendered with sample data outside the app (the route passes `base`).
import type { ReportSummary, Mark, DataCheck } from './dailyReportSummary'

export type Snapshot = { date: string; run_at: string; tasks_total: number; tasks_done: number; projects_total: number; overdue: number; pct: number }
export type DayCounts = { projectsCreated: number; tasksCreated: number; tasksTouched: number; tasksCompleted: number; clientsAdded: number }
// `mark` (from markOf) decides ✓ / ✗ / –; without it, `ok` decides ✓ / ✗ as before.
// `since` (v1.3.9): when the measure was last met, e.g. "Last task created: 2026-11-09 (16 day(s) before)."
export type Check = { label: string; v: number; p: number; ok: boolean; why: string; href: string; unchangedIsNeutral?: boolean; mark?: Mark; since?: string }
const markOfCheck = (c: Check): Mark => c.mark ?? (c.ok ? 'ok' : 'fail')
const GREY = '#8a9995'
export type StuckTask = { name: string; owner: string | null; due: string; daysLate: number; project: string | null; href: string }

const RED = '#c0392b'

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'))
}

export function longDate(ymd: string): string {
  return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

export function buildEmail(a: {
  base: string
  yYmd: string
  y: DayCounts
  checks: Check[]
  summary: ReportSummary; pct: number; tasksDone: number; tasksTotal: number
  overdue: number; overdueTrend: string
  activeProjects: number; clientsTotal: number; warnings: string[]; lastChangeText: string
  stuck: StuckTask[]
  dataCheck?: DataCheck
}): string {
  const link = 'color:#1f6f5c;text-decoration:underline;'
  // Which of the 6 measures did not move, why, and where to fix it.
  // Weekend days are not scored: nothing in the measures section (or the banner) is red.
  const weekend = !a.summary.scored
  const failed = weekend ? [] : a.checks.filter(c => markOfCheck(c) === 'fail')
  // Measures not met but not ✗ either (unchanged level value, shown as –): named too, so every
  // measure missing from "x/6" is accounted for in the e-mail.
  const unchangedList = weekend ? [] : a.checks.filter(c => markOfCheck(c) === 'neutral')
  const sinceHtml = (c: Check) => c.since ? " <span style='color:#5b6b66;'>" + esc(c.since) + "</span>" : ''
  const notMet = failed.length + unchangedList.length
  const unchangedHtml = unchangedList.length
    ? "<div style='font-size:14px;color:#5b6b66;margin-top:10px;'>Also not met, shown as &ndash; (unchanged, not counted as a fail):</div>" +
      "<ul style='margin:4px 0 0;padding-left:20px;font-size:14px;color:#1a1a1a;line-height:1.6;'>" +
      unchangedList.map(c => "<li><b>" + esc(c.label) + "</b> (unchanged) — " + esc(c.why) + sinceHtml(c) + " <a href='" + esc(c.href) + "' style='" + link + "'>Open</a></li>").join('') +
      "</ul>"
    : ''
  const dataHtml = a.dataCheck && !weekend && (a.summary.score < a.checks.length)
    ? "<div style='font-size:13px;margin-top:12px;padding:10px 12px;border-radius:4px;" + (a.dataCheck.ok ? 'background:#f0f4f3;color:#1d4a3d;' : 'background:#fdecea;color:#8e2318;font-weight:700;') + "'>" + esc(a.dataCheck.text) + "</div>"
    : ''
  const failedHtml = notMet
    ? "<div style='background:#ffffff;border-left:5px solid " + RED + ";border-radius:6px;padding:20px 24px;margin-bottom:16px;'>" +
      // One count only (notMet of 6); when some are unchanged (–) say how it splits, so "5 of 6" and "6 of 6" never both appear.
      "<div style='font-size:16px;font-weight:700;color:#12352c;margin-bottom:10px;'>What did not move (" + notMet + " of " + a.checks.length + ")" + (unchangedList.length ? " · " + failed.length + " &#10007; + " + unchangedList.length + " unchanged (&ndash;)" : '') + "</div>" +
      "<ol style='margin:0;padding-left:20px;font-size:14px;color:#1a1a1a;line-height:1.6;'>" +
      failed.map(c => "<li><b>" + esc(c.label) + "</b> — " + esc(c.why) + sinceHtml(c) + " <a href='" + esc(c.href) + "' style='" + link + "'>Open</a></li>").join('') +
      "</ol>" + unchangedHtml + "</div>"
    : ''
  const stuckHtml = a.stuck.length
    ? "<div style='background:#ffffff;border-radius:6px;padding:20px 24px;margin-bottom:16px;'>" +
      "<div style='font-size:16px;font-weight:700;color:#12352c;margin-bottom:4px;'>Most overdue open tasks — move these next</div>" +
      "<div style='font-size:13px;color:#5b6b66;margin-bottom:10px;'>Showing " + a.stuck.length + " of " + a.overdue + " overdue. Each link opens the task's project.</div>" +
      "<table style='width:100%;border-collapse:collapse;font-size:14px;'>" +
      "<tr style='background:#f0f4f3;'><th align='left' style='padding:8px 10px;color:#12352c;'>Task</th>" +
      "<th align='left' style='padding:8px 10px;color:#12352c;'>Owner</th>" +
      "<th align='right' style='padding:8px 10px;color:#12352c;'>Late</th></tr>" +
      a.stuck.map(s =>
        "<tr><td style='padding:8px 10px;border-bottom:1px solid #e6ebe9;'><a href='" + esc(s.href) + "' style='" + link + "'>" + esc(s.name) + "</a>" +
        (s.project ? "<div style='font-size:12px;color:#8a9995;'>" + esc(s.project) + "</div>" : '') + "</td>" +
        "<td style='padding:8px 10px;border-bottom:1px solid #e6ebe9;'>" + esc(s.owner || 'Unassigned') + "</td>" +
        "<td align='right' style='padding:8px 10px;border-bottom:1px solid #e6ebe9;color:" + (weekend ? GREY : RED) + ";white-space:nowrap;'>" + s.daysLate + " d</td></tr>").join('') +
      "</table></div>"
    : ''
  const card = 'background:#ffffff;border-left:5px solid #1f6f5c;border-radius:6px;padding:20px 24px;margin-bottom:16px;'
  const markCell = (m: Mark) =>
    m === 'ok' ? "<span style='color:#1f6f5c;'>&#10003;</span>"
    : m === 'fail' ? "<span style='color:" + RED + ";'>&#10007;</span>"
    : "<span style='color:" + GREY + ";'>&ndash;</span>"
  const rows = a.checks.map(c =>
    "<tr>" +
    "<td style='padding:8px 10px;border-bottom:1px solid #e6ebe9;'>" + esc(c.label) + "</td>" +
    "<td align='center' style='padding:8px 10px;border-bottom:1px solid #e6ebe9;'>" + c.v + "</td>" +
    "<td align='center' style='padding:8px 10px;border-bottom:1px solid #e6ebe9;color:#8a9995;'>" + c.p + "</td>" +
    "<td align='center' style='padding:8px 10px;border-bottom:1px solid #e6ebe9;font-weight:700;'>" + markCell(weekend ? 'neutral' : markOfCheck(c)) + "</td>" +
    "</tr>").join('')

  // Banner: red when the system failed; green "did its job" only when nothing is overdue either,
  // so the top of the e-mail never reads better than the overdue tile below it.
  // The banner title comes from summary.bannerTitle, so "Work moved" can only appear when
  // something was created or touched on the reported day.
  const doneLine = a.y.tasksTouched + " task(s) touched, " + a.y.tasksCompleted + " completed, " + a.y.tasksCreated + " created, " + a.y.projectsCreated + " new project(s) on " + longDate(a.yYmd) + "."
  const warnHtml = a.warnings.length
    ? "<div style='background:#fdecea;border-left:5px solid " + RED + ";border-radius:6px;padding:18px 24px;margin-bottom:16px;'>" +
      "<div style='font-size:17px;font-weight:700;color:#8e2318;margin-bottom:6px;'>&#9888; BIG WARNING — the system did not do its daily job</div>" +
      "<div style='font-size:14px;color:#5a1c14;line-height:1.55;'>" + a.warnings.map(w => '&bull; ' + w).join('<br>') + "</div></div>"
    : a.overdue > 0 && !weekend
      ? "<div style='background:#ffffff;border-left:5px solid " + RED + ";border-radius:6px;padding:18px 24px;margin-bottom:16px;'>" +
        "<div style='font-size:17px;font-weight:700;color:#8e2318;margin-bottom:6px;'>" + esc(a.summary.bannerTitle) + "</div>" +
        "<div style='font-size:14px;color:#1d4a3d;line-height:1.55;'>" + doneLine + "</div></div>"
      : a.summary.nothingHappened || weekend
        ? "<div style='background:#ffffff;border-left:5px solid #8a9995;border-radius:6px;padding:18px 24px;margin-bottom:16px;'>" +
          "<div style='font-size:17px;font-weight:700;color:#12352c;margin-bottom:6px;'>" + esc(a.summary.bannerTitle) + "</div>" +
          "<div style='font-size:14px;color:#1d4a3d;line-height:1.55;'>" + doneLine + "</div></div>"
        : "<div style='background:#eaf6f1;border-left:5px solid #1f6f5c;border-radius:6px;padding:18px 24px;margin-bottom:16px;'>" +
          "<div style='font-size:17px;font-weight:700;color:#14503f;margin-bottom:6px;'>&#10003; " + esc(a.summary.bannerTitle) + "</div>" +
          "<div style='font-size:14px;color:#1d4a3d;line-height:1.55;'>" + doneLine + "</div></div>"

  // Any overdue task is red, whatever the trend.
  // On a weekend day the same facts are shown neutrally (grey, no ✗): weekends are not scored.
  const overdueHtml = a.overdue > 0 && weekend
    ? "<div style='background:#ffffff;border-left:5px solid " + GREY + ";border-radius:6px;padding:18px 24px;margin-bottom:16px;'>" +
      "<div style='font-size:16px;font-weight:700;color:#12352c;margin-bottom:6px;'>" + a.overdue + " overdue task(s)" + (a.overdueTrend ? ' — ' + esc(a.overdueTrend) : '') + "</div>" +
      "<div style='font-size:14px;color:#5b6b66;'>Carried over from the week; weekend days are not scored.</div></div>"
    : a.overdue > 0
    ? "<div style='background:#fdecea;border-left:5px solid " + RED + ";border-radius:6px;padding:18px 24px;margin-bottom:16px;'>" +
      "<div style='font-size:16px;font-weight:700;color:#8e2318;margin-bottom:6px;'>&#10007; " + a.overdue + " overdue task(s)" + (a.overdueTrend ? ' — ' + esc(a.overdueTrend) : '') + "</div>" +
      "<div style='font-size:14px;color:#5a1c14;'>Open tasks whose due date has already passed. Clear or re-date them in the app.</div></div>"
    : ''

  return "<div style='margin:0;padding:24px;background:#f4f6f5;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a1a;'>" +
    "<div style='max-width:640px;margin:0 auto;'>" +
    "<div style='" + card + "'>" +
      "<div style='font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#5b6b66;margin-bottom:6px;'>Daily progress report</div>" +
      "<div style='font-size:22px;font-weight:700;color:#12352c;'>Task — what happened yesterday</div>" +
      "<div style='font-size:14px;color:#5b6b66;margin-top:4px;'>" + longDate(a.yYmd) + " &middot; <b>" + esc(a.summary.headerLine) + "</b></div>" +
    "</div>" +
    warnHtml +
    (a.summary.quietNote ? "<div style='background:#f0f4f3;border-radius:6px;padding:12px 24px;margin-bottom:16px;font-size:14px;color:#5b6b66;'>" + esc(a.summary.quietNote) + "</div>" : '') +
    "<div style='background:#ffffff;border-radius:6px;padding:20px 24px;margin-bottom:16px;'>" +
      "<div style='font-size:16px;font-weight:700;color:#12352c;margin-bottom:12px;'>" + (weekend ? esc(a.summary.scoreLine) : 'Progress score: ' + esc(a.summary.scoreLine)) + "</div>" +
      "<table style='width:100%;border-collapse:collapse;font-size:14px;'>" +
      "<tr style='background:#f0f4f3;'><th align='left' style='padding:8px 10px;color:#12352c;'>Measure</th>" +
      "<th align='center' style='padding:8px 10px;color:#12352c;'>Yesterday</th>" +
      "<th align='center' style='padding:8px 10px;color:#12352c;'>Previous</th>" +
      "<th align='center' style='padding:8px 10px;color:#12352c;'>&nbsp;</th></tr>" + rows + "</table>" +
      dataHtml +
    "</div>" +
    failedHtml +
    overdueHtml +
    stuckHtml +
    "<div style='background:#ffffff;border-radius:6px;padding:20px 24px;margin-bottom:16px;'>" +
      "<div style='font-size:16px;font-weight:700;color:#12352c;margin-bottom:10px;'>Where the app stands today</div>" +
      "<table style='width:100%;border-collapse:collapse;font-size:14px;'>" +
      "<tr><td style='padding:6px 0;color:#5b6b66;width:52%;'>Overall completion</td><td style='padding:6px 0;'><b>" + a.pct + "%</b> — " + a.tasksDone + "/" + a.tasksTotal + " tasks done</td></tr>" +
      "<tr><td style='padding:6px 0;color:#5b6b66;'>Active projects</td><td style='padding:6px 0;'>" + a.activeProjects + "</td></tr>" +
      "<tr><td style='padding:6px 0;color:#5b6b66;'>Clients</td><td style='padding:6px 0;'>" + a.clientsTotal + "</td></tr>" +
      "<tr><td style='padding:6px 0;color:#5b6b66;'>Overdue tasks</td><td style='padding:6px 0;" + (a.overdue > 0 ? 'color:' + (weekend ? '#12352c' : RED) + ';font-weight:700;' : '') + "'>" + a.overdue + "</td></tr>" +
      "<tr><td style='padding:6px 0;color:#5b6b66;'>Last change of any kind</td><td style='padding:6px 0;'>" + esc(a.lastChangeText) + "</td></tr>" +
      "</table>" +
    "</div>" +
    "<div style='text-align:center;font-size:12px;color:#8a9995;padding:8px 0 0;'>Automated daily report &middot; generated by Task by Gershon.AI &middot; <a href='" + a.base + "/dashboard' style='color:#1f6f5c;'>Open the dashboard</a></div>" +
    "</div></div>"
}
