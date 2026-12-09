// Radar owner matching for the Client Platform Matrix (v5.5, 2026-12-07). Pure, no Deno globals.
// stats  = rows of radar RPC client_platform_stats   {owner_key, email (latest login), targets, ...}
// emails = rows of radar RPC client_platform_owner_emails {owner_key, email} (every login e-mail)
const lc = (s: unknown) => String(s ?? "").toLowerCase().trim();

export function radarOwnersByEmail(stats: any[], emails: any[] = []): Map<string, any[]> {
  const byKey = new Map<string, any>((stats || []).map((u: any) => [String(u.owner_key), u]));
  const out = new Map<string, any[]>();
  const add = (email: string, u: any) => {
    if (!email || !u) return;
    const list = out.get(email) || [];
    if (!list.includes(u)) list.push(u);
    out.set(email, list);
  };
  for (const u of stats || []) add(lc(u.email), u);
  for (const e of emails || []) add(lc(e.email), byKey.get(String(e.owner_key)));
  return out;
}

/** Distinct Radar owner accounts reachable from any of the person's e-mails. */
export function radarOwnersFor(personEmails: string[], byEmail: Map<string, any[]>): any[] {
  const seen = new Set<any>();
  for (const e of personEmails || []) for (const u of byEmail.get(lc(e)) || []) seen.add(u);
  return [...seen];
}
