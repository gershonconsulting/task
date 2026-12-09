// v5.4 Gershon.AI subject standard (2026-12-01): TOOL by Gershon.AI - CLIENT - What - Major elements.
// The matrix covers every client: "Matrix by Gershon.AI - All clients - Client platform matrix - W46 · 9–15 Nov 2026".
import { gaSubject } from "../_shared/ga-subject.js";

export function matrixSubject(period: string): string {
  return gaSubject("Matrix", "All clients", "Client platform matrix", String(period).split(" · "));
}

// v5.5 (Olivier, 2026-12-07): the weekly report is titled
// "Client by Gershon.ai ; Platforms Status · W49 · 30 Nov – 6 Dec 2026" (subject and heading).
export const REPORT_TITLE = "Client by Gershon.ai ; Platforms Status";
const OLD_TITLE = "Client Platform Matrix";

/** Rename health.gershon.ai's relayed e-mail: subject prefix, the visible heading and the html <title>. */
export function retitle(subject: string, html: string): { subject: string; html: string } {
  const s = String(subject ?? "");
  // 2026-12-08: the subject follows the Gershon.AI standard (heading keeps Olivier's title).
  // "Client Platform Matrix · W49 · 30 Nov – 6 Dec 2026" -> "Client by Gershon.AI - All clients - Platforms status week 49 - 30 Nov – 6 Dec 2026"
  const m = s.startsWith(OLD_TITLE + " · ") ? s.slice(OLD_TITLE.length + 3) : s.startsWith(REPORT_TITLE + " · ") ? s.slice(REPORT_TITLE.length + 3) : null;
  let newSubject = s;
  if (m !== null) {
    const parts = m.split(" · ").map((x) => x.trim()).filter(Boolean);
    const wk = /^W(\d{1,2})$/i.exec(parts[0] || "");
    newSubject = gaSubject("Client", "All clients", wk ? `Platforms status week ${Number(wk[1])}` : "Platforms status", wk ? parts.slice(1) : parts);
  }
  const newHtml = String(html ?? "").split(OLD_TITLE + " · ").join(REPORT_TITLE + " · ");
  return { subject: newSubject, html: newHtml };
}
