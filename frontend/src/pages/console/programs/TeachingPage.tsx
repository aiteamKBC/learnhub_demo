import { CalendarClock, School, Users } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyTeaching } from '@/features/programs/api'
import { Link } from '@/lib/router'
import { sessionWhen, timetable } from '@/lib/schedule'

/** /teaching/groups: a tutor's groups (M20). A card opens the group (M32): learners, sessions and messages. */
export function ConsoleTeachingPage() {
  const q = useMyTeaching()
  return (
    <div className="grid gap-6">
      <PageHeader title="My groups" description="The groups you tutor. Open one to see its learners, run its sessions or message it." />
      {q.error ? (
        <LoadError error={q.error} need="Teach groups" onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <div className="grid gap-4 sm:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : !q.data.length ? (
        <EmptyState icon={<School />} title="No groups yet" body="When a cohort manager makes you a group's tutor, it appears here." />
      ) : (
        <ul className="stagger grid gap-4 sm:grid-cols-2 animate-reveal">
          {q.data.map((g) => (
            <li key={g.id} className="min-w-0">
              <Card className="h-full">
                <Link to={`/teaching/groups/${g.id}`} className="grid h-full w-full gap-1.5 rounded-lg p-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className="text-xs font-medium text-muted">
                    {g.program_title}, {g.cohort_name}
                  </span>
                  <span className="font-semibold break-words">{g.name}</span>
                  <span className="text-sm text-muted">{timetable(g)}</span>
                  <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5 shrink-0" aria-hidden /> {g.learner_count} {g.learner_count === 1 ? 'learner' : 'learners'}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular">
                      <CalendarClock className="size-3.5 shrink-0" aria-hidden /> {g.next_session_at ? `Next: ${sessionWhen(g.next_session_at)}` : 'No session planned'}
                    </span>
                  </span>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
