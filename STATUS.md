# task (task.gershon.ai) STATUS
Updated 2026-12-07. Edge function client-platform-matrix v5.5 on branch claude/matrix-title-radar-columns (not deployed yet). 2026-12-02: Version in main: 1.4.0 (package.json). v1.4.0 = Gershon.AI e-mail subject standard on every Task/Matrix e-mail. v1.3.9 = daily report names all 6 not-met measures, when each was last met, and a data check (0/6 since 11-13 is real: no app writes since 2026-11-12).

## Done
- ❌ 2026-12-02 branch ui/bigger-user-name, PR waiting for Olivier's OK: signed-in name in the header is now bigger/bold/dark (was 12px/13px grey/semibold). CSS only.
- ❌ v5.5 (2026-12-07, Olivier on the W49 report): title "Client by Gershon.ai ; Platforms Status · W49 · 30 Nov – 6 Dec 2026" (retitle() renames health's relayed subject + heading, no health redeploy), Radar matched on every login e-mail and summed over duplicate accounts (Olivier showed "no account" because Juliana signed in to his account last; Amos 2,148 showed "0 collected"), Talking Points + Gauge columns (supabase/sql/2026-12-07_matrix_gauge_talkingpoints_radar.sql). Radar RPC client_platform_owner_emails is applied; the function deploy and the columns SQL wait for Olivier's OK. scripts/matrix-radar-title-check.ts.
- ✅ v1.4.0 (2026-12-02) subject standard `TOOL by Gershon.AI - CLIENT - What - Major elements` (src/lib/taskSubjects.ts + src/lib/ga-subject.js, copy of radar's helper): daily "Task by Gershon.AI - Gershon Consulting - Daily report Dec 1 - ⚠ 0/6 measures met · 54 overdue", Friday My Tasks (member in elements), master, invite; "[test]" prefix moved to the e-mail footer; Matrix function legacy subject "Matrix by Gershon.AI - All clients - Client platform matrix - W46 · 9–15 Nov 2026" (subject.ts matrixSubject, v5.4). scripts/subject-standard-check.ts
- v1.3.9 daily report: 0/6 audit = genuine inactivity (last task write 2026-11-12); e-mail lists all 6 not-met measures incl. unchanged Completion %, "Last ...: date (n day(s) before)" per measure, Data check OK/FAILED line (failed/empty Supabase read no longer looks like 0/6); scripts/daily-measures-check.ts
- v1.3.8 internal e-mails: matrix function v5.3 (one week label/key "client-matrix-2026-W46", durable marker matrix_last_sent_week, force needs the week id, retry 2s/8s); task daily/Friday e-mails resent once if Resend marks them "failed" (key <key>:retry1), stable keys per day/recipient; scripts/matrix-once-check.ts, scripts/resend-failed-retry-check.ts
- v1.3.7 daily report (PR open, stacked on #22): weekend reported day (ET Sat/Sun) = "Weekend — not scored", all marks neutral, no red; unchanged Completion % = – not ✗ ("x/6 measures met · n unchanged"); subject/header/body share summary.scoreLine; scripts/daily-weekend-check.ts
- v1.3.3 daily report: "last change" measured from the reported day (PR #20)
- v1.3.4 brand red #FE1B04 (dark #d11200, tint #fff5f5) (PR #18, was 1.3.2, renumbered)
- v1.3.6 Resend retry (PR open): 429/5xx/network retried 3x (1s/4s/10s) with the same Idempotency-Key; src/lib/resendSend.ts, scripts/resend-retry-check.ts
- v1.3.5 daily report wording (PR #21, merged): weekend note only when the reported ET day is Sat/Sun; "No task changes yesterday" instead of "Work moved" at 0 activity; score labelled "x/6 measures met"

## Open
- ❌ client-platform-matrix edge function v5.4 (new subject) is in git only: needs a Supabase function deploy (supabase/functions/client-platform-matrix + _shared/ga-subject.js); until then the deployed fallback keeps the old subject. The relay subject (the normal weekly path) built by health.gershon.ai is passed through unchanged — normalise it in the health repo. HANDOFF.txt (26 KB) not updated via the connector: this STATUS.md is the 2026-12-02 record.
- ❌ HELD (nightly 2026-11-30, PR nightly/2026-11-30-task-report-cron): daily report moves from GitHub schedule only (ran 7-8 h late, none on 11-30) to Cloudflare Worker cron `cron-worker/` (gershon-task-cron, 11:00 UTC, same endpoint + CRON_SECRET; Resend key per day makes a late GitHub run a no-op). Needs Charles: deploy Worker + secret CRON_SECRET. scripts/cron-worker-check.mjs 8/8. Note: root wrangler.toml `[triggers] crons` is ignored on Pages.
- ❌ Overdue row still ✗ when unchanged and > 0 (earlier explicit rule: any overdue is red); change only on Olivier's OK
- ❌ PR #19 (matrix live feeds) and #14 (matrix health cron) merged 2026-11-15 as files only: their SQL (supabase/sql/2026-11-07_matrix_health_fallback.sql, 2026-11-11_health_live_feeds.sql) is NOT applied; running it is a separate step needing Olivier's OK
- Daily email runs as a Supabase function / cron route: if it needs a function deploy it is a manual step
- "Nicky"/"Nicolette Jones" owner alias needs data fix

## Deploy route
Cloudflare Pages Git integration (project gershon-task): merge to main auto-builds.
