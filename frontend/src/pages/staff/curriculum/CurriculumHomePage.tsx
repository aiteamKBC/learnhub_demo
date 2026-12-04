import { Award, BookOpen, CalendarCheck, CalendarDays, CalendarRange, FilePenLine, GraduationCap, Layers, ListChecks, Plus, Repeat, Stamp, Timer, Truck, UserX, Users } from 'lucide-react'
import { type ComponentType, useState } from 'react'

import { Button } from '@/components/ui/button'
import { CountUp } from '@/components/ui/count-up'
import { ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { type AttentionLine, useCurriculumHome } from '@/features/curriculum/api'
import { AreaHomeGrid, AreaHomeSkeleton, AttentionCard, type GoToLink, GoToCard, present } from '@/features/staff/hub'
import { CompanyCourseDialog, NewProgram } from '@/pages/console/programs/programme-parts'

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

const KIND_ICON: Record<AttentionLine['kind'], Icon> = {
  no_tutor: UserX,
  no_timetable: CalendarDays,
  unpublished: FilePenLine,
  ksb_gaps: ListChecks,
  hours: Timer,
  seat_swaps: Repeat,
  approvals: Stamp,
  live_training: CalendarRange,
}

/** kinds whose title doesn't already carry the number */
const COUNTED: AttentionLine['kind'][] = ['hours', 'seat_swaps', 'approvals', 'live_training']

/** /curriculum (M30): what needs a curriculum person today, figures and the way into each page.
 * Every line is one the server says this person can act on. */
export function CurriculumHomePage() {
  const q = useCurriculumHome()
  const [newProgramme, setNewProgramme] = useState(false)
  const [newCourse, setNewCourse] = useState(false)
  const d = q.data
  const f = d?.figures
  const links = d?.links
  const stats = f
    ? [
        f.programmes !== null && { label: 'Programmes', value: f.programmes, hint: `${f.programmes_published ?? 0} published`, icon: <GraduationCap />, tone: 'primary' as const },
        f.courses !== null && { label: 'Short courses', value: f.courses, hint: `${f.courses_published ?? 0} published`, icon: <BookOpen />, tone: 'info' as const },
        f.cohorts_running !== null && { label: 'Cohorts running', value: f.cohorts_running, hint: 'teaching now', icon: <Layers />, tone: 'success' as const },
        f.learners_on_programmes !== null && { label: 'Learners on programmes', value: f.learners_on_programmes, hint: 'in running cohorts', icon: <Users />, tone: 'warning' as const },
      ].filter((s) => !!s)
    : []
  const goTo: GoToLink[] = links
    ? present<GoToLink>([
        links.catalogue && { to: '/curriculum/catalogue', label: 'Programmes and courses', detail: 'Build, publish and open cohorts', Icon: GraduationCap },
        (links.closures || links.seat_swaps || links.live_training) && { to: '/curriculum/delivery', label: 'Delivery', detail: 'Cohorts, groups, tutors and placement', Icon: Truck },
        links.closures && { to: '/curriculum/delivery/calendar', label: 'Timetables', detail: 'Every session, by month or week', Icon: CalendarCheck },
        links.workshops && { to: '/curriculum/workshops', label: 'Workshops', detail: 'Optional live events', Icon: CalendarDays },
        links.hours && { to: '/curriculum/hours', label: 'Hours to approve', detail: 'Off-the-job hours learners logged', Icon: Timer },
        links.seat_swaps && { to: '/curriculum/seat-swaps', label: 'Seat swaps', detail: 'Companies moving a seat', Icon: Repeat },
        links.live_training && { to: '/curriculum/live-training', label: 'Short-course live training', detail: 'Company requests', Icon: CalendarRange },
        links.certificates && { to: '/curriculum/certificates', label: 'Certificates', detail: 'Templates learners receive', Icon: Award },
      ])
    : []

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Curriculum"
        description="What needs you today, and the way into everything you build and run."
        actions={
          links ? (
            <>
              {links.new_course ? (
                <Button variant="secondary" onClick={() => setNewCourse(true)}>
                  <Plus /> New short course
                </Button>
              ) : null}
              {links.new_programme ? (
                <Button onClick={() => setNewProgramme(true)}>
                  <Plus /> New programme
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !d ? (
        <AreaHomeSkeleton label="Loading Curriculum" />
      ) : (
        <div className="grid animate-reveal gap-6">
          {stats.length ? (
            <section aria-label="Curriculum at a glance" className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
              {stats.map((s) => (
                <StatCard key={s.label} label={s.label} value={<CountUp value={s.value} />} icon={s.icon} tone={s.tone} hint={s.hint} />
              ))}
            </section>
          ) : null}
          <AreaHomeGrid
            main={
              <AttentionCard
                done="Nothing needs you. Groups have tutors, cohorts have sessions and every change is published."
                items={d.attention.map((a, i) => ({
                  key: `${a.kind}-${i}`,
                  title: a.title,
                  detail: a.detail,
                  to: a.url,
                  tone: a.tone,
                  Icon: KIND_ICON[a.kind],
                  count: a.count > 1 || COUNTED.includes(a.kind) ? a.count : undefined,
                }))}
              />
            }
            aside={<GoToCard links={goTo} />}
          />
        </div>
      )}
      {links?.new_programme ? <NewProgram open={newProgramme} onOpenChange={setNewProgramme} /> : null}
      {links?.new_course ? (
        <CompanyCourseDialog open={newCourse} onOpenChange={setNewCourse} title="New short course" description="One of your own courses. It opens in the course builder and publishes without review." />
      ) : null}
    </div>
  )
}
