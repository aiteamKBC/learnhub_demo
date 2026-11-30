/** M25: who sees what (docs/milestones/M25-who-sees-what.md). One place that the header, the
 * account menu, both sidebars and the route guard read, so they always agree.
 * - A company account (organisation sign-up, or a new account from a staff invite) never sees the
 *   shop: no Courses/Plans/cart, wallet, Unlimited plan, Packages, Wishlist, purchases or Teach.
 * - Everyone else (personal accounts, including company learners: V2) keeps the full marketplace.
 * The server refuses shop actions for company accounts too; this only hides what would be refused. */
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

import { useMe } from './auth'
import { useWorkspace } from './workspace'

const MANAGING = ['owner', 'admin', 'manager']

export function useVisibility() {
  const { data: me } = useMe()
  const { memberships } = useWorkspace()
  const company = me?.account_kind === 'company'
  const manages = memberships.filter((m) => MANAGING.includes(m.role))
  return {
    signedIn: !!me,
    /** company-only account (V1) */
    company,
    /** the marketplace: browsing to buy, cart, wallet, plans, packages, wishlist, purchases, Teach */
    shop: !company,
    /** companies this person runs or manages (their workspaces come first in the menu: V4) */
    manages,
  }
}

/** "Also learn for yourself" (V6): a company account turns the shop on. One way. */
export function useLearnForYourself() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/identity/me/personal')),
    onSuccess: (me) => qc.setQueryData(['me'], me),
  })
}

/** Pages a company account may not open (they redirect to the workspace). */
export const SHOP_PATHS = ['/cart', '/checkout', '/wallet', '/subscription', '/plans', '/packages', '/wishlist', '/teach', '/account/orders']
