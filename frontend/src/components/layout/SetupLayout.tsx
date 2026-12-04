import { Outlet } from 'react-router-dom'

import brandLogo from '@/assets/brand/AI Learning Book Logo.png'
import { Backdrop } from '@/components/art/backdrops'
import { Logo } from '@/components/ui/logo'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Link } from '@/lib/router'

import { NotificationBell } from './NotificationBell'
import { UserMenu } from './UserMenu'
import { usePlatformName } from '@/features/platform/api'

/** The company setup wizard (M25, V3): a focused page with the logo, the steps and the form only.
 * No learner sidebar, no shop and no footer, in the spirit of ChatGPT's organisation sign-up.
 * The artwork ("launch") sits on the right, clear of the steps and the page title. */
export function SetupLayout() {
  const platform = usePlatformName()
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Backdrop variant="launch" height={520} className="animate-fade-in" />
      <header className="vt-header relative z-10 shrink-0">
        <div className="page-width flex h-16 items-center gap-3 px-4 sm:px-6">
          <Link to="/" aria-label={`${platform} home`} className="shrink-0">
            <Logo src={brandLogo} className="h-12 sm:h-14" />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </div>
      </header>
      <main id="main" className="page-width relative flex w-full flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  )
}
