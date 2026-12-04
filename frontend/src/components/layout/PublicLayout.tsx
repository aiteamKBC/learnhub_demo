import { BookOpen, Compass, History, LayoutGrid, LifeBuoy, Menu as MenuIcon, PenTool, PlayCircle, Search, ShieldCheck, ShoppingCart, Tags, X, type LucideIcon } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, type RefObject, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Outlet, useSearchParams } from 'react-router-dom'

import brandLogo from '@/assets/brand/AI Learning Book Logo.png'
import { Button } from '@/components/ui/button'
import { Dialog, MenuPanel } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Logo } from '@/components/ui/logo'
import { useCategories, useSearchSuggestions } from '@/features/catalog/api'
import { useCartCount } from '@/features/commerce/api'
import { useMe } from '@/features/identity/auth'
import { useVisibility } from '@/features/identity/visibility'
import { useNavWho } from '@/features/identity/nav-access'
import { learnerNav } from '@/features/learning/nav'
import { useRecentCourses } from '@/features/learning/recent'
import { matchPages, useRecentPages } from '@/components/search/JumpSearch'
import { visibleNav } from '@/lib/nav'
import { usePlatformName, usePublicSettings } from '@/features/platform/api'
import { cn } from '@/lib/cn'
import { useOn } from '@/lib/motion'

import { BottomNav } from './BottomNav'
import { HeaderPreferences } from './HeaderPreferences'
import { LoginMenu } from './LoginMenu'
import { NotificationBell } from './NotificationBell'
import { UserMenu } from './UserMenu'
import { PublicFooter } from './PublicFooter'
import { SwitcherList } from './WorkspaceSwitcher'
import { Link, NavLink, useNavigate } from '@/lib/router'

/** The cart icon shows how many courses are in it, and bounces when one is added. */
function CartButton() {
  const [n, setN] = useState(0)
  useOn('cart:added', useCallback(() => setN((x) => x + 1), []))
  const { data } = useCartCount()
  const count = data?.count ?? 0
  return (
    <Button variant="ghost" size="icon" asChild aria-label={count ? `Cart, ${count} ${count === 1 ? 'course' : 'courses'}` : 'Cart'} className="relative">
      <Link to="/cart">
        <ShoppingCart key={n} className={n ? 'animate-bounce-once' : undefined} />
        {count ? (
          <span className="pointer-events-none absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-soft px-1 text-[10px] leading-none font-medium text-primary-soft-text ring-1 ring-surface tabular">
            {count}
          </span>
        ) : null}
      </Link>
    </Button>
  )
}

type Suggestion = { key: string; label: string; kind: string; to: string; thumb?: string | null; Icon?: LucideIcon }

/** Header search with instant suggestions (mockup 37): matching categories and courses as you
 * type, plus "Search for …". A combobox: arrows move, Enter opens, Escape closes. */
function SearchBox({ className, inputRef, onNavigate }: { className?: string; inputRef?: RefObject<HTMLInputElement | null>; onNavigate?: () => void }) {
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(q.trim())
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const navigate = useNavigate()
  const listId = useId()
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 200)
    return () => clearTimeout(t)
  }, [q])
  const { data: cats } = useCategories()
  const courses = useSearchSuggestions(debounced)
  // signed in: their own pages and courses, "Continue" and recent pages too
  const { data: me } = useMe()
  const who = useNavWho()
  const learnPages = useMemo(() => (me ? visibleNav(learnerNav, who) : []), [me, who])
  const mine = useRecentCourses(!!me && open)
  const recent = useRecentPages(4)
  // new results can reorder the list: never keep a highlight that now points at something else
  useEffect(() => setActive(-1), [debounced, courses.data])
  const term = q.trim()
  const needle = debounced.toLowerCase()
  const resume = mine.data?.items.find((c) => c.status === 'active' && c.last_lecture_key)
  const options: Suggestion[] =
    term.length < 2
      ? me && !term
        ? [
            ...(resume ? [{ key: 'continue', label: resume.last_lecture_title ? `Continue: ${resume.last_lecture_title}` : `Continue ${resume.title}`, kind: resume.last_lecture_title ? resume.title : 'Continue', to: `/learn/${resume.slug}`, Icon: PlayCircle }] : []),
            ...recent.map((r) => ({ key: r.key, label: r.label, kind: 'Recent', to: r.to, Icon: History })),
          ]
        : []
      : [
          ...matchPages(learnPages, needle, 3).map((p) => ({ key: p.key, label: p.label, kind: 'Page', to: p.to, Icon: p.Icon })),
          ...(mine.data?.items ?? []).filter((c) => c.title.toLowerCase().includes(needle)).slice(0, 3).map((c) => ({ key: `mine-${c.enrollment_id}`, label: c.title, kind: 'Your course', to: `/learn/${c.slug}`, Icon: PlayCircle })),
          ...(cats ?? []).filter((c) => needle.length >= 2 && c.name.toLowerCase().includes(needle)).slice(0, 2).map((c) => ({ key: `cat-${c.slug}`, label: c.name, kind: 'Category', to: `/courses?category=${encodeURIComponent(c.slug)}` })),
          ...(courses.data?.items ?? []).map((c) => ({ key: c.id, label: c.title, kind: 'Course', to: `/courses/${c.slug}`, thumb: c.thumbnail_url })),
          { key: 'search', label: `Search for “${term}”`, kind: '', to: `/courses?q=${encodeURIComponent(term)}` },
        ]
  const show = open && options.length > 0
  const go = (to: string) => {
    setOpen(false)
    setActive(-1)
    onNavigate?.()
    navigate(to)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (show && active >= 0) return go(options[active]!.to)
    go(term ? `/courses?q=${encodeURIComponent(term)}` : '/courses')
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') return setOpen(false)
    if (!options.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
    e.preventDefault()
    setOpen(true)
    setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % options.length : (i <= 0 ? options.length : i) - 1))
  }
  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)}>
      <Input
        ref={inputRef}
        icon={<Search />}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder="Search for courses, topics or instructors"
        aria-label="Search courses"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        aria-keyshortcuts={inputRef ? 'Control+K Meta+K' : undefined}
        autoComplete="off"
        className="rounded-full bg-surface-2/60"
      />
      {show ? (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="absolute inset-x-0 top-full z-50 mt-2 animate-reveal overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-lg">
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown, not click: it fires before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault()
                go(o.to)
              }}
              onMouseEnter={() => setActive(i)}
              className={cn('flex cursor-pointer items-center gap-3 px-3 py-2 text-sm', i === active && 'bg-primary-soft text-primary-soft-text', o.key === 'search' && 'border-t border-border text-muted')}
            >
              {o.Icon ? (
                <o.Icon className="size-4 shrink-0 text-primary" aria-hidden />
              ) : o.kind === 'Course' ? (
                o.thumb ? <img src={o.thumb} alt="" loading="lazy" className="h-8 w-12 shrink-0 rounded object-cover" /> : <BookOpen className="size-4 shrink-0 text-subtle" aria-hidden />
              ) : o.kind === 'Category' ? (
                <LayoutGrid className="size-4 shrink-0 text-primary" aria-hidden />
              ) : (
                <Search className="size-4 shrink-0" aria-hidden />
              )}
              <span className="min-w-0 flex-1 truncate font-medium">{o.label}</span>
              {o.kind ? <span className="shrink-0 text-xs text-subtle">{o.kind}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  )
}

const drawerLink = 'flex min-h-10 items-center gap-3 rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-text aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary-soft-text'

/** Below 1024px the header has no room for links: a menu button opens them in a pop-up menu.
 * Visitors get Log in / Sign up here (phones have no room for Log in in the header);
 * signed-in people get their learning pages and the areas they can switch to. */
function SiteDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data: me } = useMe()
  const who = useNavWho()
  const close = () => onOpenChange(false)
  const learn = me ? visibleNav(learnerNav, who).flatMap((g) => g.entries) : []
  const { shop } = useVisibility() // M25: a company account has no shop (no courses to buy, plans or Teach)
  const platform = usePlatformName()
  const browse = [
    ...(shop ? [{ to: '/courses', label: 'Browse courses', Icon: Compass }, { to: '/plans', label: 'Plans and pricing', Icon: Tags }] : []),
    { to: '/verify', label: 'Verify a certificate', Icon: ShieldCheck },
    ...(shop ? [{ to: '/teach', label: `Teach on ${platform}`, Icon: PenTool }] : []),
  ]
  const section = 'px-3 pt-4 pb-1.5 text-xs font-medium text-subtle'
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <MenuPanel title="Menu">
        <nav aria-label="Site" className="grid gap-0.5 overflow-y-auto overscroll-contain p-2">
          {me ? null : (
            <div className="mb-2 grid grid-cols-2 gap-2">
              <LoginMenu onNavigate={close} />
              <Button asChild onClick={close}>
                <Link to="/signup">Sign up</Link>
              </Button>
            </div>
          )}
          <p className={section}>Explore</p>
          {browse.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} onClick={close} className={drawerLink}>
              <Icon className="size-[18px] shrink-0" aria-hidden /> {label}
            </NavLink>
          ))}
          {learn.length ? (
            <>
              <p className={section}>Your learning</p>
              {learn
                .filter((e) => e.to !== '/courses')
                .map(({ to, label, Icon, end }) => (
                  <NavLink key={to} to={to} end={end} onClick={close} className={drawerLink}>
                    {Icon ? <Icon className="size-[18px] shrink-0" aria-hidden /> : null} {label}
                  </NavLink>
                ))}
              <p className={section}>Switch to</p>
              <SwitcherList onNavigate={close} />
            </>
          ) : (
            <NavLink to="/support" onClick={close} className={drawerLink}>
              <LifeBuoy className="size-[18px] shrink-0" aria-hidden /> Help and support
            </NavLink>
          )}
        </nav>
      </MenuPanel>
    </Dialog>
  )
}

/** Marketplace pages: top navigation, footer; phones get the learner bottom bar. */
export function PublicLayout() {
  const { data: me, isLoading } = useMe()
  const { shop } = useVisibility() // M25: company accounts get no shop (Courses, Plans, cart, currency)
  const { settings } = usePublicSettings()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const searchGroup = useRef<HTMLDivElement>(null)
  const searchPanelId = useId()
  useEffect(() => {
    if (!searchOpen) return
    const frame = requestAnimationFrame(() => {
      searchInput.current?.focus()
      searchInput.current?.select()
    })
    const dismiss = (e: PointerEvent) => {
      if (e.target instanceof Node && !searchGroup.current?.contains(e.target)) setSearchOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointerdown', dismiss)
    }
  }, [searchOpen])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!shop) return
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))
      const combo = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)
      if (!combo && !(e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) return
      e.preventDefault()
      const el = searchInput.current
      if (searchOpen && el) (el.focus(), el.select())
      else setSearchOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shop, searchOpen])
  const link = ({ isActive }: { isActive: boolean }) => cn('rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150', isActive ? 'text-primary' : 'text-muted hover:text-text')

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="vt-header public-header sticky z-40" data-scrolled={scrolled} data-search-open={searchOpen}>
        <div className="public-header__bar flex min-w-0 items-center gap-1 px-2 sm:gap-3 sm:px-6">
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <MenuIcon />
          </Button>
          <Link to="/" aria-label={`${settings['general.platform_name']} home`} className="public-header__brand shrink-0">
            <Logo src={brandLogo} className="public-header__logo h-12 sm:h-14" />
          </Link>
          <nav className="ml-4 hidden shrink-0 items-center whitespace-nowrap lg:flex" aria-label="Primary">
            {shop ? (
              <>
                <NavLink to="/courses" className={link}>Browse courses</NavLink>
                <NavLink to="/plans" className={link}>Plans</NavLink>
              </>
            ) : null}
            {me ? <NavLink to="/learn" className={link}>My learning</NavLink> : null}
          </nav>
          <div className="public-header__actions ml-auto flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
            {shop ? (
              <>
                <div
                  ref={searchGroup}
                  className="public-header__search"
                  data-open={searchOpen}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault()
                      setSearchOpen(false)
                      searchGroup.current?.querySelector<HTMLButtonElement>('button')?.focus()
                    }
                  }}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setSearchOpen(false)
                  }}
                >
                  <div id={searchPanelId} className="public-header__search-panel" inert={!searchOpen} aria-hidden={!searchOpen}>
                      <SearchBox inputRef={searchInput} onNavigate={() => setSearchOpen(false)} />
                  </div>
                  <Button variant="ghost" size="icon" aria-label={searchOpen ? 'Close search' : 'Search'} aria-expanded={searchOpen} aria-controls={searchPanelId} aria-keyshortcuts="Control+K Meta+K /" onClick={() => setSearchOpen((open) => !open)}>
                    {searchOpen ? <X aria-hidden /> : <Search aria-hidden />}
                  </Button>
                </div>
              </>
            ) : null}
            {shop ? <CartButton /> : null}
            {me ? <NotificationBell /> : null}
            {!me && !isLoading ? <HeaderPreferences /> : null}
            {isLoading ? null : me ? (
              <UserMenu compact />
            ) : (
              <LoginMenu className="hidden sm:inline-flex" />
            )}
          </div>
        </div>
      </header>
      <SiteDrawer open={menuOpen} onOpenChange={setMenuOpen} />

      <main id="main" className={cn('flex-1', me && 'pb-16 md:pb-0')}>
        <Outlet />
      </main>

      <PublicFooter shop={shop} reserveBottomNav={!!me} />
      {me ? <BottomNav /> : null}
    </div>
  )
}
