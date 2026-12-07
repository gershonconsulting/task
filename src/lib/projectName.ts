// Project names follow one format: `COMPANY NAME - PROJECT`.

/** "Amphasys AG" + "Lead Generation" -> "Amphasys AG - Lead Generation". Empty until both are known. */
export function autoProjectName(company: string | null | undefined, projectLabel: string | null | undefined): string {
  const c = (company ?? '').trim();
  const l = (projectLabel ?? '').trim();
  return c && l ? `${c} - ${l}` : '';
}

/** The company part of a stored project name ("Amphasys AG - Lead Generation" -> "Amphasys AG"). */
export function companyFromProjectName(name: string | null | undefined): string {
  return (name ?? '').split(/\s[-–—|]\s/)[0].trim();
}

/**
 * The company behind a set of project names: strip the " - project" part, drop
 * names that are only a service label, keep the most common (shortest on a tie).
 */
export function companyFromProjectNames(names: string[], serviceLabels: string[] = []): string {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const skip = new Set(serviceLabels.map(norm));
  const pool = names.map(companyFromProjectName).filter(n => n && !skip.has(norm(n)));
  if (pool.length === 0) return '';
  const count = new Map<string, number>();
  for (const n of pool) count.set(n, (count.get(n) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
}
