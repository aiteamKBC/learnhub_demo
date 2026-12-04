import { BookOpen, PencilLine, Plus, Search, ShoppingCart, Users } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader, Rating } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { FilterChips } from '@/components/ui/filter-chips'
import { useStudioCourses } from '@/features/studio/api'
import { money, relativeDate } from '@/lib/format'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

import { type CourseFilter, CourseStatus, FILTERS, matches } from './course-status'
import { CreateCourseDialog } from './CreateCourseDialog'
import { contentLabel } from './studio-format'
import { CourseCover } from './studio-ui'

const gbp = (minor: number) => money(minor, 'GBP')

export function StudioCoursesPage() {
  const { data, isLoading, error, refetch } = useStudioCourses()
  const [params, setParams] = useSearchParams()
  const filter = (FILTERS.some((f) => f.key === params.get('status')) ? params.get('status') : 'all') as CourseFilter
  const [q, setQ] = useUrlState('q')

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, data?.filter((c) => matches(c, f.key)).length ?? 0])), [data])
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (data ?? []).filter((c) => matches(c, filter) && (!needle || c.title.toLowerCase().includes(needle)))
  }, [data, filter, q])

  const setFilter = (f: CourseFilter) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (f === 'all') next.delete('status')
        else next.set('status', f)
        return next
      },
      { replace: true },
    )

  // "Create course" in the studio menu links here with ?new=1
  const asked = params.get('new') === '1'
  const create = (
    <CreateCourseDialog
      key={asked ? 'asked' : 'idle'}
      defaultOpen={asked}
      onClosed={() =>
        asked &&
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            next.delete('new')
            return next
          },
          { replace: true },
        )
      }
      trigger={(open) => (
        <Button onClick={open}>
          <Plus /> Create course
        </Button>
      )}
    />
  )

  return (
    <>
      <PageHeader title="My courses" description="Build, update and follow every course you teach." actions={create} />
      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <Card className="grid gap-3 p-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </Card>
      ) : data.length === 0 ? (
        <Card className="animate-reveal">
          <EmptyState icon={<BookOpen />} title="No courses yet" body="Give your first course a title. The course builder opens next, where you add lessons, a price and a certificate." action={create} />
        </Card>
      ) : (
        <div className="grid gap-4 animate-reveal">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterChips label="Filter by status" options={FILTERS.map((f) => ({ ...f, count: counts[f.key] }))} value={filter} onChange={setFilter} />
            <div className="w-full sm:w-64">
              <Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your courses" aria-label="Search your courses" />
            </div>
          </div>

          {rows.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search />}
                title="No courses match"
                body={q.trim() ? `Nothing matches “${q.trim()}”${filter === 'all' ? '' : ' with this status'}.` : 'None of your courses has this status.'}
                action={
                  <Button variant="secondary" onClick={() => (setQ(''), setFilter('all'))}>
                    Show all courses
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              {/* phone: cards */}
              <ul className="stagger grid gap-3 md:hidden">
                {rows.map((c) => (
                  <li key={c.id}>
                    <Link to={`/studio/courses/${c.id}`} className="block rounded-lg border border-border bg-surface p-4 shadow-sm transition-colors duration-150 hover:border-primary/40">
                      <div className="flex min-w-0 items-start gap-3">
                        <CourseCover src={c.thumbnail_url} category={c.category} />
                        <div className="min-w-0">
                          <p className="font-medium break-words">{c.title}</p>
                          <p className="text-xs text-muted">{contentLabel(c)}</p>
                        </div>
                      </div>
                      <div className="mt-2">
                        <CourseStatus course={c} />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5" aria-hidden /> {c.students.toLocaleString('en-GB')}
                          <span className="sr-only">students</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ShoppingCart className="size-3.5" aria-hidden /> {c.sales.toLocaleString('en-GB')}
                          <span className="sr-only">sales</span>
                        </span>
                        <Rating value={c.rating_avg} count={c.rating_count} />
                        <span className="tabular">{gbp(c.earned_gbp_minor)}</span>
                        <span>Updated {relativeDate(c.updated_at)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              {/* desktop: table */}
              <Card className="hidden md:block">
                <Table>
                  <thead>
                    <tr>
                      <Th>Course</Th>
                      <Th>Status</Th>
                      <Th className="text-right">Students</Th>
                      <Th className="text-right">Sales</Th>
                      <Th className="hidden xl:table-cell">Rating</Th>
                      <Th className="text-right">Earned</Th>
                      <Th className="hidden lg:table-cell">Updated</Th>
                      <Th className="w-0">
                        <span className="sr-only">Edit</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody className="stagger">
                    {rows.map((c) => (
                      <Tr key={c.id}>
                        <Td>
                          <div className="flex min-w-0 items-center gap-3">
                            <CourseCover src={c.thumbnail_url} category={c.category} />
                            <div className="min-w-0">
                              <Link to={`/studio/courses/${c.id}`} className="block max-w-[22rem] truncate font-medium hover:text-primary">
                                {c.title}
                              </Link>
                              <span className="text-xs text-muted">
                                {contentLabel(c)}
                                {c.ownership === 'organization' ? ', company course' : ''}
                              </span>
                            </div>
                          </div>
                        </Td>
                        <Td>
                          <CourseStatus course={c} />
                        </Td>
                        <Td className="text-right tabular">{c.students.toLocaleString('en-GB')}</Td>
                        <Td className="text-right tabular">{c.sales.toLocaleString('en-GB')}</Td>
                        <Td className="hidden xl:table-cell">
                          <Rating value={c.rating_avg} count={c.rating_count} />
                        </Td>
                        <Td className="text-right tabular">{gbp(c.earned_gbp_minor)}</Td>
                        <Td className="hidden whitespace-nowrap text-muted lg:table-cell">{relativeDate(c.updated_at)}</Td>
                        <Td className="text-right">
                          <Button variant="secondary" size="sm" asChild>
                            <Link to={`/studio/courses/${c.id}/curriculum`} aria-label={`Edit the lessons of ${c.title}`}>
                              <PencilLine /> Edit
                            </Link>
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            </>
          )}
        </div>
      )}
    </>
  )
}
