import { CalendarClock, Package as PackageIcon, ShieldAlert, Users, Video } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/misc'
import { type Package, usePackages } from '@/features/corporate/api'
import { BuySeats, RequestLive } from '@/features/corporate/BuyDialogs'
import { gbp } from '@/features/corporate/format'
import { QueryBlock } from '@/features/corporate/ui'
import { useIsOrgAdmin } from '@/features/org/api'
import { Link } from '@/lib/router'

function PackageCard({ pkg, admin }: { pkg: Package; admin: boolean }) {
  const live = pkg.delivery_type === 'live'
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text [&_svg]:size-5">{live ? <Video /> : <PackageIcon />}</span>
        <Badge tone={live ? 'info' : 'primary'}>{live ? 'Live training' : 'Recorded course'}</Badge>
      </div>
      <div className="min-w-0">
        <h3 className="font-semibold leading-snug">
          <Link to={`/courses/${pkg.course_slug}`} className="hover:underline">
            {pkg.course_title}
          </Link>
        </h3>
        {pkg.description ? <p className="mt-1 line-clamp-3 text-sm text-muted">{pkg.description}</p> : null}
      </div>
      <p className="mt-auto text-sm">
        <span className="text-lg font-semibold">{gbp(pkg.price_gbp_minor)}</span> <span className="text-muted">per {live ? 'person' : 'seat'}</span>
      </p>
      {live ? (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <CalendarClock className="size-3.5" /> You pay once your group and dates are confirmed.
        </p>
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Users className="size-3.5" /> Give seats to anyone in your company.
        </p>
      )}
      {pkg.custom_quote_enabled ? <p className="text-xs text-muted">Buying for a large team? Contact us for a custom quote.</p> : null}
      {admin ? <div className="flex flex-wrap gap-2">{live ? <RequestLive pkg={pkg} /> : <BuySeats pkg={pkg} />}</div> : null}
    </Card>
  )
}

function Grid({ items, admin, kind, search = '' }: { items: Package[]; admin: boolean; kind: 'recorded' | 'live'; search?: string }) {
  const list = items.filter((p) => p.delivery_type === kind)
  if (!list.length)
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        {search.trim() ? `No ${kind === 'live' ? 'live training' : 'recorded courses'} match “${search.trim()}”.` : kind === 'live' ? 'No live training is on offer right now.' : 'No recorded courses are on offer right now.'}
      </p>
    )
  return (
    <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((p) => (
        <PackageCard key={p.id} pkg={p} admin={admin} />
      ))}
    </div>
  )
}

export function PackagesPage() {
  return (
    <>
      <PageHeader title="Course packages" description="Buy seats on recorded courses, or ask for live training for your group." />
      <PackageCatalogue />
    </>
  )
}

/** The course packages a company can buy, recorded and live (also the Marketplace's Courses tab).
 * `search` narrows them by course title. */
export function PackageCatalogue({ search = '' }: { search?: string }) {
  const admin = useIsOrgAdmin()
  const q = usePackages()
  const needle = search.trim().toLowerCase()
  const match = (items: Package[]) => (needle ? items.filter((p) => p.course_title.toLowerCase().includes(needle)) : items)
  return (
    <>
      {!admin ? (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-surface-2 px-4 py-3 text-sm text-muted">
          <ShieldAlert className="size-4 shrink-0" /> You can browse, but only company admins can buy seats or ask for live training.
        </p>
      ) : null}
      <QueryBlock query={q} rows={6} empty={{ icon: <PackageIcon />, title: 'No courses on offer yet', body: 'Courses your company can buy seats on will appear here.' }}>
        {(items) => (
          // one level of choice: both kinds on one page, each under its own heading
          <div className="grid gap-8">
            {(
              [
                ['recorded', 'Recorded courses', 'People learn online at their own pace. Buy a seat for each person.'],
                ['live', 'Live training', 'A trainer runs sessions for your group. Ask for dates and you pay once they are confirmed.'],
              ] as const
            ).map(([kind, title, about]) => (
              <section key={kind} aria-labelledby={`pkg-${kind}`} className="grid gap-4">
                <div>
                  <h2 id={`pkg-${kind}`} className="flex items-center gap-2 text-base font-semibold">
                    {title}
                    <Badge tone="neutral">{match(items).filter((p) => p.delivery_type === kind).length}</Badge>
                  </h2>
                  <p className="mt-0.5 text-[13px] text-muted">{about}</p>
                </div>
                <Grid search={search} items={match(items)} admin={admin} kind={kind} />
              </section>
            ))}
          </div>
        )}
      </QueryBlock>
    </>
  )
}
