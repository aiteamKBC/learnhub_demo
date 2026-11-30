import { Bell, Coins, Crown, Heart, LifeBuoy, LogOut, Package, PenTool, ReceiptText, Sparkles, User } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { Avatar } from '@/components/ui/avatar'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { useLogout, useMe } from '@/features/identity/auth'
import { useVisibility } from '@/features/identity/visibility'
import { useWorkspace } from '@/features/identity/workspace'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'

// only company accounts ever open it: kept out of the main bundle
const LearnForYourselfDialog = lazy(() => import('@/features/identity/LearnForYourself').then((m) => ({ default: m.LearnForYourselfDialog })))

/** Avatar menu: your own things (account, orders, help) and signing out. Moving between
 * areas (learning, a company, the studio, the console) is the "Switch to" menu's job.
 * M25: a company account has no shop, so no wishlist, purchases or Teach. */
export function UserMenu({ onDark }: { onDark?: boolean }) {
  const { data: me } = useMe()
  const { org } = useWorkspace()
  const { pathname } = useLocation()
  const logout = useLogout()
  const { shop, company } = useVisibility()
  const [askPersonal, setAskPersonal] = useState(false)
  if (!me) return null
  const inCompany = pathname.startsWith('/business') && !!org
  // the company in use shows everywhere it applies (studio courses, tickets…), not only in Business
  const role = org ? org.name : company ? 'Company account' : me.is_staff ? 'Staff' : me.is_instructor ? 'Instructor' : 'Learner'
  const support = inCompany ? '/business/support' : '/support'

  return (
    <>
    <Menu>
      <MenuTrigger
        className={cn('flex items-center gap-2.5 rounded-full p-0.5 pr-0.5 transition-colors sm:rounded-lg sm:p-1 sm:pr-2', onDark ? 'hover:bg-nav-hover' : 'hover:bg-surface-2')}
        aria-label="Account menu"
      >
        <Avatar name={me.full_name || me.email} src={me.avatar_url} size="sm" />
        <span className="hidden text-left leading-tight sm:block">
          <span className={cn('block max-w-36 truncate text-[13px] font-medium', onDark ? 'text-white' : 'text-text')}>{me.full_name || me.email}</span>
          <span className={cn('block max-w-36 truncate text-[11px]', onDark ? 'text-nav-text' : 'text-muted')}>{role}</span>
        </span>
      </MenuTrigger>
      <MenuContent className="max-h-[min(80dvh,var(--radix-dropdown-menu-content-available-height))] w-64 overflow-y-auto">
        <div className="px-2.5 py-2">
          <p className="truncate text-sm font-medium">{me.full_name || 'Your account'}</p>
          <p className="truncate text-xs text-muted">{me.email}</p>
        </div>
        <MenuSeparator />
        <MenuItem asChild>
          <Link to="/account">
            <User /> Account
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link to="/notifications">
            <Bell /> Notifications
          </Link>
        </MenuItem>
        {shop ? (
          <>
            <MenuItem asChild>
              <Link to="/wishlist">
                <Heart /> Wishlist
              </Link>
            </MenuItem>
            <MenuItem asChild>
              <Link to="/account/orders">
                <ReceiptText /> Orders
              </Link>
            </MenuItem>
            <MenuSeparator />
            <MenuItem asChild>
              <Link to="/wallet">
                <Coins /> Token wallet
              </Link>
            </MenuItem>
            <MenuItem asChild>
              <Link to="/subscription">
                <Crown /> Unlimited plan
              </Link>
            </MenuItem>
            <MenuItem asChild>
              <Link to="/packages">
                <Package /> Course bundles
              </Link>
            </MenuItem>
          </>
        ) : null}
        {me.is_instructor || !shop ? null : (
          <MenuItem asChild>
            <Link to="/teach">
              <PenTool /> {me.instructor_status === 'pending' ? 'Application pending' : 'Teach on LearnHub'}
            </Link>
          </MenuItem>
        )}
        {company ? (
          <>
            <MenuSeparator />
            <MenuItem onSelect={() => setAskPersonal(true)}>
              <Sparkles /> Also learn for yourself
            </MenuItem>
          </>
        ) : null}
        <MenuSeparator />
        <MenuItem asChild>
          <Link to={support}>
            <LifeBuoy /> Help and support
          </Link>
        </MenuItem>
        <MenuItem onSelect={() => logout.mutate()}>
          <LogOut /> Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
    {askPersonal ? (
      <Suspense fallback={null}>
        <LearnForYourselfDialog onClose={() => setAskPersonal(false)} />
      </Suspense>
    ) : null}
    </>
  )
}
