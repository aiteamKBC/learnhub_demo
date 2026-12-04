import { Award, ArrowDownUp, BookOpen, CheckCircle2, ChevronRight, GraduationCap, Hourglass, Info, Search, TrendingUp, Users } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { type CourseStudent, useCourseStudents, useStudioCourses } from '@/features/studio/api'
import { cn } from '@/lib/cn'
import { relativeDate } from '@/lib/format'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

import { CertificateBadge, StudentDetailDialog } from './StudentDetailDialog'

type Sort = 'recent' | 'name' | 'progress' | 'active'
const SORTS: { key: Sort; label: string }[] = [
  { key: 'recent', label: 'Newest first' },
  { key: 'active', label: 'Last active' },
  { key: 'progress', label: 'Progress' },
  { key: 'name', label: 'Name' },
]

type Stage = 'not_started' | 'in_progress' | 'completed'
type Row = CourseStudent
// where a learner is, in the words the page uses (the API only knows active / completed)
const stageOf = (s: Row): Stage => (s.status === 'completed' ? 'completed' : s.progress_pct > 0 ? 'in_progress' : 'not_started')
const STAGES: { key: Stage; label: string }[] = [
  { key: 'not_started', label: 'Not started' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
]

function StageBadge({ stage }: { stage: Stage }) {
  if (stage === 'completed')
    return (
      <Badge tone="success">
        <CheckCircle2 /> Completed
      </Badge>
    )
  return stage === 'in_progress' ? <Badge tone="info">In progress</Badge> : <Badge tone="neutral">Not started</Badge>
}

/** "3 / 5", or a dash when the course has none. */
const outOf = (n: number, total: number) => (total ? `${n} / ${total}` : '–')

function Students({ courseId }: { courseId: string }) {
  const { data, isLoading, error, refetch } = useCourseStudents(courseId)
  const [q, setQ] = useUrlState('q')
  // the learner open in the modal, kept in the address so Back closes it
  const [open, setOpen] = useUrlState('learner')
  const openRow = data?.find((s) => s.enrollment_id === open)
  const [sort, setSort] = useUrlState<Sort>('sort', 'recent', { allowed: SORTS.map((s) => s.key) })
  const [status, setStatus] = useUrlState<Stage | ''>('status', '', { allowed: ['', ...STAGES.map((s) => s.key)] })

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (data ?? []).filter((s) => (!needle || s.name.toLowerCase().includes(needle) || s.email.toLowerCase().includes(needle)) && (!status || stageOf(s) === status))
    const t = (iso?: string | null) => (iso ? new Date(iso).getTime() : 0)
    return [...list].sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : sort === 'progress' ? b.progress_pct - a.progress_pct : sort === 'active' ? t(b.last_accessed_at) - t(a.last_accessed_at) : t(b.enrolled_at) - t(a.enrolled_at),
    )
  }, [data, q, sort, status])

  if (error) return <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />

  const total = data?.length ?? 0
  const count = (st: Stage) => data?.filter((s) => stageOf(s) === st).length ?? 0
  const share = (n: number) => (total ? `${Math.round((n / total) * 100)}% of students` : undefined)
  const avg = total ? data!.reduce((n, s) => n + s.progress_pct, 0) / total : 0
  const certified = data?.filter((s) => s.certificate !== 'not_yet').length ?? 0

  // mockup 24: how many are enrolled, then where they are
  return (
    <div className="grid gap-6">
      <div className={cn('grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5', data && 'stagger')}>
        {isLoading || !data ? (
          Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)
        ) : (
          <>
            <StatCard label="Enrolled" value={total} icon={<Users />} hint={<>Average progress <CountUp value={avg} format={(n) => `${Math.round(n)}%`} /></>} />
            <StatCard label="Completed" value={count('completed')} icon={<CheckCircle2 />} tone="success" hint={share(count('completed'))} />
            <StatCard label="In progress" value={count('in_progress')} icon={<TrendingUp />} tone="info" hint={share(count('in_progress'))} />
            <StatCard label="Not started" value={count('not_started')} icon={<Hourglass />} tone="warning" hint={share(count('not_started'))} />
            <StatCard label="Certificates" value={certified} icon={<Award />} tone="success" hint="Issued or ready to issue" />
          </>
        )}
      </div>

      <Card>
        <h2 className="px-4 pt-4 text-base font-semibold">
          Students {data ? <span className="font-normal text-muted tabular">({total})</span> : null}
        </h2>
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <div className="min-w-0 flex-1 basis-56">
            <Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" aria-label="Search students by name or email" />
          </div>
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as Stage | '')} aria-label="Filter by status" className="w-auto">
            <option value="">All statuses</option>
            {STAGES.map((st) => (
              <option key={st.key} value={st.key}>
                {st.label}
              </option>
            ))}
          </NativeSelect>
          <div className="flex items-center gap-2">
            <ArrowDownUp className="size-4 text-muted" aria-hidden />
            <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort students" className="w-auto">
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        {isLoading || !data ? (
          <div className="grid gap-3 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <EmptyState icon={<GraduationCap />} title="No students yet" body="When learners enrol in this course, you'll see their progress here." />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Search />}
            title="No students match"
            body="Try another search or status."
            action={
              <Button variant="secondary" onClick={() => (setQ(''), setStatus(''))}>
                Show all students
              </Button>
            }
          />
        ) : (
          <div className="animate-reveal">
            <Table>
              <thead>
                <tr>
                  <Th>Student</Th>
                  <Th className="w-[28%]">Progress</Th>
                  <Th className="hidden md:table-cell">Quizzes passed</Th>
                  <Th className="hidden md:table-cell">Assignments</Th>
                  <Th className="hidden lg:table-cell">Certificate</Th>
                  <Th className="hidden xl:table-cell">Last active</Th>
                  <Th className="w-0">
                    <span className="sr-only">Details</span>
                  </Th>
                </tr>
              </thead>
              <tbody className="stagger">
                {rows.map((s) => (
                  <Tr key={s.enrollment_id} className="cursor-pointer" onClick={() => setOpen(s.enrollment_id)}>
                    <Td>
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={s.name} size="sm" />
                        <div className="min-w-0">
                          <p className="max-w-[9rem] truncate font-medium sm:max-w-[16rem]">{s.name}</p>
                          <p className="max-w-[9rem] truncate text-xs text-muted sm:max-w-[16rem]">{s.email}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Progress value={s.progress_pct} tone={s.status === 'completed' ? 'success' : 'primary'} className="min-w-12 flex-1" label={`${s.name}: ${Math.round(s.progress_pct)}% complete`} />
                        <span className="w-10 text-right text-[13px] tabular">{Math.round(s.progress_pct)}%</span>
                      </div>
                      <span className="mt-1 block sm:hidden">
                        <StageBadge stage={stageOf(s)} />
                      </span>
                    </Td>
                    <Td className="hidden tabular md:table-cell">{outOf(s.quizzes_passed, s.quizzes_total)}</Td>
                    <Td className="hidden md:table-cell">
                      <span className="inline-flex items-center gap-1.5 tabular">
                        {s.assignments_total && s.assignments_done === s.assignments_total ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : null}
                        {outOf(s.assignments_done, s.assignments_total)}
                      </span>
                    </Td>
                    <Td className="hidden lg:table-cell">
                      <CertificateBadge state={s.certificate} />
                    </Td>
                    <Td className="hidden whitespace-nowrap text-muted xl:table-cell">{s.last_accessed_at ? relativeDate(s.last_accessed_at) : 'Not started'}</Td>
                    <Td className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`See how ${s.name} is getting on`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpen(s.enrollment_id)
                        }}
                      >
                        <ChevronRight />
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        <p className="flex gap-2 border-t border-border p-4 text-[13px] text-muted">
          <Info className="mt-0.5 size-4 shrink-0" />
          This list shows learners who enrolled themselves. Progress for learners whose company gave them the course is visible to that company, not here.
        </p>
      </Card>
      <StudentDetailDialog courseId={courseId} enrollmentId={open || null} name={openRow?.name ?? ''} email={openRow?.email ?? ''} onClose={() => setOpen('')} />
    </div>
  )
}

export function StudentsPage() {
  const courses = useStudioCourses()
  const [params, setParams] = useSearchParams()
  const list = courses.data ?? []
  const picked = params.get('course')
  const courseId = list.some((c) => c.id === picked) ? picked! : list[0]?.id

  const pick = (id: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('course', id)
        return next
      },
      { replace: true },
    )

  return (
    <>
      <PageHeader
        title="Students"
        description="Follow how learners are getting on in each of your courses."
        actions={
          list.length ? (
            <div className="w-full min-w-0 sm:w-80">
              <Field label="Course">
                {(p) => (
                  <NativeSelect {...p} value={courseId} onChange={(e) => pick(e.target.value)}>
                    {list.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            </div>
          ) : null
        }
      />
      {courses.error ? (
        <ErrorState message={(courses.error as Error).message} onRetry={() => void courses.refetch()} />
      ) : !courses.data ? (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[118px]" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      ) : !courseId ? (
        <Card className="animate-reveal">
          <EmptyState
            icon={<BookOpen />}
            title="No courses yet"
            body="Once you have a course, its students and their progress show here."
            action={
              <Button asChild>
                <Link to="/studio/courses">Go to my courses</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <Students key={courseId} courseId={courseId} />
      )}
    </>
  )
}
