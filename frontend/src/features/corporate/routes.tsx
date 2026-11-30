/** Corporate packages: routes and navigation, ready for the integrator to plug in.
 *
 * Every page is its own lazy chunk. The paths match the URLs the backend sends Stripe
 * back to (/business/purchases?success=1, /business/packages, /business/live-bookings).
 *
 * In app/router.tsx:
 *   - /business children:  ...corporateBusinessRoutes  (before the '*' route)
 *   - /console children:   ...corporateConsoleRoutes   (before the '*' route)
 *   - LearnerLayout children: ...corporateLearnerRoutes
 * Menu entries: features/org/nav.ts (business) and features/console/nav.ts (console).
 */
import { Suspense, type ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'

import { PageSpinner } from '@/app/guards'
import { named } from '@/lib/preload'

const page = (el: ReactNode) => <Suspense fallback={<PageSpinner />}>{el}</Suspense>

const CorporateOverviewPage = named(() => import('@/pages/business/corporate/CorporateOverviewPage'), 'CorporateOverviewPage')
const PackagesPage = named(() => import('@/pages/business/corporate/PackagesPage'), 'PackagesPage')
const PurchasesPage = named(() => import('@/pages/business/corporate/PurchasesPage'), 'PurchasesPage')
const SeatsPage = named(() => import('@/pages/business/corporate/SeatsPage'), 'SeatsPage')
const ProgramSeatsPage = named(() => import('@/pages/business/corporate/ProgramSeatsPage'), 'ProgramSeatsPage')
const MarketplacePage = named(() => import('@/pages/business/corporate/MarketplacePage'), 'MarketplacePage')
const BuySeatsPage = named(() => import('@/pages/business/corporate/BuySeatsPage'), 'BuySeatsPage')
const TeamPage = named(() => import('@/pages/business/TeamPage'), 'TeamPage')
const LiveTrainingPage = named(() => import('@/pages/business/corporate/LiveTrainingPage'), 'LiveTrainingPage')
const CancellationsPage = named(() => import('@/pages/business/corporate/CancellationsPage'), 'CancellationsPage')
const MyLiveTrainingPage = named(() => import('@/features/corporate/MyLiveTrainingPage'), 'MyLiveTrainingPage')
const ConsolePackages = named(() => import('@/pages/console/corporate/CorporatePackagesPage'), 'ConsoleCorporatePackagesPage')
const ConsoleLive = named(() => import('@/pages/console/corporate/CorporateLivePage'), 'ConsoleCorporateLivePage')
const ConsoleCases = named(() => import('@/pages/console/corporate/CorporateCasesPage'), 'ConsoleCorporateCasesPage')
const ConsoleReports = named(() => import('@/pages/console/corporate/CorporateReportsPage'), 'ConsoleCorporateReportsPage')

/** Children of /business (company owner, admin or manager; buying is admin-only inside). */
export const corporateBusinessRoutes: RouteObject[] = [
  { path: 'corporate', element: page(<CorporateOverviewPage />), handle: { title: 'Training overview', art: 'seats' } },
  { path: 'marketplace', element: page(<MarketplacePage />), handle: { title: 'Marketplace', art: 'seats' } },
  { path: 'packages', element: page(<PackagesPage />), handle: { title: 'Course packages', art: 'seats' } },
  { path: 'purchases', element: page(<PurchasesPage />), handle: { title: 'Purchases', art: 'ribbons' } },
  { path: 'seats', element: page(<SeatsPage />), handle: { title: 'Course seats', art: 'seats' } },
  // M22: program seats and the line manager view
  { path: 'program-seats', element: page(<ProgramSeatsPage />), handle: { title: 'Program seats', art: 'seats' } },
  { path: 'program-seats/buy', element: page(<BuySeatsPage />), handle: { title: 'Buy program seats', art: 'seats' } },
  { path: 'team', element: page(<TeamPage />), handle: { title: 'My team', art: 'orgchart' } },
  { path: 'live-bookings', element: page(<LiveTrainingPage />), handle: { title: 'Short-course live training', art: 'timetable' } },
  { path: 'cancellations', element: page(<CancellationsPage />), handle: { title: 'Refunds and changes', art: 'ribbons' } },
]

/** Inside LearnerLayout (any signed-in user; shows only their own live training). */
export const corporateLearnerRoutes: RouteObject[] = [{ path: '/learn/live', element: page(<MyLiveTrainingPage />), handle: { title: 'My live training', art: 'timetable' } }]

/** Children of /console (staff). */
export const corporateConsoleRoutes: RouteObject[] = [
  { path: 'corporate', element: page(<ConsolePackages />), handle: { title: 'Company packages', art: 'seats' } },
  { path: 'corporate/live', element: page(<ConsoleLive />), handle: { title: 'Short-course live training', art: 'timetable' } },
  { path: 'corporate/cases', element: page(<ConsoleCases />), handle: { title: 'Refunds and departures', art: 'ribbons' } },
  { path: 'corporate/reports', element: page(<ConsoleReports />), handle: { title: 'Company reports', art: 'chartgrid' } },
]
