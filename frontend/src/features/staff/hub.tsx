import { ArrowRight, ArrowUpRight, CheckCircle2, CircleAlert } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardHeader } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'

/* The staff areas' shared home-page parts (role areas, 2026-12-02 restructure). Every area home
 * (Curriculum, Teaching, People, Finance, Support, Admin console) has the same shape:
 *
 *   PageHeader      who this is for, in one line, and the area's main action
 *   figures         a row of StatCards: the state of the area at a glance
 *   AreaHomeGrid    main column: "Needs attention" first, then the area's own content
 *                   side column: "Go to", the way into each page
 *
 * The sub-hubs (Delivery, Library, Quality) use `HubCards`: one card per page with its figure. */

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

const TONES = {
  primary: 'bg-primary-soft text-primary-soft-text',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
}

export type HubCardDef = { to: string; title: string; body: ReactNode; Icon: Icon; tone: keyof typeof TONES; figure?: number; figureLabel?: string; flag?: string; flagTone?: 'danger' | 'warning' | 'success' }

/** A hub's cards: one per page, with its figure. The caller leaves out the cards this person
 * can't open. The whole card is the link. */
export function HubCards({ cards, label, columns = 3 }: { cards: HubCardDef[]; label: string; columns?: 2 | 3 }) {
  return (
    <ul className={cn('stagger grid animate-reveal gap-4 sm:grid-cols-2', columns === 3 && 'xl:grid-cols-3')} aria-label={label}>
      {cards.map((c) => (
        <li key={c.title}>
          <Link
            to={c.to}
            className="ui-hub-card group flex h-full flex-col gap-3 rounded-lg border border-border bg-surface p-5 shadow-sm transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transform-none motion-reduce:transition-none"
          >
            <span className="flex items-center gap-3">
              <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg [&_svg]:size-5', TONES[c.tone])}>
                <c.Icon aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-base font-semibold break-words">{c.title}</span>
              <ArrowUpRight className="size-4 shrink-0 text-subtle transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary motion-reduce:transform-none" aria-hidden />
            </span>
            {c.figure !== undefined ? (
              <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-3xl font-semibold tabular">
                  <CountUp value={c.figure} />
                </span>
                {c.figureLabel ? <span className="text-sm text-muted">{c.figureLabel}</span> : null}
                {c.flag ? <Badge tone={c.flagTone ?? 'danger'}>{c.flag}</Badge> : null}
              </span>
            ) : c.flag ? (
              <span>
                <Badge tone={c.flagTone ?? 'danger'}>{c.flag}</Badge>
              </span>
            ) : null}
            <span className="text-sm text-muted">{c.body}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function HubCardsSkeleton({ count, label, columns = 3 }: { count: number; label: string; columns?: 2 | 3 }) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', columns === 3 && 'xl:grid-cols-3')} aria-busy="true" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-40" />
      ))}
    </div>
  )
}

/** Main column and the "Go to" column of an area home (one column on phones). */
export function AreaHomeGrid({ main, aside }: { main: ReactNode; aside: ReactNode }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid min-w-0 gap-6">{main}</div>
      <div className="grid min-w-0 gap-6">{aside}</div>
    </div>
  )
}

/** The loading shape of an area home: figures, then the two columns. */
export function AreaHomeSkeleton({ label, figures = 4 }: { label: string; figures?: number }) {
  return (
    <div className="grid gap-6" aria-busy="true" aria-label={label}>
      {figures ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: figures }, (_, i) => (
            <Skeleton key={i} className="h-[118px]" />
          ))}
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  )
}

export type AttentionItem = {
  key: string
  title: ReactNode
  detail?: ReactNode
  to: string
  tone: 'danger' | 'warning' | 'info'
  Icon?: Icon
  /** shown as a badge when it adds something the title doesn't already say */
  count?: number
}

const ATTENTION_TONE = { danger: TONES.danger, warning: TONES.warning, info: TONES.primary }

/** "Needs attention": the work waiting in this area, most urgent first. Each line opens the page
 * that deals with it. With nothing waiting it says so plainly. */
export function AttentionCard({ items, description = 'Each line opens the page where you deal with it.', done }: { items: AttentionItem[]; description?: ReactNode; done: string }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        level={2}
        title={
          <span className="inline-flex items-center gap-2">
            <CircleAlert className="size-4 text-muted" aria-hidden /> Needs attention
          </span>
        }
        description={items.length ? description : undefined}
        action={items.length ? <Badge tone={items.some((i) => i.tone === 'danger') ? 'danger' : 'warning'}>{items.length}</Badge> : undefined}
      />
      {items.length ? (
        <ul className="stagger mt-3 divide-y divide-border border-t border-border" aria-label="Needs attention">
          {items.map((a) => {
            const I = a.Icon ?? CircleAlert
            return (
              <li key={a.key}>
                <Link to={a.to} className="group flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:px-5">
                  <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg [&_svg]:size-[18px]', ATTENTION_TONE[a.tone])}>
                    <I aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words">{a.title}</span>
                    {a.detail ? <span className="block text-[13px] break-words text-muted">{a.detail}</span> : null}
                  </span>
                  {a.count !== undefined ? <Badge tone={a.tone === 'info' ? 'neutral' : a.tone}>{a.count.toLocaleString('en-GB')}</Badge> : null}
                  <ArrowRight className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mx-5 mt-3 mb-5 flex items-center gap-2 rounded-lg bg-success-soft px-3 py-3 text-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {done}
        </p>
      )}
    </Card>
  )
}

export type GoToLink = { to: string; label: string; detail?: ReactNode; Icon: Icon; count?: number }

/** "Go to": the way into each page of the area, with a line on what it is for. */
export function GoToCard({ links, title = 'Go to' }: { links: GoToLink[]; title?: string }) {
  if (!links.length) return null
  return (
    <Card>
      <CardHeader level={2} title={title} />
      <ul className="stagger grid gap-0.5 px-2 pt-2 pb-3">
        {links.map((l) => (
          <li key={l.to + l.label}>
            <Link to={l.to} className="group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text [&_svg]:size-4">
                <l.Icon aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium break-words group-hover:text-primary">{l.label}</span>
                {l.detail ? <span className="block text-xs break-words text-muted">{l.detail}</span> : null}
              </span>
              {l.count ? <Badge tone="warning">{l.count.toLocaleString('en-GB')}</Badge> : null}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** The entries that apply: `cond && {…}` lists without the false, 0 and null ones. */
export function present<T>(xs: (T | false | 0 | null | undefined)[]): T[] {
  return xs.filter((x): x is T => !!x)
}
