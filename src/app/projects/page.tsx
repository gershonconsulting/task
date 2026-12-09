export const runtime = 'edge'

import Link from 'next/link'
import { getCurrentUser } from '@/lib/currentUser'
import AppShell from '@/components/AppShell'
import ClientBoard, { toCard, type BoardRow } from '@/components/ClientBoard'
import { loadBoardData, PROJECT_GROUPS } from '@/lib/clientBoard'
import { activeOnly, countCompleted } from '@/lib/boardFilter'

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ completed?: string }> }) {
  const user = await getCurrentUser()
  const showCompleted = (await searchParams).completed === '1'
  const data = await loadBoardData()

  // In progress only by default: a project leaves this view the moment it is completed.
  const completedCount = countCompleted(data.clients)
  const clients = showCompleted ? data.clients : activeOnly(data.clients).filter(c => c.projects.length > 0)
  const shown = clients.reduce((n, c) => n + c.projects.length, 0)

  // Rows are the four project groups.
  const rows: BoardRow[] = PROJECT_GROUPS.map(g => ({
    id: g,
    label: g,
    cells: clients.map(c => c.projects.filter(p => p.group === g).map(p => toCard(p))),
  }))

  return (
    <AppShell
      userName={user.name}
      userRole={user.role}
      pageTitle="Projects"
      pageSubtitle={showCompleted
        ? 'All engagements, completed included — OnBoarding, OnGoing, Closing, Internal'
        : 'Projects in progress — OnBoarding, OnGoing, Closing, Internal'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/projects/new"
            className="inline-block px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            + New Project
          </Link>
          <Link
            href={showCompleted ? '/projects' : '/projects?completed=1'}
            role="switch"
            aria-checked={showCompleted}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            <span className={`relative inline-block w-9 h-5 rounded-full transition ${showCompleted ? 'bg-indigo-600' : 'bg-slate-300'}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${showCompleted ? 'left-[18px]' : 'left-0.5'}`} />
            </span>
            Show completed projects
            <span className="text-xs text-slate-400 tabular-nums">({completedCount})</span>
          </Link>
        </div>
        <span className="text-xs text-slate-400 tabular-nums">
          {shown} project{shown === 1 ? '' : 's'}{showCompleted ? '' : ' in progress'} across {clients.length} client{clients.length === 1 ? '' : 's'}
        </span>
      </div>

      {data.projectCount === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg border border-dashed border-slate-300">
          <p className="text-slate-500 mb-4">No projects yet.</p>
          <Link href="/projects/new" className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold">
            Create the first one
          </Link>
        </div>
      ) : shown === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg border border-dashed border-slate-300">
          <p className="text-slate-500">No projects in progress.</p>
        </div>
      ) : (
        <ClientBoard clients={clients} rows={rows} maxHeight="calc(100vh - 17rem)" />
      )}
    </AppShell>
  )
}
