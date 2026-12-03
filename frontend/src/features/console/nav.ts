/** The admin console's navigation. Since M28 (docs/milestones/M28-areas-foundation.md) it holds only
 * platform settings, the audit log and inclusion; programmes, people, money and support each have their
 * own area (features/staff/nav.ts, lib/areas.ts). `perm` mirrors the backend checks (core/staff_perms.py). */
import { HeartHandshake, LayoutGrid, Plug, ScrollText, Settings } from 'lucide-react'

import type { NavCounts, NavGroup } from '@/lib/nav'

export const consoleNav: NavGroup[] = [
  {
    entries: [
      { to: '/console', label: 'Overview', Icon: LayoutGrid, end: true, perm: ['settings.manage', 'inclusion.view'], keywords: 'home health' },
      { to: '/console/settings', label: 'Settings', Icon: Settings, perm: ['settings.manage'], keywords: 'platform security branding' },
      { to: '/console/integrations', label: 'Integrations', Icon: Plug, perm: ['settings.manage'], keywords: 'teams email stripe video bunny storage breathe hr status health' },
      { to: '/console/audit', label: 'Audit log', Icon: ScrollText, perm: ['settings.manage'], keywords: 'history' },
      {
        to: '/console/inclusion/results',
        label: 'Inclusion',
        Icon: HeartHandshake,
        children: [
          { to: '/console/inclusion/results', label: 'Inclusion results', perm: ['inclusion.view'], keywords: 'safeguarding' },
          { to: '/console/inclusion/questions', label: 'Inclusion questions', perm: ['inclusion.view'] },
        ],
      },
    ],
  },
]

/** What a screen reader says after each count (every staff area shares the one counts endpoint). */
export const consoleCountLabels: NavCounts['labels'] = {
  approvals: 'waiting for approval',
  reports_open: 'open reports',
  tickets_open: 'open tickets',
  payout_requests: 'payout requests waiting',
  otj_pending: 'hours waiting for approval',
  seat_swaps_open: 'seat swaps waiting',
  company_requests_open: 'company requests waiting',
  intake_requests_open: 'intake requests waiting',
  company_cancellations_open: 'refund requests waiting',
  instructor_applications: 'instructor applications waiting',
}
