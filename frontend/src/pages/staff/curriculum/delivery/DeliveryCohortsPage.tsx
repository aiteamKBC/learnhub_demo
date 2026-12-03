import { CalendarX, Layers, Search, UserX } from 'lucide-react'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore, StatusPill } from '@/features/console/ui'
import { type DeliveryCohortFilters, type DeliveryCohortRow, useDeliveryCohorts } from '@/features/curriculum/api'
import { useDebounced } from '@/features/org/ui'
import { COHORT_STATUS } from '@/features/programs/api'
import { dayRange } from '@/lib/schedule'
import { Link, useNavigate } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

type Status = NonNullable<DeliveryCohortFilters['status']>

function Flags({ c }: { c: DeliveryCohortRow }) {
  const live = c.status === 'planned' || c.status === 'open' || c.status === 'running'
  if (!live) return null
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {c.groups_without_tutor ? (
        <Badge tone="danger">
          <UserX className="size-3" aria-hidden /> {c.groups_without_tutor} without a tutor
        </Badge>
      ) : null}
      {!c.sessions_planned && c.groups ? (
        <Badge tone="warning">
          <CalendarX className="size-3" aria-hidden /> No sessions planned
        </Badge>
      ) : null}
      {!c.groups ? <Badge tone="warning">No groups yet</Badge> : null}
    </span>
  )
}

const learners = (c: DeliveryCohortRow) => `${c.learners.toLocaleString('en-GB')}${c.capacity ? ` of ${c.capacity.toLocaleString('en-GB')}` : ''}`

/** /curriculum/delivery/cohorts (M31): every cohort across programmes, newest start first. */
export function DeliveryCohortsPage() {
  const navigate = useNavigate()
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [status, setStatus] = useUrlState<Status>('status', 'current', { allowed: ['', 'current', 'planned', 'open', 'running', 'finished', 'cancelled'] })
  const [programme, setProgramme] = useUrlState('programme')
  const list = useDeliveryCohorts({ q, status, programme_id: programme || undefined })
  const first = list.data?.pages[0]
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const filtered = !!(q || programme || status !== 'current')

  return (
    <div className="grid gap-6">
      <PageHeader title="Cohorts" description="Every cohort across your programmes: dates, groups, learners and what still needs setting up." back={<BackLink fallback={{ to: '/curriculum/delivery', label: 'Delivery' }} />} />
      <Card>
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search cohorts" placeholder="Cohort or programme" className="sm:max-w-xs" />
          <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-auto">
            <option value="current">Planned, open or running</option>
            <option value="">All statuses</option>
            {Object.entries(COHORT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </NativeSelect>
          {first?.programmes.length ? (
            <NativeSelect aria-label="Filter by programme" value={programme} onChange={(e) => setProgramme(e.target.value)} className="w-auto max-w-[16rem]">
              <option value="">All programmes</option>
              {first.programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </NativeSelect>
          ) : null}
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading cohorts">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={filtered ? <Search /> : <Layers />}
            title={filtered ? 'No cohorts match' : 'No cohorts yet'}
            body={filtered ? 'Try another search or clear the filters.' : 'Add a cohort from a programme’s page to start teaching it.'}
            action={
              filtered ? (
                <Button variant="secondary" onClick={() => (setQText(''), setStatus('current'), setProgramme(''))}>
                  Clear filters
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => navigate('/curriculum/catalogue?kind=program')}>
                  Open programmes
                </Button>
              )
            }
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3 md:hidden">
              {rows.map((c) => (
                <li key={c.id}>
                  <Link to={c.url} className="block rounded-lg border border-border bg-surface p-3 shadow-sm transition-colors duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{c.name}</span>
                        <span className="block truncate text-xs text-muted">{c.programme_title}</span>
                      </span>
                      <StatusPill status={c.status} label={COHORT_STATUS[c.status]} />
                    </span>
                    <span className="mt-2 block text-xs text-muted">
                      {dayRange(c.start_date, c.end_date)} · {c.groups} {c.groups === 1 ? 'group' : 'groups'} · {learners(c)} learners
                    </span>
                    <span className="mt-2 block">
                      <Flags c={c} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <Th>Cohort</Th>
                    <Th>Dates</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Groups</Th>
                    <Th className="text-right">Learners</Th>
                    <Th>Needs</Th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {rows.map((c) => (
                    <Tr key={c.id} className="cursor-pointer" onClick={() => navigate(c.url)}>
                      <Td>
                        <Link to={c.url} className="block max-w-[18rem] truncate font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                          {c.name}
                        </Link>
                        <span className="block max-w-[18rem] truncate text-xs text-muted">{c.programme_title}</span>
                      </Td>
                      <Td className="text-sm whitespace-nowrap">{dayRange(c.start_date, c.end_date)}</Td>
                      <Td>
                        <StatusPill status={c.status} label={COHORT_STATUS[c.status]} />
                      </Td>
                      <Td className="text-right tabular">{c.groups}</Td>
                      <Td className="text-right tabular">{learners(c)}</Td>
                      <Td>
                        <Flags c={c} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'cohort' : 'cohorts'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
    </div>
  )
}
