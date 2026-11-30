import { Award, BookOpen, ChevronRight, Clock, ExternalLink, GraduationCap, Layers, Star, Users } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { CourseThumb } from '@/components/ui/course-thumb'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useCourse } from '@/features/catalog/api'
import { duration } from '@/lib/format'

import type { LibraryCourse } from './api'

const LEVEL: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  all: 'All levels',
}

/** The course picked in step 1 of Assign training: what it covers, how long it takes, who
 * teaches it and how the company is doing with it, before anyone is enrolled. The details
 * come from the catalogue (a company's own private course is readable inside the company). */
export function AssignCourseDetails({ course }: { course: LibraryCourse | null }) {
  if (!course) return <EmptyState className="py-8" icon={<BookOpen />} title="Pick a course" body="Its description, lessons and who teaches it show here, so you know what people will get." />
  return <Details key={course.id} course={course} />
}

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-sm text-muted [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-subtle">
      {icon}
      <span className="min-w-0">{children}</span>
    </li>
  )
}

function Details({ course }: { course: LibraryCourse }) {
  const { data: c, isLoading, error, refetch } = useCourse(course.slug)
  const done = course.assigned ? Math.round((course.completed / course.assigned) * 100) : 0
  const lessons = (c?.sections ?? []).reduce((n, s) => n + s.lectures.length, 0)

  return (
    <article aria-label={`About ${course.title}`} aria-busy={isLoading} className="grid gap-4">
      <div className="flex gap-3">
        <CourseThumb src={course.thumbnail_url} title={course.title} className="w-24 shrink-0" />
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-semibold">{course.title}</h3>
          {course.subtitle ? <p className="mt-0.5 line-clamp-2 text-sm text-muted">{course.subtitle}</p> : null}
        </div>
      </div>

      {/* this company's numbers: from the library row, so they show at once */}
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-surface-2/60 px-2 py-2.5">
          <p className="text-lg font-semibold tabular">{course.assigned}</p>
          <p className="text-xs text-muted">already assigned</p>
        </div>
        <div className="rounded-lg bg-surface-2/60 px-2 py-2.5">
          <p className="text-lg font-semibold tabular">{course.assigned ? `${done}%` : '–'}</p>
          <p className="text-xs text-muted">of them finished</p>
        </div>
      </div>

      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : isLoading || !c ? (
        <div className="grid gap-2" aria-hidden>
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-20" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : (
        <div className="grid animate-reveal gap-4">
          <ul className="grid gap-1.5">
            <Fact icon={<Clock />}>
              {lessons || course.lecture_count} lessons · {duration(c.total_duration_sec || course.total_duration_sec)}
            </Fact>
            {c.level ? <Fact icon={<Layers />}>{LEVEL[c.level] ?? c.level}</Fact> : null}
            {c.instructors.length ? <Fact icon={<GraduationCap />}>{c.instructors.join(', ')}</Fact> : null}
            {c.rating_count ? (
              <Fact icon={<Star />}>
                {c.rating_avg.toFixed(1)} from {c.rating_count} {c.rating_count === 1 ? 'review' : 'reviews'}
              </Fact>
            ) : null}
            {c.student_count ? <Fact icon={<Users />}>{c.student_count.toLocaleString('en-GB')} learners</Fact> : null}
            {c.cpd_hours ? <Fact icon={<Award />}>{c.cpd_hours} CPD hours</Fact> : null}
          </ul>

          {c.category || c.topics.length ? (
            <div className="flex flex-wrap gap-1.5">
              {c.category ? <Badge tone="primary">{c.category}</Badge> : null}
              {c.topics.slice(0, 6).map((t) => (
                <Badge key={t} tone="outline">
                  {t}
                </Badge>
              ))}
            </div>
          ) : null}

          {c.description ? (
            <section>
              <h4 className="mb-1 text-sm font-semibold">About this course</h4>
              {/* sanitised on the server (nh3) before it is stored */}
              <div className="line-clamp-[8] text-sm leading-relaxed text-muted [&_a]:text-primary [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-2" dangerouslySetInnerHTML={{ __html: c.description }} />
            </section>
          ) : null}

          {c.sections.length ? (
            <section>
              <h4 className="mb-1.5 text-sm font-semibold">What's inside</h4>
              <ul className="grid gap-1">
                {c.sections.map((s) => {
                  const secs = s.lectures.reduce((n, l) => n + (l.duration_sec ?? 0), 0)
                  return (
                    <li key={s.id}>
                      <details className="group rounded-md border border-border">
                        <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2 text-sm [&::-webkit-details-marker]:hidden">
                          <ChevronRight className="size-4 shrink-0 text-subtle transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
                          <span className="min-w-0 flex-1 font-medium break-words">{s.title}</span>
                          <span className="shrink-0 text-xs text-muted tabular">
                            {s.lectures.length} · {duration(secs)}
                          </span>
                        </summary>
                        <ol className="grid gap-1 border-t border-border px-2.5 py-2 pl-8 text-sm text-muted">
                          {s.lectures.map((l) => (
                            <li key={l.id} className="list-decimal break-words">
                              {l.title}
                            </li>
                          ))}
                        </ol>
                      </details>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          <a href={`/courses/${course.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            Open the full course page <ExternalLink className="size-3.5" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      )}
    </article>
  )
}
