import { AlertTriangle, Building2, Clock, HeartHandshake, Plug, ScrollText, Settings } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useRecentAudit, useIntegrations } from '@/features/admin/api'
import { HealthTileCard } from '@/features/admin/health-ui'
import { day } from '@/features/console/money-ui'
import { useConsoleHealth } from '@/features/console/dashboard'
import { useStaffPerm } from '@/features/identity/auth'
import { AreaHomeGrid, type AttentionItem, AttentionCard, type GoToLink, GoToCard } from '@/features/staff/hub'
import { cn } from '@/lib/cn'
import { relativeDate } from '@/lib/format'
import { Link } from '@/lib/router'

/** "company.addon_on" → "Company · addon on" (as the Audit log shows it) */
const actionLabel = (a: string) => {
  const [area = '', ...rest] = a.split('.')
  return `${area.charAt(0).toUpperCase()}${area.slice(1).replace(/_/g, ' ')}${rest.length ? ` · ${rest.join(' ').replace(/_/g, ' ')}` : ''}`
}

function HealthGrid() {
  const q = useConsoleHealth()
  const tiles = q.data?.tiles
  return (
    <section id="health" aria-label="Platform health" className="scroll-mt-24">
      {q.error ? (
        <Card>
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        </Card>
      ) : (
        <ul className={cn('grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7', tiles && 'stagger')} aria-label="Services">
          {!tiles ? Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-[92px]" />) : tiles.map((t) => <HealthTileCard key={t.key} t={t} />)}
        </ul>
      )}
    </section>
  )
}

function RecentChanges() {
  const q = useRecentAudit(8)
  return (
    <Card className="min-w-0">
      <CardHeader
        level={2}
        title="Recent changes"
        description="The latest entries in the audit log."
        action={
          <Link to="/console/audit" className="shrink-0 text-[13px] font-medium text-primary hover:underline">
            Open audit log
          </Link>
        }
      />
      <CardBody>
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !q.data ? (
          <div className="grid gap-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9" />)}</div>
        ) : !q.data.items.length ? (
          <EmptyState icon={<ScrollText />} title="No changes yet" body="Every change staff and company admins make is recorded here." className="py-6" />
        ) : (
          <ul className="stagger divide-y divide-border animate-reveal" aria-label="Recent changes">
            {q.data.items.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text [&_svg]:size-4">
                  <ScrollText aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{actionLabel(r.action)}</span>
                  <span className="block truncate text-xs text-muted">
                    {r.actor_name ?? 'System'}
                    {r.company ? ` · ${r.company}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted">{relativeDate(r.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

/** What needs an admin: outside services that aren't working, and background work that is stuck. */
function AdminAttention() {
  const q = useIntegrations()
  const health = useConsoleHealth()
  if (q.error)
    return (
      <Card>
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      </Card>
    )
  if (!q.data) return <Skeleton className="h-48" />
  const h = health.data
  const items: AttentionItem[] = [
    ...q.data.tiles
      .filter((t) => t.status !== 'ok')
      .map((t) => ({ key: t.key, title: `${t.label} ${t.status === 'down' ? 'is down' : 'needs checking'}`, detail: t.detail, to: '/console/integrations', tone: t.status === 'down' ? ('danger' as const) : ('warning' as const), Icon: Plug })),
    ...(h?.outbox_stuck ? [{ key: 'stuck', title: `${h.outbox_stuck} ${h.outbox_stuck === 1 ? 'job has' : 'jobs have'} waited over 10 minutes`, detail: 'Emails or webhooks that should have gone out', to: '/console/integrations', tone: 'danger' as const, Icon: Clock }] : []),
    ...(h?.stripe_failing.length ? [{ key: 'stripe', title: `${h.stripe_failing.length} Stripe ${h.stripe_failing.length === 1 ? 'event' : 'events'} failed`, detail: 'Payments may not have been recorded', to: '/console/integrations', tone: 'danger' as const, Icon: AlertTriangle }] : []),
  ]
  return <AttentionCard items={items} description="Each line opens Integrations, with the details." done={`All ${q.data.tiles.length} outside services are working and nothing is stuck.`} />
}

/** /console (M35): the Admin console's home. Platform health, what needs checking and the latest
 * audit entries, with the way into each admin page. */
export function AdminHomePage() {
  const settings = useStaffPerm('settings.manage')
  const inclusion = useStaffPerm('inclusion.view')
  const goTo: GoToLink[] = [
    ...(settings
      ? [
          { to: '/console/settings', label: 'Settings', detail: 'Name, sign-up, payments and security', Icon: Settings },
          { to: '/console/integrations', label: 'Integrations', detail: 'Is each outside service working?', Icon: Plug },
          { to: '/console/audit', label: 'Audit log', detail: 'Who changed what, and when', Icon: ScrollText },
        ]
      : []),
    ...(inclusion ? [{ to: '/console/inclusion/results', label: 'Inclusion', detail: 'Learners’ answers and the questions', Icon: HeartHandshake }] : []),
  ]
  return (
    <div className="grid gap-6">
      <PageHeader title="Admin console" description="How the platform is running, what needs checking, and every setting." />
      {settings ? (
        <>
          <HealthGrid />
          <AreaHomeGrid
            main={
              <>
                <AdminAttention />
                <RecentChanges />
              </>
            }
            aside={<GoToCard links={goTo} />}
          />
        </>
      ) : (
        <div className="max-w-md">
          <GoToCard links={goTo} />
        </div>
      )}
    </div>
  )
}

/** /console/integrations (M35): each outside service's status from a live check (cached for a
 * minute), Breathe HR connections that need attention, and stuck background work. */
export function IntegrationsPage() {
  const q = useIntegrations()
  const health = useConsoleHealth()
  const d = q.data
  const h = health.data
  return (
    <div className="grid gap-6">
      <PageHeader title="Integrations" description="Microsoft Teams and email, Stripe, Bunny video, file storage and Breathe HR. Checked live, at most once a minute." />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : (
        <ul className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', d && 'stagger')} aria-label="Integrations">
          {!d ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />) : d.tiles.map((t) => <HealthTileCard key={t.key} t={t} large />)}
        </ul>
      )}
      {d ? (
        <p className="-mt-2 text-xs text-muted">
          Checked {relativeDate(d.checked_at)}. Email is {d.mail_mode === 'graph' ? 'sent through Microsoft 365' : d.mail_mode === 'console' ? 'only written to the server log, not sent' : 'sent by another mail service'}. Teams meetings {d.teams_organiser_set ? 'have an organiser mailbox set' : 'need an organiser mailbox: ask your technical team to set one'}.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader title="Breathe HR" description="Each company connects its own Breathe account from its workspace." />
          <CardBody>
            {!d ? (
              <Skeleton className="h-32" />
            ) : (
              <div className="grid gap-4 animate-reveal">
                <dl className="grid grid-cols-3 gap-3 text-center">
                  {([['Connected', d.hr.connected, 'text-success'], ['Need attention', d.hr.attention, 'text-warning'], ['Paused', d.hr.paused, 'text-muted']] as const).map(([label, n, tone]) => (
                    <div key={label} className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted">{label}</dt>
                      <dd className={cn('text-2xl font-semibold tabular', n ? tone : 'text-text')}>{n}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-xs text-muted">{d.hr.last_sync_at ? `Last sync ${relativeDate(d.hr.last_sync_at)}.` : 'No sync yet.'}</p>
                {d.hr.problems.length ? (
                  <ul className="stagger grid gap-2" aria-label="Connections to check">
                    {d.hr.problems.map((p) => (
                      <li key={p.org_id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                        <Building2 className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold break-words">
                            {p.org_name} <Badge tone={p.status === 'paused' ? 'neutral' : 'warning'}>{p.status === 'paused' ? 'Paused' : 'Needs attention'}</Badge>
                          </span>
                          <span className="block text-[13px] break-words text-muted">{p.last_error || 'The company’s admin can reconnect from their HR system page.'}</span>
                          {p.last_sync_at ? <span className="block text-xs text-subtle">Last sync {day(p.last_sync_at)}</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}
          </CardBody>
        </Card>
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader title="Background work" description="Emails, webhooks and jobs waiting to be done." />
          <CardBody>
            {health.error ? (
              <ErrorState message={(health.error as Error).message} onRetry={() => void health.refetch()} />
            ) : !h ? (
              <Skeleton className="h-32" />
            ) : (
              <ul className="grid gap-2 text-sm animate-reveal">
                <li className="flex justify-between gap-3">
                  <span>Jobs waiting</span>
                  <span className="font-semibold tabular">{h.outbox_pending}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Waiting over 10 minutes</span>
                  <span className={cn('font-semibold tabular', h.outbox_stuck && 'text-danger')}>{h.outbox_stuck}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Webhooks not handled</span>
                  <span className={cn('font-semibold tabular', h.webhooks_unprocessed && 'text-warning')}>{h.webhooks_unprocessed}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Stripe events that failed</span>
                  <span className={cn('font-semibold tabular', h.stripe_failing.length && 'text-danger')}>{h.stripe_failing.length}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Latest exchange rates</span>
                  <span className="font-semibold">{h.fx_latest ? day(h.fx_latest) : 'none yet'}</span>
                </li>
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
