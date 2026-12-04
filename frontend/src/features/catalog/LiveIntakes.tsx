import { BellOff, BellRing, CalendarDays, Check, Clock, Radio, UserRound } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/switch'
import { type useCourse, useInterestStatus, useJoinInterest, useLeaveInterest } from '@/features/catalog/api'
import { bookable, type Intake } from '@/features/catalog/intakes'
import { useMe } from '@/features/identity/auth'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'
import { dayLong, dayRange, timetable } from '@/lib/schedule'

// Live intakes on the programme page (M37, live intakes plan L4, L10, L12): the banner, the
// intakes with their weekly slots, and "Tell me about the next intake".

type Detail = NonNullable<ReturnType<typeof useCourse>['data']>

/** Today as an ISO day in the visitor's time zone (API dates are plain days). */
const today = () => new Date().toLocaleDateString('en-CA')

/** The intake to talk about: the first one taking bookings, else the soonest. */
function nextIntake(intakes: Intake[]) {
  return intakes.find((i) => i.booking_open) ?? intakes[0] ?? null
}

function places(n: number) {
  return n === 0 ? 'Fully booked.' : `${n} ${n === 1 ? 'place' : 'places'} left.`
}

/** "Booking closes 15 December." / "Booking opens 1 November." / "Booking has closed." An intake
 * without its weekly groups can't be booked yet, whatever its window says. */
function bookingLine(i: Intake) {
  if (i.booking_open && !i.has_groups) return 'Groups are being set. Booking opens soon.'
  if (!i.booking_open) return i.booking_opens_on && i.booking_opens_on > today() ? `Booking opens ${dayLong(i.booking_opens_on)}.` : 'Booking has closed.'
  return i.booking_closes_on ? `Booking closes ${dayLong(i.booking_closes_on)}.` : 'Booking is open.'
}

function intakeStatus(i: Intake): { label: string; tone: 'success' | 'info' | 'neutral' | 'danger' } {
  if (i.booking_open && !i.has_groups) return { label: 'Opens soon', tone: 'info' }
  if (i.booking_open && i.places_left === 0) return { label: 'Fully booked', tone: 'danger' }
  if (i.booking_open) return { label: 'Booking open', tone: 'success' }
  if (i.booking_opens_on && i.booking_opens_on > today()) return { label: `Opens ${dayLong(i.booking_opens_on)}`, tone: 'info' }
  return { label: 'Booking closed', tone: 'neutral' }
}

/** The hero banner: "Next live intake starts 12 January. Booking closes 15 December. 8 places left." */
export function LiveIntakeBanner({ intakes }: { intakes: Intake[] }) {
  const next = nextIntake(intakes)
  return (
    <div className="mt-5 flex max-w-2xl animate-reveal items-start gap-3 rounded-lg border border-primary/30 bg-surface/80 px-4 py-3 text-sm shadow-sm backdrop-blur-sm" role="note" aria-label="Live intake">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
        <Radio className="size-4" aria-hidden />
      </span>
      <p className="min-w-0 pt-1.5">
        {next ? (
          <>
            <span className="font-semibold">Next live intake starts {dayLong(next.start_date)}.</span> {bookingLine(next)}
            {next.booking_open && next.has_groups && next.places_left != null ? ` ${places(next.places_left)}` : ''}{' '}
          </>
        ) : (
          <>
            <span className="font-semibold">Live intake: dates coming soon.</span>{' '}
          </>
        )}
        <a href="#intakes" className="font-medium whitespace-nowrap text-primary underline-offset-2 hover:underline">
          {next ? 'See dates and groups' : 'Tell me about the next intake'}
        </a>
      </p>
    </div>
  )
}

function IntakeItem({ i }: { i: Intake }) {
  const status = intakeStatus(i)
  return (
    <li className="min-w-0 rounded-lg border border-border bg-surface p-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-soft-text">
          <CalendarDays className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="font-medium break-words">{i.name}</p>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <p className="text-sm text-muted">{i.end_date ? dayRange(i.start_date, i.end_date) : `Starts ${dayLong(i.start_date)}`}</p>
          <p className="mt-1 text-xs text-muted">
            {bookingLine(i)}
            {i.booking_open && i.has_groups && i.places_left != null ? ` ${places(i.places_left)}` : ''}
          </p>
        </div>
      </div>
      {i.has_groups ? (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-xs font-medium text-muted">Weekly groups</p>
          <ul className="stagger mt-2 grid gap-2 sm:grid-cols-2" aria-label={`Weekly groups for ${i.name}`}>
            {i.groups.map((g) => (
              <li key={g.id} className={cn('flex min-w-0 items-start gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm', g.full && 'opacity-70')}>
                <Clock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{timetable(g)}</span>
                  {g.tutor_name ? (
                    <span className="flex items-center gap-1 text-xs text-muted">
                      <UserRound className="size-3.5 shrink-0" aria-hidden /> With {g.tutor_name}
                    </span>
                  ) : null}
                </span>
                {g.full ? <Badge tone="neutral">Full</Badge> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted">The weekly group times will show here once they're set.</p>
      )}
    </li>
  )
}

/** "Tell me about the next intake": one button when signed in; an email and a consent tick otherwise.
 * The answer is always the same, whether or not the address was already on the list. A signed-in
 * person already on the list sees "You're on the list" and can stop. leaveOnly: show only that
 * (an intake is open, so there is nothing to sign up for). */
export function IntakeInterestForm({ programId, title, leaveOnly = false }: { programId: string; title: string; leaveOnly?: boolean }) {
  const { data: me, isLoading } = useMe()
  const join = useJoinInterest(programId)
  const status = useInterestStatus(programId, !!me)
  const leave = useLeaveInterest(programId)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const consentId = useId()
  const fail = (e: unknown) => toast.error((e as Error).message)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    join.mutate(me ? { consent: true } : { email: email.trim(), consent }, { onError: fail })
  }
  const stop = () =>
    leave.mutate(undefined, {
      onSuccess: () => {
        join.reset()
        toast.success("Done. We won't email you about new intakes.")
      },
      onError: fail,
    })
  if (leaveOnly && !(me && status.data?.on_list)) return null
  return (
    <div className="rounded-lg border border-border bg-surface p-4 sm:p-5" aria-live="polite">
      {me && status.data?.on_list ? (
        <div className="flex animate-reveal flex-wrap items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">You're on the list.</p>
            <p className="text-sm text-muted">We'll email {me.email} once, when the next live intake of {title} is announced.</p>
          </div>
          <Button variant="secondary" size="sm" className="max-sm:w-full" loading={leave.isPending} onClick={stop}>
            <BellOff /> Stop telling me
          </Button>
        </div>
      ) : join.isSuccess ? (
        <div className="flex animate-reveal items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-medium">Thanks. You'll hear from us.</p>
            <p className="text-sm text-muted">We'll email you once when the next live intake of {title} is announced.</p>
          </div>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={submit}>
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
              <BellRing className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-medium">Tell me about the next intake</p>
              <p className="text-sm text-muted">{me ? `We'll email ${me.email} once, when new dates are announced.` : "Leave your email and we'll write once, when new dates are announced."}</p>
            </div>
          </div>
          {isLoading ? null : me ? null : (
            <>
              <Field label="Your email">{(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required />}</Field>
              <div className="flex items-start gap-3">
                <Checkbox id={consentId} checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
                <label htmlFor={consentId} className="text-sm text-muted">
                  Email me about new live intakes of this programme. I can unsubscribe at any time. Read our{' '}
                  <Link to="/privacy" className="font-medium text-primary underline-offset-2 hover:underline">
                    privacy policy
                  </Link>
                  .
                </label>
              </div>
            </>
          )}
          <Button type="submit" className="justify-self-start max-sm:w-full" loading={join.isPending} disabled={isLoading || (!me && (!consent || !email.trim()))}>
            <BellRing /> Tell me about the next intake
          </Button>
        </form>
      )}
    </div>
  )
}

/** The programme's live intakes, with their booking windows and weekly group slots. With no
 * intake open for booking, the interest form follows ("Dates coming soon" when none is announced). */
export function ProgramIntakes({ course }: { course: Detail }) {
  const intakes = course.intakes
  const anyOpen = intakes.some(bookable)
  return (
    <section aria-labelledby="intakes" className="grid gap-4">
      <div>
        <h2 id="intakes" className="scroll-mt-24 text-xl font-semibold tracking-tight">
          Live intakes
        </h2>
        <p className="mt-1 text-sm text-muted">Live places study together in an intake, in small weekly groups with a tutor.</p>
      </div>
      {intakes.length ? (
        <ul className="stagger grid gap-3">
          {intakes.map((i) => (
            <IntakeItem key={i.id} i={i} />
          ))}
        </ul>
      ) : (
        <div className="flex animate-reveal items-start gap-3 rounded-lg border border-dashed border-border-strong bg-surface-2/60 p-4">
          <CalendarDays className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium">Dates coming soon</p>
            <p className="text-sm text-muted">The next live intake hasn't been announced yet.</p>
          </div>
        </div>
      )}
      <IntakeInterestForm programId={course.id} title={course.title} leaveOnly={anyOpen} />
    </section>
  )
}
