/** The learner's navigation, in one list: the sidebar (tablet and up), the phone bottom bar,
 * the phone shortcuts on the Account page and the avatar menu all read it. */
import { Award, Bell, BookOpen, ClipboardCheck, Compass, Heart, HeartHandshake, LifeBuoy, ReceiptText, Trophy, User, Video } from 'lucide-react'

import type { NavGroup } from '@/lib/nav'

export const learnerNav: NavGroup[] = [
  {
    title: 'Learning',
    entries: [
      { to: '/learn', label: 'My learning', Icon: BookOpen, end: true, match: ['/learn/:slug/record', '/learn/:slug/sessions'], keywords: 'my courses continue dashboard' },
      { to: '/learn/required', label: 'Required training', Icon: ClipboardCheck, company: true, keywords: 'compliance mandatory' },
      { to: '/learn/live', label: 'My live training', Icon: Video, company: true, keywords: 'sessions company training' },
      { to: '/learn/certificates', label: 'Certificates', Icon: Award },
      { to: '/learn/achievements', label: 'Achievements', Icon: Trophy, keywords: 'badges streaks' },
    ],
  },
  {
    title: 'Your account',
    entries: [
      { to: '/account', label: 'Account', Icon: User, end: true, keywords: 'settings profile password two-step notifications' },
      { to: '/notifications', label: 'Notifications', Icon: Bell, keywords: 'alerts messages' },
      { to: '/wishlist', label: 'Wishlist', Icon: Heart, shop: true, keywords: 'saved' },
      {
        to: '/account/orders',
        label: 'Purchases',
        Icon: ReceiptText,
        shop: true,
        children: [
          { to: '/account/orders', label: 'Orders', match: ['/checkout/review'], keywords: 'purchase history receipts invoices refunds' },
          { to: '/wallet', label: 'Token wallet', keywords: 'tokens buy' },
          { to: '/subscription', label: 'Unlimited plan', keywords: 'subscription' },
          { to: '/packages', label: 'Course bundles', keywords: 'packages' },
        ],
      },
      { to: '/learn/inclusion', label: 'Inclusion test', Icon: HeartHandshake, keywords: 'safeguarding questionnaire' },
      { to: '/support', label: 'Help and support', Icon: LifeBuoy, keywords: 'ticket contact help centre' },
    ],
  },
  {
    title: 'Explore',
    entries: [
      { to: '/courses', label: 'Browse courses', Icon: Compass, shop: true, leavesArea: true, keywords: 'catalogue explore search' },
    ],
  },
]

/** The phone bottom bar (approved: five tabs). Everything else is on the Account page. */
export const bottomNav = [
  { to: '/', label: 'Home', end: true },
  { to: '/courses', label: 'Courses' },
  { to: '/learn', label: 'My learning' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/account', label: 'Account' },
] as const

/** M25: a company account has no shop, so its tabs lead to the workspace instead. */
export const companyBottomNav = [
  { to: '/', label: 'Home', end: true },
  { to: '/business', label: 'Workspace' },
  { to: '/learn', label: 'My learning' },
  { to: '/notifications', label: 'Alerts' },
  { to: '/account', label: 'Account' },
] as const
