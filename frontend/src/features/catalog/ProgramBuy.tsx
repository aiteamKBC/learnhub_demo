import { CalendarDays, Check, Coins, PlayCircle, Radio, Video } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, NativeSelect } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import type { useCourse } from '@/features/catalog/api'
import { Price } from '@/features/catalog/CourseCard'
import { bookable, type Intake } from '@/features/catalog/intakes'
import { MyLivePlace } from '@/features/catalog/LivePlace'
import { SlotPicker } from '@/features/catalog/SlotPicker'
import { useProgramCheckout, useUnlockProgramModule } from '@/features/commerce/api'
import { useMe } from '@/features/identity/auth'
import { cn } from '@/lib/cn'
import { useCurrency } from '@/lib/currency'
import { money, shortDate } from '@/lib/format'
import { Link, useNavigate } from '@/lib/router'
import { leavePage } from '@/lib/unsaved'

type Detail = NonNullable<ReturnType<typeof useCourse>['data']>
type Offer = Detail['offers'][number]
type Access = NonNullable<Detail['program_access']>

const WHOLE = 'program'
const MODE_LABEL: Record<string, string> = { live: 'Live in a cohort', recorded: 'Recorded, self-paced' }

/** Mirrors apps.commerce.programs.covers: does the learner already have what this offer sells? */
function covers(access: Detail['program_access'], o: Offer) {
  if (!access) return false
  if (o.mode === 'live' && !access.live) return false
  // M39: live for some modules only (the rest recorded)
  if (o.mode === 'live' && access.live_module_keys) return !!o.module_key && access.live_module_keys.includes(o.module_key)
  if (!o.module_key) return access.scope === 'program'
  return access.scope === 'program' || access.module_keys.includes(o.module_key)
}

function haveLabel(a: Access, modules: Detail['modules']) {
  const title = (k: string) => modules.find((m) => m.module_key === k)?.title ?? 'A module'
  const what = a.scope === 'program' ? 'The whole programme' : a.module_keys.map(title).join(', ')
  if (a.live && a.live_module_keys) return `${what} · ${a.live_module_keys.map(title).join(', ')} live in a cohort, the rest recorded`
  return `${what} · ${a.live ? 'live in a cohort' : 'recorded'}`
}

/** Why an intake can't be picked (or how many places are left), after its name in the picker. */
function intakeNote(i: Intake) {
  if (!i.booking_open) return i.booking_opens_on && i.booking_opens_on > new Date().toLocaleDateString('en-CA') ? ` · booking opens ${shortDate(i.booking_opens_on)}` : ' · booking closed'
  if (i.places_left === 0) return ' · full'
  return i.places_left != null && i.places_left <= 5 ? ` · ${i.places_left} places left` : ''
}

function Choice({ options, value, onChange, label }: { options: { value: string; label: string; icon?: React.ReactNode }[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn('flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[13px] font-medium transition-colors duration-150', value === o.value ? 'border-primary bg-primary-soft text-primary-soft-text' : 'border-border text-muted hover:bg-surface-2 hover:text-text')}
          >
            {o.icon}
            <span className="truncate">{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Programs (M21, plan D5–D7, D10): buy the whole program or one module, live in a cohort or
 * recorded, paid in full or monthly; recorded modules can also be unlocked with tokens. */
export function ProgramBuy({ course, progress }: { course: Detail; progress: number | null }) {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const location = useLocation()
  const { code } = useCurrency()
  const checkout = useProgramCheckout()
  const unlock = useUnlockProgramModule()
  const access = course.program_access ?? null
  const offers = course.offers
  const modes = useMemo(() => ['live', 'recorded'].filter((m) => offers.some((o) => o.mode === m)), [offers])
  const [mode, setMode] = useState(modes[0] ?? 'live')
  const ofMode = offers.filter((o) => o.mode === mode)
  const [scope, setScope] = useState(WHOLE)
  const offer = ofMode.find((o) => (o.module_key ?? WHOLE) === scope) ?? ofMode[0]
  const open = course.intakes.filter(bookable) // M37: booking open, groups set, a place left
  const [picked, setPicked] = useState<string | null>(null)
  const cohortId = access?.cohort_id && offer?.mode === 'live' ? access.cohort_id : (picked ?? open[0]?.id ?? null)
  const intake = course.intakes.find((i) => i.id === cohortId)
  // M38 (L1): the weekly group slot, chosen once the intake's groups are set
  const [slot, setSlot] = useState<string | null>(null)
  const slots = !access?.cohort_id && intake?.has_groups ? intake.groups : []
  const slotId = slots.some((g) => g.id === slot && !g.full) ? slot : null
  const [months, setMonths] = useState(1)
  const [confirmTokens, setConfirmTokens] = useState(false)
  const remaining = offers.filter((o) => !covers(access, o))
  const fail = (e: unknown) => toast.error((e as Error).message)
  const needLogin = () => navigate(`/login?next=${encodeURIComponent(location.pathname)}`)

  const moduleTitle = (key: string | null) => (key ? (course.modules.find((m) => m.module_key === key)?.title ?? 'Module') : 'Whole programme')
  const owned = offer ? covers(access, offer) : false
  // M39 (plan L3): a recorded owner adds a live seat at the upgrade price, paid in full
  const upgrade = !owned && offer?.upgrade_price ? offer.upgrade_price : null
  const shownPrice = upgrade && offer?.price ? { ...offer.price, sale_minor: upgrade.list_minor } : offer?.price
  const monthly = offer?.price && offer.instalments_max > 1 && !upgrade ? Math.min(Math.max(months, 1), offer.instalments_max) : 1
  const list = offer?.price?.list_minor ?? 0
  const per = monthly > 1 ? Math.ceil(list / monthly) : list
  const needsIntake = offer?.mode === 'live'
  const canBuy = !!offer?.price && !owned && (!needsIntake || (!!cohortId && (!slots.length || !!slotId)))
  // L12: a live place with no intake open for booking shows no buy button
  const noIntake = needsIntake && !owned && !access?.cohort_id && !open.length

  const buy = () =>
    offer &&
    checkout.mutate(
      { offerId: offer.id, currency: offer.price?.currency ?? code ?? 'GBP', cohortId: needsIntake ? cohortId : null, groupId: needsIntake ? slotId : null, instalments: monthly },
      { onSuccess: (r) => (r.checkout_url ? leavePage(r.checkout_url) : navigate(`/checkout/success?order=${r.order_id}`)), onError: fail },
    )
  const spend = () =>
    offer &&
    unlock.mutate(offer.id, {
      onSuccess: () => {
        toast.success('Module unlocked. Enjoy it!')
        navigate(`/learn/${course.slug}`)
      },
      onError: fail,
      onSettled: () => setConfirmTokens(false),
    })

  return (
    <div className="grid gap-4">
      {access ? (
        <div>
          <p className="text-sm font-medium">You're enrolled</p>
          <p className="mt-0.5 text-xs text-muted">{haveLabel(access, course.modules)}</p>
          <Progress title="Programme progress" value={progress ?? 0} className="mt-3" label="Programme progress" />
          {access.live && access.cohort_id ? <MyLivePlace programId={course.id} /> : null}
          <Button size="lg" className="mt-4 w-full" asChild>
            <Link to={`/learn/${course.slug}`}>
              <PlayCircle /> {(progress ?? 0) > 0 ? 'Continue learning' : 'Start learning'}
            </Link>
          </Button>
        </div>
      ) : null}

      {access?.paused ? (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-[13px] text-danger">
          Your access is paused because a monthly payment didn't go through.{' '}
          <Link to="/account/orders" className="font-medium underline">
            Update your card
          </Link>
        </p>
      ) : access?.paying_monthly ? (
        <p className="text-xs text-muted">You're paying for this programme monthly. You can add more once it is paid.</p>
      ) : !offers.length ? (
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Places are arranged by your training provider</p>
          <p className="text-sm text-muted">Learners join this programme in a cohort and group. Ask your provider for a place.</p>
        </div>
      ) : access && !remaining.length ? null : (
        <div className={cn('grid gap-4', access && 'border-t border-border pt-4')}>
          {access ? <p className="text-sm font-semibold">{upgrade ? 'Add a live seat' : 'Add to your learning'}</p> : null}
          {upgrade ? (
            <p className="-mt-2 text-[13px] text-muted">Join a live intake for less than the full price. Your progress so far is kept.</p>
          ) : null}
          {modes.length > 1 ? (
            <Choice
              label="How you learn"
              value={mode}
              onChange={(m) => {
                setMode(m)
                setScope(WHOLE)
                setMonths(1)
              }}
              options={modes.map((m) => ({ value: m, label: MODE_LABEL[m], icon: m === 'live' ? <Radio className="size-4 shrink-0" /> : <Video className="size-4 shrink-0" /> }))}
            />
          ) : (
            <Badge tone="neutral" className="justify-self-start">
              {MODE_LABEL[mode]}
            </Badge>
          )}
          {ofMode.length > 1 ? (
            <Field label="What you buy">
              {(p) => (
                <NativeSelect
                  {...p}
                  value={offer ? (offer.module_key ?? WHOLE) : WHOLE}
                  onChange={(e) => {
                    setScope(e.target.value)
                    setMonths(1)
                    setConfirmTokens(false)
                  }}
                >
                  {ofMode.map((o) => (
                    <option key={o.id} value={o.module_key ?? WHOLE}>
                      {moduleTitle(o.module_key)}
                      {covers(access, o) ? ' (you have this)' : o.upgrade_price ? ' (upgrade price)' : ''}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          ) : null}
          {needsIntake && !owned ? (
            access?.cohort_id ? (
              <p className="flex items-start gap-1.5 text-sm text-muted">
                <CalendarDays className="mt-0.5 size-4 shrink-0" /> With your intake: {course.intakes.find((i) => i.id === access.cohort_id)?.name ?? 'your cohort'}
              </p>
            ) : open.length ? (
              <Field label="Intake">
                {(p) => (
                  <NativeSelect
                    {...p}
                    value={cohortId ?? ''}
                    onChange={(e) => {
                      setPicked(e.target.value)
                      setSlot(null)
                    }}
                  >
                    {course.intakes.map((i) => (
                      <option key={i.id} value={i.id} disabled={!bookable(i)}>
                        {i.name} · starts {shortDate(i.start_date)}
                        {intakeNote(i)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            ) : (
              <div className="grid gap-1 rounded-md bg-surface-2 px-3 py-2.5 text-sm">
                <p className="font-medium">{course.intakes.length ? 'No intake is open for booking yet' : 'Live dates coming soon'}</p>
                <p className="text-muted">
                  <a href="#intakes" className="font-medium text-primary underline-offset-2 hover:underline">
                    {course.intakes.length ? 'See the dates' : 'Tell me about the next intake'}
                  </a>
                </p>
              </div>
            )
          ) : null}
          {needsIntake && !owned && !access?.cohort_id && intake && bookable(intake) ? (
            slots.length ? (
              <SlotPicker slots={slots} value={slotId} onChange={setSlot} />
            ) : (
              <p className="flex items-start gap-1.5 text-[13px] text-muted">
                <CalendarDays className="mt-0.5 size-4 shrink-0" />
                The weekly class times for this intake aren't set yet. We'll ask you to choose one before it starts.
              </p>
            )
          ) : null}
          {offer?.price && offer.instalments_max > 1 && !owned && !upgrade ? (
            <>
              <Choice
                label="How you pay"
                value={monthly > 1 ? 'monthly' : 'full'}
                onChange={(v) => setMonths(v === 'monthly' ? offer.instalments_max : 1)}
                options={[
                  { value: 'full', label: 'Pay in full' },
                  { value: 'monthly', label: 'Pay monthly' },
                ]}
              />
              {monthly > 1 && offer.instalments_max > 2 ? (
                <Field label="Number of monthly payments">
                  {(p) => (
                    <NativeSelect {...p} value={monthly} onChange={(e) => setMonths(Number(e.target.value))}>
                      {Array.from({ length: offer.instalments_max - 1 }, (_, i) => i + 2).map((n) => (
                        <option key={n} value={n}>
                          {n} payments
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
              ) : null}
            </>
          ) : null}

          {owned ? (
            <Badge tone="success" className="justify-self-start">
              <Check /> You have this
            </Badge>
          ) : offer?.price ? (
            <div aria-live="polite">
              {monthly > 1 ? (
                <>
                  <p className="text-3xl font-bold tracking-tight tabular">
                    {money(per, offer.price.currency, offer.price.exponent)}
                    <span className="ml-1 text-base font-medium text-muted">/ month</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {monthly} payments · {money(per * monthly, offer.price.currency, offer.price.exponent)} in total
                  </p>
                </>
              ) : (
                <Price price={shownPrice ?? offer.price} className="text-3xl [&>span:first-child]:text-3xl [&>span:first-child]:font-bold" />
              )}
              {upgrade ? <p className="mt-0.5 text-xs text-muted">Upgrade price, because you already have this recorded. Paid in full.</p> : null}
            </div>
          ) : null}

          {!owned && offer?.price && !noIntake ? (
            <Button size="lg" className="w-full" loading={checkout.isPending} disabled={!canBuy} onClick={() => (me ? buy() : needLogin())}>
              {upgrade ? 'Add my live seat' : needsIntake ? 'Book my place' : 'Buy now'}
            </Button>
          ) : null}
          {!owned && offer?.token_price ? (
            <div className={cn(offer.price && 'border-t border-border pt-4')}>
              {offer.price ? <p className="mb-2 text-xs font-medium text-muted">Or unlock this module with tokens</p> : null}
              {confirmTokens ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => setConfirmTokens(false)}>
                    Cancel
                  </Button>
                  <Button loading={unlock.isPending} onClick={spend}>
                    Spend {offer.token_price}
                  </Button>
                </div>
              ) : (
                <Button size="lg" variant="soft" className="w-full" onClick={() => (me ? setConfirmTokens(true) : needLogin())}>
                  <Coins /> Unlock with {offer.token_price} tokens
                </Button>
              )}
            </div>
          ) : null}
          {!owned && !noIntake ? (
            <p className="text-center text-xs text-muted">
              Secure checkout by Stripe{monthly > 1 ? '. If a monthly payment fails, you keep access for a short time while you update your card.' : ''}
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
