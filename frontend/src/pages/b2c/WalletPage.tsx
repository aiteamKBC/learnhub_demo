import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Coins, Gift, Plus, ReceiptText, RefreshCw } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { EmptyState, ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GRANT_SOURCE_LABEL, LEDGER_KIND_LABEL, useWalletBalance, useWalletGrants, useWalletLedger } from '@/features/b2c/api'
import { count, relativeDate, shortDate } from '@/lib/format'
import { Link } from '@/lib/router'

/** Personal token wallet: balance, what's expiring, and a full history of grants and
 * movements. Tokens are the person's own (sent with X-Org-Id: '') and never a company's. */
export function WalletPage() {
  const qc = useQueryClient()
  const balance = useWalletBalance()
  const refresh = () => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('b2c-wallet') })

  return (
    <div className="relative isolate min-h-[70vh]">
      <div className="relative mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <PageHeader
          title="Token wallet"
          description="Spend tokens to unlock single lectures or whole courses. You always see the price before you confirm."
          actions={
            <div className="flex gap-2">
              <Button variant="ghost" size="icon" onClick={refresh} aria-label="Refresh the balance" title="Refresh the balance">
                <RefreshCw />
              </Button>
              <Button asChild>
                <Link to="/wallet/buy">
                  <Plus /> Buy tokens
                </Link>
              </Button>
            </div>
          }
        />

        {balance.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-28 rounded-lg" />
            <Skeleton className="h-28 rounded-lg" />
          </div>
        ) : balance.error ? (
          <ErrorState message="We couldn't load your wallet." onRetry={() => void balance.refetch()} />
        ) : (
          <div className="grid gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard
                label="Available balance"
                value={<CountUp value={balance.data?.balance ?? 0} />}
                icon={<Coins />}
                tone="primary"
                hint="Tokens ready to spend"
              />
              <StatCard
                label="Expiring within 7 days"
                value={<CountUp value={balance.data?.expiring_within_7_days ?? 0} />}
                icon={<AlertTriangle />}
                tone={balance.data?.expiring_within_7_days ? 'warning' : 'info'}
                hint={balance.data?.expiring_within_7_days ? 'Spend these first' : 'Nothing expires soon'}
              />
            </div>

            {balance.data?.expiring_within_7_days ? (
              <Card className="border-warning/40 bg-warning-soft/40">
                <CardBody className="flex items-start gap-3 py-4 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                  <p>
                    <strong>{count(balance.data.expiring_within_7_days)}</strong> {balance.data.expiring_within_7_days === 1 ? 'token expires' : 'tokens expire'} within 7 days. Tokens are
                    spent oldest-expiring first, so unlock something soon to make the most of them.
                  </p>
                </CardBody>
              </Card>
            ) : null}

            <Tabs defaultValue="grants" className="mt-2">
              <TabsList>
                <TabsTrigger value="grants">
                  <Gift className="mr-1.5 size-4" /> Your tokens
                </TabsTrigger>
                <TabsTrigger value="ledger">
                  <ReceiptText className="mr-1.5 size-4" /> Activity
                </TabsTrigger>
              </TabsList>
              <TabsContent value="grants">
                <GrantsTab />
              </TabsContent>
              <TabsContent value="ledger">
                <LedgerTab />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>
    </div>
  )
}

function GrantsTab() {
  const { data, isLoading, error, refetch } = useWalletGrants()
  if (isLoading) return <Skeleton className="h-48 rounded-lg" />
  if (error) return <ErrorState message="We couldn't load your tokens." onRetry={() => void refetch()} />
  if (!data?.length)
    return (
      <EmptyState
        icon={<Gift />}
        title="No tokens yet"
        body="Buy a token pack or a custom amount. Each purchase shows here with what's left and when it expires."
        action={
          <Button asChild>
            <Link to="/wallet/buy">
              <Plus /> Buy tokens
            </Link>
          </Button>
        }
      />
    )
  return (
    <Card>
      <ul className="stagger divide-y divide-border">
        {data.map((g) => {
          const spent = g.amount - g.remaining
          return (
            <li key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
                {g.source === 'bonus' ? <Gift className="size-4" /> : <Coins className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {GRANT_SOURCE_LABEL[g.source] ?? 'Tokens'} · {count(g.amount)} tokens
                </p>
                <p className="truncate text-xs text-muted">
                  {g.note || 'Tokens added'} · {relativeDate(g.granted_at)}
                </p>
              </div>
              <div className="grid shrink-0 justify-items-end gap-1 text-right">
                <p className="text-sm font-semibold tabular-nums">{count(g.remaining)} left</p>
                {g.expires_at ? (
                  <Badge tone={isSoon(g.expires_at) ? 'warning' : 'neutral'}>Expires {shortDate(g.expires_at)}</Badge>
                ) : (
                  <Badge tone="neutral">No expiry</Badge>
                )}
                {spent > 0 ? <p className="text-xs text-muted">{count(spent)} spent</p> : null}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

const LEDGER_TONE: Record<string, 'success' | 'danger' | 'neutral' | 'warning'> = {
  grant: 'success',
  refund_reversal: 'success',
  spend: 'danger',
  expiry: 'warning',
  admin_clawback: 'neutral',
}
const ledgerLabel = (kind: string) => LEDGER_KIND_LABEL[kind] ?? kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

function LedgerTab() {
  const { data, isLoading, error, refetch } = useWalletLedger()
  if (isLoading) return <Skeleton className="h-48 rounded-lg" />
  if (error) return <ErrorState message="We couldn't load your activity." onRetry={() => void refetch()} />
  if (!data?.length)
    return <EmptyState icon={<ReceiptText />} title="No activity yet" body="Every token you get or spend will be listed here." />
  return (
    <Card>
      <ul className="stagger divide-y divide-border">
        {data.map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{e.note || ledgerLabel(e.kind)}</p>
              <p className="truncate text-xs text-muted">{relativeDate(e.created_at)}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className={`text-sm font-semibold tabular-nums ${e.amount < 0 ? 'text-danger' : 'text-success'}`}>
                {e.amount > 0 ? '+' : ''}
                {count(e.amount)}
              </p>
              <p className="text-xs text-muted tabular-nums">Balance {count(e.balance_after)}</p>
            </div>
            <Badge tone={LEDGER_TONE[e.kind] ?? 'neutral'} className="hidden sm:inline-flex">
              {ledgerLabel(e.kind)}
            </Badge>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function isSoon(iso: string): boolean {
  const days = (new Date(iso).getTime() - Date.now()) / 86_400_000
  return days <= 7
}
