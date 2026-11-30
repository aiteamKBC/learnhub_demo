import { ChevronDown, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react'
import { type CSSProperties, type ReactNode, useId, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { Backdrop, type BackdropVariant } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Logo } from '@/components/ui/logo'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import { countFor, findActive, type ActiveNav, type NavCounts, type NavEntry, type NavGroup } from '@/lib/nav'
import { usePageArt } from '@/lib/page-art'
import { Link } from '@/lib/router'
import { useStored } from '@/lib/stored'

import { Crumbs } from './BackLink'
import { NavBadge, NavTabs } from './NavTabs'
import { NotificationBell } from './NotificationBell'
import { UserMenu } from './UserMenu'
import { SidebarSwitcher } from './WorkspaceSwitcher'

export type WorkspaceSwitch = { label: string; detail?: string; mark?: ReactNode }
export type SearchSlot = { autoFocus?: boolean; shortcut?: boolean; onHidden?: () => void; onDone?: () => void }

type SideNavProps = {
  area: string
  home: string
  groups: NavGroup[]
  counts?: NavCounts
  active: ActiveNav | null
  switcher: WorkspaceSwitch
  action?: (rail: boolean) => ReactNode
  rail?: boolean
  onRail?: () => void
  onNavigate?: () => void
}

function EntryLink({ entry, counts, isActive, rail, onNavigate }: { entry: NavEntry; counts?: NavCounts; isActive: boolean; rail?: boolean; onNavigate?: () => void }) {
  const n = countFor(entry, counts)
  // a plain Link: NavLink would replace aria-current with its own URL match, which misses
  // the entry's other pages (its tabs); findActive already knows the active entry
  const link = (
    <Link
      to={entry.to}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'relative flex h-10 items-center gap-3 rounded-md text-sm font-medium transition-colors duration-150',
        rail ? 'w-11 justify-center' : 'px-3',
        isActive ? 'bg-nav-active text-nav-text-active shadow-sm' : 'hover:bg-nav-hover hover:text-white',
      )}
    >
      {entry.Icon ? <entry.Icon className="size-[18px] shrink-0" strokeWidth={1.9} aria-hidden /> : null}
      <span className={rail ? 'sr-only' : 'flex-1 truncate'}>{entry.label}</span>
      {rail ? (
        n ? (
          <>
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-nav" aria-hidden />
            <span className="sr-only">
              , {n} {(entry.count && counts?.labels[entry.count]) || 'waiting'}
            </span>
          </>
        ) : null
      ) : (
        <NavBadge n={n} tone="nav" label={entry.count ? counts?.labels[entry.count] : 'waiting'} />
      )}
    </Link>
  )
  return rail ? (
    <Tooltip content={n ? `${entry.label} (${n})` : entry.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  )
}

/** Titled groups fold away (remembered per area); the group with the current page stays open. */
function SideNav({ area, home, groups, counts, active, switcher, action, rail, onRail, onNavigate }: SideNavProps) {
  const [closed, setClosed] = useStored<string[]>(`lh:nav:${area}:closed`, [])
  // the sidebar is drawn twice below 1024 px (hidden desktop copy + drawer): unique ids
  const uid = useId()
  return (
    <div className="flex h-full flex-col bg-nav text-nav-text">
      <div className={cn('flex h-16 shrink-0 items-center', rail ? 'justify-center' : 'px-5')}>
        <Link to={home} onClick={onNavigate} aria-label={`${area} home`}>
          {rail ? <Logo inverted className="max-w-11" /> : <Logo inverted />}
        </Link>
      </div>
      <div className={cn('shrink-0 pb-2', rail ? 'flex justify-center' : 'px-3')}>
        <SidebarSwitcher {...switcher} rail={rail} />
      </div>
      {action ? <div className={cn('shrink-0 pb-1', rail ? 'flex justify-center' : 'px-3')}>{action(!!rail)}</div> : null}
      <nav className={cn('flex-1 overflow-y-auto pb-4', rail ? 'px-2' : 'px-3')} aria-label={area}>
        {groups.map((g, i) => {
          const holdsActive = !!active && active.group.title === g.title
          const open = rail || !g.title || holdsActive || !closed.includes(g.title)
          const id = `${uid}-${i}`
          return (
            <div key={g.title ?? i} className={cn('mt-3 first:mt-1', rail && g.title && 'border-t border-white/10 pt-3')}>
              {g.title && !rail ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-1 rounded px-3 pb-1.5 text-[11px] font-medium tracking-wider text-nav-text/60 uppercase transition-colors hover:text-nav-text disabled:cursor-default disabled:hover:text-nav-text/60"
                  aria-expanded={open}
                  aria-controls={id}
                  disabled={holdsActive}
                  onClick={() => setClosed(open ? [...closed, g.title!] : closed.filter((t) => t !== g.title))}
                >
                  <span className="flex-1 text-left">{g.title}</span>
                  {holdsActive ? null : <ChevronDown className={cn('size-3.5 transition-transform duration-200 motion-reduce:transition-none', !open && '-rotate-90')} aria-hidden />}
                </button>
              ) : null}
              <div id={id} className={cn('grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                <ul className={cn('grid min-h-0 gap-0.5 overflow-hidden', rail && 'justify-center')} inert={!open || undefined}>
                  {g.entries.map((e) => (
                    <li key={e.label}>
                      <EntryLink entry={e} counts={counts} isActive={active?.entry === e} rail={rail} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )
        })}
      </nav>
      {onRail ? (
        <div className={cn('shrink-0 border-t border-white/10 py-2', rail ? 'flex justify-center' : 'px-3')}>
          <button
            type="button"
            onClick={onRail}
            className={cn('flex h-9 items-center gap-2 rounded-md text-xs font-medium text-nav-text/80 transition-colors hover:bg-nav-hover hover:text-white', rail ? 'w-11 justify-center' : 'w-full px-3')}
            aria-label={rail ? 'Show menu labels' : 'Show icons only'}
          >
            {rail ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
            {rail ? null : 'Icons only'}
          </button>
        </div>
      ) : null}
    </div>
  )
}

/** Instructor, business and admin areas: navy sidebar on desktop (it can shrink to icons),
 * hamburger drawer on phones (approved navigation decision). `groups` is already filtered to
 * what this person can open. Pages that share an entry get tabs; detail pages a breadcrumb.
 * `art` is the area's default artwork; a page can choose its own with `handle: { art }`. */
export function WorkspaceLayout({
  area,
  home,
  groups,
  counts,
  switcher,
  action,
  search,
  art: areaArt,
  style,
  content,
}: {
  area: string
  home: string
  groups: NavGroup[]
  counts?: NavCounts
  switcher: WorkspaceSwitch
  /** a main action above the menu (the studio's "Create course"); gets whether the menu is icons-only */
  action?: (rail: boolean) => ReactNode
  /** the area's "search and jump" box; rendered in the header, and full screen on phones */
  search?: (props: SearchSlot) => ReactNode
  art: BackdropVariant
  style?: CSSProperties
  /** shown instead of the page (the console's "no access" for a page this person can't open) */
  content?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [rail, setRail] = useStored(`lh:nav:${area}:rail`, false)
  const art = usePageArt(areaArt)
  const { pathname } = useLocation()
  const active = findActive(groups, pathname)
  const nav = { area, home, groups, counts, active, switcher, action }

  return (
    <div className={cn('min-h-dvh lg:grid', rail ? 'lg:grid-cols-[72px_1fr]' : 'lg:grid-cols-[256px_1fr]')} style={style}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <div className="hidden bg-nav lg:block">
        <aside className="vt-sidebar sticky top-0 h-dvh">
          <SideNav {...nav} rail={rail} onRail={() => setRail(!rail)} />
        </aside>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`${area} menu`} side="left" className="border-none bg-nav p-0 [&>div:first-child]:hidden [&>div:last-child]:h-full">
          {/* the drawer renders in a portal, outside the root above: carry the branding over */}
          <div className="h-full" style={style}>
            <SideNav {...nav} onNavigate={() => setOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
      {search ? (
        <Dialog open={searching} onOpenChange={setSearching}>
          <DialogContent title="Search" className="top-4 translate-y-0 overflow-visible sm:top-24">
            {search({ autoFocus: true, shortcut: false, onDone: () => setSearching(false) })}
          </DialogContent>
        </Dialog>
      ) : null}

      <div className="relative isolate flex min-w-0 flex-col">
        <Backdrop key={art} variant={art} height={460} className="animate-fade-in" />
        <header className="vt-header sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-surface/90 px-4 backdrop-blur-md sm:px-6">
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <MenuIcon />
          </Button>
          <div className="hidden min-w-0 max-w-md flex-1 sm:block">{search?.({ onHidden: () => setSearching(true) })}</div>
          <div className="ml-auto flex items-center gap-1">
            {search ? (
              <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Search" onClick={() => setSearching(true)}>
                <Search />
              </Button>
            ) : null}
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main id="main" className="page-width relative flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {active && !active.exact && active.leaf.to !== home ? <Crumbs area={area} home={home} active={active} /> : null}
          {active?.exact && active.entry.children ? <NavTabs entry={active.entry} counts={counts} /> : null}
          {content ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}
