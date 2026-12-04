import { BarChart3, Search } from 'lucide-react'

import { BackLink } from '@/components/layout/BackLink'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { day, Toolbar } from '@/features/console/money-ui'
import { LoadMore, StatusPill } from '@/features/console/ui'
import { type CohortReportFilters, type CohortReportRow, useCohortReport, useQualityProgrammes } from '@/features/quality/api'
import { useFill } from '@/lib/motion'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

type Status = NonNullable<CohortReportFilters['status']>
const pct = (n: number | null) => (n === null ? '–' : `${Math.round(n)}%`)

/** Off-the-job status as one stacked bar: on track, behind, at risk (no target is left grey). */
function OtjBar({ r }: { r: CohortReportRow }) {
  const { on_track, behind, at_risk, no_target } = r.otj
  const total = on_track + behind + at_risk + no_target
  const grow = useFill(1) // the bar fills from the left once shown (at once with reduced motion)
  if (!total) return <span className="text-sm text-muted">–</span>
  const part = (n: number) => `${(100 * n * grow) / total}%`
  const seg = 'transition-[width] duration-300 ease-out motion-reduce:transition-none'
  return (
    <div className="grid min-w-0 gap-1">
      <div className="flex h-2 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${on_track} on track, ${behind} behind, ${at_risk} at risk, ${no_target} with no target`}>
        <span className={`bg-chart-2 ${seg}`} style={{ width: part(on_track) }} />
        <span className={`bg-chart-3 ${seg}`} style={{ width: part(behind) }} />
        <span className={`bg-chart-4 ${seg}`} style={{ width: part(at_risk) }} />
      </div>
      <span className="text-xs text-muted tabular break-words">
        {on_track} on track · {behind} behind · {at_risk} at risk
      </span>
    </div>
  )
}

function Measure({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="grid min-w-0 gap-1">
      <span className="text-sm tabular font-medium">{pct(value)}</span>
      {value === null ? null : <Progress value={value} tone={value >= 80 ? 'success' : value >= 50 ? 'warning' : 'danger'} label={`${label}: ${pct(value)}`} />}
    </div>
  )
}

/** /curriculum/quality/reports (M34): how each cohort is doing. Completion, average progress,
 * off-the-job hours against the target (as each learner's record counts them) and attendance. */
export function ReportsPage() {
  const [programme, setProgramme] = useUrlState('programme')
  const [status, setStatus] = useUrlState<Status>('status', 'current', { allowed: ['', 'current', 'planned', 'open', 'running', 'finished', 'cancelled'] })
  const list = useCohortReport({ programme_id: programme || undefined, status })
  const programmes = useQualityProgrammes()
  const options = programmes.data ?? []
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const filtered = !!programme || status !== 'current'
  return (
    <div className="grid gap-6">
      <PageHeader title="Curriculum reports" description="Each cohort’s completion, off-the-job hours and attendance, from the learners’ own records." back={<BackLink fallback={{ to: '/curriculum/quality', label: 'Quality' }} />} />
      <Card>
        <Toolbar>
          {options.length ? (
            <NativeSelect aria-label="Programme" value={programme} onChange={(e) => setProgramme(e.target.value)} className="w-auto max-w-full">
              <option value="">All programmes</option>
              {options.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </NativeSelect>
          ) : null}
          <NativeSelect aria-label="Cohort status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-auto">
            <option value="current">Current cohorts</option>
            <option value="running">Running</option>
            <option value="open">Open</option>
            <option value="planned">Planned</option>
            <option value="finished">Finished</option>
            <option value="cancelled">Cancelled</option>
            <option value="">All cohorts</option>
          </NativeSelect>
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading reports">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={filtered ? <Search /> : <BarChart3 />}
            title={filtered ? 'No cohorts match' : 'No current cohorts'}
            body={filtered ? 'Try another programme or status.' : 'Cohorts appear here once they are planned in Delivery.'}
            action={filtered ? <Button variant="secondary" onClick={() => (setProgramme(''), setStatus('current'))}>Clear filters</Button> : undefined}
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3" aria-label="Cohorts">
              {rows.map((r) => (
                <li key={r.id} className="grid gap-4 rounded-lg border border-border bg-surface p-4 lg:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))] lg:items-center">
                  <div className="min-w-0">
                    <Link to={`/curriculum/cohorts/${r.id}`} className="font-semibold break-words hover:underline">
                      {r.name}
                    </Link>
                    <p className="truncate text-xs text-muted">{r.programme}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <StatusPill status={r.status} />
                      <span>
                        {day(r.start_date)}
                        {r.end_date ? ` to ${day(r.end_date)}` : ''}
                      </span>
                    </p>
                  </div>
                  <div className="grid gap-0.5">
                    <span className="text-xs text-muted">Learners</span>
                    <span className="text-sm tabular font-medium">
                      {r.learners} <span className="font-normal text-muted">· {r.completed} completed</span>
                    </span>
                  </div>
                  <div className="grid gap-0.5">
                    <span className="text-xs text-muted">Average progress</span>
                    <Measure label="Average progress" value={r.avg_progress_pct} />
                  </div>
                  <div className="grid gap-0.5">
                    <span className="text-xs text-muted">Off-the-job hours</span>
                    <OtjBar r={r} />
                  </div>
                  <div className="grid gap-0.5">
                    <span className="text-xs text-muted">Attendance{r.sessions_held ? ` (${r.sessions_held} sessions)` : ''}</span>
                    <Measure label="Attendance" value={r.attendance_pct} />
                  </div>
                </li>
              ))}
            </ul>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'cohort' : 'cohorts'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
    </div>
  )
}
