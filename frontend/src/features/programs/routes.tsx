/** Programs (M18): console routes and navigation.
 *
 * In app/router.tsx, /console children: ...programsConsoleRoutes (before the '*' route).
 * Menu entries: features/console/nav.ts.
 * Each page is its own lazy chunk.
 */
import { Suspense, type ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'

import { PageSpinner } from '@/app/guards'
import { named } from '@/lib/preload'

const page = (el: ReactNode) => <Suspense fallback={<PageSpinner />}>{el}</Suspense>

const ProgramsPage = named(() => import('@/pages/console/programs/ProgramsPage'), 'ConsoleProgramsPage')
const ProgramPage = named(() => import('@/pages/console/programs/ProgramPage'), 'ConsoleProgramPage')
const CohortPage = named(() => import('@/pages/console/programs/CohortPage'), 'ConsoleCohortPage')
const OtjApprovalsPage = named(() => import('@/pages/console/programs/OtjApprovalsPage'), 'ConsoleOtjApprovalsPage')
const TeachingPage = named(() => import('@/pages/console/programs/TeachingPage'), 'ConsoleTeachingPage')
const WorkshopsPage = named(() => import('@/pages/console/programs/WorkshopsPage'), 'ConsoleWorkshopsPage')
const SeatSwapsPage = named(() => import('@/pages/console/programs/SeatSwapsPage'), 'ConsoleSeatSwapsPage')
const RolesPage = named(() => import('@/pages/console/programs/RolesPage'), 'ConsoleRolesPage')

export const programsConsoleRoutes: RouteObject[] = [
  {
    path: 'programs',
    element: page(<ProgramsPage />),
    handle: { title: 'Programs · Console', art: 'curriculum' },
  },
  {
    path: 'programs/:programId',
    element: page(<ProgramPage />),
    handle: { title: 'Program · Console', art: 'curriculum' },
  },
  {
    path: 'cohorts/:cohortId',
    element: page(<CohortPage />),
    handle: { title: 'Cohort · Console', art: 'timetable' },
  },
  {
    path: 'otj',
    element: page(<OtjApprovalsPage />),
    handle: { title: 'Hours to approve · Console', art: 'checklist' },
  },
  {
    path: 'teaching',
    element: page(<TeachingPage />),
    handle: { title: 'My teaching · Console', art: 'timetable' },
  },
  {
    path: 'workshops',
    element: page(<WorkshopsPage />),
    handle: { title: 'Workshops · Console', art: 'timetable' },
  },
  {
    path: 'seat-swaps',
    element: page(<SeatSwapsPage />),
    handle: { title: 'Seat swaps · Console', art: 'seats' },
  },
  {
    path: 'roles',
    element: page(<RolesPage />),
    handle: { title: 'Staff roles · Console', art: 'orgchart' },
  },
]

