import { ClipboardList, Video } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LoadMore } from '@/features/console/ui'
import { useTeachingPast } from '@/features/teaching/api'
import { useUrlState } from '@/lib/url-state'

import { SessionList } from './parts'

const COPY = {
  registers: {
    title: 'Registers',
    description: 'Your groups’ sessions that have happened. Take a register, or correct one. Teams attendance fills in by itself where it’s connected.',
    tabs: [
      ['to_take', 'To take'],
      ['done', 'Taken'],
    ],
    empty: { to_take: ['Every register is taken', 'Sessions show here once they start, until someone is marked.'], done: ['No registers yet', 'Registers you take show here.'] },
    Icon: ClipboardList,
  },
  recordings: {
    title: 'Recordings',
    description: 'Recordings of your groups’ sessions. Teams copies them by itself where it’s connected; otherwise upload the video here.',
    tabs: [
      ['', 'All sessions'],
      ['missing', 'No recording yet'],
    ],
    empty: { '': ['No sessions yet', 'Sessions show here once they have happened.'], missing: ['Every session has a recording', 'Sessions without a recording show here.'] },
    Icon: Video,
  },
} as const

/** /teaching/registers and /teaching/recordings (M32): my groups' past sessions, newest first. */
export function TeachingPastPage({ kind }: { kind: 'registers' | 'recordings' }) {
  const c = COPY[kind]
  const allowed = c.tabs.map(([v]) => v) as string[]
  const [state, setState] = useUrlState('state', allowed[0], { allowed })
  const q = useTeachingPast(kind, state)
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  const total = q.data?.pages[0]?.total
  const [emptyTitle, emptyBody] = (c.empty as Record<string, readonly [string, string]>)[state] ?? c.empty[allowed[0] as never]
  return (
    <div className="grid gap-6">
      <PageHeader title={c.title} description={c.description} />
      <Tabs value={state} onValueChange={setState}>
        <TabsList aria-label={c.title}>
          {c.tabs.map(([v, label]) => (
            <TabsTrigger key={v} value={v}>
              {label}
              {v === state && total != null ? <Badge tone="neutral">{total}</Badge> : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Card className="overflow-hidden">
        {q.error ? (
          <LoadError error={q.error} need="Teach groups" onRetry={() => void q.refetch()} />
        ) : q.isLoading ? (
          <div className="grid gap-2 p-4" aria-busy="true" aria-label={`Loading ${c.title.toLowerCase()}`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : (
          <div className="animate-reveal">
            <SessionList sessions={rows} actions={[kind === 'registers' ? 'register' : 'recording']} empty={<EmptyState icon={<c.Icon />} title={emptyTitle} body={emptyBody} />} />
            {rows.length ? <LoadMore shown={rows.length} noun={rows.length === 1 ? 'session' : 'sessions'} hasMore={!!q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => void q.fetchNextPage()} /> : null}
          </div>
        )}
      </Card>
    </div>
  )
}

export const RegistersPage = () => <TeachingPastPage kind="registers" />
export const RecordingsPage = () => <TeachingPastPage kind="recordings" />
