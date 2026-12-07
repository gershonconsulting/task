// Pure helpers for the board views: which projects count as completed, how a
// client column is narrowed to a subset of its projects, and the short id used
// to open one client (so no e-mail address ends up in a URL).

import type { BoardClient, BoardProject, ProjStatus } from './clientBoard';

/** A project is completed once every one of its tasks is done (the board's "Complete" status). */
export function isCompletedProject(p: Pick<BoardProject, 'status'>): boolean {
  return p.status === 'complete';
}

function rollupStatus(t: { total: number; done: number; overdue: number; inProgress: number }): ProjStatus {
  if (t.total > 0 && t.done === t.total) return 'complete';
  if (t.overdue > 0) return 'overdue';
  if (t.done > 0 || t.inProgress > 0) return 'active';
  return 'idle';
}

/** The same client, with its rollup recomputed over the given projects only. */
export function withProjects(c: BoardClient, projects: BoardProject[]): BoardClient {
  const total = projects.reduce((n, p) => n + p.total, 0);
  const done = projects.reduce((n, p) => n + p.done, 0);
  const overdue = projects.reduce((n, p) => n + p.overdue, 0);
  const inProgress = projects.reduce((n, p) => n + p.inProgress, 0);
  return {
    ...c, projects, total, done, overdue,
    pct: total > 0 ? Math.round((done / total) * 100) : 0,
    status: rollupStatus({ total, done, overdue, inProgress }),
  };
}

/** Each client narrowed to its projects in progress. Clients with none are kept (empty). */
export function activeOnly(clients: BoardClient[]): BoardClient[] {
  return clients.map(c => withProjects(c, c.projects.filter(p => !isCompletedProject(p))));
}

export function countCompleted(clients: BoardClient[]): number {
  return clients.reduce((n, c) => n + c.projects.filter(isCompletedProject).length, 0);
}

/** Short stable id for a client key (FNV-1a, base 36). */
export function clientId(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return 'c' + (h >>> 0).toString(36);
}

export function findClient(clients: BoardClient[], id: string): BoardClient | undefined {
  return clients.find(c => clientId(c.key) === id);
}
