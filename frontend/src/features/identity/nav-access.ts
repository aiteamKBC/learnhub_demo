import { useMemo } from 'react'

import type { NavWho } from '@/lib/nav'

import { useMe } from './auth'
import { useWorkspace } from './workspace'

/** What decides which menu items someone sees: their staff permissions (console), whether
 * they own or run the company in use (business) and whether they belong to any company
 * (learner). Menus only hide what the server would refuse anyway. */
export function useNavWho(): NavWho {
  const { data: me } = useMe()
  const { org } = useWorkspace()
  return useMemo(
    () => ({
      perms: new Set(me?.staff_permissions ?? []),
      admin: !!org && (org.role === 'owner' || org.role === 'admin'),
      inCompany: !!me?.memberships.length,
      // everyone shops (user decision 2026-12-02; features/identity/visibility.ts)
      shop: true,
      instructor: !!me?.is_instructor,
    }),
    [me, org],
  )
}
