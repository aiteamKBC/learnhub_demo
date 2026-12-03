/** The staff areas' routes (M28, docs/milestones/M28-areas-foundation.md). Each area is its own
 * top-level route with the shared StaffAreaShell; its menu is in lib/areas.ts. Pages were moved
 * here from the old all-in-one console, unchanged, and every old /console address redirects to
 * the page's new home (MovedFromConsole). */
import { Suspense, type ReactNode } from 'react'
import { Navigate, type RouteObject, useLocation } from 'react-router-dom'

import type { StaffAreaKey } from '@/lib/area-entry'
import { named } from '@/lib/preload'
import { NotFoundPage } from '@/pages/StatusPages'

import { PageSpinner, RequireAuth, RequireRole } from './guards'

/** The old programme list (M30): Programmes and courses on its Programmes tab, keeping a search. */
function ProgrammeListMoved() {
  const { search } = useLocation()
  const q = new URLSearchParams(search).get('q')
  return <Navigate to={`/curriculum/catalogue?kind=program${q ? `&q=${encodeURIComponent(q)}` : ''}`} replace />
}

const page = (el: ReactNode) => <Suspense fallback={<PageSpinner />}>{el}</Suspense>

type AreaProps = { area: StaffAreaKey }
const StaffAreaShell = named<'StaffAreaShell', AreaProps>(() => import('@/pages/staff/StaffAreaShell'), 'StaffAreaShell')
const AreaIndex = named<'AreaIndex', AreaProps>(() => import('@/pages/staff/StaffAreaShell'), 'AreaIndex')
const MovedFromConsole = named(() => import('@/pages/staff/StaffAreaShell'), 'MovedFromConsole')
const ConsoleIndex = named(() => import('@/pages/staff/StaffAreaShell'), 'ConsoleIndex')

// Curriculum
const CurriculumHomePage = named(() => import('@/pages/staff/curriculum/CurriculumHomePage'), 'CurriculumHomePage')
const CataloguePage = named(() => import('@/pages/staff/curriculum/CataloguePage'), 'CataloguePage')
// M31: the Delivery hub
const DeliveryHubPage = named(() => import('@/pages/staff/curriculum/delivery/DeliveryHubPage'), 'DeliveryHubPage')
const DeliveryCohortsPage = named(() => import('@/pages/staff/curriculum/delivery/DeliveryCohortsPage'), 'DeliveryCohortsPage')
const GroupsBoardPage = named(() => import('@/pages/staff/curriculum/delivery/GroupsBoardPage'), 'GroupsBoardPage')
const DeliveryCalendarPage = named(() => import('@/pages/staff/curriculum/delivery/DeliveryCalendarPage'), 'DeliveryCalendarPage')
const PlacementPage = named(() => import('@/pages/staff/curriculum/delivery/PlacementPage'), 'PlacementPage')
const ClosuresPage = named(() => import('@/pages/staff/curriculum/delivery/ClosuresPage'), 'ClosuresPage')
const FreeCoursesPage = named(() => import('@/pages/staff/curriculum/CataloguePage'), 'FreeCoursesPage')
const QualityHubPage = named(() => import('@/pages/staff/curriculum/quality/QualityHubPage'), 'QualityHubPage')
const KsbCoveragePage = named(() => import('@/pages/staff/curriculum/quality/KsbCoveragePage'), 'KsbCoveragePage')
const QualityContentPage = named(() => import('@/pages/staff/curriculum/quality/ContentPage'), 'ContentPage')
const QualityReportsPage = named(() => import('@/pages/staff/curriculum/quality/ReportsPage'), 'ReportsPage')
const ChecksPage = named(() => import('@/pages/staff/curriculum/quality/ChecksPage'), 'ChecksPage')
const CheckPage = named(() => import('@/pages/staff/curriculum/quality/CheckPage'), 'CheckPage')
const CheckFormsPage = named(() => import('@/pages/staff/curriculum/quality/CheckFormsPage'), 'CheckFormsPage')
const LibraryHubPage = named(() => import('@/pages/staff/curriculum/library/LibraryHubPage'), 'LibraryHubPage')
const KsbStandardsPage = named(() => import('@/pages/staff/curriculum/library/KsbStandardsPage'), 'KsbStandardsPage')
const WeekTemplatesPage = named(() => import('@/pages/staff/curriculum/library/WeekTemplatesPage'), 'WeekTemplatesPage')
const QuestionBankPage = named(() => import('@/pages/staff/curriculum/library/QuestionBankPage'), 'QuestionBankPage')
const ProgramPage = named(() => import('@/pages/console/programs/ProgramPage'), 'ConsoleProgramPage')
const CohortPage = named(() => import('@/pages/console/programs/CohortPage'), 'ConsoleCohortPage')
const CoursesPage = named(() => import('@/pages/console/CoursesPage'), 'ConsoleCoursesPage')
const CourseBuilderPage = named(() => import('@/pages/studio/CourseBuilderPage'), 'CourseBuilderPage')
const CertificatesPage = named(() => import('@/pages/console/CertificatesPage'), 'ConsoleCertificatesPage')
const ApprovalsPage = named(() => import('@/pages/console/ApprovalsPage'), 'ConsoleApprovalsPage')
const WorkshopsPage = named(() => import('@/pages/console/programs/WorkshopsPage'), 'ConsoleWorkshopsPage')
const OtjApprovalsPage = named(() => import('@/pages/console/programs/OtjApprovalsPage'), 'ConsoleOtjApprovalsPage')
const SeatSwapsPage = named(() => import('@/pages/console/programs/SeatSwapsPage'), 'ConsoleSeatSwapsPage')
const IntakeRequestsPage = named(() => import('@/pages/console/programs/IntakeRequestsPage'), 'ConsoleIntakeRequestsPage')
const CorporateLivePage = named(() => import('@/pages/console/corporate/CorporateLivePage'), 'ConsoleCorporateLivePage')
// Teaching
const TeachingPage = named(() => import('@/pages/console/programs/TeachingPage'), 'ConsoleTeachingPage')
// M32: the Teaching area
const TeachingTodayPage = named(() => import('@/pages/staff/teaching/TeachingTodayPage'), 'TeachingTodayPage')
const TeachingGroupPage = named(() => import('@/pages/staff/teaching/TeachingGroupPage'), 'TeachingGroupPage')
const TeachingTimetablePage = named(() => import('@/pages/staff/teaching/TeachingTimetablePage'), 'TeachingTimetablePage')
const RegistersPage = named(() => import('@/pages/staff/teaching/TeachingPastPage'), 'RegistersPage')
const RecordingsPage = named(() => import('@/pages/staff/teaching/TeachingPastPage'), 'RecordingsPage')
const TeachingMarkingPage = named(() => import('@/pages/staff/teaching/TeachingMarkingPage'), 'TeachingMarkingPage')
// People
const StudentsPage = named(() => import('@/pages/console/StudentsPage'), 'ConsoleStudentsPage')
const InstructorsPage = named(() => import('@/pages/console/InstructorsPage'), 'ConsoleInstructorsPage')
const CompaniesPage = named(() => import('@/pages/console/CompaniesPage'), 'ConsoleCompaniesPage')
const CorporateReportsPage = named(() => import('@/pages/console/corporate/CorporateReportsPage'), 'ConsoleCorporateReportsPage')
const RolesPage = named(() => import('@/pages/console/programs/RolesPage'), 'ConsoleRolesPage')
const PeopleHomePage = named(() => import('@/pages/staff/people/PeopleHomePage'), 'PeopleHomePage')
const StaffPage = named(() => import('@/pages/staff/people/StaffPage'), 'StaffPage')
// Finance
const FinanceOverviewPage = named(() => import('@/pages/staff/finance/FinanceOverviewPage'), 'FinanceOverviewPage')
const CompanyBillingPage = named(() => import('@/pages/staff/finance/CompanyBillingPage'), 'CompanyBillingPage')
const MonthlyPlansPage = named(() => import('@/pages/staff/finance/MonthlyPlansPage'), 'MonthlyPlansPage')
const SalesPage = named(() => import('@/pages/console/SalesPage'), 'ConsoleSalesPage')
const SubscriptionsPage = named(() => import('@/pages/console/SubscriptionsPage'), 'ConsoleSubscriptionsPage')
const WalletsPage = named(() => import('@/pages/console/b2c/AdminWalletPage'), 'AdminWalletPage')
const BundlesPage = named(() => import('@/pages/console/b2c/AdminPackagesPage'), 'AdminPackagesPage')
const PricingPage = named(() => import('@/pages/console/PricingPage'), 'ConsolePricingPage')
const PromotionsPage = named(() => import('@/pages/console/PromotionsPage'), 'ConsolePromotionsPage')
const TokenPricingPage = named(() => import('@/pages/console/b2c/TokenPricingPage'), 'TokenPricingPage')
const CommissionsPage = named(() => import('@/pages/console/CommissionsPage'), 'ConsoleCommissionsPage')
const PayoutsPage = named(() => import('@/pages/console/PayoutsPage'), 'ConsolePayoutsPage')
const ReportsPage = named(() => import('@/pages/console/ReportsPage'), 'ConsoleReportsPage')
const CorporatePackagesPage = named(() => import('@/pages/console/corporate/CorporatePackagesPage'), 'ConsoleCorporatePackagesPage')
const CorporateCasesPage = named(() => import('@/pages/console/corporate/CorporateCasesPage'), 'ConsoleCorporateCasesPage')
// Support
const SupportHomePage = named(() => import('@/pages/staff/support/SupportPages'), 'SupportHomePage')
const TicketsPage = named(() => import('@/pages/staff/support/SupportPages'), 'TicketsPage')
const MessagesPage = named(() => import('@/pages/staff/support/SupportPages'), 'MessagesPage')
const OldCommunications = named(() => import('@/pages/staff/support/SupportPages'), 'OldCommunications')
const KnowledgeBasePage = named(() => import('@/pages/staff/support/KnowledgeBasePage'), 'KnowledgeBasePage')
const ReviewsPage = named(() => import('@/pages/console/ReviewsPage'), 'ConsoleReviewsPage')
// Admin console
const SettingsPage = named(() => import('@/pages/console/SettingsPage'), 'ConsoleSettingsPage')
const IntegrationsPage = named(() => import('@/pages/staff/admin/AdminPages'), 'IntegrationsPage')
const AuditPage = named(() => import('@/pages/console/AuditPage'), 'ConsoleAuditPage')
const InclusionResultsPage = named(() => import('@/pages/console/inclusion/InclusionResultsPage'), 'ConsoleInclusionResultsPage')
const InclusionQuestionsPage = named(() => import('@/pages/console/inclusion/InclusionQuestionsPage'), 'ConsoleInclusionQuestionsPage')

type Extra = { index?: ReactNode; indexTitle?: string; rest?: ReactNode }

/** One staff area: signed-in staff only, its shell, its home (or the first page it may open),
 * its pages, and a not-found page last (`rest` replaces it). */
function area(path: string, key: StaffAreaKey, children: RouteObject[], { index, indexTitle, rest }: Extra = {}): RouteObject {
  return {
    path,
    element: (
      <RequireAuth>
        <RequireRole allowed="staff">{page(<StaffAreaShell area={key} />)}</RequireRole>
      </RequireAuth>
    ),
    children: [
      { index: true, element: page(index ?? <AreaIndex area={key} />), handle: indexTitle ? t(indexTitle) : undefined },
      ...children,
      { path: '*', element: page(rest ?? <NotFoundPage art={false} />) },
    ],
  }
}

const t = (title: string, art?: string) => ({ title, ...(art ? { art } : {}) })

// the course builder: platform courses and programmes (tabs are paths, as in the studio)
const builder = (base: string): RouteObject[] => [
  { path: `${base}/:courseId`, element: page(<CourseBuilderPage />), handle: t('Course builder · Curriculum') },
  { path: `${base}/:courseId/curriculum`, element: page(<CourseBuilderPage />), handle: t('Curriculum · Course builder', 'storyboard') },
  { path: `${base}/:courseId/:tab`, element: page(<CourseBuilderPage />), handle: t('Course builder · Curriculum') },
]

export const staffRoutes: RouteObject[] = [
  area(
    '/curriculum',
    'curriculum',
    [
      { path: 'catalogue', element: page(<CataloguePage />), handle: t('Programmes and courses · Curriculum', 'curriculum') },
      // M30: the programme list became Programmes and courses (old links and bookmarks land there)
      { path: 'programs', element: <ProgrammeListMoved /> },
      { path: 'programs/:programId', element: page(<ProgramPage />), handle: t('Programme · Curriculum', 'curriculum') },
      { path: 'cohorts/:cohortId', element: page(<CohortPage />), handle: t('Cohort · Curriculum', 'timetable') },
      { path: 'courses', element: page(<CoursesPage />), handle: t('Marketplace catalogue · Curriculum', 'mosaic') },
      ...builder('build'),
      { path: 'certificates', element: page(<CertificatesPage />), handle: t('Certificates · Curriculum', 'guilloche') },
      { path: 'approvals', element: page(<ApprovalsPage />), handle: t('Course approvals · Curriculum', 'stamp') },
      { path: 'delivery', element: page(<DeliveryHubPage />), handle: t('Delivery · Curriculum', 'timetable') },
      { path: 'delivery/cohorts', element: page(<DeliveryCohortsPage />), handle: t('Cohorts · Curriculum', 'timetable') },
      { path: 'delivery/groups', element: page(<GroupsBoardPage />), handle: t('Groups · Curriculum', 'seats') },
      { path: 'delivery/calendar', element: page(<DeliveryCalendarPage />), handle: t('Timetables · Curriculum', 'timetable') },
      { path: 'delivery/placement', element: page(<PlacementPage />), handle: t('Learner placement · Curriculum', 'seats') },
      { path: 'delivery/closures', element: page(<ClosuresPage />), handle: t('Holiday calendars and closures · Curriculum', 'checklist') },
      // M34: Quality
      { path: 'quality', element: page(<QualityHubPage />), handle: t('Quality · Curriculum', 'stamp') },
      { path: 'quality/checks', element: page(<ChecksPage />), handle: t('Quality checks · Curriculum', 'checklist') },
      { path: 'quality/checks/:checkId', element: page(<CheckPage />), handle: t('Quality check · Curriculum', 'checklist') },
      { path: 'quality/forms', element: page(<CheckFormsPage />), handle: t('Check forms · Curriculum', 'checklist') },
      { path: 'quality/ksb-coverage', element: page(<KsbCoveragePage />), handle: t('KSB coverage · Curriculum', 'curriculum') },
      { path: 'quality/content', element: page(<QualityContentPage />), handle: t('Published content · Curriculum', 'storyboard') },
      { path: 'quality/reports', element: page(<QualityReportsPage />), handle: t('Curriculum reports · Curriculum', 'chartgrid') },
      // M33: the Library
      { path: 'library', element: page(<LibraryHubPage />), handle: t('Library · Curriculum', 'curriculum') },
      { path: 'library/ksbs', element: page(<KsbStandardsPage />), handle: t('KSB standards · Curriculum', 'curriculum') },
      { path: 'library/weeks', element: page(<WeekTemplatesPage />), handle: t('Week templates · Curriculum', 'storyboard') },
      { path: 'library/questions', element: page(<QuestionBankPage />), handle: t('Question bank · Curriculum', 'notebook') },
      { path: 'library/free-courses', element: page(<FreeCoursesPage />), handle: t('Free courses · Curriculum', 'mosaic') },
      { path: 'workshops', element: page(<WorkshopsPage />), handle: t('Workshops · Curriculum', 'timetable') },
      { path: 'hours', element: page(<OtjApprovalsPage />), handle: t('Hours to approve · Curriculum', 'checklist') },
      { path: 'seat-swaps', element: page(<SeatSwapsPage />), handle: t('Seat swaps · Curriculum', 'seats') },
      { path: 'intake-requests', element: page(<IntakeRequestsPage />), handle: t('Private intakes · Curriculum', 'timetable') },
      { path: 'live-training', element: page(<CorporateLivePage />), handle: t('Short-course live training · Curriculum', 'timetable') },
    ],
    { index: <CurriculumHomePage />, indexTitle: 'Curriculum' },
  ),
  area(
    '/teaching',
    'teaching',
    [
      { path: 'groups', element: page(<TeachingPage />), handle: t('My groups · Teaching', 'seats') },
      { path: 'groups/:groupId', element: page(<TeachingGroupPage />), handle: t('Group · Teaching', 'seats') },
      { path: 'timetable', element: page(<TeachingTimetablePage />), handle: t('Timetable · Teaching', 'timetable') },
      { path: 'registers', element: page(<RegistersPage />), handle: t('Registers · Teaching', 'checklist') },
      { path: 'recordings', element: page(<RecordingsPage />), handle: t('Recordings · Teaching', 'storyboard') },
      { path: 'marking', element: page(<TeachingMarkingPage />), handle: t('Marking · Teaching', 'stamp') },
      { path: 'hours', element: page(<OtjApprovalsPage />), handle: t('Hours to approve · Teaching', 'checklist') },
      { path: 'workshops', element: page(<WorkshopsPage />), handle: t('Workshops · Teaching', 'timetable') },
    ],
    { index: <TeachingTodayPage />, indexTitle: 'Today · Teaching' },
  ),
  area(
    '/people',
    'people',
    [
      { path: 'staff', element: page(<StaffPage />), handle: t('Staff · People', 'orgchart') },
      { path: 'learners', element: page(<StudentsPage />), handle: t('Learners · People', 'orgchart') },
      { path: 'instructors', element: page(<InstructorsPage />), handle: t('Instructors · People', 'orgchart') },
      { path: 'companies', element: page(<CompaniesPage />), handle: t('Companies · People', 'contours') },
      { path: 'company-reports', element: page(<CorporateReportsPage />), handle: t('Company reports · People', 'chartgrid') },
      { path: 'roles', element: page(<RolesPage />), handle: t('Roles and permissions · People', 'orgchart') },
    ],
    { index: <PeopleHomePage />, indexTitle: 'People' },
  ),
  area(
    '/finance',
    'finance',
    [
      { path: 'sales', element: page(<SalesPage />), handle: t('Sales · Finance', 'coins') },
      { path: 'monthly-plans', element: page(<MonthlyPlansPage />), handle: t('Monthly plans · Finance', 'timetable') },
      { path: 'company-billing', element: page(<CompanyBillingPage />), handle: t('Company billing · Finance', 'ribbons') },
      { path: 'subscriptions', element: page(<SubscriptionsPage />), handle: t('Subscriptions · Finance', 'coins') },
      { path: 'wallets', element: page(<WalletsPage />), handle: t('Token wallets · Finance', 'coins') },
      { path: 'bundles', element: page(<BundlesPage />), handle: t('Course bundles · Finance', 'ribbons') },
      { path: 'pricing', element: page(<PricingPage />), handle: t('Pricing · Finance', 'coins') },
      { path: 'promotions', element: page(<PromotionsPage />), handle: t('Promotions · Finance', 'coins') },
      { path: 'token-pricing', element: page(<TokenPricingPage />), handle: t('Token pricing · Finance', 'coins') },
      { path: 'commissions', element: page(<CommissionsPage />), handle: t('Commissions · Finance', 'coins') },
      { path: 'payouts', element: page(<PayoutsPage />), handle: t('Payouts · Finance', 'coins') },
      { path: 'reports', element: page(<ReportsPage />), handle: t('Reports · Finance', 'chartgrid') },
      { path: 'company-packages', element: page(<CorporatePackagesPage />), handle: t('Company packages · Finance', 'seats') },
      { path: 'refunds', element: page(<CorporateCasesPage />), handle: t('Refunds and departures · Finance', 'ribbons') },
    ],
    { index: <FinanceOverviewPage />, indexTitle: 'Overview · Finance' },
  ),
  area(
    '/support-desk',
    'support',
    [
      { path: 'tickets', element: page(<TicketsPage />), handle: t('Tickets · Support', 'bubbles') },
      { path: 'reviews', element: page(<ReviewsPage />), handle: t('Reviews and reports · Support', 'stamp') },
      { path: 'messages', element: page(<MessagesPage />), handle: t('Messages and announcements · Support', 'signal') },
      { path: 'help', element: page(<KnowledgeBasePage />), handle: t('Knowledge base · Support', 'notebook') },
      // before M35 tickets and messages were one page; old links keep working
      { path: 'communications', element: page(<OldCommunications />) },
    ],
    { index: <SupportHomePage />, indexTitle: 'Support' },
  ),
  area(
    '/console',
    'admin',
    [
      { path: 'settings', element: page(<SettingsPage />), handle: t('Settings · Admin console', 'dials') },
      { path: 'integrations', element: page(<IntegrationsPage />), handle: t('Integrations · Admin console', 'circuit') },
      { path: 'audit', element: page(<AuditPage />), handle: t('Audit log · Admin console') },
      { path: 'inclusion/results', element: page(<InclusionResultsPage />), handle: t('Inclusion results · Admin console', 'spectrum') },
      { path: 'inclusion/questions', element: page(<InclusionQuestionsPage />), handle: t('Inclusion questions · Admin console', 'spectrum') },
    ],
    // every other /console address is an old one (before M28): it moves to the page's new home
    { index: <ConsoleIndex />, indexTitle: 'Admin console', rest: <MovedFromConsole /> },
  ),
]
