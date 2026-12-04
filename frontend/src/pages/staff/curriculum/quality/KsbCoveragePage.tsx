import { ArrowRight, CheckCircle2, ChevronDown, ListChecks } from 'lucide-react'
import { useState } from 'react'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { KSB_KINDS } from '@/features/programs/api'
import { useKsbCoverage } from '@/features/quality/api'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'

/** /curriculum/quality/ksb-coverage (M34): for every programme linked to a standard, how many of its
 * KSBs a component evidences, and which ones none does yet. Programmes with gaps first. */
export function KsbCoveragePage() {
  const q = useKsbCoverage()
  const [open, setOpen] = useState<string | null>(null)
  const d = q.data
  return (
    <div className="grid gap-6">
      <PageHeader
        title="KSB coverage"
        description="Which knowledge, skills and behaviours no component evidences yet. Map them on the programme’s KSBs tab."
        back={<BackLink fallback={{ to: '/curriculum/quality', label: 'Quality' }} />}
      />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !d ? (
        <div className="grid gap-3" aria-busy="true" aria-label="Loading KSB coverage">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : !d.items.length ? (
        <Card>
          <EmptyState icon={<ListChecks />} title="No programme has a standard yet" body="Choose a KSB standard on a programme’s KSBs tab, and its coverage appears here." />
        </Card>
      ) : (
        <div className="grid animate-reveal gap-3">
          <ul className="stagger grid gap-3" aria-label="Programmes">
            {d.items.map((r) => {
              const pct = r.total ? Math.round((100 * r.mapped) / r.total) : 100
              const expanded = open === r.programme_id
              return (
                <li key={r.programme_id} className="rounded-lg border border-border bg-surface shadow-sm">
                  <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className="break-words">{r.programme}</span>
                        <Badge tone="neutral">{r.standard_code}</Badge>
                      </p>
                      <p className="truncate text-xs text-muted">{r.standard_title}</p>
                      <div className="mt-3 flex items-center gap-3">
                        <Progress value={pct} tone={r.gaps.length ? 'warning' : 'success'} label={`${r.programme}: ${pct}% covered`} className="h-2 max-w-sm" />
                        <span className="shrink-0 text-sm tabular text-muted">
                          {r.mapped} of {r.total} covered
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {r.gaps.length ? (
                        <button
                          type="button"
                          onClick={() => setOpen(expanded ? null : r.programme_id)}
                          aria-expanded={expanded}
                          aria-controls={`gaps-${r.programme_id}`}
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-warning transition-colors duration-150 hover:bg-warning-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {r.gaps.length} not covered <ChevronDown className={cn('size-4 transition-transform duration-200 motion-reduce:transition-none', expanded && 'rotate-180')} aria-hidden />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                          <CheckCircle2 className="size-4" aria-hidden /> All covered
                        </span>
                      )}
                      <Link to={`/curriculum/programs/${r.programme_id}?tab=ksbs`} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium text-primary hover:underline">
                        Map KSBs <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    </div>
                  </div>
                  {expanded ? (
                    <ul id={`gaps-${r.programme_id}`} className="stagger grid animate-reveal gap-2 border-t border-border p-4">
                      {r.gaps.map((g) => (
                        <li key={g.id} className="flex gap-3 text-sm">
                          <span className="w-10 shrink-0 font-semibold text-warning tabular">{g.code}</span>
                          <span className="min-w-0 flex-1">
                            {g.text} <span className="text-xs text-muted">· {KSB_KINDS[g.kind] ?? g.kind}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {d.without_standard ? (
            <p className="text-sm text-muted">
              {d.without_standard} {d.without_standard === 1 ? 'programme has' : 'programmes have'} no KSB standard yet.
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
