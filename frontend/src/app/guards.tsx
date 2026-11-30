import { Loader2 } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { useMe } from '@/features/identity/auth'
import { SHOP_PATHS, useVisibility } from '@/features/identity/visibility'
import { useWorkspace } from '@/features/identity/workspace'

export function PageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="size-7 animate-spin text-primary" />
    </div>
  )
}

/** Signed-in only; visitors go to log in and come back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: me, isLoading, isFetching } = useMe()
  const { pathname, search } = useLocation()
  // a cached "visitor" answer may be refreshing right after sign-in: wait for it
  if (isLoading || (!me && isFetching)) return <PageSpinner />
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  return children
}

/** Company pages: needs a company you manage to be selected. The server checks again;
 * this only avoids showing a page that would fail. */
export function RequireManager({ children }: { children: ReactNode }) {
  const { data: me } = useMe()
  const { org, memberships, switchTo, canManage } = useWorkspace()
  // a company that signed itself up opens its workspace once its first order is paid (M22)
  if (org && org.onboarding_state !== 'active') return <Navigate to="/business/start" replace />
  if (canManage) return children
  const managed = memberships.find((m) => ['owner', 'admin', 'manager'].includes(m.role) && m.onboarding_state === 'active')
  if (!managed && memberships.some((m) => m.onboarding_state !== 'active')) return <Navigate to="/business/start" replace />
  if (managed && !org) {
    switchTo(managed.org_id)
    return <PageSpinner />
  }
  return <Navigate to={me ? '/learn' : '/login'} replace />
}

export function RequireRole({ allowed, children }: { allowed: 'instructor' | 'staff'; children: ReactNode }) {
  const { data: me } = useMe()
  // staff open the course builder for platform-owned courses made in the console
  const ok = allowed === 'staff' ? me?.is_staff : me?.is_instructor || me?.is_staff
  // someone who isn't an approved instructor yet goes to the "teach" page (apply / pending)
  return ok ? children : <Navigate to={allowed === 'instructor' ? '/teach' : '/learn'} replace />
}

/** M25 (V1): a company account never opens the shop pages (they go to the workspace), and it
 * always learns inside its company, so a company is selected for it. The server refuses shop
 * actions for company accounts anyway; this keeps them off pages that would fail. */
export function CompanyAccountGate({ children }: { children: ReactNode }) {
  const { company } = useVisibility()
  const { org, memberships, switchTo } = useWorkspace()
  const { pathname } = useLocation()
  useEffect(() => {
    if (company && !org && memberships.length) switchTo(memberships[0].org_id)
  }, [company, org, memberships, switchTo])
  if (company && isShopPath(pathname)) return <Navigate to="/business" replace />
  return children
}

const isShopPath = (path: string) => SHOP_PATHS.some((p) => path === p || (p !== '/teach' && path.startsWith(`${p}/`)))
