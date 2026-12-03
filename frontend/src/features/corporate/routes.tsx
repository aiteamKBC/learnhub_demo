/** Corporate packages: routes and navigation, ready for the integrator to plug in.
 *
 * Every page is its own lazy chunk. The paths match the URLs the backend sends Stripe
 * back to (/business/purchases?success=1, /business/packages, /business/live-bookings).
 *
 * In app/router.tsx:
 *   - /business children:  ...corporateBusinessRoutes  (before the '*' route)
 *   (the console pages moved to the staff areas in M28: app/staff-routes.tsx)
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
const IntakeRequestsPage = named(() => import('@/pages/business/corporate/IntakeRequestsPage'), 'IntakeRequestsPage')
const BuySeatsPage = named(() => import('@/pages/business/corporate/BuySeatsPage'), 'BuySeatsPage')
const TeamPage = named(() => import('@/pages/business/TeamPage'), 'TeamPage')
const LiveTrainingPage = named(() => import('@/pages/business/corporate/LiveTrainingPage'), 'LiveTrainingPage')
const CancellationsPage = named(() => import('@/pages/business/corporate/CancellationsPage'), 'CancellationsPage')
const MyLiveTrainingPage = named(() => import('@/features/corporate/MyLiveTrainingPage'), 'MyLiveTrainingPage')

/** Children of /business (company owner, admin or manager; buying is admin-only inside). */
export const corporateBusinessRoutes: RouteObject[] = [
  { path: 'corporate', element: page(<CorporateOverviewPage />), handle: { title: 'Training overview', art: 'seats' } },
  { path: 'marketplace', element: page(<MarketplacePage />), handle: { title: 'Marketplace', art: 'seats' } },
  { path: 'packages', element: page(<PackagesPage />), handle: { title: 'Course packages', art: 'seats' } },
  { path: 'purchases', element: page(<PurchasesPage />), handle: { title: 'Purchases', art: 'ribbons' } },
  { path: 'seats', element: page(<SeatsPage />), handle: { title: 'Course seats', art: 'seats' } },
  // M22: program seats and the line manager view
  { path: 'program-seats', element: page(<ProgramSeatsPage />), handle: { title: 'Programme seats', art: 'seats' } },
  { path: 'program-seats/buy', element: page(<BuySeatsPage />), handle: { title: 'Buy program seats', art: 'seats' } },
  // M40: the company's own intakes
  { path: 'intake-requests', element: page(<IntakeRequestsPage />), handle: { title: 'Your own intakes', art: 'timetable' } },
  { path: 'team', element: page(<TeamPage />), handle: { title: 'My team', art: 'orgchart' } },
  { path: 'live-bookings', element: page(<LiveTrainingPage />), handle: { title: 'Short-course live training', art: 'timetable' } },
  { path: 'cancellations', element: page(<CancellationsPage />), handle: { title: 'Refunds and changes', art: 'ribbons' } },
]

/** Inside LearnerLayout (any signed-in user; shows only their own live training). */
export const corporateLearnerRoutes: RouteObject[] = [{ path: '/learn/live', element: page(<MyLiveTrainingPage />), handle: { title: 'My live training', art: 'timetable' } }]

