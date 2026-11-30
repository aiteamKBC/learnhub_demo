/** The admin console's navigation: 16 entries (mockup 15 has 14; programs, companies and
 * inclusion came later). Related pages share one entry and show as tabs on the page.
 * `perm` mirrors the backend checks (core/staff_perms.py and each console module): every
 * console area has its own permission. reports.view guards no endpoint, so hides nothing. */
import { Award, BarChart3, BookOpen, Building2, CreditCard, GraduationCap, HeartHandshake, KeyRound, LayoutDashboard, MessageSquare, Receipt, School, Settings, Tags, Users, Wallet } from 'lucide-react'

import type { NavCounts, NavGroup } from '@/lib/nav'

export const consoleNav: NavGroup[] = [
  { entries: [{ to: '/console', label: 'Dashboard', Icon: LayoutDashboard, end: true, perm: ['finance.view'], keywords: 'home overview attention' }] },
  {
    title: 'Learning',
    entries: [
      {
        to: '/console/courses',
        label: 'Courses',
        Icon: BookOpen,
        children: [
          { to: '/console/courses', label: 'Courses', perm: ['courses.manage'], keywords: 'catalogue course management' },
          { to: '/console/approvals', label: 'Approvals', perm: ['courses.manage'], count: 'approvals', keywords: 'review publish certificate templates' },
          { to: '/console/reviews', label: 'Reviews', perm: ['support.manage'], count: 'reports_open', keywords: 'ratings reports moderation' },
        ],
      },
      {
        to: '/console/programs',
        label: 'Programs',
        Icon: GraduationCap,
        children: [
          { to: '/console/programs', label: 'Programs', perm: ['programs.build', 'cohorts.manage'], match: ['/console/cohorts'], keywords: 'apprenticeship cohorts groups' },
          { to: '/console/teaching', label: 'My teaching', perm: ['groups.teach', 'cohorts.manage'], keywords: 'tutor groups' },
          { to: '/console/workshops', label: 'Workshops', perm: ['cohorts.manage', 'groups.teach'] },
          { to: '/console/otj', label: 'Hours to approve', perm: ['cohorts.manage', 'groups.teach'], count: 'otj_pending', keywords: 'off the job otj' },
          { to: '/console/seat-swaps', label: 'Seat swaps', perm: ['seats.approve_swap'], count: 'seat_swaps_open' },
        ],
      },
      { to: '/console/certificates', label: 'Certificates', Icon: Award, perm: ['courses.manage'] },
    ],
  },
  {
    title: 'People',
    entries: [
      { to: '/console/students', label: 'Students', Icon: Users, perm: ['people.view'], keywords: 'learners users' },
      { to: '/console/instructors', label: 'Instructors', Icon: School, perm: ['people.view'], count: 'instructor_applications', keywords: 'applications teachers' },
      {
        to: '/console/companies',
        label: 'Companies',
        Icon: Building2,
        children: [
          { to: '/console/companies', label: 'Companies', perm: ['companies.manage'], keywords: 'organisations' },
          { to: '/console/corporate', label: 'Company packages', end: true, perm: ['companies.manage'] },
          { to: '/console/corporate/live', label: 'Short-course live training', perm: ['companies.manage'], count: 'company_requests_open', keywords: 'training requests' },
          { to: '/console/corporate/cases', label: 'Refunds and departures', perm: ['companies.manage'], count: 'company_cancellations_open', keywords: 'cancellations' },
          { to: '/console/corporate/reports', label: 'Company reports', perm: ['companies.manage'] },
        ],
      },
      { to: '/console/roles', label: 'Staff roles', Icon: KeyRound, perm: ['roles.manage'], keywords: 'permissions admin roles' },
    ],
  },
  {
    title: 'Money',
    entries: [
      { to: '/console/sales', label: 'Sales & orders', Icon: Receipt, perm: ['finance.view'], keywords: 'refunds payments' },
      {
        to: '/console/subscriptions',
        label: 'Subscriptions & tokens',
        Icon: CreditCard,
        children: [
          { to: '/console/subscriptions', label: 'Subscriptions', perm: ['finance.view'] },
          { to: '/console/wallets', label: 'Token wallets', perm: ['finance.view'] },
          { to: '/console/packages', label: 'Course bundles', perm: ['finance.view'], keywords: 'packages' },
        ],
      },
      {
        to: '/console/pricing',
        label: 'Pricing & promotions',
        Icon: Tags,
        children: [
          { to: '/console/pricing', label: 'Pricing', perm: ['finance.view'], keywords: 'currencies tiers' },
          { to: '/console/promotions', label: 'Promotions', perm: ['finance.view'], keywords: 'coupons discounts' },
          { to: '/console/token-pricing', label: 'Token pricing', perm: ['finance.view'] },
        ],
      },
      {
        to: '/console/commissions',
        label: 'Commissions & payouts',
        Icon: Wallet,
        children: [
          { to: '/console/commissions', label: 'Commissions', perm: ['finance.view'], keywords: 'revenue share' },
          { to: '/console/payouts', label: 'Payouts', perm: ['payouts.manage'], count: 'payout_requests' },
        ],
      },
      { to: '/console/reports', label: 'Reports', Icon: BarChart3, perm: ['finance.view'], keywords: 'analytics' },
    ],
  },
  {
    title: 'Support',
    entries: [
      { to: '/console/communications', label: 'Communications', Icon: MessageSquare, perm: ['support.manage'], count: 'tickets_open', keywords: 'tickets announcements emails templates' },
      {
        to: '/console/inclusion/results',
        label: 'Inclusion',
        Icon: HeartHandshake,
        children: [
          { to: '/console/inclusion/results', label: 'Inclusion results', perm: ['roles.manage'], keywords: 'safeguarding' },
          { to: '/console/inclusion/questions', label: 'Inclusion questions', perm: ['roles.manage'] },
        ],
      },
    ],
  },
  {
    title: 'Platform',
    entries: [
      {
        to: '/console/settings',
        label: 'Settings',
        Icon: Settings,
        children: [
          { to: '/console/settings', label: 'Settings', perm: ['settings.manage'], keywords: 'platform security branding' },
          { to: '/console/audit', label: 'Audit log', perm: ['settings.manage'], keywords: 'history' },
        ],
      },
    ],
  },
]

/** What a screen reader says after each count. */
export const consoleCountLabels: NavCounts['labels'] = {
  approvals: 'waiting for approval',
  reports_open: 'open reports',
  tickets_open: 'open tickets',
  payout_requests: 'payout requests waiting',
  otj_pending: 'hours waiting for approval',
  seat_swaps_open: 'seat swaps waiting',
  company_requests_open: 'company requests waiting',
  company_cancellations_open: 'refund requests waiting',
  instructor_applications: 'instructor applications waiting',
}
