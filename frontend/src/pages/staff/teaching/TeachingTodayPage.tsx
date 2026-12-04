import { CalendarCheck, CalendarDays, CalendarRange, ClipboardCheck, ClipboardList, School, Timer, Users, Video } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardHeader } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { EmptyState, LoadError, PageHeader, StatCard } from '@/components/ui/misc'
import { useMe } from '@/features/identity/auth'
import { AreaHomeGrid, AreaHomeSkeleton, type AttentionItem, AttentionCard, type GoToLink, GoToCard, present } from '@/features/staff/hub'
import { useTeachingToday } from '@/features/teaching/api'
import { Link } from '@/lib/router'

import { SessionList } from './parts'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const n = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`

const GO_TO: GoToLink[] = [
  { to: '/teaching/groups', label: 'My groups', detail: 'Learners, progress and messages', Icon: Users },
  { to: '/teaching/timetable', label: 'Timetable', detail: 'Your sessions by month or week', Icon: CalendarRange },
  { to: '/teaching/registers', label: 'Registers', detail: 'Attendance for past sessions', Icon: ClipboardList },
  { to: '/teaching/recordings', label: 'Recordings', detail: 'Upload or replace session videos', Icon: Video },
  { to: '/teaching/marking', label: 'Marking', detail: 'Hand-ins and essays to grade', Icon: ClipboardCheck },
  { to: '/teaching/workshops', label: 'Workshops', detail: 'Optional live events you run', Icon: CalendarDays },
]

/** /teaching (M32): a tutor's day. What is waiting, today's sessions, registers still to take and
 * the coming week. Only the caller's own groups. */
export function TeachingTodayPage() {
  const q = useTeachingToday()
  const { data: me } = useMe()
  const d = q.data
  const first = me?.full_name?.split(' ')[0]
  const f = d?.figures
  const attention: AttentionItem[] = f
    ? present<AttentionItem>([
        f.registers_to_take && { key: 'registers', title: `${n(f.registers_to_take, 'register')} to take`, detail: 'Sessions from the last 30 days with nobody marked', to: '/teaching/registers', tone: 'warning' as const, Icon: ClipboardList },
        f.to_mark && { key: 'marking', title: `${n(f.to_mark, 'piece')} of work to mark`, detail: 'Hand-ins and essays from your groups', to: '/teaching/marking', tone: 'warning' as const, Icon: ClipboardCheck },
        f.hours_waiting && { key: 'hours', title: 'Off-the-job hours to approve', detail: 'Logged by learners in your groups', to: '/teaching/hours', tone: 'info' as const, Icon: Timer, count: f.hours_waiting },
      ])
    : []
  return (
    <div className="grid gap-6">
      <PageHeader
        title={first ? `${greeting()}, ${first}` : 'Today'}
        description={d && f?.groups ? (d.today.length ? `You have ${n(d.today.length, 'session')} today.` : 'No sessions today.') + ' Here is what is waiting for you.' : 'Your sessions today and the work waiting for you.'}
      />
      {q.error ? (
        <LoadError error={q.error} need="Teach groups" onRetry={() => void q.refetch()} />
      ) : !d || !f ? (
        <AreaHomeSkeleton label="Loading your day" />
      ) : !f.groups ? (
        <Card>
          <EmptyState icon={<School />} title="You have no groups yet" body="When a cohort manager makes you a group’s tutor, your sessions and work appear here." />
        </Card>
      ) : (
        <div className="grid animate-reveal gap-6">
          <section aria-label="Your teaching at a glance" className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard to="/teaching/groups" label="My groups" value={<CountUp value={f.groups} />} icon={<Users />} tone="primary" hint={n(f.learners, 'learner')} />
            <StatCard to="/teaching/timetable" label="Sessions today" value={<CountUp value={d.today.length} />} icon={<CalendarCheck />} tone="info" hint={`${d.upcoming.length} in the next 7 days`} />
            <StatCard to="/teaching/registers" label="Registers to take" value={<CountUp value={f.registers_to_take} />} icon={<ClipboardList />} tone={f.registers_to_take ? 'warning' : 'success'} hint="last 30 days" />
            <StatCard to="/teaching/marking" label="To mark" value={<CountUp value={f.to_mark} />} icon={<ClipboardCheck />} tone={f.to_mark ? 'warning' : 'success'} hint="hand-ins and essays" />
          </section>

          <AreaHomeGrid
            main={
              <>
                <AttentionCard items={attention} done="You are up to date. Every register is taken and nothing is waiting to be marked." />

                <Card className="overflow-hidden">
                  <CardHeader
                    level={2}
                    title={
                      <span className="inline-flex items-center gap-2">
                        <CalendarCheck className="size-4 text-muted" aria-hidden /> Today
                      </span>
                    }
                    action={d.today.length ? <Badge tone="neutral">{d.today.length}</Badge> : undefined}
                  />
                  <div className="mt-3 border-t border-border">
                    <SessionList sessions={d.today} actions={['register', 'join']} empty={<p className="px-5 py-4 text-sm text-muted">No sessions today.</p>} />
                  </div>
                </Card>

                {d.registers.length ? (
                  <Card className="overflow-hidden">
                    <CardHeader
                      level={2}
                      title={
                        <span className="inline-flex items-center gap-2">
                          <ClipboardList className="size-4 text-muted" aria-hidden /> Registers to take
                        </span>
                      }
                      description="Sessions that have happened with nobody marked. Teams fills in attendance by itself where it’s connected."
                      action={
                        <Link to="/teaching/registers" className="shrink-0 text-[13px] font-medium text-primary hover:underline">
                          See all
                        </Link>
                      }
                    />
                    <div className="mt-3 border-t border-border">
                      <SessionList sessions={d.registers} />
                    </div>
                  </Card>
                ) : null}

                <Card className="overflow-hidden">
                  <CardHeader
                    level={2}
                    title={
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays className="size-4 text-muted" aria-hidden /> Next 7 days
                      </span>
                    }
                    action={
                      <Link to="/teaching/timetable" className="shrink-0 text-[13px] font-medium text-primary hover:underline">
                        Open timetable
                      </Link>
                    }
                  />
                  <div className="mt-3 border-t border-border">
                    <SessionList sessions={d.upcoming} actions={['join']} empty={<p className="px-5 py-4 text-sm text-muted">Nothing planned for the next week.</p>} />
                  </div>
                </Card>
              </>
            }
            aside={<GoToCard links={GO_TO} />}
          />
        </div>
      )}
    </div>
  )
}
