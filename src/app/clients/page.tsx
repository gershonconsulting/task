export const runtime = 'edge'

import Link from 'next/link'
import { getCurrentUser } from '@/lib/currentUser'
import AppShell from '@/components/AppShell'
import ClientBoard, { toCard, type BoardRow } from '@/components/ClientBoard'
import { loadBoardData } from '@/lib/clientBoard'
import { activeOnly, clientId, findClient } from '@/lib/boardFilter'

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const user = await getCurrentUser()
  const picked = (await searchParams).client
  const data = await loadBoardData()

  // A client name was clicked: that client alone, with its projects in progress only.
  const one = picked ? findClient(data.clients, picked) : undefined
  const clients = one ? activeOnly([one]) : data.clients

  // No rows here — the whole portfolio in one band, cards open to show who is on each project.
  const rows: BoardRow[] = [{
    id: 'all',
    label: null,
    cells: clients.map(c => c.projects.map(p => toCard(p, { detail: true }))),
  }]

  return (
    <AppShell
      userName={user.name}
      userRole={user.role}
      pageTitle={one ? one.name : 'By Client'}
      pageSubtitle={one
        ? 'Projects in progress for this client'
        : 'One column per client — click a client name to see its projects in progress'}
    >
      {picked && (
        <Link href="/clients" className="inline-block mb-3 text-sm font-medium text-indigo-600 hover:text-indigo-800">
          ← All clients
        </Link>
      )}
      {picked && !one ? (
        <p className="text-slate-500 text-sm">Client not found.</p>
      ) : (
        <ClientBoard
          clients={clients}
          rows={rows}
          clientHref={one ? undefined : c => `/clients?client=${clientId(c.key)}`}
          emptyLabel={one ? 'No active projects' : undefined}
        />
      )}
    </AppShell>
  )
}
