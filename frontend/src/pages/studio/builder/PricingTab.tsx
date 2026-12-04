import { Building2, Check, Gift, Tag } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { type StudioCourse, usePriceTiers, useSetCompanySales, useSetPrice } from '@/features/studio/api'
import { cn } from '@/lib/cn'
import { money } from '@/lib/format'
import { radioKeyDown, radioTabIndex } from '@/lib/radio'
import { useUnsavedChanges } from '@/lib/unsaved'

const FREE = 'free'

export function PricingTab({ course }: { course: StudioCourse }) {
  const tiers = usePriceTiers()
  const save = useSetPrice(course.id)
  const current = course.price ? (course.price.free ? FREE : (course.price.tier_id ?? null)) : null
  const [picked, setPicked] = useState<string | null>(current)
  const dirty = picked !== current
  useUnsavedChanges(dirty && !save.isPending)

  if (tiers.isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading prices">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-lg" />
        ))}
      </div>
    )
  }
  if (tiers.error) return <ErrorState onRetry={() => void tiers.refetch()} />

  const options = [{ id: FREE, name: 'Free', gbp_minor: 0 }, ...tiers.data]
  const checkedIndex = options.findIndex((o) => o.id === picked)

  const onSave = () => {
    if (!picked) return
    save.mutate(picked === FREE ? { free: true } : { free: false, tier_id: picked }, {
      onSuccess: () => toast.success('Price saved'),
      onError: (e) => toast.error((e as Error).message),
    })
  }

  // one card per decision, each with its own Save at its foot (the price, then company sales)
  return (
    <div className="grid gap-6">
      <Card className="min-w-0 p-5 sm:p-6">
        <h2 className="text-base font-semibold" id="price-label">
          Course price
        </h2>
        <p className="mt-1 text-sm text-muted">Pick a price tier. Learners see it in their own currency.</p>
        <div role="radiogroup" aria-labelledby="price-label" className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 stagger">
          {options.map((o, i) => {
            const on = picked === o.id
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={radioTabIndex(i, checkedIndex)}
                onClick={() => setPicked(o.id)}
                onKeyDown={(e) => radioKeyDown(e, i, options.length, (j) => setPicked(options[j]!.id))}
                className={cn(
                  'flex items-center gap-3 rounded-lg border p-4 text-left transition-[border-color,background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30',
                  on ? 'border-primary bg-primary-soft/60 shadow-sm' : 'border-border bg-surface hover:border-border-strong',
                )}
              >
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg [&_svg]:size-[18px]', on ? 'bg-primary text-on-primary' : 'bg-surface-2 text-muted')}>
                  {on ? <Check /> : o.id === FREE ? <Gift /> : <Tag />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold tabular">{o.id === FREE ? 'Free' : money(o.gbp_minor, 'GBP')}</span>
                  <span className="block truncate text-xs text-muted">{o.id === FREE ? 'Anyone can enrol' : o.name}</span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="min-w-0 text-sm">
            <p>
              <span className="text-muted">Current price: </span>
              <span className="font-semibold tabular">{!course.price ? 'not set' : course.price.free ? 'Free' : money(course.price.gbp_minor, 'GBP')}</span>
              {course.price?.tier ? <span className="text-muted"> ({course.price.tier})</span> : null}
            </p>
            <p className="text-xs text-muted" aria-live="polite">
              {dirty ? 'You have unsaved changes.' : 'Your share of each sale is shown in Sales and earnings.'}
            </p>
          </div>
          <Button onClick={onSave} disabled={!dirty || !picked} loading={save.isPending}>
            Save price
          </Button>
        </div>
      </Card>
      {course.company_sales ? <CompanySales course={course} sales={course.company_sales} /> : null}
    </div>
  )
}

type Sales = NonNullable<StudioCourse['company_sales']>

/** Where the course stands with company sales, in one line. */
function companyStatus(course: StudioCourse, sales: Sales) {
  if (sales.packaged) return 'On sale to companies now.'
  if (course.status !== 'published') return sales.allowed ? 'It can go on sale to companies once the course is published.' : 'Only published courses can be sold to companies.'
  return sales.allowed ? 'Waiting for our team to put it on sale.' : 'Not offered to companies.'
}

/** M27 (C): the instructor lets companies buy seats on their course. Learnova's team makes the
 * company package and sets the real price; the instructor earns their usual share. */
function CompanySales({ course, sales }: { course: StudioCourse; sales: Sales }) {
  const save = useSetCompanySales(course.id)
  const [allowed, setAllowed] = useState(sales.allowed)
  const [price, setPrice] = useState(sales.suggested_gbp_minor ? String(sales.suggested_gbp_minor / 100) : '')
  const pounds = price.trim() ? Number(price) : null
  const priceOk = pounds == null || (Number.isFinite(pounds) && pounds >= 1 && pounds <= 100000)
  const dirty = allowed !== sales.allowed || (allowed && (pounds == null ? null : Math.round(pounds * 100)) !== (sales.suggested_gbp_minor ?? null))
  const onSave = () =>
    save.mutate(
      { allowed, suggested_gbp_minor: allowed && pounds != null ? Math.round(pounds * 100) : null },
      {
        onSuccess: (r) => toast.success(r.allowed ? 'Companies can now be offered your course' : 'Company sales stopped. Seats already bought stay.'),
        onError: (e) => toast.error((e as Error).message),
      },
    )
  return (
    <Card className="min-w-0 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted [&_svg]:size-[18px]" aria-hidden>
            <Building2 />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold" id="company-sales-label">
              Sell to companies
            </h2>
            <p className="mt-1 text-sm text-muted">
              Let companies buy seats on this course for their staff. Our team sets the company price and puts it on sale. You earn your usual share of every company payment.
            </p>
          </div>
        </div>
        <Switch checked={allowed} onCheckedChange={setAllowed} aria-labelledby="company-sales-label" />
      </div>
      {allowed ? (
        <div className="mt-4 grid animate-reveal gap-3 sm:max-w-xs">
          <Field label="Suggested price a seat, in pounds (optional)" error={priceOk ? undefined : 'Enter an amount from £1.'}>
            {(p) => <Input {...p} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 35" />}
          </Field>
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="min-w-0 text-xs text-muted" aria-live="polite">
          {companyStatus(course, sales)}
        </p>
        <Button variant="secondary" onClick={onSave} disabled={!dirty || !priceOk} loading={save.isPending}>
          Save company sales
        </Button>
      </div>
    </Card>
  )
}
