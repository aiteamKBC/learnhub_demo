/** M25: who sees what (docs/milestones/M25-who-sees-what.md). One place that the header, the
 * account menu, both sidebars and the course page read, so they always agree.
 * - Everyone has the full marketplace (user decision 2026-12-02: learning and buying for yourself is
 *   the default, not an option). A company account (organisation sign-up) only differs in where it
 *   lands: its workspace first. `shop` stays as the one switch the menus read. */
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
    /** made by the organisation sign-up: lands in its workspace first */
    company,
    /** the marketplace: browsing to buy, cart, wallet, plans, packages, wishlist, purchases, Teach */
    shop: true,
    /** companies this person runs or manages (their workspaces come first in the menu: V4) */
    manages,
  }
}
