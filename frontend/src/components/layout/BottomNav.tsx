import { Bell, Compass, GraduationCap, Heart, Home, LayoutDashboard, User } from 'lucide-react'

import { useVisibility } from '@/features/identity/visibility'
import { bottomNav, companyBottomNav } from '@/features/learning/nav'
import { cn } from '@/lib/cn'
import { NavLink } from '@/lib/router'

const ICONS = { '/': Home, '/courses': Compass, '/learn': GraduationCap, '/wishlist': Heart, '/account': User, '/business': LayoutDashboard, '/notifications': Bell }

/** Learner navigation on phones (approved: balanced bottom navigation, five tabs). M25: a
 * company account has no shop, so its tabs lead to the workspace instead. */
export function BottomNav() {
  const { shop } = useVisibility()
  const tabs = shop ? bottomNav : companyBottomNav
  return (
    <nav aria-label="Main" className="vt-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map(({ to, label, ...rest }) => {
          const Icon = ICONS[to]
          return (
            <li key={to}>
              <NavLink
                to={to}
                end={'end' in rest}
                className={({ isActive }) => cn('flex h-15 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150', isActive ? 'text-primary' : 'text-muted')}
              >
                {({ isActive }) => (
                  <>
                    <Icon className="size-[22px]" strokeWidth={isActive ? 2.2 : 1.8} />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
