// Spotlight by Gershon.AI — posts the next quote image to every connected Blotato account.
// Secret: BLOTATO_API_KEY. Cron token lives in public.spotlight_settings (service-role only). Runs daily via pg_cron + pg_net.
import { createClient } from "jsr:@supabase/supabase-js@2";

const B = "https://backend.blotato.com/v2";
const KEY = Deno.env.get("BLOTATO_API_KEY") ?? "";
const H = { "blotato-api-key": KEY, "Content-Type": "application/json" };
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const bget = async (p: string) => (await fetch(B + p, { headers: H })).json();

// First comment on our own post: the call to action + link (keeps links out of the post body, better reach on LinkedIn).
const CTA = "Book a 20-minute call: https://www.gershonconsulting.com/calendar";

// Not posted to: YouTube takes video only; the others were ruled out by Olivier on 2026-12-23.
const SKIP = ["youtube", "pinterest", "bluesky", "telegram", "slack", "discord", "other"];

function caption(text: string, author: string, platform: string, comment = "") {
  const q = text.replaceAll("*", "");
  const tags = "#business #leadership #entrepreneurship #sales #USexpansion";
  const base = `“${q}”\n— ${author}`;
  if (platform === "twitter") return `${base}\n\n#business #leadership`;
  // LinkedIn & TikTok: Blotato can't comment there, so the comment + calendar link go in the caption
  if (platform === "linkedin" || platform === "tiktok") return `${base}\n\n${comment}\n\n${tags}`;
  // Google Business: no hashtags; the link is a button on the post
  if (platform === "googlebusiness") return `${base}\n\nGershon Consulting helps global companies build their U.S. sales pipeline since 2013.`;
  return `${base}\n\nGershon Consulting helps global companies build their U.S. sales pipeline since 2013.\ngershonconsulting.com\n\n${tags}`;
}

Deno.serve(async (req) => {
  const { data: tok } = await sb.from("spotlight_settings").select("value").eq("key", "cron_token").single();
  const given = req.headers.get("x-cron-token");
  if (!tok?.value || given !== tok.value) return new Response("forbidden", { status: 403 });
  const params = new URL(req.url).searchParams;
  const dry = params.get("dry") === "1";
  if (params.get("report") === "1") {
    const since = new Date(Date.now() - 2 * 86400000).toISOString();
    const list = await bget(`/posts?since=${encodeURIComponent(since)}&limit=50`);
    return Response.json((list.items ?? []).map((x: any) => ({ id: x.id, time: x.postTime, account: x.account?.name, platform: x.account?.platform ?? x.platform, state: x.state?.type, url: x.state?.postUrl ?? null, error: x.state?.errorMessage ?? x.state?.message ?? null })));
  }
  // next quote = least-posted, then oldest, then lowest n
  const { data: q } = await sb.from("spotlight_quotes").select("*").eq("active", true)
    .order("post_count").order("last_posted_at", { nullsFirst: true }).order("n").limit(1).single();
  if (!q) return Response.json({ skipped: "no active quote (review not applied yet)" });
  if (!KEY) return Response.json({ skipped: "BLOTATO_API_KEY not set" });
  const FIRST_COMMENT = `${q.comment ?? "Building your U.S. sales pipeline?"}\n\n${CTA}`;

  // upload image to Blotato
  const img = sb.storage.from("spotlight").getPublicUrl(q.image_path).data.publicUrl;
  const head = await fetch(img, { method: "HEAD" });
  if (!head.ok) {
    await sb.from("spotlight_runs").insert({ quote_n: q.n, status: "skipped", detail: { reason: "image missing", img } });
    return Response.json({ skipped: "image missing", img });
  }
  const media = await (await fetch(B + "/media", { method: "POST", headers: H, body: JSON.stringify({ url: img }) })).json();
  if (!media?.url) {
    await sb.from("spotlight_runs").insert({ quote_n: q.n, status: "skipped", detail: { reason: "blotato media upload failed", media } });
    return Response.json({ skipped: "media upload failed", media });
  }
  const mediaUrls = [media.url];

  const accounts = (await bget("/users/me/accounts")).items ?? [];
  const results: unknown[] = [];
  for (const a of accounts) {
    const p = a.platform;
    if (SKIP.includes(p)) continue;
    const targets: Record<string, unknown>[] = [];
    if (p === "facebook" || p === "linkedin" || p === "googlebusiness") {
      // LinkedIn: the personal profile (no pageId) always gets the quote, plus every connected company page
      if (p === "linkedin") targets.push({ targetType: p });
      const subs = (await bget(`/users/me/accounts/${a.id}/subaccounts`).catch(() => ({}))).items ?? [];
      for (const s of subs as { id: string }[]) {
        targets.push(p === "googlebusiness"
          ? { targetType: p, locationId: s.id, callToAction: { actionType: "LEARN_MORE", url: "https://www.gershonconsulting.com/calendar" } }
          : { targetType: p, pageId: s.id });
      }
    } else if (p === "tiktok") {
      targets.push({ targetType: p, privacyLevel: "PUBLIC_TO_EVERYONE", disabledComments: false, disabledDuet: false, disabledStitch: false, isBrandedContent: false, isYourBrand: true, isAiGenerated: false, autoAddMusic: true });
    } else targets.push({ targetType: p });
    // Facebook & Instagram: Blotato posts the first comment natively right after publish
    for (const t of targets) if (p === "facebook" || p === "instagram") t.firstComment = FIRST_COMMENT;

    for (const target of targets) {
      const content: Record<string, unknown> = { text: caption(q.text, q.author, p, FIRST_COMMENT), mediaUrls, platform: p };
      // X & Threads: the comment is posted as our own first reply under the post
      if (["twitter", "threads"].includes(p)) content.additionalPosts = [{ text: FIRST_COMMENT, mediaUrls: [] }];
      const body = { post: { accountId: a.id, content, target } };
      if (dry) { results.push({ dry: true, ...body }); continue; }
      const r = await fetch(B + "/posts", { method: "POST", headers: H, body: JSON.stringify(body) });
      results.push({ platform: p, accountId: a.id, account: a.username, page: target.pageId ?? target.locationId ?? null, status: r.status, body: await r.json().catch(() => null) });
    }
  }
  // Record the quote as used right after sending. Until v8 this came after the wait below: the
  // request timed out (504) every day, and a stop during the wait would have posted the quote again.
  const ok = results.every((r: any) => r.dry || r.status === 201);
  if (!dry) await sb.from("spotlight_quotes").update({ post_count: q.post_count + 1, last_posted_at: new Date().toISOString() }).eq("n", q.n);
  const { data: run } = await sb.from("spotlight_runs").insert({ quote_n: q.n, status: dry ? "dry" : ok ? "ok" : "partial", detail: results }).select("id").single();
  // Then follow each post in the background and add its public link to the same run.
  const follow = async () => {
    await Promise.all((results as any[]).map(async (r) => {
      const sid = r.body?.postSubmissionId; if (r.status !== 201 || !sid) return;
      for (let i = 0; i < 9; i++) {
        await new Promise((done) => setTimeout(done, 15000));
        const st = await bget(`/posts/${sid}`).catch(() => null);
        if (st?.status === "failed") { r.state = "failed"; r.error = st.errorMessage; break; }
        if (st?.status === "published") { r.state = "published"; r.url = st.publicUrl ?? null; break; }
      }
      if (run?.id) await sb.from("spotlight_runs").update({ detail: results }).eq("id", run.id);
    }));
  };
  // @ts-ignore EdgeRuntime is provided by Supabase
  if (!dry) EdgeRuntime.waitUntil(follow());
  return Response.json({ quote: q.n, ok, results });
});

