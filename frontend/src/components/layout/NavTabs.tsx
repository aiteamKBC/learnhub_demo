import { countFor, type NavCounts, type NavEntry } from '@/lib/nav'
import { cn } from '@/lib/cn'
import { NavLink } from '@/lib/router'

/** A live count (hidden at zero). `tone="nav"` sits on the navy sidebar. */
export function NavBadge({ n, label, tone = 'primary', className }: { n: number; label?: string; tone?: 'primary' | 'nav'; className?: string }) {
  if (!n) return null
  return (
    <span
      className={cn(
        'inline-flex min-w-5 animate-pop-in items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular',
        tone === 'nav' ? 'bg-primary text-on-primary' : 'bg-primary-soft text-primary-soft-text',
        className,
      )}
    >
      <span aria-hidden>{n > 99 ? '99+' : n}</span>
      {/* read out with the link's name: "Assignments, 3 to mark" */}
      <span className="sr-only">
        , {n} {label ?? 'waiting'}
      </span>
    </span>
  )
}

/** The pages that share one sidebar entry, as tabs at the top of the page. They are links
 * (each page keeps its own URL), so Back, new tabs and shared links all work. */
export function NavTabs({ entry, counts }: { entry: NavEntry; counts?: NavCounts }) {
  const pages = entry.children ?? []
  if (pages.length < 2) return null
  return (
    <nav aria-label={`${entry.label} pages`} className="workspace-page-tabs -mx-1 mb-5 max-w-full overflow-x-auto px-1 [scrollbar-width:none]">
      <ul className="flex w-max min-w-full gap-1 border-b border-border">
        {pages.map((p) => (
          <li key={p.to}>
            <NavLink
              to={p.to}
              end
              className={({ isActive }) =>
                cn(
                  '-mb-px flex h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150',
                  isActive ? 'border-primary text-text' : 'border-transparent text-muted hover:border-border-strong hover:text-text',
                )
              }
            >
              {p.label}
              <NavBadge n={countFor(p, counts)} label={p.count ? counts?.labels[p.count] : undefined} />
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
