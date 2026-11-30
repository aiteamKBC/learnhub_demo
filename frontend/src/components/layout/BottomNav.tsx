import { Bell, Compass, GraduationCap, Heart, Home, LayoutDashboard, User } from 'lucide-react'

import { useVisibility } from '@/features/identity/visibility'
import { cn } from '@/lib/cn'
import { NavLink } from '@/lib/router'

const items = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/courses', label: 'Explore', Icon: Compass },
  { to: '/learn', label: 'My Learning', Icon: GraduationCap },
  { to: '/wishlist', label: 'Wishlist', Icon: Heart },
  { to: '/account', label: 'Account', Icon: User },
]

// M25: a company account has no shop, so its tabs lead to the workspace instead
const companyItems = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/business', label: 'Workspace', Icon: LayoutDashboard },
  { to: '/learn', label: 'My Learning', Icon: GraduationCap },
  { to: '/notifications', label: 'Alerts', Icon: Bell },
  { to: '/account', label: 'Account', Icon: User },
]

/** Learner navigation on phones (approved: balanced bottom navigation, five tabs). */
export function BottomNav() {
  const { shop } = useVisibility()
  const tabs = shop ? items : companyItems
  return (
    <nav aria-label="Main" className="vt-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map(({ to, label, Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) => cn('flex h-15 flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted')}
            >
              {({ isActive }) => (
                <>
                  <Icon className="size-[22px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
