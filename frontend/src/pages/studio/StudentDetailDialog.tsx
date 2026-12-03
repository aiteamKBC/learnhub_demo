import { Award, BookOpenCheck, CheckCircle2, CircleDashed, ClipboardList, FileQuestion, Hourglass, PlayCircle, RotateCcw, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { ApiError } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type StudentDetail, useStudentDetail } from '@/features/studio/api'
import { relativeDate, shortDate } from '@/lib/format'

/** Where a learner stands with their certificate, in the page's words. */
export function CertificateBadge({ state }: { state: string }) {
  if (state === 'issued')
    return (
      <Badge tone="success">
        <Award aria-hidden /> Issued
      </Badge>
    )
  return state === 'eligible' ? <Badge tone="info">Eligible</Badge> : <Badge tone="neutral">Not yet</Badge>
}

function Tile({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border p-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-soft-text [&_svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <p className="font-semibold tabular">{value}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </div>
  )
}

function QuizBadge({ q }: { q: StudentDetail['quizzes'][number] }) {
  if (q.passed) return <Badge tone="success">Passed</Badge>
  if (q.waiting) return <Badge tone="warning">Waiting for marking</Badge>
  return q.attempts ? <Badge tone="danger">Not passed yet</Badge> : <Badge tone="neutral">Not tried</Badge>
}

function TaskBadge({ a }: { a: StudentDetail['assignments'][number] }) {
  if (a.status === 'submitted') return <Badge tone="warning">Waiting for marking</Badge>
  if (a.status === 'returned') return <Badge tone="warning">Sent back</Badge>
  if (a.status === 'graded') return a.passed ? <Badge tone="success">Passed</Badge> : <Badge tone="danger">Not passed</Badge>
  return <Badge tone="neutral">Not handed in</Badge>
}

const EVENT_ICON = { lesson: BookOpenCheck, quiz: FileQuestion, assignment: ClipboardList } as const

function eventText(e: StudentDetail['recent'][number]) {
  if (e.kind === 'lesson') return `Finished “${e.title}”`
  if (e.kind === 'quiz') return e.passed ? `Passed the quiz “${e.title}”` : e.passed === false ? `Tried the quiz “${e.title}”` : `Sent the quiz “${e.title}” for marking`
  return `Handed in “${e.title}”`
}

function Body({ d }: { d: StudentDetail }) {
  const pct = Math.round(d.progress_pct)
  return (
    <div className="grid gap-5 animate-reveal">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Overall progress</p>
          <CertificateBadge state={d.certificate} />
        </div>
        <div className="flex items-center gap-3">
          <Progress value={d.progress_pct} tone={d.status === 'completed' ? 'success' : 'primary'} className="h-2 flex-1" label={`${pct}% complete`} />
          <span className="w-12 text-right text-sm font-semibold tabular">{pct}%</span>
        </div>
        <p className="text-xs text-muted">
          Enrolled {shortDate(d.enrolled_at)}
          {d.last_accessed_at ? `, last active ${relativeDate(d.last_accessed_at)}` : ', not started yet'}
          {d.certificate_issued_at ? `, certificate issued ${shortDate(d.certificate_issued_at)}` : ''}
        </p>
      </div>

      <div className="stagger grid gap-3 sm:grid-cols-3">
        <Tile icon={<PlayCircle />} value={`${d.lessons_done} / ${d.lessons_total}`} label="Lessons finished" />
        <Tile icon={<FileQuestion />} value={d.quizzes_total ? `${d.quizzes_passed} / ${d.quizzes_total}` : '–'} label="Quizzes passed" />
        <Tile icon={<ClipboardList />} value={d.assignments_total ? `${d.assignments_done} / ${d.assignments_total}` : '–'} label="Assignments handed in" />
      </div>

      <Tabs defaultValue="progress">
        <TabsList aria-label="Learner details">
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="quizzes">Quizzes</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="progress">
          {d.sections.length === 0 ? (
            <p className="text-sm text-muted">This course has no sections yet.</p>
          ) : (
            <ul className="stagger grid gap-3">
              {d.sections.map((s) => {
                const done = s.total > 0 && s.done === s.total
                const v = s.total ? (s.done / s.total) * 100 : 0
                return (
                  <li key={s.id} className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        {done ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden /> : <CircleDashed className="size-4 shrink-0 text-muted" aria-hidden />}
                        <span className="truncate font-medium">{s.title}</span>
                      </span>
                      <span className="shrink-0 text-[13px] text-muted tabular">
                        {s.done} / {s.total}
                      </span>
                    </div>
                    <Progress value={v} tone={done ? 'success' : 'primary'} label={`${s.title}: ${s.done} of ${s.total} lessons`} />
                  </li>
                )
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="quizzes">
          {d.quizzes.length === 0 ? (
            <p className="text-sm text-muted">This course has no quizzes.</p>
          ) : (
            <ul className="stagger divide-y divide-border rounded-lg border border-border">
              {d.quizzes.map((q) => (
                <li key={q.lecture_key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium break-words">{q.title}</p>
                    <p className="text-xs text-muted">
                      {q.attempts ? `${q.attempts} ${q.attempts === 1 ? 'attempt' : 'attempts'}` : 'No attempts'}
                      {q.best_pct !== null && q.best_pct !== undefined ? `, best ${Math.round(q.best_pct)}%` : ''}, pass mark {q.pass_mark_pct}%
                    </p>
                  </div>
                  <QuizBadge q={q} />
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="assignments">
          {d.assignments.length === 0 ? (
            <p className="text-sm text-muted">This course has no assignments.</p>
          ) : (
            <ul className="stagger divide-y divide-border rounded-lg border border-border">
              {d.assignments.map((a) => (
                <li key={a.lecture_key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium break-words">{a.title}</p>
                    <p className="text-xs text-muted">
                      {a.submitted_at ? `Handed in ${relativeDate(a.submitted_at)}` : 'Not handed in yet'}
                      {a.attempts > 1 ? `, ${a.attempts} tries` : ''}
                      {a.score !== null && a.score !== undefined ? `, score ${a.score} / ${a.max_score}` : ''}
                    </p>
                  </div>
                  <TaskBadge a={a} />
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="activity">
          {d.recent.length === 0 ? (
            <p className="text-sm text-muted">Nothing yet.</p>
          ) : (
            <ul className="stagger grid gap-2">
              {d.recent.map((e, i) => {
                const Icon = e.kind === 'quiz' && e.passed === false ? XCircle : (EVENT_ICON[e.kind as keyof typeof EVENT_ICON] ?? RotateCcw)
                return (
                  <li key={`${e.kind}-${e.at}-${i}`} className="flex items-start gap-3 text-sm">
                    <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1 break-words">{eventText(e)}</span>
                    <span className="shrink-0 text-xs text-muted">{relativeDate(e.at)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

/** One learner on one course (mockup 24's learner card), in a centred modal. */
export function StudentDetailDialog({ courseId, enrollmentId, name, email, onClose }: { courseId: string; enrollmentId: string | null; name: string; email: string; onClose: () => void }) {
  const q = useStudentDetail(courseId, enrollmentId)
  return (
    <Dialog open={!!enrollmentId} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="lg" title={q.data?.name || name || 'Learner'} description={q.data?.email || email || undefined}>
        {q.isPending ? (
          <div className="grid gap-4" aria-busy="true" aria-label="Loading the learner's progress">
            <Skeleton className="h-12" />
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
            <Skeleton className="h-40" />
          </div>
        ) : q.isError ? (
          q.error instanceof ApiError && q.error.status === 404 ? (
            <EmptyState icon={<Hourglass />} title="This learner isn't on the course any more" className="py-8" />
          ) : (
            <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
          )
        ) : (
          <Body d={q.data} />
        )}
      </DialogContent>
    </Dialog>
  )
}
