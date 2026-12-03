import { ArrowRight, BookOpen, FileClock, GraduationCap, Search } from 'lucide-react'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { day, SearchBox, Toolbar } from '@/features/console/money-ui'
import { DetailSheet, LoadMore, StatusPill } from '@/features/console/ui'
import { useDebounced } from '@/features/org/ui'
import { type ContentFilters, type ContentRow, useQualityContent, useVersions } from '@/features/quality/api'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

type Kind = NonNullable<ContentFilters['kind']>
type State = NonNullable<ContentFilters['state']>
const PENDING: Record<string, string> = { draft: 'Draft changes', in_review: 'In review', changes_requested: 'Changes requested' }
const VERSION: Record<string, string> = { draft: 'Draft', in_review: 'In review', changes_requested: 'Changes requested', published: 'Live', retired: 'Replaced', rejected: 'Rejected' }

function Live({ r }: { r: ContentRow }) {
  return r.live_number ? (
    <span className="text-sm">
      Version {r.live_number}
      {r.published_at ? <span className="text-muted"> · {day(r.published_at)}</span> : null}
    </span>
  ) : (
    <span className="text-sm text-muted">Never published</span>
  )
}

/** /curriculum/quality/content (M34): what is live, from which version, and what is waiting; each
 * row opens its full version history. The same programmes and courses as the catalogue. */
export function ContentPage() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [kind, setKind] = useUrlState<Kind>('kind', '', { allowed: ['', 'program', 'course'] })
  const [state, setState] = useUrlState<State>('state', '', { allowed: ['', 'changes', 'in_review', 'never'] })
  const [open, setOpen] = useUrlState('history')
  const list = useQualityContent({ q, kind, state })
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const filtered = !!(q || kind || state)
  return (
    <div className="grid gap-6">
      <PageHeader title="Published content" description="What learners see now, which version it is, and what is waiting to go live." back={<BackLink fallback={{ to: '/curriculum/quality', label: 'Quality' }} />} />
      <Card>
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search by title" placeholder="Search by title" className="sm:max-w-xs" />
          <NativeSelect aria-label="Programmes or courses" value={kind} onChange={(e) => setKind(e.target.value as Kind)} className="w-auto">
            <option value="">Programmes and courses</option>
            <option value="program">Programmes</option>
            <option value="course">Short courses</option>
          </NativeSelect>
          <NativeSelect aria-label="Filter by state" value={state} onChange={(e) => setState(e.target.value as State)} className="w-auto">
            <option value="">Any state</option>
            <option value="changes">Unpublished changes</option>
            <option value="in_review">In review</option>
            <option value="never">Never published</option>
          </NativeSelect>
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading published content">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={filtered ? <Search /> : <FileClock />}
            title={filtered ? 'Nothing matches' : 'Nothing yet'}
            body={filtered ? 'Try another title or clear the filters.' : 'Programmes and courses appear here once they are created.'}
            action={filtered ? <Button variant="secondary" onClick={() => (setQText(''), setKind(''), setState(''))}>Clear filters</Button> : undefined}
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-2 p-3 md:hidden">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setOpen(r.id)} className="grid w-full gap-1.5 rounded-lg border border-border bg-surface p-3 text-left shadow-sm transition-colors duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="font-medium break-words">{r.title}</span>
                    <Live r={r} />
                    <span className="flex flex-wrap gap-1.5">
                      <Badge tone={r.kind === 'program' ? 'primary' : 'info'}>{r.kind === 'program' ? 'Programme' : 'Short course'}</Badge>
                      {r.pending ? <Badge tone="warning">{PENDING[r.pending]}</Badge> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <Th>Title</Th>
                    <Th>Live</Th>
                    <Th>Waiting</Th>
                    <Th className="text-right">Versions</Th>
                    <Th>
                      <span className="sr-only">History</span>
                    </Th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {rows.map((r) => (
                    <Tr key={r.id}>
                      <Td>
                        <span className="flex min-w-0 items-center gap-2">
                          {r.kind === 'program' ? <GraduationCap className="size-4 shrink-0 text-primary" aria-label="Programme" /> : <BookOpen className="size-4 shrink-0 text-info" aria-label="Short course" />}
                          <span className="max-w-[24rem] truncate font-medium">{r.title}</span>
                        </span>
                      </Td>
                      <Td>
                        <Live r={r} />
                      </Td>
                      <Td>{r.pending ? <Badge tone="warning">{PENDING[r.pending]}</Badge> : <span className="text-sm text-muted">–</span>}</Td>
                      <Td className="text-right tabular">{r.versions}</Td>
                      <Td className="text-right">
                        <Button size="sm" variant="ghost" onClick={() => setOpen(r.id)} aria-label={`Version history of ${r.title}`}>
                          History
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'item' : 'items'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
      <History id={open || null} onClose={() => setOpen('')} />
    </div>
  )
}

function History({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useVersions(id)
  const d = q.data
  return (
    <DetailSheet open={!!id} onOpenChange={(o) => o || onClose()} title={d?.title ?? 'Version history'} description="Newest first: who sent it, who approved it, and when it went live.">
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !d ? (
        <div className="grid gap-2" aria-busy="true" aria-label="Loading the history">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <div className="grid animate-reveal gap-4">
          <Link to={d.url} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Open the {d.kind === 'program' ? 'programme' : 'course'} <ArrowRight className="size-4" aria-hidden />
          </Link>
          <ol className="stagger relative grid gap-3 border-l border-border pl-4">
            {d.versions.map((v) => (
              <li key={v.id} className="relative">
                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-surface bg-primary" aria-hidden />
                <div className="rounded-lg border border-border p-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    Version {v.number} <StatusPill status={v.status} label={VERSION[v.status]} />
                    {v.is_major_change ? <Badge tone="warning">Major change</Badge> : null}
                    {v.requires_recompletion ? <Badge tone="info">Learners redo it</Badge> : null}
                  </p>
                  {v.change_summary ? <p className="mt-1 text-sm break-words">{v.change_summary}</p> : null}
                  <dl className="mt-2 grid gap-0.5 text-xs text-muted">
                    <div>
                      <dt className="inline">Started </dt>
                      <dd className="inline">{day(v.created_at)}</dd>
                    </div>
                    {v.submitted_at ? (
                      <div>
                        <dt className="inline">Sent </dt>
                        <dd className="inline">
                          {day(v.submitted_at)}
                          {v.submitted_by ? ` by ${v.submitted_by}` : ''}
                        </dd>
                      </div>
                    ) : null}
                    {v.reviewed_at ? (
                      <div>
                        <dt className="inline">Reviewed </dt>
                        <dd className="inline">
                          {day(v.reviewed_at)}
                          {v.reviewed_by ? ` by ${v.reviewed_by}` : ''}
                          {v.review_notes ? `: ${v.review_notes}` : ''}
                        </dd>
                      </div>
                    ) : null}
                    {v.published_at ? (
                      <div>
                        <dt className="inline">Went live </dt>
                        <dd className="inline">{day(v.published_at)}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </DetailSheet>
  )
}
