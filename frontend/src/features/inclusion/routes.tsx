/** Inclusion test: console routes and navigation.
 *
 * In app/router.tsx, /console children: ...inclusionConsoleRoutes (before the '*' route).
 * Menu entries: features/console/nav.ts.
 * The learner page (/learn/inclusion) is a learner route in app/router.tsx.
 */
import { Suspense, type ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'

import { PageSpinner } from '@/app/guards'
import { named } from '@/lib/preload'

const page = (el: ReactNode) => <Suspense fallback={<PageSpinner />}>{el}</Suspense>

const ResultsPage = named(() => import('@/pages/console/inclusion/InclusionResultsPage'), 'ConsoleInclusionResultsPage')
const QuestionsPage = named(() => import('@/pages/console/inclusion/InclusionQuestionsPage'), 'ConsoleInclusionQuestionsPage')

export const inclusionConsoleRoutes: RouteObject[] = [
  { path: 'inclusion/results', element: page(<ResultsPage />), handle: { title: 'Inclusion results · Console', art: 'spectrum' } },
  { path: 'inclusion/questions', element: page(<QuestionsPage />), handle: { title: 'Inclusion questions · Console', art: 'spectrum' } },
]

