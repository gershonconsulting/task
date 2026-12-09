-- Weekly platform status report (Olivier 2026-12-07): add Talking Points and Gauge columns.
-- Run in the TASK project. Talking Points goes live as soon as talkingpoints.gershon.ai serves
-- /api/matrix-stats (merge of talkingpoints PR); Gauge stays 'pending' (grey, "Not connected yet")
-- until gauge.gershon.ai is redeployed with /api/matrix-stats, then run the UPDATE at the bottom.
insert into client_platform_columns (key, label, url, sort, source, active, endpoint)
values
  ('talkingpoints', 'Talking Points', 'https://talkingpoints.gershon.ai', 55, 'live', true, 'https://talkingpoints.gershon.ai/api/matrix-stats'),
  ('gauge', 'Gauge', 'https://gauge.gershon.ai', 57, 'pending', true, null)
on conflict (key) do update set label = excluded.label, url = excluded.url, sort = excluded.sort,
  source = excluded.source, active = excluded.active, endpoint = excluded.endpoint;

-- After the Gauge redeploy:
-- update client_platform_columns set source = 'live', endpoint = 'https://gauge.gershon.ai/api/matrix-stats' where key = 'gauge';

-- RADAR project (pkzeeqehwmtnqxdpdesl), applied 2026-12-07 as migration client_platform_owner_emails:
-- public.client_platform_owner_emails(p_secret) -> (owner_key, email) for every login e-mail of each owner;
-- auth delegated to client_platform_stats. Used by edge function v5.5 (radar.ts).
