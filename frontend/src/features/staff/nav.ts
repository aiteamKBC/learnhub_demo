/** The staff areas' menus (M28, docs/milestones/M28-areas-foundation.md). One list per area: the
 * sidebar, tabs, search and badges are all generated from it (frontend/README.md, Navigation).
 * `perm` mirrors the server's checks (core/staff_perms.py); an area is open to someone when any
 * of its pages is (lib/areas.ts). The admin console's own list stays in features/console/nav.ts. */
import { Award, BarChart3, FileClock, Headphones, LayoutGrid, ShieldCheck, BookOpen, CalendarClock, Building2, CalendarDays, CalendarPlus, FileQuestion, Gift, Library, ListChecks, CalendarOff, CalendarRange, ClipboardCheck, ClipboardList, CreditCard, GraduationCap, KeyRound, Layers, LayoutDashboard, MessageSquare, Receipt, Repeat, School, Star, Stamp, Tags, Timer, Truck, UserCog, UserPlus, Users, Video, Wallet } from 'lucide-react'

import type { NavGroup } from '@/lib/nav'

export const curriculumNav: NavGroup[] = [
  {
    entries: [
      // M30: Home is open to everyone who enters Curriculum (lib/area-entry.ts)
      { to: '/curriculum', label: 'Home', Icon: LayoutDashboard, end: true, perm: ['programs.build', 'cohorts.manage', 'courses.manage', 'seats.approve_swap', 'companies.manage'], keywords: 'needs attention overview' },
    ],
  },
  {
    title: 'Programmes and courses',
    entries: [
      {
        to: '/curriculum/catalogue',
        label: 'Programmes and courses',
        Icon: GraduationCap,
        perm: ['programs.build', 'cohorts.manage', 'courses.manage'],
        match: ['/curriculum/programs/*', '/curriculum/cohorts/*', '/curriculum/build/*'],
        keywords: 'programs apprenticeship modules weeks components cohorts groups short courses builder',
      },
      { to: '/curriculum/certificates', label: 'Certificates', Icon: Award, perm: ['courses.manage'], keywords: 'templates' },
    ],
  },
  {
    title: 'Delivery',
    entries: [
      // M31: the hub's cards follow the same permissions as the pages they open
      { to: '/curriculum/delivery', label: 'Overview', Icon: Truck, end: true, perm: ['programs.build', 'cohorts.manage', 'seats.approve_swap', 'companies.manage'], keywords: 'delivery hub' },
      { to: '/curriculum/delivery/cohorts', label: 'Cohorts', Icon: Layers, perm: ['programs.build', 'cohorts.manage'], keywords: 'intakes start dates' },
      { to: '/curriculum/delivery/groups', label: 'Groups', Icon: Users, perm: ['programs.build', 'cohorts.manage'], keywords: 'tutors assign tutor full' },
      { to: '/curriculum/delivery/calendar', label: 'Timetables', Icon: CalendarRange, perm: ['programs.build', 'cohorts.manage'], keywords: 'calendar sessions schedule month week' },
      { to: '/curriculum/delivery/placement', label: 'Learner placement', Icon: UserPlus, perm: ['cohorts.manage'], keywords: 'place move learners groups' },
      { to: '/curriculum/delivery/closures', label: 'Closures and holidays', Icon: CalendarOff, perm: ['programs.build', 'cohorts.manage'], keywords: 'bank holidays closures holiday calendars' },
      { to: '/curriculum/workshops', label: 'Workshops', Icon: CalendarDays, perm: ['cohorts.manage'], keywords: 'teams meetings' },
      { to: '/curriculum/hours', label: 'Hours to approve', Icon: Timer, perm: ['cohorts.manage'], count: 'otj_pending', keywords: 'off the job otj' },
      { to: '/curriculum/seat-swaps', label: 'Seat swaps', Icon: Repeat, perm: ['seats.approve_swap'], count: 'seat_swaps_open' },
      { to: '/curriculum/intake-requests', label: 'Private intakes', Icon: Building2, perm: ['companies.manage'], count: 'intake_requests_open', keywords: 'company own intake quote' },
      { to: '/curriculum/live-training', label: 'Short-course live training', Icon: CalendarRange, perm: ['companies.manage'], count: 'company_requests_open', keywords: 'company training requests' },
    ],
  },
  {
    title: 'Library',
    entries: [
      // M33: build once, reuse everywhere (the hub's cards follow the same permissions)
      { to: '/curriculum/library', label: 'Overview', Icon: Library, end: true, perm: ['programs.build', 'cohorts.manage', 'courses.manage'], keywords: 'library reuse' },
      { to: '/curriculum/library/ksbs', label: 'KSB standards', Icon: ListChecks, perm: ['programs.build', 'cohorts.manage'], keywords: 'knowledge skills behaviours apprenticeship standard' },
      { to: '/curriculum/library/weeks', label: 'Week templates', Icon: CalendarPlus, perm: ['programs.build'], keywords: 'reuse week copy template' },
      { to: '/curriculum/library/questions', label: 'Question bank', Icon: FileQuestion, perm: ['programs.build', 'courses.manage'], keywords: 'quiz questions tags bank' },
      { to: '/curriculum/library/free-courses', label: 'Free courses', Icon: Gift, perm: ['courses.manage'], keywords: 'free short courses' },
    ],
  },
  {
    title: 'Quality',
    entries: [
      // M34: the Quality hub's cards follow the same permissions as their pages
      { to: '/curriculum/quality', label: 'Overview', Icon: ShieldCheck, end: true, perm: ['programs.build', 'cohorts.manage', 'courses.manage', 'reports.view'], keywords: 'quality' },
      { to: '/curriculum/quality/checks', label: 'Quality checks', Icon: ClipboardCheck, perm: ['programs.build', 'cohorts.manage'], match: ['/curriculum/quality/checks/*'], keywords: 'observation audit review sign off actions' },
      { to: '/curriculum/quality/forms', label: 'Check forms', Icon: ClipboardList, perm: ['programs.build', 'cohorts.manage'], keywords: 'checklist template' },
      { to: '/curriculum/quality/ksb-coverage', label: 'KSB coverage', Icon: ListChecks, perm: ['programs.build', 'cohorts.manage'], keywords: 'gaps mapped knowledge skills behaviours' },
      { to: '/curriculum/quality/content', label: 'Published content', Icon: FileClock, perm: ['programs.build', 'cohorts.manage', 'courses.manage'], keywords: 'versions history live' },
      { to: '/curriculum/quality/reports', label: 'Curriculum reports', Icon: BarChart3, perm: ['reports.view'], keywords: 'completion otj attendance cohort report' },
      { to: '/curriculum/approvals', label: 'Course approvals', Icon: Stamp, perm: ['courses.manage'], count: 'approvals', keywords: 'review publish' },
      { to: '/curriculum/courses', label: 'Marketplace catalogue', Icon: BookOpen, perm: ['courses.manage'], keywords: 'all courses categories instructors listing' },
    ],
  },
]

export const teachingNav: NavGroup[] = [
  {
    entries: [
      // M32: everything is about the tutor's own groups (the server checks it)
      { to: '/teaching', label: 'Today', Icon: LayoutDashboard, end: true, perm: ['groups.teach'], keywords: 'home today sessions' },
      { to: '/teaching/groups', label: 'My groups', Icon: Users, perm: ['groups.teach'], keywords: 'tutor teaching learners progress message' },
      { to: '/teaching/timetable', label: 'Timetable', Icon: CalendarRange, perm: ['groups.teach'], keywords: 'calendar sessions month week' },
      { to: '/teaching/registers', label: 'Registers', Icon: ClipboardList, perm: ['groups.teach'], keywords: 'attendance register mark present' },
      { to: '/teaching/recordings', label: 'Recordings', Icon: Video, perm: ['groups.teach'], keywords: 'video upload teams' },
      { to: '/teaching/marking', label: 'Marking', Icon: ClipboardCheck, perm: ['groups.teach'], keywords: 'grade assignments essays hand-ins' },
      { to: '/teaching/hours', label: 'Hours to approve', Icon: Timer, perm: ['groups.teach'], count: 'otj_pending', keywords: 'off the job otj' },
      { to: '/teaching/workshops', label: 'Workshops', Icon: CalendarDays, perm: ['groups.teach'] },
    ],
  },
]

export const peopleNav: NavGroup[] = [
  {
    entries: [
      { to: '/people', label: 'Home', Icon: LayoutDashboard, end: true, perm: ['people.view', 'people.invite', 'roles.manage', 'companies.manage'], keywords: 'overview people' },
      { to: '/people/staff', label: 'Staff', Icon: UserCog, perm: ['people.invite', 'roles.manage'], keywords: 'team invite colleagues employees suspend' },
      { to: '/people/learners', label: 'Learners', Icon: Users, perm: ['people.view'], keywords: 'students users' },
      { to: '/people/instructors', label: 'Instructors', Icon: School, perm: ['people.view'], count: 'instructor_applications', keywords: 'applications teachers' },
      {
        to: '/people/companies',
        label: 'Companies',
        Icon: Building2,
        children: [
          { to: '/people/companies', label: 'Companies', perm: ['companies.manage'], keywords: 'organisations employers' },
          { to: '/people/company-reports', label: 'Company reports', perm: ['companies.manage'] },
        ],
      },
      { to: '/people/roles', label: 'Roles and permissions', Icon: KeyRound, perm: ['roles.manage'], keywords: 'permissions admin roles staff' },
    ],
  },
]

export const financeNav: NavGroup[] = [
  { entries: [{ to: '/finance', label: 'Overview', Icon: LayoutDashboard, end: true, perm: ['finance.view'], keywords: 'dashboard home revenue' }] },
  {
    title: 'Sales',
    entries: [
      { to: '/finance/sales', label: 'Sales & orders', Icon: Receipt, perm: ['finance.view'], keywords: 'refunds payments' },
      { to: '/finance/monthly-plans', label: 'Monthly plans', Icon: CalendarClock, perm: ['finance.view'], keywords: 'instalments programme payments overdue' },
      {
        to: '/finance/subscriptions',
        label: 'Subscriptions & tokens',
        Icon: CreditCard,
        children: [
          { to: '/finance/subscriptions', label: 'Subscriptions', perm: ['finance.view'] },
          { to: '/finance/wallets', label: 'Token wallets', perm: ['finance.view'] },
          { to: '/finance/bundles', label: 'Course bundles', perm: ['finance.view'], keywords: 'packages' },
        ],
      },
      {
        to: '/finance/pricing',
        label: 'Pricing & promotions',
        Icon: Tags,
        children: [
          { to: '/finance/pricing', label: 'Pricing', perm: ['finance.view'], keywords: 'currencies tiers' },
          { to: '/finance/promotions', label: 'Promotions', perm: ['finance.view'], keywords: 'coupons discounts' },
          { to: '/finance/token-pricing', label: 'Token pricing', perm: ['finance.view'] },
        ],
      },
    ],
  },
  {
    title: 'Instructors',
    entries: [
      {
        to: '/finance/commissions',
        label: 'Commissions & payouts',
        Icon: Wallet,
        children: [
          { to: '/finance/commissions', label: 'Commissions', perm: ['finance.view'], keywords: 'revenue share' },
          { to: '/finance/payouts', label: 'Payouts', perm: ['payouts.manage'], count: 'payout_requests' },
        ],
      },
    ],
  },
  {
    title: 'Companies',
    entries: [
      { to: '/finance/company-billing', label: 'Company billing', Icon: CreditCard, perm: ['finance.view', 'companies.manage'], keywords: 'company orders instalments invoices refunds seats' },
      { to: '/finance/company-packages', label: 'Company packages', Icon: Building2, perm: ['companies.manage'], keywords: 'offerings quotes seats' },
      { to: '/finance/refunds', label: 'Refunds and departures', Icon: ClipboardCheck, perm: ['companies.manage'], count: 'company_cancellations_open', keywords: 'cancellations company cases' },
    ],
  },
  { entries: [{ to: '/finance/reports', label: 'Reports', Icon: BarChart3, perm: ['finance.view'], keywords: 'analytics' }] },
]

export const supportNav: NavGroup[] = [
  {
    entries: [
      { to: '/support-desk', label: 'Overview', Icon: LayoutGrid, end: true, perm: ['support.manage'], keywords: 'home' },
      { to: '/support-desk/tickets', label: 'Tickets', Icon: Headphones, perm: ['support.manage'], count: 'tickets_open', keywords: 'support requests help customers' },
      { to: '/support-desk/reviews', label: 'Reviews and reports', Icon: Star, perm: ['support.manage'], count: 'reports_open', keywords: 'ratings reports moderation' },
      { to: '/support-desk/messages', label: 'Messages and announcements', Icon: MessageSquare, perm: ['support.manage'], keywords: 'notifications announcements banners emails templates wording' },
      { to: '/support-desk/help', label: 'Knowledge base', Icon: BookOpen, perm: ['support.manage'], keywords: 'help articles faq' },
    ],
  },
]
