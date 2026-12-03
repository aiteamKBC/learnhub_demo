import { Activity, ArrowRight, BarChart3, BookOpen, ClipboardCheck, Hourglass, MessageSquare, MessageSquareWarning, PencilLine, Plus, ShoppingCart, Sparkles, Star, UserPlus, Users, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { EmptyState, ErrorState, PageHeader, Rating, StatCard } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tooltip } from '@/components/ui/tooltip'
import { FilterChips } from '@/components/ui/filter-chips'
import { useMe } from '@/features/identity/auth'
import { type StudioActivity, type StudioRevenue, useStudioActivity, useStudioCourses, useStudioDashboard, useStudioNavCounts, useStudioRevenue } from '@/features/studio/api'
import { cn } from '@/lib/cn'
import { money, relativeDate } from '@/lib/format'
import { useFill, useInView } from '@/lib/motion'
import { Link } from '@/lib/router'

import { type CourseFilter, CourseStatus, FILTERS, matches } from './course-status'
import { CreateCourseDialog } from './CreateCourseDialog'
import { contentLabel, trendOf } from './studio-format'
import { CourseCover } from './studio-ui'

const gbp = (minor: number) => money(Math.round(minor), 'GBP')

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** Earnings per month (all channels added up): bars grow in when they scroll into view. */
function EarningsChart({ rows }: { rows: StudioRevenue['by_month'] }) {
  const months = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of rows) m.set(r.month, (m.get(r.month) ?? 0) + r.amount)
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-6)
  }, [rows])
  const [ref, seen] = useInView<HTMLDivElement>()
  const k = useFill(1, seen)
  const max = Math.max(1, ...months.map(([, v]) => v))
  if (!months.length) return <EmptyState icon={<BarChart3 />} title="No earnings yet" body="When learners buy your courses, your monthly earnings show here." className="py-8" />
  return (
    <div ref={ref} className="flex h-40 items-end gap-2 sm:gap-3" role="img" aria-label="Earnings for the last months">
      {months.map(([month, v]) => {
        const label = new Date(month).toLocaleDateString('en-GB', { month: 'short' })
        return (
          <Tooltip key={month} content={`${new Date(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}: ${gbp(v)}`}>
            <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <div className="w-full max-w-10 rounded-t-md bg-primary/80 transition-[height] duration-300 ease-out motion-reduce:transition-none" style={{ height: `${(v / max) * 100 * k}%`, minHeight: v ? 4 : 0 }} />
              <span className="text-[11px] text-muted">{label}</span>
            </div>
          </Tooltip>
        )
      })}
    </div>
  )
}

/** Work waiting for the instructor, most urgent first. A row only shows when there is something to do. */
function Attention({ toMark, unanswered, changes, inReview }: { toMark: number; unanswered: number; changes: number; inReview: number }) {
  // written reviews with no reply yet: the menu badge's count, already loaded for the menu
  const reviews = useStudioNavCounts().data?.unreplied_reviews ?? 0
  const items = [
    { n: toMark, to: '/studio/grading', Icon: ClipboardCheck, text: (n: number) => `${n} ${n === 1 ? 'piece of work needs' : 'pieces of work need'} marking` },
    { n: changes, to: '/studio/courses?status=changes_requested', Icon: MessageSquareWarning, text: (n: number) => `${n} ${n === 1 ? 'course needs' : 'courses need'} changes before approval` },
    { n: unanswered, to: '/studio/questions', Icon: MessageSquare, text: (n: number) => `${n} ${n === 1 ? 'question is' : 'questions are'} waiting for your answer` },
    { n: reviews, to: '/studio/questions?tab=reviews&show=unreplied', Icon: Star, text: (n: number) => `${n} ${n === 1 ? 'review is' : 'reviews are'} waiting for your reply` },
    { n: inReview, to: '/studio/courses?status=in_review', Icon: Hourglass, text: (n: number) => `${n} ${n === 1 ? 'course is' : 'courses are'} waiting for approval` },
  ].filter((i) => i.n > 0)
  return (
    <Card>
      <CardHeader
        title="Needs attention"
        action={
          items.length ? (
            <Badge tone="danger" className="tabular" aria-label={`${items.length} ${items.length === 1 ? 'thing' : 'things'} to look at`}>
              {items.length}
            </Badge>
          ) : null
        }
      />
      <CardBody>
        {items.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Sparkles className="size-4 text-success" aria-hidden /> You're all caught up.
          </p>
        ) : (
          <ul className="stagger grid gap-2">
            {items.map(({ n, to, Icon, text }) => (
              <li key={to}>
                <Link to={to} className="group flex items-center gap-3 rounded-lg border border-border p-3 text-sm transition-colors duration-150 hover:border-primary/40 hover:bg-surface-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-soft-text [&_svg]:size-4">
                    <Icon aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 font-medium">{text(n)}</span>
                  <ArrowRight className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

/** One line of the feed: who did what, on which course, and where to follow it up. */
const ACTIVITY: Record<string, { Icon: typeof Star; text: (a: StudioActivity) => string; to: (a: StudioActivity) => string }> = {
  enrolment: { Icon: UserPlus, text: (a) => `${a.who} enrolled in “${a.course_title}”`, to: (a) => `/studio/students?course=${a.course_id}` },
  review: { Icon: Star, text: (a) => `${a.who} rated “${a.course_title}” ${a.rating ?? ''} out of 5`, to: () => '/studio/questions?tab=reviews' },
  question: { Icon: MessageSquare, text: (a) => `${a.who} asked “${a.title}” in “${a.course_title}”`, to: () => '/studio/questions' },
  submission: { Icon: ClipboardCheck, text: (a) => `${a.who} handed in “${a.title}” for “${a.course_title}”`, to: () => '/studio/grading' },
}

function RecentActivity() {
  const q = useStudioActivity(6)
  return (
    <Card>
      <CardHeader title="Recent activity" />
      <CardBody>
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !q.data ? (
          <div className="grid gap-3" aria-busy="true" aria-label="Loading recent activity">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : q.data.length === 0 ? (
          <EmptyState icon={<Activity />} title="Nothing yet" body="New students, reviews, questions and hand-ins show here." className="px-0 py-6" />
        ) : (
          <ul className="stagger grid gap-1 animate-reveal">
            {q.data.map((a, i) => {
              const kind = ACTIVITY[a.kind] ?? ACTIVITY.enrolment!
              return (
                <li key={`${a.kind}-${a.at}-${i}`}>
                  <Link to={kind.to(a)} className="flex items-start gap-3 rounded-md p-2 text-sm transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text [&_svg]:size-4">
                      <kind.Icon aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{kind.text(a)}</span>
                      <span className="text-xs text-muted">{relativeDate(a.at)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

function QuickActions() {
  const links = [
    { to: '/studio/courses', label: 'My courses', Icon: BookOpen },
    { to: '/studio/students', label: 'Students', Icon: Users },
    { to: '/studio/revenue', label: 'Sales and earnings', Icon: BarChart3 },
    { to: '/studio/payouts', label: 'Payouts', Icon: Wallet },
  ]
  return (
    <Card>
      <CardHeader title="Quick actions" />
      <CardBody className="grid gap-2">
        <CreateCourseDialog
          trigger={(open) => (
            <Button onClick={open} className="w-full">
              <Plus /> Create a course
            </Button>
          )}
        />
        {links.map(({ to, label, Icon }) => (
          <Button key={to} variant="secondary" className="w-full" asChild>
            <Link to={to}>
              <Icon /> {label}
            </Link>
          </Button>
        ))}
      </CardBody>
    </Card>
  )
}

/** The five most recently listed courses, with the same status filters as My courses. */
function RecentCourses({ q }: { q: ReturnType<typeof useStudioCourses> }) {
  const [filter, setFilter] = useState<CourseFilter>('all')
  const all = q.data ?? []
  const count = (f: CourseFilter) => all.filter((c) => matches(c, f)).length
  const rows = all.filter((c) => matches(c, filter)).slice(0, 5)
  // only the statuses this instructor has, so the row of filters stays short
  const shown = FILTERS.filter((f) => f.key === 'all' || count(f.key) > 0)
  return (
    <Card>
      <CardHeader
        title="Your courses"
        action={
          <Button variant="link" size="sm" asChild>
            <Link to={filter === 'all' ? '/studio/courses' : `/studio/courses?status=${filter}`}>
              View all <ArrowRight />
            </Link>
          </Button>
        }
      />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <div className="grid gap-3 p-5">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : (
        <div className="animate-reveal">
          {shown.length > 2 ? (
            <FilterChips label="Show courses by status" className="px-5 pt-4" options={shown.map((f) => ({ ...f, count: count(f.key) }))} value={filter} onChange={setFilter} />
          ) : null}
          <div className="mt-3">
            <Table>
              <thead>
                <tr>
                  <Th>Course</Th>
                  <Th className="hidden sm:table-cell">Status</Th>
                  <Th className="text-right">Students</Th>
                  <Th className="hidden text-right lg:table-cell">Sales</Th>
                  <Th className="hidden text-right md:table-cell">Earned</Th>
                  <Th className="w-0">
                    <span className="sr-only">Edit</span>
                  </Th>
                </tr>
              </thead>
              <tbody key={filter} className="stagger">
                {rows.map((c) => (
                  <Tr key={c.id}>
                    <Td>
                      <div className="flex min-w-0 items-center gap-3">
                        <CourseCover src={c.thumbnail_url} category={c.category} className="max-sm:hidden" />
                        <div className="min-w-0">
                          <Link to={`/studio/courses/${c.id}`} className="block max-w-[14rem] truncate font-medium hover:text-primary sm:max-w-[22rem]">
                            {c.title}
                          </Link>
                          <span className="text-xs text-muted">{contentLabel(c)}</span>
                          <span className="mt-1 block sm:hidden">
                            <CourseStatus course={c} />
                          </span>
                        </div>
                      </div>
                    </Td>
                    <Td className="hidden sm:table-cell">
                      <CourseStatus course={c} />
                    </Td>
                    <Td className="text-right tabular">{c.students.toLocaleString('en-GB')}</Td>
                    <Td className="hidden text-right tabular lg:table-cell">{c.sales.toLocaleString('en-GB')}</Td>
                    <Td className="hidden text-right tabular md:table-cell">{gbp(c.earned_gbp_minor)}</Td>
                    <Td className="text-right">
                      <Button variant="ghost" size="icon-sm" asChild>
                        <Link to={`/studio/courses/${c.id}/curriculum`} aria-label={`Edit the lessons of ${c.title}`}>
                          <PencilLine />
                        </Link>
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
      )}
    </Card>
  )
}

export function StudioDashboard() {
  const { data: me } = useMe()
  const dash = useStudioDashboard()
  const courses = useStudioCourses()
  const revenue = useStudioRevenue()
  const d = dash.data
  const first = me?.full_name?.split(' ')[0]

  if (dash.error) return <ErrorState message={(dash.error as Error).message} onRetry={() => void dash.refetch()} />

  const noCourses = courses.data && courses.data.length === 0
  const changes = courses.data?.filter((c) => c.draft_status === 'changes_requested').length ?? 0
  const inReview = courses.data?.filter((c) => c.draft_status === 'in_review').length ?? 0

  // mockup 19: the work (numbers, earnings, courses) on the left; actions and what's waiting on the right
  return (
    <>
      <PageHeader title={`${greeting()}${first ? `, ${first}` : ''}`} description="Your courses, learners and earnings at a glance." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        <div className="grid min-w-0 gap-6">
          <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4', d && 'stagger')}>
            {!d ? (
              Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)
            ) : (
              <>
                {/* mockup 19: courses, students, earnings, sales; this month against the same days of last month */}
                <StatCard
                  label="Courses"
                  value={d.courses}
                  icon={<BookOpen />}
                  hint={
                    <>
                      {d.published} published{d.rating_count ? <Rating value={d.rating_avg} count={d.rating_count} /> : null}
                    </>
                  }
                />
                <StatCard
                  label="Students"
                  value={d.students}
                  icon={<Users />}
                  tone="info"
                  trend={trendOf(d.new_students_this_month, d.new_students_prev_period)}
                  hint={`${d.new_students_this_month.toLocaleString('en-GB')} new this month`}
                />
                <StatCard
                  label="Earned this month"
                  value={<CountUp value={d.earned_this_month_gbp_minor} format={gbp} />}
                  icon={<Wallet />}
                  tone="success"
                  trend={trendOf(d.earned_this_month_gbp_minor, d.earned_prev_period_gbp_minor)}
                  hint={d.earned_prev_period_gbp_minor ? 'vs. the same days last month' : <Link to="/studio/revenue" className="text-primary hover:underline">See sales</Link>}
                />
                <StatCard
                  label="Sales this month"
                  value={d.sales_this_month}
                  icon={<ShoppingCart />}
                  tone="warning"
                  trend={trendOf(d.sales_this_month, d.sales_prev_period)}
                  hint={d.sales_prev_period ? 'vs. the same days last month' : 'Courses bought this month'}
                />
              </>
            )}
          </div>

          {noCourses ? (
            <Card className="animate-reveal">
              <EmptyState
                icon={<Sparkles />}
                title="Create your first course"
                body="Start with a title. Then add lessons, quizzes and assignments, set a price and send it for review."
                action={
                  <CreateCourseDialog
                    trigger={(open) => (
                      <Button size="lg" onClick={open}>
                        <Plus /> Create your first course
                      </Button>
                    )}
                  />
                }
              />
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title="Earnings"
              description="Your share by month, from every kind of sale"
              action={
                <Button variant="link" size="sm" asChild>
                  <Link to="/studio/revenue">See details</Link>
                </Button>
              }
            />
            <CardBody>{revenue.error ? <ErrorState message={(revenue.error as Error).message} onRetry={() => void revenue.refetch()} /> : !revenue.data ? <Skeleton className="h-40" /> : <div className="animate-reveal"><EarningsChart rows={revenue.data.by_month} /></div>}</CardBody>
          </Card>

          {!noCourses ? <RecentCourses q={courses} /> : null}
        </div>

        <div className="grid min-w-0 gap-6">
          <QuickActions />
          {d ? <Attention toMark={d.to_mark} unanswered={d.unanswered} changes={changes} inReview={inReview} /> : <Skeleton className="h-40" />}
          <RecentActivity />
        </div>
      </div>
    </>
  )
}
