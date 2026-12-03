/** The company workspace's navigation: 12 entries, related pages as tabs on the page.
 * `admin` pages are for owners and admins only (the API refuses managers); managers still
 * see pages they can read and the page hides the admin-only actions. */
import { Armchair, BookOpen, Building2, ClipboardCheck, FileBarChart, LayoutDashboard, LifeBuoy, Package, ShieldCheck, Store, Users, Video, Briefcase } from 'lucide-react'

import type { NavCounts, NavGroup } from '@/lib/nav'

export const businessNav: NavGroup[] = [
  { entries: [{ to: '/business', label: 'Overview', Icon: LayoutDashboard, end: true, keywords: 'company dashboard compliance' }] },
  {
    title: 'Compliance',
    entries: [
      { to: '/business/matrix', label: 'Training matrix', Icon: ClipboardCheck, count: 'people_overdue', keywords: 'overdue expired' },
      { to: '/business/requirements', label: 'Requirements', Icon: ShieldCheck, keywords: 'mandatory rules' },
      { to: '/business/reports', label: 'Reports', Icon: FileBarChart, keywords: 'export csv audit' },
    ],
  },
  {
    title: 'People',
    entries: [
      {
        to: '/business/people',
        label: 'People',
        Icon: Users,
        children: [
          { to: '/business/people', label: 'People', keywords: 'staff employees members' },
          { to: '/business/units', label: 'Locations and teams', keywords: 'units sites departments' },
          { to: '/business/invites', label: 'Invitations', admin: true, count: 'invites_pending', keywords: 'invite add people' },
          { to: '/business/inclusion', label: 'Inclusion results', admin: true, keywords: 'safeguarding' },
        ],
      },
      {
        to: '/business/library',
        label: 'Course library',
        Icon: BookOpen,
        children: [
          { to: '/business/library', label: 'Course library', keywords: 'courses catalogue' },
          { to: '/business/assign', label: 'Assign training', keywords: 'enrol' },
        ],
      },
    ],
  },
  {
    title: 'Company training',
    entries: [
      // M26: buy seats on courses and programs in one place (non-admins see why they can't buy)
      { to: '/business/marketplace', label: 'Marketplace', Icon: Store, keywords: 'buy seats courses programs shop' },
      {
        to: '/business/corporate',
        label: 'Training overview',
        Icon: Briefcase,
        children: [
          { to: '/business/corporate', label: 'Training overview', count: 'requests_pending', keywords: 'company training requests' },
          { to: '/business/purchases', label: 'Purchases', keywords: 'orders quotes invoices' },
          { to: '/business/cancellations', label: 'Refunds and changes', admin: true, count: 'cancellations_open', keywords: 'cancel refund' },
        ],
      },
      {
        to: '/business/seats',
        label: 'Seats',
        Icon: Armchair,
        children: [
          { to: '/business/seats', label: 'Course seats' },
          { to: '/business/program-seats', label: 'Programme seats', count: 'swaps_waiting', keywords: 'apprenticeship buy seats swap' },
          { to: '/business/intake-requests', label: 'Your own intakes', admin: true, keywords: 'private intake quote request live' },
          { to: '/business/team', label: 'My team', keywords: 'line manager learners' },
        ],
      },
      { to: '/business/packages', label: 'Course packages', Icon: Package, keywords: 'bundles buy' },
      { to: '/business/live-bookings', label: 'Short-course live training', Icon: Video, keywords: 'sessions' },
    ],
  },
  {
    title: 'Company',
    entries: [
      {
        to: '/business/settings',
        label: 'Settings',
        Icon: Building2,
        children: [
          { to: '/business/settings', label: 'Company settings', keywords: 'branding logo colours' },
          { to: '/business/billing', label: 'Billing', admin: true, keywords: 'subscription invoices plan' },
          { to: '/business/hr-system', label: 'HR system', keywords: 'integration sync' },
        ],
      },
      { to: '/business/support', label: 'Help and support', Icon: LifeBuoy, keywords: 'ticket contact' },
    ],
  },
]

export const businessCountLabels: NavCounts['labels'] = {
  people_overdue: 'people with overdue training',
  invites_pending: 'invitations not accepted yet',
  requests_pending: 'training requests waiting',
  cancellations_open: 'refund requests open',
  swaps_waiting: 'seat swaps waiting for you',
}
