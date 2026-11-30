/** The instructor studio's navigation (mockups 10 and 15). "Create course" sits above it as
 * a button (/studio/courses?new=1 opens the quick-start dialog). */
import { BookOpen, ClipboardCheck, DollarSign, LayoutDashboard, MessageSquare, Users, Wallet } from 'lucide-react'

import type { NavCounts, NavGroup } from '@/lib/nav'

export const studioNav: NavGroup[] = [
  {
    entries: [
      { to: '/studio', label: 'Dashboard', Icon: LayoutDashboard, end: true, keywords: 'home overview' },
      { to: '/studio/courses', label: 'My courses', Icon: BookOpen, keywords: 'course builder curriculum' },
    ],
  },
  {
    title: 'Learners',
    entries: [
      { to: '/studio/students', label: 'Students', Icon: Users, keywords: 'progress' },
      { to: '/studio/grading', label: 'Assignments', Icon: ClipboardCheck, count: 'to_mark', keywords: 'grading marking submissions' },
      { to: '/studio/questions', label: 'Q&A and reviews', Icon: MessageSquare, count: 'replies', keywords: 'questions ratings' },
    ],
  },
  {
    title: 'Money',
    entries: [
      { to: '/studio/revenue', label: 'Sales and earnings', Icon: DollarSign, instructor: true, keywords: 'revenue' },
      { to: '/studio/payouts', label: 'Payouts', Icon: Wallet, instructor: true },
    ],
  },
]

export const studioCountLabels: NavCounts['labels'] = {
  to_mark: 'assignments to mark',
  replies: 'questions and reviews waiting for a reply',
}
