import { Search, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSeatSetup } from '@/features/corporate/programSeats'
import { SeatOrderBuilder } from '@/features/corporate/SeatOrderBuilder'
import { useIsOrgAdmin } from '@/features/org/api'

import { PackageCatalogue } from './PackagesPage'

const TABS = ['programmes', 'courses'] as const
type Tab = (typeof TABS)[number]

/** /business/marketplace (M26): where a company buys its training once the workspace is open.
 * Programmes: whole programmes or chosen modules, as seats. Courses: recorded course seats and
 * live training. The tab is kept in the address, so a link can open either one. */
export function MarketplacePage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'programmes'
  // a course page's "Buy seats for your team" opens the Courses tab already searched (?q=)
  const [search, setSearch] = useState(() => params.get('q') ?? '')
  // ordering programme seats is for company admins; a manager can still browse the courses
  const admin = useIsOrgAdmin()
  const setup = useSeatSetup(false, admin)
  return (
    <>
      <PageHeader title="Marketplace" description="Buy training for your team: whole programmes, single modules or courses. You choose who gets each seat after you pay." />
      <Tabs value={tab} onValueChange={(v) => setParams(v === 'programmes' ? {} : { tab: v }, { replace: true })}>
        <TabsList aria-label="What to browse">
          <TabsTrigger value="programmes">Programmes and modules</TabsTrigger>
          <TabsTrigger value="courses">Courses</TabsTrigger>
        </TabsList>
        {/* kept mounted while hidden: a look at Courses never loses the order being built */}
        <TabsContent value="programmes" forceMount className="data-[state=inactive]:hidden">
          {!admin ? (
            <Card className="animate-reveal">
              <EmptyState
                icon={<ShieldAlert />}
                title="Only company admins can buy programme seats"
                body="Ask an admin of your company to order seats. You can look through the courses on the Courses tab."
              />
            </Card>
          ) : setup.error ? (
            <ErrorState message={(setup.error as Error).message} onRetry={() => void setup.refetch()} />
          ) : !setup.data ? (
            <Skeleton className="h-72" />
          ) : (
            <div className="animate-reveal">
              <SeatOrderBuilder setup={setup.data} />
            </div>
          )}
        </TabsContent>
        <TabsContent value="courses" className="grid gap-6">
          <div className="max-w-sm">
            <Input icon={<Search />} type="search" aria-label="Search courses" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <PackageCatalogue search={search} />
        </TabsContent>
      </Tabs>
    </>
  )
}
