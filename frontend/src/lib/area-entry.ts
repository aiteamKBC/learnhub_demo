/**
 * Who may enter each staff area (M28), kept small: the Switch to menu and the sign-in page are in
 * the main bundle, so they read this list instead of the full menus (lib/areas.ts, staff chunk).
 *
 * `enter` is every permission any page of the area's menu accepts, so "may enter" equals "can see
 * at least one page". lib/areas.ts checks in development that the two never drift apart.
 */
import { BadgePoundSterling, GraduationCap, LifeBuoy, type LucideIcon, Presentation, Shield, Users } from 'lucide-react'

import type { NavWho, StaffPerm } from './nav'

export type StaffAreaKey = 'curriculum' | 'teaching' | 'people' | 'finance' | 'support' | 'admin'

export type StaffAreaMeta = {
  key: StaffAreaKey
  /** the name in Switch to, the sidebar header and the tab title */
  label: string
  detail: string
  home: string
  Icon: LucideIcon
  enter: StaffPerm[]
  /** the codes that make this area someone's real job (not a side door such as companies.manage
   * opening Curriculum's short-course live training). Without a chosen main area, staff land in
   * the first area whose `home` codes they hold. Mirrors core.staff_perms.AREA_HOME. */
  homeFor: StaffPerm[]
}

/** In landing order (R6): someone in several areas starts in the first one they can enter. */
export const STAFF_AREA_META: StaffAreaMeta[] = [
  { key: 'curriculum', label: 'Curriculum', detail: 'Programmes, courses and delivery', home: '/curriculum', Icon: GraduationCap, enter: ['programs.build', 'cohorts.manage', 'courses.manage', 'seats.approve_swap', 'companies.manage'], homeFor: ['programs.build', 'courses.manage', 'cohorts.manage'] },
  { key: 'teaching', label: 'Teaching', detail: 'Your groups and learners', home: '/teaching', Icon: Presentation, enter: ['groups.teach'], homeFor: ['groups.teach'] },
  { key: 'people', label: 'People', detail: 'Staff, learners, instructors and companies', home: '/people', Icon: Users, enter: ['people.view', 'people.invite', 'companies.manage', 'roles.manage'], homeFor: ['people.manage', 'people.invite', 'roles.manage', 'companies.manage'] },
  { key: 'finance', label: 'Finance', detail: 'Sales, pricing and payouts', home: '/finance', Icon: BadgePoundSterling, enter: ['finance.view', 'payouts.manage', 'companies.manage'], homeFor: ['finance.view', 'payouts.manage'] },
  { key: 'support', label: 'Support', detail: 'Tickets, messages and reviews', home: '/support-desk', Icon: LifeBuoy, enter: ['support.manage'], homeFor: ['support.manage'] },
  { key: 'admin', label: 'Admin console', detail: 'Settings, integrations, audit and inclusion', home: '/console', Icon: Shield, enter: ['settings.manage', 'inclusion.view'], homeFor: ['settings.manage'] },
]

/** The areas this person may enter, in landing order. */
export function staffAreasFor(who: NavWho): StaffAreaMeta[] {
  return STAFF_AREA_META.filter((a) => a.enter.some((p) => who.perms?.has(p)))
}

/** Where a staff member lands after signing in (R6): their main area (from /me, which the server
 * only sends while their roles still open it), else the first area that is their real job
 * (`homeFor`), else the first area they can enter. */
export function staffHome(who: NavWho, mainArea?: string | null): string | null {
  const areas = staffAreasFor(who)
  const job = areas.find((a) => a.homeFor.some((p) => who.perms?.has(p)))
  return (areas.find((a) => a.key === mainArea) ?? job ?? areas[0])?.home ?? null
}
