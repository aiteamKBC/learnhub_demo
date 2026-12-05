import { BookOpen, FilePenLine, GraduationCap, Plus, Search } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CourseThumb } from '@/components/ui/course-thumb'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type CatalogueFilters, type CatalogueRow, useCatalogue } from '@/features/curriculum/api'
import { day, SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore, StatusPill } from '@/features/console/ui'
import { useDebounced } from '@/features/org/ui'
import { Link, useNavigate } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'
import { CompanyCourseDialog, NewProgram } from '@/pages/console/programs/programme-parts'

type Kind = NonNullable<CatalogueFilters['kind']>
type Status = NonNullable<CatalogueFilters['status']>
const STATUS: Record<CatalogueRow['status'], string> = { draft: 'Draft', in_review: 'In review', published: 'Published', unlisted: 'Unlisted', archived: 'Archived' }

function KindBadge({ kind }: { kind: CatalogueRow['kind'] }) {
  return kind === 'program' ? (
    <Badge tone="primary">
      <GraduationCap className="size-3" aria-hidden /> Programme
    </Badge>
  ) : (
    <Badge tone="info">
      <BookOpen className="size-3" aria-hidden /> Short course
    </Badge>
  )
}

function Status({ r }: { r: CatalogueRow }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusPill status={r.status} label={STATUS[r.status]} />
      {r.unpublished_changes ? (
        <Badge tone="warning">
          <FilePenLine className="size-3" aria-hidden /> Unpublished changes
        </Badge>
      ) : null}
    </span>
  )
}

/** /curriculum/catalogue (M30): everything the provider teaches, programmes and its own short
 * courses, in one list. A programme opens its page (cohorts, structure, KSBs); a course opens
 * the builder. With `free` it is Library > Free courses (M33): the provider's free short courses. */
export function CataloguePage({ free = false }: { free?: boolean }) {
  const navigate = useNavigate()
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [kindParam, setKind] = useUrlState<Kind>('kind', '', { allowed: ['', 'program', 'course'] })
  const kind: Kind = free ? 'course' : kindParam
  const [status, setStatus] = useUrlState<Status>('status', '', { allowed: ['', 'draft', 'in_review', 'published', 'unlisted', 'archived'] })
  const list = useCatalogue({ q, kind, status, price: free ? 'free' : '' })
  const first = list.data?.pages[0]
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const [newProgramme, setNewProgramme] = useState(false)
  const [newCourse, setNewCourse] = useState(false)
  const filtered = !!(q || status || (kind && !free))
  const counts = first?.counts
  const both = !free && counts?.programmes != null && counts?.courses != null

  return (
    <div className="grid gap-6">
      <PageHeader
        title={free ? 'Free courses' : 'Programmes and courses'}
        description={free ? 'Your own short courses that anyone can take for free. A course is free when its price is set to free.' : 'Everything you teach: programmes taught in cohorts, and your own short courses.'}
        actions={
          first ? (
            <div className="flex flex-wrap gap-2">
              {first.can_create_course && !free ? (
                <Button variant="secondary" onClick={() => setNewCourse(true)}>
                  <Plus /> New short course
                </Button>
              ) : null}
              {first.can_create_programme && !free ? (
                <Button onClick={() => setNewProgramme(true)}>
                  <Plus /> New programme
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
      />
      <Card>
        {both ? (
          <Tabs value={kind} onValueChange={(v) => setKind(v as Kind)}>
            <div className="px-5 pt-3">
              <TabsList aria-label="What to show">
                <TabsTrigger value="">All</TabsTrigger>
                <TabsTrigger value="program">
                  <GraduationCap /> Programmes <Badge tone="neutral">{counts!.programmes}</Badge>
                </TabsTrigger>
                <TabsTrigger value="course">
                  <BookOpen /> Short courses <Badge tone="neutral">{counts!.courses}</Badge>
                </TabsTrigger>
              </TabsList>
            </div>
          </Tabs>
        ) : null}
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search programmes and courses" placeholder="Search by title" className="sm:max-w-xs" />
          <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-auto">
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="in_review">In review</option>
            <option value="published">Published</option>
            <option value="unlisted">Unlisted</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading programmes and courses">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={filtered ? <Search /> : <GraduationCap />}
            title={filtered ? 'Nothing matches' : free ? 'No free courses yet' : 'Nothing here yet'}
            body={
              filtered
                ? 'Try another title or clear the filters.'
                : free
                  ? 'Make one of your short courses free on its price settings, and it appears here.'
                  : first?.can_create_programme || first?.can_create_course
                  ? `Create ${first.can_create_programme && first.can_create_course ? 'a programme or a short course' : first.can_create_programme ? 'a programme' : 'a short course'} to start.`
                  : 'Programmes appear here once the curriculum team creates them.'
            }
            action={
              filtered ? (
                <Button variant="secondary" onClick={() => (setQText(''), setStatus(''), setKind(''))}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3 md:hidden">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link to={r.url} className="flex items-start gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm transition-colors duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <CourseThumb src={r.thumbnail_url} title={r.title} className="h-14 w-20 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium leading-5">{r.title}</span>
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        <KindBadge kind={r.kind} />
                        <Status r={r} />
                      </span>
                      <span className="mt-2 block text-xs text-muted">
                        {r.kind === 'program' ? `${r.cohorts_running} ${r.cohorts_running === 1 ? 'cohort' : 'cohorts'} running · ` : ''}
                        {r.learners.toLocaleString('en-GB')} {r.learners === 1 ? 'learner' : 'learners'}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <Th>Title</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Cohorts running</Th>
                    <Th className="text-right">Learners</Th>
                    <Th>Last change</Th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {rows.map((r) => (
                    <Tr key={r.id} className="cursor-pointer" onClick={() => navigate(r.url)}>
                      <Td className="py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <CourseThumb src={r.thumbnail_url} title={r.title} className="h-12 w-20 shrink-0" />
                          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                            <Link to={r.url} className="block w-full max-w-[22rem] truncate rounded-sm font-medium leading-5 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" onClick={(e) => e.stopPropagation()}>
                              {r.title}
                            </Link>
                            <KindBadge kind={r.kind} />
                          </div>
                        </div>
                      </Td>
                      <Td>
                        <Status r={r} />
                      </Td>
                      <Td className="text-right tabular">{r.kind === 'program' ? r.cohorts_running : <span className="text-muted">–</span>}</Td>
                      <Td className="text-right tabular">{r.learners.toLocaleString('en-GB')}</Td>
                      <Td className="text-sm text-muted">{day(r.updated_at)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'item' : 'items'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
      {first?.can_create_programme ? <NewProgram open={newProgramme} onOpenChange={setNewProgramme} /> : null}
      {first?.can_create_course ? (
        <CompanyCourseDialog open={newCourse} onOpenChange={setNewCourse} title="New short course" description="One of your own courses. It opens in the course builder and publishes without review." />
      ) : null}
    </div>
  )
}

/** /curriculum/library/free-courses (M33): the provider's free short courses. */
export function FreeCoursesPage() {
  return <CataloguePage free />
}
