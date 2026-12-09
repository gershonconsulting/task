/**
 * Task daily report schedule: a tiny Cloudflare Worker ("gershon-task-cron").
 *
 * Why: the daily report was triggered only by a GitHub Actions `schedule:` cron
 * (.github/workflows/daily-report.yml, '23 10 * * *'). GitHub scheduled runs are best effort:
 * under load they start hours late (7-8 h seen in November 2026) or are dropped (2026-11-30
 * never ran), and schedules on repos without activity for 60 days are disabled.
 * Cloudflare Pages (where task.gershon.ai runs) has no cron, so this Worker's Cron Trigger
 * calls the SAME endpoint with the SAME bearer secret. Sender, recipients, subject and numbers
 * are built by the app exactly as before; this Worker only decides WHEN.
 *
 * Double runs are safe: /api/cron/daily-report sends with a stable Resend Idempotency-Key per
 * reported ET day ("task-daily/<day>/primary"), so a late GitHub run after this Worker's on-time
 * run is answered "already sent" and nothing is mailed twice.
 *
 * Secret binding (not in git): CRON_SECRET = the same value as the CRON_SECRET env var of the
 * Cloudflare Pages project gershon-task (also the GitHub repository secret CRON_SECRET).
 */
export const BASE = "https://task.gershon.ai";

// Cloudflare cron string (as written in wrangler.toml) -> endpoints to POST.
export const SCHEDULE = {
  "23 10 * * *": ["/api/cron/daily-report"], // 10:23 UTC (05:23 ET in winter), same as the GitHub workflow
  "0 6 * * 1": ["/api/cron/monthly-reports"], // every Monday 06:00 UTC; the endpoint skips unless day-of-month <= 7 (first Monday)
};

// Retry only what can succeed on a second try; the endpoint is idempotent per day.
export const RETRY_DELAYS_MS = [10000, 60000, 180000];

export function pathsFor(cron) {
  return SCHEDULE[String(cron)] ?? [];
}

export function isRetryable(status) {
  return status === 0 || status === 429 || status >= 500;
}

export async function callEndpoint(path, env, opts = {}) {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const delays = opts.delays ?? RETRY_DELAYS_MS;
  const base = opts.base ?? BASE;
  if (!env || !env.CRON_SECRET) {
    console.error(`[cron] ${path}: CRON_SECRET binding missing - not called`);
    return { path, status: 0, ok: false, attempts: 0, body: "CRON_SECRET missing" };
  }
  let last = { path, status: 0, ok: false, attempts: 0, body: "" };
  for (let attempt = 1; attempt <= delays.length + 1; attempt++) {
    try {
      const r = await doFetch(base + path, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.CRON_SECRET}`, "User-Agent": "gershon-task-cron" },
      });
      const body = (await r.text()).slice(0, 500);
      last = { path, status: r.status, ok: r.ok, attempts: attempt, body };
    } catch (e) {
      last = { path, status: 0, ok: false, attempts: attempt, body: "network: " + (e instanceof Error ? e.message : String(e)) };
    }
    console.log(`[cron] ${path} attempt ${attempt}: HTTP ${last.status} ${last.body}`);
    if (last.ok || !isRetryable(last.status) || attempt > delays.length) break;
    await sleep(delays[attempt - 1]);
  }
  if (!last.ok) console.error(`[cron] ${path}: FAILED after ${last.attempts} attempt(s), HTTP ${last.status}`);
  return last;
}

export async function runSchedule(cron, env, opts = {}) {
  const results = [];
  for (const path of pathsFor(cron)) results.push(await callEndpoint(path, env, opts));
  if (!results.length) console.warn(`[cron] no endpoint mapped to cron "${cron}"`);
  return results;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runSchedule(event.cron, env));
  },
  // No manual trigger over HTTP on purpose: use the GitHub "Run workflow" button for that.
  async fetch() {
    return new Response("Task report schedule: daily report 10:23 UTC -> POST " + BASE + "/api/cron/daily-report", { status: 200 });
  },
};
