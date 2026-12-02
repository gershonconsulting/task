// v5.4 Gershon.AI subject standard (2026-12-01): TOOL by Gershon.AI - CLIENT - What - Major elements.
// The matrix covers every client: "Matrix by Gershon.AI - All clients - Client platform matrix - W46 · 9–15 Nov 2026".
import { gaSubject } from "../_shared/ga-subject.js";

export function matrixSubject(period: string): string {
  return gaSubject("Matrix", "All clients", "Client platform matrix", String(period).split(" · "));
}
