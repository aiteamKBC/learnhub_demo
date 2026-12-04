/** What a new company still has to do (M24): the wizard's "Ready" step and a card on the company
 * overview until everything is done. Each item is read from the company's data, never ticked by
 * hand. The card can be hidden on this device (a convenience, not a setting). */
import { Building2, CheckCircle2, Circle, Palette, ShieldCheck, Store, Ticket, Users, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsOrgAdmin } from '@/features/org/api'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'
import { currentOrgId } from '@/lib/workspace'

import { useSetupChecklist } from './programSeats'

const ITEMS: Record<string, { label: string; hint: string; icon: ReactNode }> = {
  buy: { label: 'Buy training', hint: 'Browse the Marketplace for programmes, modules and courses.', icon: <Store /> },
  invite: { label: 'Invite your team', hint: 'Bring people into your workspace. Joining is free.', icon: <Users /> },
  seats: { label: 'Give your seats', hint: 'Choose who studies each program or module.', icon: <Ticket /> },
  branding: { label: 'Add your logo and colours', hint: 'Your workspace and emails look like your company.', icon: <Palette /> },
  units: { label: 'Set up departments', hint: 'Group people so managers see their own teams.', icon: <Building2 /> },
  training: { label: 'Choose required training', hint: 'Set the courses everyone must keep up to date.', icon: <ShieldCheck /> },
}

export function SetupChecklist({ title = 'Finish setting up', className }: { title?: string; className?: string }) {
  const q = useSetupChecklist()
  if (q.isLoading) return <Skeleton className={cn('h-64 rounded-lg', className)} />
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  if (!q.data) return null
  const done = q.data.items.filter((i) => i.done).length
  const total = q.data.items.length
  return (
    <Card className={cn('animate-reveal', className)}>
      <CardHeader title={title} description={`${done} of ${total} done`} />
      <CardBody className="grid gap-4">
        <Progress title="Setup progress" value={Math.round((done / total) * 100)} label={`${done} of ${total} setup steps done`} />
        <ul className="stagger grid gap-2">
          {q.data.items.map((i) => {
            const item = ITEMS[i.key]
            if (!item) return null
            return (
              <li key={i.key}>
                <Link
                  to={i.url}
                  className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-full [&>svg]:size-4', i.done ? 'bg-success-soft text-success' : 'bg-primary-soft text-primary')}>
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm font-medium', i.done && 'text-muted line-through')}>{item.label}</span>
                    <span className="block text-xs text-muted">{item.hint}</span>
                  </span>
                  {i.done ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="size-5 shrink-0 text-muted" aria-label="Not done yet" />}
                </Link>
              </li>
            )
          })}
        </ul>
      </CardBody>
    </Card>
  )
}

const hiddenKey = () => `setup-checklist-hidden:${currentOrgId() ?? ''}`

/** The overview card: admins only, gone once everything is done or hidden on this device. */
export function SetupChecklistCard() {
  const admin = useIsOrgAdmin()
  const q = useSetupChecklist(admin)
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(hiddenKey()) === '1'
    } catch {
      return false
    }
  })
  if (!admin || hidden || !q.data || q.data.done) return null
  const hide = () => {
    try {
      localStorage.setItem(hiddenKey(), '1')
    } catch {
      /* private mode: hidden for this visit only */
    }
    setHidden(true)
  }
  return (
    <div className="relative mb-6">
      <SetupChecklist />
      <Button variant="ghost" size="sm" className="absolute right-3 top-3" onClick={hide} aria-label="Hide the setup checklist">
        <X />
      </Button>
    </div>
  )
}
