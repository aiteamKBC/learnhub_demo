import { CalendarCheck, CalendarDays, CalendarOff, CalendarRange, Layers, Repeat, Timer, UserPlus, Users, Video } from 'lucide-react'

import { ErrorState, PageHeader } from '@/components/ui/misc'
import { type DeliveryOverview, useDeliveryOverview } from '@/features/curriculum/api'
import { type HubCardDef, HubCards, HubCardsSkeleton } from '@/features/staff/hub'

const plural = (n: number, one: string, many = `${one}s`) => `${n === 1 ? one : many}`
const shortDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

type Section = { title: string; description: string; cards: HubCardDef[] }

/** The hub's pages in three groups: who is in which group, when they meet, and requests waiting
 * for a decision. A card shows only when the server gives its figure. */
function sections(o: DeliveryOverview): Section[] {
  const people: HubCardDef[] = []
  const time: HubCardDef[] = []
  const requests: HubCardDef[] = []
  if (o.cohorts) {
    const live = o.cohorts.planned + o.cohorts.open + o.cohorts.running
    people.push({
      to: '/curriculum/delivery/cohorts', title: 'Cohorts', Icon: Layers, tone: 'primary', figure: live, figureLabel: 'current',
      body: `${o.cohorts.running} running, ${o.cohorts.open} open for sign-up and ${o.cohorts.planned} planned.`,
    })
  }
  if (o.groups) {
    people.push({
      to: '/curriculum/delivery/groups', title: 'Groups', Icon: Users, tone: o.groups.no_tutor ? 'danger' : 'info', figure: o.groups.active, figureLabel: 'active',
      flag: o.groups.no_tutor ? `${o.groups.no_tutor} need a tutor` : undefined,
      body: o.groups.full ? `${o.groups.full} ${plural(o.groups.full, 'group is', 'groups are')} full.` : o.groups.no_tutor ? 'Give each group a tutor before it starts.' : 'Every group has a tutor and room to spare.',
    })
  }
  if (o.unplaced !== null) {
    people.push({
      to: '/curriculum/delivery/placement', title: 'Learner placement', Icon: UserPlus, tone: o.unplaced ? 'warning' : 'success', figure: o.unplaced,
      figureLabel: o.unplaced === 1 ? 'learner without a group' : 'learners without a group', body: 'Put learners in a group, or move them between groups.',
    })
  }
  if (o.sessions_next_7_days !== null) {
    time.push({
      to: '/curriculum/delivery/calendar', title: 'Timetables', Icon: CalendarCheck, tone: 'success', figure: o.sessions_next_7_days,
      figureLabel: plural(o.sessions_next_7_days, 'session') + ' in 7 days', body: 'Every live session and workshop across cohorts, by month or week.',
    })
  }
  if (o.closures_upcoming !== null) {
    time.push({
      to: '/curriculum/delivery/closures', title: 'Closures and holidays', Icon: CalendarOff, tone: 'warning', figure: o.closures_upcoming,
      figureLabel: plural(o.closures_upcoming, 'closure') + ' ahead',
      body: o.next_holiday ? `Next bank holiday: ${o.next_holiday.title}, ${shortDay(o.next_holiday.date)}.` : 'No bank holidays saved yet. Get them from GOV.UK on the page.',
    })
  }
  if (o.workshops_next_30_days !== null) {
    time.push({
      to: '/curriculum/workshops', title: 'Workshops', Icon: CalendarDays, tone: 'info', figure: o.workshops_next_30_days,
      figureLabel: 'in 30 days', body: 'Optional live events outside the timetable, booked by learners.',
    })
  }
  if (o.teams_connected !== null) {
    time.push({
      to: '/curriculum/workshops', title: 'Teams meetings', Icon: Video, tone: o.teams_connected ? 'success' : 'warning',
      body: o.teams_connected ? 'Sessions get a Teams link, and attendance comes back by itself.' : 'Staff paste a meeting link for each session instead.',
      flag: o.teams_connected ? 'Connected' : 'Not connected', flagTone: o.teams_connected ? 'success' : 'warning',
    })
  }
  if (o.hours_waiting !== null) {
    requests.push({ to: '/curriculum/hours', title: 'Hours to approve', Icon: Timer, tone: o.hours_waiting ? 'warning' : 'info', figure: o.hours_waiting, figureLabel: 'waiting', body: 'Off-the-job hours learners logged.' })
  }
  if (o.seat_swaps_waiting !== null) {
    requests.push({ to: '/curriculum/seat-swaps', title: 'Seat swaps', Icon: Repeat, tone: o.seat_swaps_waiting ? 'warning' : 'info', figure: o.seat_swaps_waiting, figureLabel: 'to decide', body: 'Companies asking to move a seat to another learner.' })
  }
  if (o.live_training_waiting !== null) {
    requests.push({
      to: '/curriculum/live-training', title: 'Short-course live training', Icon: CalendarRange, tone: o.live_training_waiting ? 'warning' : 'info', figure: o.live_training_waiting,
      figureLabel: 'requests waiting', body: 'Companies asking for live training on a short course.',
    })
  }
  return [
    { title: 'Cohorts and groups', description: 'Who learns together, and who teaches them.', cards: people },
    { title: 'Timetables', description: 'When groups meet, and the days nobody does.', cards: time },
    { title: 'Requests to decide', description: 'Waiting for someone in your team.', cards: requests },
  ].filter((s) => s.cards.length)
}

/** /curriculum/delivery (M31): everything about running cohorts, one card per page. A card shows
 * only when the server gives its figure, so nobody sees a page they can't open. */
export function DeliveryHubPage() {
  const q = useDeliveryOverview()
  const list = q.data ? sections(q.data) : []
  return (
    <div className="grid gap-6">
      <PageHeader title="Delivery" description="Cohorts, groups, timetables and placement: who teaches what, when, and to whom." />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <HubCardsSkeleton count={6} label="Loading Delivery" />
      ) : (
        <div className="grid gap-8">
          {list.map((s, i) => (
            <section key={s.title} aria-labelledby={`delivery-${i}`} className="grid gap-3">
              <div>
                <h2 id={`delivery-${i}`} className="text-base font-semibold">
                  {s.title}
                </h2>
                <p className="text-[13px] text-muted">{s.description}</p>
              </div>
              <HubCards cards={s.cards} label={s.title} />
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
