// client-platform-matrix edge function (task project) — DATA ENGINE for health.gershon.ai.
// Since 2026-11-02 the Client Platform Matrix report is a feature of health.gershon.ai:
// health.gershon.ai/api/matrix-report builds the email and the /matrix page; this function
// supplies the live data (it holds the per-app secrets) and relays the send through Resend.
// Columns come from table client_platform_columns (add a row to add a platform — no redeploy).
//   source = 'live'    -> read at send time (Radar via radar project RPC client_platform_stats, or the column's endpoint)
//   source = 'manual'  -> last recorded value (legacy boolean columns or cells jsonb)
//   source = 'pending' -> live feed not connected yet; shown grey unless a value is in cells jsonb
// POST body: { secret, format?: "json" }                         -> structured data for health.gershon.ai
//            { secret, html, subject, testTo? }                  -> send health.gershon.ai's email (relay)
//            { secret, dry?: true, testTo? }                     -> legacy self-built email (kept as fallback)
//            force?: "<report week>" on either send path        -> deliberate second send for that week
//
// v5.1 (2026-11-07): once per ISO week via Resend Idempotency-Key "client-matrix-<YYYY>-W<ww>".
// v5.2 (2026-11-16): a platform that delivers NOTHING is never a green check. Olivier: "0 leads on
// Radar is not green". Radar with 0 profiles, and any live cell whose note starts with "0 "
// (0 posts, 0 reposts, 0 collected, 0 convos) is now ok:false (red ✗). Having an account is not
// success. Warnings ("no scan for 3d") now render orange in the fallback email instead of green.
// v5.3 (2026-11-17): once per REPORT week for real (see week.ts): one week label for relay and legacy
// ("W46 · 9–15 Nov 2026"), Resend key per report week, durable marker cc_health_config
// matrix_last_sent_week, force:true no longer bypasses (force:"2026-W46" does), and Resend
// network/429/5xx failures are retried twice (2 s, 8 s) with the same key.
// v5.5 (2026-12-07, Olivier): title "Client by Gershon.ai ; Platforms Status · W49 · 30 Nov – 6 Dec 2026"
// (relay subject + heading renamed here, so no health.gershon.ai redeploy is needed). Radar matches a
// person on EVERY e-mail ever used to sign in to an owner account and sums all matching accounts:
// before, only the latest login e-mail counted (a teammate's login made Olivier "no account") and
// duplicate accounts with the same e-mail overwrote each other (Amos 2,148 profiles showed "0 collected").

import { reportWeek, weekLabel as reportWeekLabel, planSend, postResend } from "./week.ts";
import { matrixSubject, retitle, REPORT_TITLE } from "./subject.ts";
import { radarOwnersByEmail, radarOwnersFor } from "./radar.ts";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// Trigger secret lives in cc_health_config (key matrix_cron_secret) — never in code (this repo is public).
const RADAR_URL = "https://pkzeeqehwmtnqxdpdesl.supabase.co";
const TO = ["report@gershonconsulting.com"];
const FROM = "GC Client Matrix <reports@gershon.ai>";
const FROM_HEALTH = "GC Health <reports@gershon.ai>";
const REPLY_TO = "olivier@gershonconsulting.com";
const BOARD_URL = "https://health.gershon.ai/matrix";
const LEGACY = new Set(["social", "linalysis", "nexashare", "pulse"]);

const H = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
async function rest(path: string) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: H });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}
async function cfg(key: string) {
  const b = await rest(`cc_health_config?key=eq.${encodeURIComponent(key)}&select=value&limit=1`);
  return b.length ? b[0].value as string : null;
}
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const lc = (s: string) => (s || "").toLowerCase().trim();
type Cell = { ok: boolean | null; note?: string; warn?: boolean };
const warnRe = /never|no scan|0 collected|red/;
// Zero output = not delivering = red, whatever the account status says.
const zeroRe = /^0 (collected|posts|reposts|profiles|convos|prospects|leads)\b/i;
const cellOf = (ok: boolean, note?: string | null): Cell => {
  const n = note || "";
  if (ok && zeroRe.test(n)) return { ok: false, note: n };
  return { ok, note: n || undefined, warn: warnRe.test(n) };
};

function mark(c: Cell) {
  const td = (inner: string) => `<td style="padding:8px 4px;border-bottom:1px solid #dfe5ee;text-align:center">${inner}</td>`;
  const note = c.note ? `<div style="font-size:10px;color:${c.warn ? "#9a6a00" : "#5d6b80"};margin-top:2px;white-space:nowrap">${esc(c.note)}</div>` : "";
  if (c.ok === null) return td(`<span style="display:inline-block;width:22px;height:22px;line-height:22px;border-radius:11px;background:#eef1f5;color:#9aa5b5;font-weight:700;font-size:13px">&ndash;</span>${note}`);
  const [bg, fg] = !c.ok ? ["#fbe7e5", "#c4352b"] : c.warn ? ["#fde7c4", "#b76b00"] : ["#e3f5ea", "#138a4b"];
  return td(`<span style="display:inline-block;width:22px;height:22px;line-height:22px;border-radius:11px;background:${bg};color:${fg};font-weight:700;font-size:13px">${!c.ok ? "&#10007;" : c.warn ? "!" : "&#10003;"}</span>${note}`);
}

const MARK_KEY = "matrix_last_sent_week";

async function setCfg(key: string, value: string) {
  const r = await fetch(`${SB_URL}/rest/v1/cc_health_config?on_conflict=key`, {
    method: "POST",
    headers: { ...H, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) console.error(`[matrix] could not record ${key}=${value}: ${r.status}`);
}

// One send to report@ per report week (relay and legacy share the plan, the key and the marker).
async function sendMail(body: any, to: string[], subject: string, html: string, from: string) {
  const week = reportWeek();
  const plan = planSend({ week, testTo: body.testTo, force: body.force, lastSentWeek: body.testTo ? null : await cfg(MARK_KEY) });
  if (plan.action === "skip") return json({ ok: false, skipped: true, week: week.id, error: plan.reason });
  const key = await cfg("resend_api_key");
  if (!key) return json({ ok: false, error: "no resend key" });
  const r = await postResend(key, { from, to, reply_to: REPLY_TO, subject, html }, plan.idemKey);
  if (r.skipped) {
    if (plan.markWeek) await setCfg(MARK_KEY, plan.markWeek);
    return json({ ok: false, skipped: true, week: week.id, error: `already sent this week (${plan.idemKey}); pass force:"${week.id}" to send again`, out: r.body });
  }
  if (!r.ok) {
    console.error(`[matrix] resend FINAL FAILURE after ${r.attempts} attempt(s): ${r.status || "network"} ${r.error} (key ${plan.idemKey})`);
    return json({ ok: false, error: "resend " + (r.status || "network"), attempts: r.attempts, out: r.body });
  }
  if (plan.markWeek) await setCfg(MARK_KEY, plan.markWeek);
  return json({ ok: true, id: (r.body as any).id, to, week: week.id, idempotencyKey: plan.idemKey, attempts: r.attempts });
}

Deno.serve(async (req) => {
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  let expected: string | null = null;
  try { expected = await cfg("matrix_cron_secret"); } catch (_) { /* treated as unauthorized */ }
  if (!expected || typeof body?.secret !== "string" || body.secret !== expected) return json({ ok: false, error: "unauthorized" }, 401);
  // Test sends only ever go to an internal address.
  if (body.testTo && !/^[^@\s]+@gershonconsulting\.com$/i.test(String(body.testTo))) return json({ ok: false, error: "testTo must be an @gershonconsulting.com address" }, 400);

  // Relay: health.gershon.ai built the email; this function only sends it.
  if (typeof body.html === "string" && typeof body.subject === "string") {
    const to = body.testTo ? [String(body.testTo)] : TO;
    const t = retitle(body.subject, body.html);
    return sendMail(body, to, t.subject.slice(0, 200), t.html, FROM_HEALTH);
  }

  try {
    const cols: any[] = await rest("client_platform_columns?active=eq.true&select=*&order=sort.asc");
    const rows: any[] = await rest("client_platform_matrix?select=*&order=sort.asc");

    let radar: any[] = [];
    let radarErr = "";
    let radarEmails: any[] = [];
    try {
      const anon = await cfg("radar_anon_key");
      const sec = await cfg("radar_stats_secret");
      const rpc = (fn: string) => fetch(`${RADAR_URL}/rest/v1/rpc/${fn}`, {
        method: "POST",
        headers: { apikey: anon!, Authorization: `Bearer ${anon}`, "Content-Type": "application/json" },
        body: JSON.stringify({ p_secret: sec }),
      });
      const [r, re] = await Promise.all([rpc("client_platform_stats"), rpc("client_platform_owner_emails")]);
      if (!r.ok) throw new Error("radar " + r.status);
      radar = await r.json();
      // Every login e-mail per owner (optional: older Radar without the RPC falls back to the latest e-mail).
      if (re.ok) radarEmails = await re.json().catch(() => []);
    } catch (e) { radarErr = String(e); }
    const radarOwners = radarOwnersByEmail(radar, radarEmails);

    // Live per-app feeds: POST {secret, people} to each column's endpoint.
    const mSecret = await cfg("matrix_stats_secret");
    const people = rows.filter((r) => r.section === "client").map((r) => ({ key: String(r.id), company: r.company, emails: r.emails || [] }));
    const liveBy: Record<string, Map<string, any>> = {};
    const liveErr: Record<string, string> = {};
    let socialOthers: string[] | null = null;
    await Promise.all(cols.filter((c) => c.endpoint).map(async (c) => {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 15000);
        const r = await fetch(c.endpoint, { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: mSecret, people }) });
        clearTimeout(t);
        const j = await r.json().catch(() => null);
        if (!r.ok || !j?.ok || !Array.isArray(j.results)) throw new Error(`${r.status}`);
        liveBy[c.key] = new Map(j.results.map((x: any) => [String(x.key), x]));
        if (c.key === "social" && Array.isArray(j.others)) socialOthers = j.others;
      } catch (e) { liveErr[c.key] = String(e); }
    }));

    const cellFor = (r: any, col: any): Cell => {
      if (liveBy[col.key]) {
        const x = liveBy[col.key].get(String(r.id));
        return x ? cellOf(!!x.ok, x.note) : { ok: false };
      }
      if (col.key === "radar") {
        if (radarErr) return { ok: false, note: "Radar unreachable", warn: true };
        const owners = radarOwnersFor(r.emails || [], radarOwners);
        if (!owners.length) return { ok: false, note: "no account" };
        const targets = owners.reduce((n: number, u: any) => n + (Number(u.targets) || 0), 0);
        return targets > 0 ? { ok: true, note: `${targets.toLocaleString("en-US")} profiles` } : { ok: false, note: "0 collected" };
      }
      const stale = liveErr[col.key] ? " (recorded)" : "";
      const c = (r.cells || {})[col.key];
      if (c && typeof c.ok === "boolean") { const o = cellOf(c.ok, (c.note || "") + stale); return o.ok ? { ...o, warn: !!stale || !!o.warn } : o; }
      if (LEGACY.has(col.key)) { const o = cellOf(!!r[col.key], (r[col.key + "_note"] || "") + stale); return o.ok ? { ...o, warn: !!stale || !!o.warn } : o; }
      return { ok: null };
    };

    const clients = rows.filter((r) => r.section === "client").map((r) => ({ ...r, cellsOut: cols.map((c) => cellFor(r, c)) }));
    const socialOnly: string[] = socialOthers ?? rows.filter((r) => r.section === "social_only").map((r) => r.company);

    const period = reportWeekLabel(reportWeek());
    const companies = [...new Set(clients.map((r) => r.company))];
    const full = companies.filter((co) => cols.every((_, i) => clients.some((r) => r.company === co && r.cellsOut[i].ok === true)));
    const isLive = (c: any) => (c.key === "radar" && !radarErr) || !!liveBy[c.key];
    const live = cols.filter(isLive).map((c) => c.label);
    const asOfCol = (k: string) => rows.reduce((m: string, r: any) => { const d = r.cells?.[k]?.as_of || r.manual_as_of || ""; return d > m ? d : m; }, "");
    const manual = cols.filter((c) => !isLive(c) && c.source !== "pending").map((c) => `${c.label} as of ${asOfCol(c.key)}` + (liveErr[c.key] ? " (live feed failed)" : ""));
    const pending = cols.filter((c) => c.source === "pending").map((c) => c.label);

    if (body.format === "json") {
      return json({
        ok: true,
        generated_at: new Date().toISOString(),
        period,
        columns: cols.map((c) => ({ key: c.key, label: c.label, live: isLive(c), pending: c.source === "pending" })),
        clients: clients.map((r) => ({ company: r.company, flexi_id: r.flexi_id || null, person: r.person, emails: r.emails || [], cells: r.cellsOut })),
        companies: companies.length,
        full,
        social_only: socialOnly,
        live,
        manual,
        pending,
        radar_error: radarErr || null,
        live_errors: liveErr,
      });
    }

    const head = `<tr>${[{ label: "Client / person" }, ...cols].map((h: any, i: number) =>
      `<th style="padding:8px 4px;border-bottom:2px solid #dfe5ee;font-size:11px;text-align:${i ? "center" : "left"};color:#152033">${esc(h.label)}${h.key && isLive(h) ? '<div style="font-size:9px;color:#138a4b;font-weight:600">LIVE</div>' : ""}</th>`).join("")}</tr>`;
    let rowsHtml = "", last = "";
    for (const r of clients) {
      if (r.company !== last) {
        rowsHtml += `<tr><td colspan="${cols.length + 1}" style="padding:8px 6px;background:#fdf2f2;font-weight:800;color:#a8281f">${esc(r.company)} <span style="font-weight:400;font-size:11px;color:#5d6b80">${esc(r.flexi_id || "")}</span></td></tr>`;
        last = r.company;
      }
      rowsHtml += `<tr><td style="padding:8px 6px;border-bottom:1px solid #dfe5ee"><div style="font-weight:600">${esc(r.person)}</div><div style="font-size:10px;color:#5d6b80">${esc((r.emails || []).join(" · "))}</div></td>${r.cellsOut.map(mark).join("")}</tr>`;
    }
    const chips = (xs: string[]) => xs.map((x) => `<span style="display:inline-block;border:1px solid #dfe5ee;border-radius:12px;padding:3px 10px;margin:0 6px 6px 0;font-size:12px">${esc(x)}</span>`).join("");

    const html = `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:900px;margin:0 auto;padding:20px 10px">
<div style="background:#fff;border:1px solid #dfe5ee;border-radius:12px;padding:18px;overflow-x:auto">
<div style="font-size:22px;font-weight:800;color:#152033">${esc(REPORT_TITLE)} · ${esc(period)}</div>
<p style="color:#5d6b80;margin:6px 0 14px;font-size:13px">${companies.length} clients, ${clients.length} people across ${cols.length} platforms.${full.length ? ` <b style="color:#152033">${full.map(esc).join(" and ")}</b> ${full.length > 1 ? "deliver" : "delivers"} on all of them.` : ""} Green = delivering, orange = delivering with a warning, red = no output. <a href="${BOARD_URL}" style="color:#FE1B04">Open the live board</a></p>
<table style="border-collapse:collapse;width:100%;font-size:13px;color:#152033">${head}${rowsHtml}</table>
${socialOnly.length ? `<div style="font-weight:800;margin:20px 0 6px">Other companies tracked in Social</div>${chips(socialOnly)}` : ""}
<p style="color:#8a96a8;font-size:11px;margin:18px 0 0;line-height:1.5">Live at send time: ${esc(live.join(", ") || "none")}${radarErr ? " (Radar failed: " + esc(radarErr) + ")" : ""}. Last recorded: ${esc(manual.join("; ") || "none")}${pending.length ? ". Not connected yet (shown as &ndash;): " + esc(pending.join(", ")) : ""}. Fallback copy sent by the task database.</p>
</div></div></body></html>`;

    if (body.dry) return new Response(html, { headers: { "Content-Type": "text/html" } });
    const to = body.testTo ? [body.testTo] : TO;
    // v5.5: health.gershon.ai's relayed subject/title are renamed by retitle() (subject.ts).
    // v5.4 subject standard: "Matrix by Gershon.AI - All clients - Client platform matrix - W46 · 9–15 Nov 2026"
    return sendMail(body, to, matrixSubject(period), html, FROM);
  } catch (e) {
    return json({ ok: false, error: String(e) }, 200);
  }
});
