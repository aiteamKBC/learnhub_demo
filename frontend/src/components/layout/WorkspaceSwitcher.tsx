import { Building2, Check, ChevronsUpDown, GraduationCap, LayoutDashboard, PenTool, Store, type LucideIcon } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { useMe } from '@/features/identity/auth'
import { useNavWho } from '@/features/identity/nav-access'
import { useWorkspace } from '@/features/identity/workspace'
import { STAFF_AREA_META, staffAreasFor } from '@/lib/area-entry'
import { cn } from '@/lib/cn'
import { useNavigate } from '@/lib/router'

type Target = { key: string; label: string; detail?: string; Icon: LucideIcon; current: boolean; go: () => void }

const ROLE: Record<string, string> = { owner: 'Owner', admin: 'Admin', manager: 'Manager' }

/** Every area this person can work in: the marketplace, their learning, each company they
 * manage (picking one also makes it the company in use), the studio and each staff area (M28).
 * Replaces the old "Learning as" list and the separate header buttons.
 *
 * The company in use also decides whether a studio course is company-private, which company
 * enrolments a course page counts and how support tickets are tagged. So (user decision
 * 2026-11-28) the Marketplace, My learning, "Train your team" and the staff areas go back to the
 * personal space; the studio keeps the company, so company admins can build its courses. */
export function useWorkspaceTargets(): Target[] {
  const { data: me } = useMe()
  const { org, memberships, switchTo } = useWorkspace()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const who = useNavWho()
  if (!me) return []
  // M28: each staff area the person may enter is its own target (lib/areas.ts)
  const staffAreas = me.is_staff ? staffAreasFor(who) : []
  const inStaff = STAFF_AREA_META.find((a) => pathname === a.home || pathname.startsWith(`${a.home}/`))
  const area = inStaff ? inStaff.key : pathname.startsWith('/studio') ? 'studio' : pathname.startsWith('/business') && pathname !== '/business/start' ? 'business' : pathname.startsWith('/learn') || pathname.startsWith('/account') ? 'learn' : 'market'
  const manages = memberships.filter((m) => m.role in ROLE)
  // a company account (organisation sign-up) can learn and shop for itself too (2026-12-02)
  const company = me.account_kind === 'company'
  const personal = (to: string) => () => {
    if (org) switchTo(null)
    navigate(to)
  }
  const targets: Target[] = [
    { key: 'market', label: 'Marketplace', detail: 'Browse and buy courses', Icon: Store, current: area === 'market', go: personal('/') },
    { key: 'learn', label: 'My learning', detail: 'Your courses and progress', Icon: GraduationCap, current: area === 'learn', go: personal('/learn') },
  ]
  for (const m of manages) {
    const active = m.onboarding_state === 'active'
    targets.push({
      key: m.org_id,
      label: m.name,
      detail: active ? `Company dashboard · ${ROLE[m.role]}` : 'Finish setting up',
      Icon: LayoutDashboard,
      current: area === 'business' && org?.org_id === m.org_id,
      go: () => {
        if (org?.org_id !== m.org_id) switchTo(m.org_id)
        navigate(active ? '/business' : '/business/start')
      },
    })
  }
  if (!manages.length) targets.push({ key: 'start', label: company ? 'Set up your company' : 'Train your team', detail: 'Set up a company workspace', Icon: Building2, current: pathname === '/business/start', go: personal('/business/start') })
  if (me.is_instructor)
    targets.push({ key: 'studio', label: 'Instructor studio', detail: org ? `Your courses · ${org.name} in use` : 'Your courses and earnings', Icon: PenTool, current: area === 'studio', go: () => navigate('/studio') })
  for (const a of staffAreas) targets.push({ key: `staff:${a.key}`, label: a.label, detail: a.detail, Icon: a.Icon, current: area === a.key, go: personal(a.home) })
  return targets
}

function Items({ targets }: { targets: Target[] }) {
  return (
    <>
      <MenuLabel>Switch to</MenuLabel>
      {targets.map((t, i) => (
        <Fragment key={t.key}>
          {/* a line between the learner's own places and the workspaces */}
          {i > 0 && !['market', 'learn'].includes(t.key) && ['market', 'learn'].includes(targets[i - 1]!.key) ? <MenuSeparator /> : null}
          <MenuItem onSelect={t.go} aria-current={t.current ? 'page' : undefined}>
            <t.Icon />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{t.label}</span>
              {t.detail ? <span className="block truncate text-xs text-muted">{t.detail}</span> : null}
            </span>
            {t.current ? <Check className="option-menu__indicator" aria-label="You are here" /> : null}
          </MenuItem>
        </Fragment>
      ))}
    </>
  )
}

export function WorkspaceMenuItems() {
  return <Items targets={useWorkspaceTargets()} />
}

/** In a workspace sidebar: the area (or company) you're in, opening the switch menu. */
export function SidebarSwitcher({ label, detail, mark, rail }: { label: string; detail?: string; mark?: ReactNode; rail?: boolean }) {
  const targets = useWorkspaceTargets()
  return (
    <Menu>
      <MenuTrigger
        className={cn(
          'group flex w-full min-w-0 items-center gap-2.5 rounded-lg bg-white/8 text-left text-nav-text transition-colors duration-150 hover:bg-nav-hover hover:text-white focus-visible:outline-2 focus-visible:outline-white/60',
          rail ? 'size-11 justify-center' : 'px-2.5 py-2',
        )}
        aria-label={`${label}: switch area`}
      >
        {mark ?? <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-white/10 text-[11px] font-semibold uppercase">{label.charAt(0)}</span>}
        {rail ? null : (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold text-white">{label}</span>
              {detail ? <span className="mt-1 block truncate text-xs leading-4 text-nav-text/80" title={detail}>{detail}</span> : null}
            </span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-70 group-hover:opacity-100" aria-hidden />
          </>
        )}
      </MenuTrigger>
      <MenuContent align="start" className="w-72">
        <Items targets={targets} />
      </MenuContent>
    </Menu>
  )
}

/** In the public header (desktop): shown when there is somewhere beyond learning to go. */
export function HeaderSwitcher() {
  const targets = useWorkspaceTargets()
  const extra = targets.filter((t) => !['market', 'learn', 'start'].includes(t.key))
  if (!extra.length) return null
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="secondary" size="sm" className="mr-1 hidden lg:inline-flex">
          <ChevronsUpDown /> Switch to
        </Button>
      </MenuTrigger>
      <MenuContent className="w-72">
        <Items targets={targets} />
      </MenuContent>
    </Menu>
  )
}

/** The same choices as a plain list, for the phone menus. */
export function SwitcherList({ onNavigate, dark }: { onNavigate?: () => void; dark?: boolean }) {
  const targets = useWorkspaceTargets()
  if (!targets.length) return null
  return (
    <ul className="grid gap-0.5" aria-label="Switch to">
      {targets.map((t) => (
        <li key={t.key}>
          <button
            type="button"
            onClick={() => (t.go(), onNavigate?.())}
            aria-current={t.current ? 'page' : undefined}
            className={cn(
              'option-menu__item flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-sm font-medium transition-colors duration-150',
              dark ? (t.current ? 'bg-nav-active text-nav-text-active' : 'hover:bg-nav-hover hover:text-white') : t.current ? 'bg-primary-soft text-primary-soft-text' : 'text-muted hover:bg-surface-2 hover:text-text',
            )}
          >
            <t.Icon className="size-[18px] shrink-0" strokeWidth={1.9} />
            <span className="min-w-0 flex-1 truncate">{t.label}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
